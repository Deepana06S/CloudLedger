import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { CostRecord } from '../../src/models/CostRecord.js';
import { ImportJob } from '../../src/models/ImportJob.js';
import { clearMemoryMongo, startMemoryMongo, stopMemoryMongo } from '../helpers/db.js';

describe('CSV Import Pipeline', () => {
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

  async function setupAdmin(email = 'admin@import.io', workspaceName = 'Import Co') {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
      name: 'Admin User',
      email,
      password: 'Password123!',
      workspaceName,
      currency: 'USD'
    });
    return agent;
  }

  it('previews CSV without writing to MongoDB and suggests AWS CUR mappings', async () => {
    const agent = await setupAdmin();
    const awsCsv = [
      'lineItem/UsageStartDate,lineItem/ProductCode,lineItem/UnblendedCost,lineItem/UsageAccountId,product/region,resourceTags/user:team,resourceTags/user:owner',
      '2026-12-01T00:00:00Z,AmazonEC2,120.50,111122223333,us-east-1,platform,alice'
    ].join('\n');

    const res = await agent
      .post('/api/imports/preview')
      .attach('file', Buffer.from(awsCsv, 'utf8'), 'aws-cur.csv');

    expect(res.status).toBe(200);
    expect(res.body.delimiter).toBe(',');
    expect(res.body.sampleRows).toHaveLength(1);
    expect(res.body.suggestedMapping).toEqual({
      date: 'lineItem/UsageStartDate',
      service: 'lineItem/ProductCode',
      cost: 'lineItem/UnblendedCost',
      account: 'lineItem/UsageAccountId',
      region: 'product/region',
      team: 'resourceTags/user:team',
      tagColumns: ['resourceTags/user:owner']
    });

    expect(await ImportJob.countDocuments()).toBe(0);
    expect(await CostRecord.countDocuments()).toBe(0);
  });

  it('preserves legitimately repeated rows inside a CSV and is idempotent on re-import', async () => {
    const agent = await setupAdmin();
    const csv = [
      'Date,Provider,Service,Cost,Team',
      '2026-12-08,aws,AWSLambda,15.00,backend',
      '2026-12-08,aws,AWSLambda,15.00,backend',
      '2026-12-08,aws,AmazonS3,(5.25),data'
    ].join('\n');

    const mapping = JSON.stringify({
      date: 'Date',
      provider: 'Provider',
      service: 'Service',
      cost: 'Cost',
      team: 'Team'
    });

    const first = await agent
      .post('/api/imports')
      .field('mapping', mapping)
      .field('defaultProvider', 'aws')
      .attach('file', Buffer.from(csv, 'utf8'), 'repeated.csv');

    expect(first.status).toBe(201);
    expect(first.body.importJob.status).toBe('completed');
    expect(first.body.importJob.totalRows).toBe(3);
    expect(first.body.importJob.insertedRows).toBe(3);
    expect(first.body.importJob.duplicateRows).toBe(0);

    const records = await CostRecord.find({}).lean();
    expect(records).toHaveLength(3);
    expect(records.some((r) => r.amountMinor === -525)).toBe(true);

    // Re-importing the exact same file inserts 0 rows
    const second = await agent
      .post('/api/imports')
      .field('mapping', mapping)
      .field('defaultProvider', 'aws')
      .attach('file', Buffer.from(csv, 'utf8'), 'repeated.csv');

    expect(second.status).toBe(201);
    expect(second.body.importJob.insertedRows).toBe(0);
    expect(second.body.importJob.duplicateRows).toBe(3);
    expect(await CostRecord.countDocuments()).toBe(3);
  });

  it('rejects invalid rows with clear reasons and caps rejectedSample at 100', async () => {
    const agent = await setupAdmin();
    const lines = ['Date,Service,Cost'];
    lines.push('2026-12-01,AmazonEC2,10.00');
    for (let i = 0; i < 105; i += 1) {
      lines.push(`2026-02-30,AmazonS3,${i}.00`);
    }
    const csv = lines.join('\n');

    const res = await agent
      .post('/api/imports')
      .field('mapping', JSON.stringify({ date: 'Date', service: 'Service', cost: 'Cost' }))
      .attach('file', Buffer.from(csv, 'utf8'), 'many-errors.csv');

    expect(res.status).toBe(201);
    expect(res.body.importJob.status).toBe('completed_with_errors');
    expect(res.body.importJob.insertedRows).toBe(1);
    expect(res.body.importJob.rejectedRows).toBe(105);
    expect(res.body.importJob.rejectedSample).toHaveLength(100);
    expect(res.body.importJob.rejectedSample[0].reason).toMatch(/Invalid date/);
  });

  it('supports import history, workspace isolation, and admin-only import deletion', async () => {
    const admin1 = await setupAdmin('a1@ws1.io', 'WS1');
    const admin2 = await setupAdmin('a2@ws2.io', 'WS2');

    await admin1.post('/api/workspace/members').send({
      name: 'Analyst One',
      email: 'analyst@ws1.io',
      password: 'Password123!',
      role: 'analyst'
    });
    const analyst1 = request.agent(app);
    await analyst1.post('/api/auth/login').send({
      email: 'analyst@ws1.io',
      password: 'Password123!'
    });

    const csv = 'Date,Service,Cost\n2026-12-01,AmazonEC2,50.00';
    const importRes = await analyst1
      .post('/api/imports')
      .field('mapping', JSON.stringify({ date: 'Date', service: 'Service', cost: 'Cost' }))
      .attach('file', Buffer.from(csv, 'utf8'), 'valid.csv');

    expect(importRes.status).toBe(201);
    const importId = importRes.body.importJob._id;

    // Cross-workspace isolation
    const crossGet = await admin2.get(`/api/imports/${importId}`);
    expect(crossGet.status).toBe(404);

    // Analyst cannot delete imports
    const analystDel = await analyst1.delete(`/api/imports/${importId}`);
    expect(analystDel.status).toBe(403);

    // Admin deletes import and its CostRecords
    const adminDel = await admin1.delete(`/api/imports/${importId}`);
    expect(adminDel.status).toBe(200);
    expect(adminDel.body.deletedCostRecords).toBe(1);
    expect(await CostRecord.countDocuments()).toBe(0);
  });
});
