import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { getMonthKey, getPreviousMonthKey } from '../../src/domain/dateRanges.js';
import { Alert } from '../../src/models/Alert.js';
import { clearMemoryMongo, startMemoryMongo, stopMemoryMongo } from '../helpers/db.js';

describe('Analytics, Dashboard, Budgets, Forecasting, Anomalies & Alerts', () => {
  const app = createApp();

  beforeAll(async () => {
    await startMemoryMongo();
  });

  beforeEach(async () => {
    await clearMemoryMongo();
  });

  afterAll(async () => {
    await stopMemoryMongo();
  });

  async function registerAdmin(email = 'finops@acme.io', workspaceName = 'Acme FinOps') {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
      name: 'FinOps Admin',
      email,
      password: 'Password123!',
      workspaceName,
      currency: 'USD'
    });
    return agent;
  }

  it('computes real dashboard KPIs, MoM delta, analytics breakdowns, and cost filters', async () => {
    const agent = await registerAdmin();
    const currMonth = getMonthKey(new Date());
    const prevMonth = getPreviousMonthKey(currMonth);

    const csv = [
      'Date,Provider,Service,Cost,Team,Project,Environment',
      `${prevMonth}-10,aws,AmazonEC2,100.00,platform,core-api,prod`,
      `${currMonth}-01,aws,AmazonEC2,150.00,platform,core-api,prod`,
      `${currMonth}-02,gcp,BigQuery,50.00,data,warehouse,prod`
    ].join('\n');

    await agent
      .post('/api/imports')
      .field(
        'mapping',
        JSON.stringify({
          date: 'Date',
          provider: 'Provider',
          service: 'Service',
          cost: 'Cost',
          team: 'Team',
          project: 'Project',
          environment: 'Environment'
        })
      )
      .attach('file', Buffer.from(csv, 'utf8'), 'analytics.csv');

    const dash = await agent.get('/api/dashboard');
    expect(dash.status).toBe(200);
    expect(dash.body.summary.totalSpendMinor).toBe(30000);
    expect(dash.body.summary.currentMonthMinor).toBe(20000);
    expect(dash.body.summary.previousMonthMinor).toBe(10000);
    expect(dash.body.summary.monthOverMonthDeltaMinor).toBe(10000);
    expect(dash.body.summary.monthOverMonthPct).toBe(100);
    expect(dash.body.breakdowns.byProvider).toHaveLength(2);
    expect(dash.body.recentImports).toHaveLength(1);

    const analytics = await agent.get('/api/costs/analytics?groupBy=team');
    expect(analytics.status).toBe(200);
    expect(analytics.body.totalMinor).toBe(30000);
    expect(analytics.body.breakdown).toEqual([
      { key: 'platform', amountMinor: 25000, count: 2 },
      { key: 'data', amountMinor: 5000, count: 1 }
    ]);

    const invalidGroup = await agent.get('/api/costs/analytics?groupBy=$where');
    expect(invalidGroup.status).toBe(400);

    const costsRes = await agent.get('/api/costs?provider=gcp&sortBy=amountMinor&sortDir=asc');
    expect(costsRes.status).toBe(200);
    expect(costsRes.body.items).toHaveLength(1);
    expect(costsRes.body.items[0].service).toBe('BigQuery');
  });

  it('creates budgets, triggers threshold & forecast alerts, deduplicates, and re-evaluates on import deletion', async () => {
    const agent = await registerAdmin();
    const currMonth = getMonthKey(new Date());

    // Create a $100 budget for platform team
    const budgetRes = await agent.post('/api/budgets').send({
      name: 'Platform Monthly',
      scope: { dimension: 'team', value: 'platform' },
      limitMinor: 10000,
      thresholds: [50, 80, 100]
    });
    expect(budgetRes.status).toBe(201);
    const budgetId = budgetRes.body.budget.id;

    // Import $85 across 3 days for platform -> crosses 50% and 80%, and forecasts > $100
    const csv = [
      'Date,Provider,Service,Cost,Team',
      `${currMonth}-01,aws,AmazonEC2,30.00,platform`,
      `${currMonth}-02,aws,AmazonEC2,30.00,platform`,
      `${currMonth}-03,aws,AmazonEC2,25.00,platform`
    ].join('\n');

    const importRes = await agent
      .post('/api/imports')
      .field(
        'mapping',
        JSON.stringify({
          date: 'Date',
          provider: 'Provider',
          service: 'Service',
          cost: 'Cost',
          team: 'Team'
        })
      )
      .attach('file', Buffer.from(csv, 'utf8'), 'budget-spend.csv');

    expect(importRes.status).toBe(201);
    const importId = importRes.body.importJob._id;

    const budgetsList = await agent.get('/api/budgets');
    expect(budgetsList.status).toBe(200);
    expect(budgetsList.body.budgets[0].actualMinor).toBe(8500);
    expect(budgetsList.body.budgets[0].utilizationPct).toBe(85);
    expect(budgetsList.body.budgets[0].crossedThresholds).toEqual([50, 80]);

    const alertsRes = await agent.get('/api/alerts');
    expect(alertsRes.status).toBe(200);
    const types = alertsRes.body.items.map((a) => a.type);
    expect(types).toContain('budget_threshold');
    expect(types).toContain('budget_forecast');

    // Manual re-evaluation should not create duplicate alerts
    const countBefore = await Alert.countDocuments();
    await agent.post('/api/alerts/evaluate');
    expect(await Alert.countDocuments()).toBe(countBefore);

    // Acknowledge and resolve an alert
    const firstAlertId = alertsRes.body.items[0]._id;
    const ackRes = await agent.post(`/api/alerts/${firstAlertId}/acknowledge`);
    expect(ackRes.status).toBe(200);
    expect(ackRes.body.alert.status).toBe('acknowledged');

    const resolveRes = await agent.post(`/api/alerts/${firstAlertId}/resolve`);
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.alert.status).toBe('resolved');

    // Deleting the import re-evaluates and auto-resolves open budget threshold alerts
    const delImport = await agent.delete(`/api/imports/${importId}`);
    expect(delImport.status).toBe(200);

    const openBudgetAlerts = await Alert.countDocuments({
      budgetId,
      type: 'budget_threshold',
      status: 'open'
    });
    expect(openBudgetAlerts).toBe(0);
  });

  it('detects daily spending anomalies and isolates alerts across workspaces', async () => {
    const admin1 = await registerAdmin('a1@anom.io', 'Anom 1');
    const admin2 = await registerAdmin('a2@anom.io', 'Anom 2');

    const rows = ['Date,Service,Cost'];
    for (let day = 1; day <= 7; day += 1) {
      rows.push(`2026-11-${String(day).padStart(2, '0')},AmazonEC2,100.00`);
    }
    rows.push('2026-11-08,AmazonSageMaker,450.00');

    await admin1
      .post('/api/imports')
      .field('mapping', JSON.stringify({ date: 'Date', service: 'Service', cost: 'Cost' }))
      .attach('file', Buffer.from(rows.join('\n'), 'utf8'), 'anomaly.csv');

    const alertsRes = await admin1.get('/api/alerts?type=anomaly');
    expect(alertsRes.status).toBe(200);
    expect(alertsRes.body.items).toHaveLength(1);
    expect(alertsRes.body.items[0].severity).toBe('critical');

    const alertId = alertsRes.body.items[0]._id;
    const crossAck = await admin2.post(`/api/alerts/${alertId}/acknowledge`);
    expect(crossAck.status).toBe(404);
  });
});
