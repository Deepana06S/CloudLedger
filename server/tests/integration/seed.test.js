import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { Alert } from '../../src/models/Alert.js';
import { Budget } from '../../src/models/Budget.js';
import { CostRecord } from '../../src/models/CostRecord.js';
import { User } from '../../src/models/User.js';
import { seedDemoWorkspace } from '../../src/scripts/seed.js';
import { clearMemoryMongo, startMemoryMongo, stopMemoryMongo } from '../helpers/db.js';

describe('Demo Seed Script', () => {
  beforeAll(async () => {
    await startMemoryMongo();
  });

  beforeEach(async () => {
    await clearMemoryMongo();
  });

  afterAll(async () => {
    await stopMemoryMongo();
  });

  it('seeds synthetic demo workspace, roles, records, budgets, and alerts idempotently', async () => {
    const first = await seedDemoWorkspace();
    expect(first.skipped).toBe(false);
    expect(first.insertedRows).toBeGreaterThan(10);

    expect(await User.countDocuments()).toBe(3);
    expect(await Budget.countDocuments()).toBe(3);
    expect(await CostRecord.countDocuments()).toBe(first.insertedRows);
    expect(await Alert.countDocuments()).toBeGreaterThan(0);

    const second = await seedDemoWorkspace();
    expect(second.skipped).toBe(true);
  });
});
