import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { CostRecord } from '../../src/models/CostRecord.js';
import { clearMemoryMongo, startMemoryMongo, stopMemoryMongo } from '../helpers/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sampleDir = path.resolve(__dirname, '../../../sample-data');

describe('All 7 Sample CSV Datasets End-to-End', () => {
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

  async function registerAdmin() {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
      name: 'CSV QA Admin',
      email: 'csvqa@acme.io',
      password: 'Password123!',
      workspaceName: 'CSV QA Org',
      currency: 'USD'
    });
    return agent;
  }

  async function previewAndCommit(agent, filename, defaultProvider = 'other') {
    const buffer = fs.readFileSync(path.join(sampleDir, filename));
    const preview = await agent.post('/api/imports/preview').attach('file', buffer, filename);
    expect(preview.status).toBe(200);

    const commit = await agent
      .post('/api/imports')
      .field('mapping', JSON.stringify(preview.body.suggestedMapping))
      .field('defaultProvider', defaultProvider)
      .field('dateFormat', 'auto')
      .attach('file', buffer, filename);

    return { preview: preview.body, commit };
  }

  it('imports generic-cloud-billing.csv cleanly and skips duplicates on re-import', async () => {
    const agent = await registerAdmin();
    const { commit } = await previewAndCommit(agent, 'generic-cloud-billing.csv');

    expect(commit.status).toBe(201);
    expect(commit.body.importJob.status).toBe('completed');
    expect(commit.body.importJob.insertedRows).toBe(5);
    expect(commit.body.importJob.rejectedRows).toBe(0);

    const { commit: reimport } = await previewAndCommit(agent, 'generic-cloud-billing.csv');
    expect(reimport.body.importJob.insertedRows).toBe(0);
    expect(reimport.body.importJob.duplicateRows).toBe(5);
  });

  it('imports aws-cur-style.csv with AWS header suggestions and extra resourceTags', async () => {
    const agent = await registerAdmin();
    const { preview, commit } = await previewAndCommit(agent, 'aws-cur-style.csv', 'aws');

    expect(preview.suggestedMapping.tagColumns).toContain('resourceTags/user:owner');
    expect(commit.status).toBe(201);
    expect(commit.body.importJob.status).toBe('completed');
    expect(commit.body.importJob.insertedRows).toBe(4);

    const records = await CostRecord.find({}).lean();
    expect(records.every((r) => r.provider === 'aws')).toBe(true);
    expect(records.some((r) => r.tags?.owner === 'alice')).toBe(true);
  });

  it('rejects missing required values in missing-values.csv with accurate reasons', async () => {
    const agent = await registerAdmin();
    const { commit } = await previewAndCommit(agent, 'missing-values.csv');

    expect(commit.status).toBe(201);
    expect(commit.body.importJob.status).toBe('completed_with_errors');
    expect(commit.body.importJob.insertedRows).toBe(1);
    expect(commit.body.importJob.rejectedRows).toBe(3);

    const reasons = commit.body.importJob.rejectedSample.map((s) => s.reason);
    expect(reasons.some((r) => /Missing date/.test(r))).toBe(true);
    expect(reasons.some((r) => /Missing service/.test(r))).toBe(true);
    expect(reasons.some((r) => /Missing cost/.test(r))).toBe(true);
  });

  it('preserves legitimately repeated rows in duplicate-rows.csv and is idempotent on re-import', async () => {
    const agent = await registerAdmin();
    const { commit } = await previewAndCommit(agent, 'duplicate-rows.csv');

    expect(commit.status).toBe(201);
    expect(commit.body.importJob.insertedRows).toBe(3);

    const { commit: reimport } = await previewAndCommit(agent, 'duplicate-rows.csv');
    expect(reimport.body.importJob.insertedRows).toBe(0);
    expect(reimport.body.importJob.duplicateRows).toBe(3);
  });

  it('rejects invalid calendar dates and European decimal commas in invalid-dates-and-costs.csv', async () => {
    const agent = await registerAdmin();
    const { commit } = await previewAndCommit(agent, 'invalid-dates-and-costs.csv');

    expect(commit.status).toBe(201);
    expect(commit.body.importJob.status).toBe('completed_with_errors');
    expect(commit.body.importJob.insertedRows).toBe(1);
    expect(commit.body.importJob.rejectedRows).toBe(3);

    const reasons = commit.body.importJob.rejectedSample.map((s) => s.reason);
    expect(reasons.filter((r) => /Invalid date/.test(r)).length).toBe(2);
    expect(reasons.some((r) => /European decimal comma/.test(r))).toBe(true);
  });

  it('imports negative-credits.csv using exact integer minor units for credits', async () => {
    const agent = await registerAdmin();
    const { commit } = await previewAndCommit(agent, 'negative-credits.csv');

    expect(commit.status).toBe(201);
    expect(commit.body.importJob.insertedRows).toBe(3);

    const dash = await agent.get('/api/dashboard');
    expect(dash.status).toBe(200);
    // 180.00 - 35.50 - 14.25 = 130.25 => 13025 minor units
    expect(dash.body.summary.totalSpendMinor).toBe(13025);
  });

  it('imports multi-team-projects.csv and aggregates across all 5 dimensions', async () => {
    const agent = await registerAdmin();
    const { commit } = await previewAndCommit(agent, 'multi-team-projects.csv');

    expect(commit.status).toBe(201);
    expect(commit.body.importJob.insertedRows).toBe(12);

    for (const groupBy of ['provider', 'service', 'team', 'project', 'environment']) {
      const res = await agent.get(`/api/costs/analytics?groupBy=${groupBy}`);
      expect(res.status).toBe(200);
      expect(res.body.breakdown.length).toBeGreaterThan(1);
    }
  });
});
