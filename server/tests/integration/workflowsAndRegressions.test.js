import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { getMonthKey } from '../../src/domain/dateRanges.js';
import { Alert } from '../../src/models/Alert.js';
import { clearMemoryMongo, startMemoryMongo, stopMemoryMongo } from '../helpers/db.js';

describe('Workflows & Regression Tests (BUG-01, Budget Editing, Cost Pagination)', () => {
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

  async function registerAdmin(email = 'qa@acme.io', workspaceName = 'QA Corp') {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
      name: 'QA Admin',
      email,
      password: 'Password123!',
      workspaceName,
      currency: 'USD'
    });
    return agent;
  }

  async function importCsvRows(agent, rows, filename = 'rows.csv') {
    const mapping = JSON.stringify({
      date: 'Date',
      provider: 'Provider',
      service: 'Service',
      cost: 'Cost',
      team: 'Team',
      project: 'Project',
      environment: 'Environment'
    });

    return agent
      .post('/api/imports')
      .field('mapping', mapping)
      .field('defaultProvider', 'aws')
      .attach('file', Buffer.from(rows.join('\n'), 'utf8'), filename);
  }

  it('BUG-01 regression: disabling a budget resolves active alerts idempotently, blocks new alerts, and re-enabling restores monitoring', async () => {
    const admin1 = await registerAdmin('admin1@bug01.io', 'Bug01 WS1');
    const admin2 = await registerAdmin('admin2@bug01.io', 'Bug01 WS2');
    const currMonth = getMonthKey(new Date());

    // Create $100 budget for platform team
    const budgetRes = await admin1.post('/api/budgets').send({
      name: 'Platform Guardrail',
      scope: { dimension: 'team', value: 'platform' },
      limitMinor: 10000,
      thresholds: [50, 80, 100],
      enabled: true
    });
    expect(budgetRes.status).toBe(201);
    const budgetId = budgetRes.body.budget.id;

    // Import $60 -> crosses 50% (open threshold alert + forecast alert if >= 3 samples)
    const imp1 = await importCsvRows(admin1, [
      'Date,Provider,Service,Cost,Team,Project,Environment',
      `${currMonth}-01,aws,AmazonEC2,20.00,platform,core,prod`,
      `${currMonth}-02,aws,AmazonEC2,20.00,platform,core,prod`,
      `${currMonth}-03,aws,AmazonEC2,20.00,platform,core,prod`
    ]);
    expect(imp1.status).toBe(201);

    const initialAlerts = await Alert.find({ budgetId }).lean();
    expect(initialAlerts.length).toBeGreaterThanOrEqual(1);
    expect(initialAlerts.some((a) => a.type === 'budget_threshold' && a.status === 'open')).toBe(
      true
    );

    // Acknowledge the 50% threshold alert to verify both open and acknowledged alerts resolve on disable
    const thresholdAlert = initialAlerts.find((a) => a.type === 'budget_threshold');
    await admin1.post(`/api/alerts/${thresholdAlert._id}/acknowledge`);

    // Foreign workspace cannot disable admin1's budget
    const crossDisable = await admin2
      .patch(`/api/budgets/${budgetId}`)
      .send({ enabled: false });
    expect(crossDisable.status).toBe(404);

    // Disable budget -> all open/acknowledged budget alerts must resolve while preserving history
    const disableRes1 = await admin1
      .patch(`/api/budgets/${budgetId}`)
      .send({ enabled: false });
    expect(disableRes1.status).toBe(200);
    expect(disableRes1.body.budget.enabled).toBe(false);

    const activeAfterDisable = await Alert.countDocuments({
      budgetId,
      status: { $in: ['open', 'acknowledged'] }
    });
    expect(activeAfterDisable).toBe(0);

    const preservedHistory = await Alert.find({ budgetId }).lean();
    expect(preservedHistory.length).toBe(initialAlerts.length);
    expect(preservedHistory.every((a) => a.status === 'resolved')).toBe(true);
    const firstResolvedAt = preservedHistory[0].resolvedAt?.toISOString();

    // Repeated disable must be idempotent
    const disableRes2 = await admin1
      .patch(`/api/budgets/${budgetId}`)
      .send({ enabled: false });
    expect(disableRes2.status).toBe(200);
    const afterRepeat = await Alert.find({ budgetId }).lean();
    expect(afterRepeat.every((a) => a.status === 'resolved')).toBe(true);
    expect(afterRepeat[0].resolvedAt?.toISOString()).toBe(firstResolvedAt);

    // Importing additional spend crossing 80% while disabled must NOT generate new budget alerts
    const imp2 = await importCsvRows(
      admin1,
      [
        'Date,Provider,Service,Cost,Team,Project,Environment',
        `${currMonth}-04,aws,AmazonEC2,30.00,platform,core,prod`
      ],
      'more-spend.csv'
    );
    expect(imp2.status).toBe(201);
    await admin1.post('/api/alerts/evaluate');

    const activeWhileDisabled = await Alert.countDocuments({
      budgetId,
      status: { $in: ['open', 'acknowledged'] }
    });
    expect(activeWhileDisabled).toBe(0);

    // Re-enable budget -> monitoring is restored and 50% + 80% alerts become active
    const enableRes = await admin1
      .patch(`/api/budgets/${budgetId}`)
      .send({ enabled: true });
    expect(enableRes.status).toBe(200);
    expect(enableRes.body.budget.enabled).toBe(true);

    const activeAfterReEnable = await Alert.find({
      budgetId,
      type: 'budget_threshold',
      status: 'open'
    }).lean();
    expect(activeAfterReEnable.length).toBe(2);
  });

  it('supports budget editing across name, scope, limit, and thresholds with re-evaluation', async () => {
    const admin = await registerAdmin();
    const currMonth = getMonthKey(new Date());

    await importCsvRows(admin, [
      'Date,Provider,Service,Cost,Team,Project,Environment',
      `${currMonth}-01,aws,AmazonEC2,90.00,platform,core,prod`,
      `${currMonth}-02,gcp,BigQuery,20.00,data,warehouse,prod`
    ]);

    const created = await admin.post('/api/budgets').send({
      name: 'Initial EC2 Cap',
      scope: { dimension: 'service', value: 'AmazonEC2' },
      limitMinor: 10000,
      thresholds: [50, 80, 100]
    });
    expect(created.status).toBe(201);
    expect(created.body.budget.utilizationPct).toBe(90);
    const budgetId = created.body.budget.id;

    // Raise limit to $500 and change scope to team=platform -> utilization drops to 18%, alerts auto-resolve
    const edited = await admin.patch(`/api/budgets/${budgetId}`).send({
      name: 'Expanded Platform Cap',
      scope: { dimension: 'team', value: 'platform' },
      limitMinor: 50000,
      thresholds: [60, 90]
    });
    expect(edited.status).toBe(200);
    expect(edited.body.budget.name).toBe('Expanded Platform Cap');
    expect(edited.body.budget.scope).toEqual({ dimension: 'team', value: 'platform' });
    expect(edited.body.budget.limitMinor).toBe(50000);
    expect(edited.body.budget.utilizationPct).toBe(18);
    expect(edited.body.budget.crossedThresholds).toEqual([]);

    const openAlerts = await Alert.countDocuments({ budgetId, status: 'open' });
    expect(openAlerts).toBe(0);

    // Invalid edit rejected cleanly with 400
    const badEdit = await admin.patch(`/api/budgets/${budgetId}`).send({ limitMinor: -50 });
    expect(badEdit.status).toBe(400);
  });

  it('supports multi-page cost record listing, filtering, search escaping, sorting, and invalid query rejection', async () => {
    const admin = await registerAdmin();
    const rows = ['Date,Provider,Service,Cost,Team,Project,Environment'];
    for (let i = 1; i <= 25; i += 1) {
      const day = String(i).padStart(2, '0');
      const provider = i % 2 === 0 ? 'aws' : 'gcp';
      const service = i % 2 === 0 ? 'AmazonEC2' : 'BigQuery(v2)';
      const team = i <= 15 ? 'platform' : 'data';
      rows.push(`2026-11-${day},${provider},${service},${i}.00,${team},proj-a,prod`);
    }

    const imp = await importCsvRows(admin, rows, 'thirty.csv');
    expect(imp.status).toBe(201);
    expect(imp.body.importJob.insertedRows).toBe(25);

    const page1 = await admin.get('/api/costs?page=1&limit=10&sortBy=amountMinor&sortDir=asc');
    const page2 = await admin.get('/api/costs?page=2&limit=10&sortBy=amountMinor&sortDir=asc');
    const page3 = await admin.get('/api/costs?page=3&limit=10&sortBy=amountMinor&sortDir=asc');

    expect(page1.status).toBe(200);
    expect(page1.body.pagination).toEqual({ page: 1, limit: 10, total: 25, totalPages: 3 });
    expect(page1.body.items).toHaveLength(10);
    expect(page2.body.items).toHaveLength(10);
    expect(page3.body.items).toHaveLength(5);
    expect(page1.body.items[0].amountMinor).toBe(100);
    expect(page3.body.items[4].amountMinor).toBe(2500);

    // Verify search safely handles regex metacharacters like '('
    const searchRes = await admin.get('/api/costs?search=BigQuery(v2)&team=data');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.items.length).toBeGreaterThan(0);
    expect(searchRes.body.items.every((r) => r.service === 'BigQuery(v2)' && r.team === 'data')).toBe(
      true
    );

    // Verify invalid query params return 400
    const badSort = await admin.get('/api/costs?sortBy=nonExistentField');
    expect(badSort.status).toBe(400);
    const badDate = await admin.get('/api/costs?from=not-a-date');
    expect(badDate.status).toBe(400);
  });

  it('rejects unsafe prototype-pollution CSV header keys', async () => {
    const admin = await registerAdmin();
    const evilCsv = '__proto__,Service,Cost\n2026-12-01,AmazonEC2,10.00';

    const preview = await admin
      .post('/api/imports/preview')
      .attach('file', Buffer.from(evilCsv, 'utf8'), 'evil.csv');

    expect(preview.status).toBe(400);
    expect(preview.body.error.message).toMatch(/Unsafe CSV header/);
  });
});
