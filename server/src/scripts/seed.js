import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { connectDb, disconnectDb } from '../config/db.js';
import { getMonthKey, getPreviousMonthKey } from '../domain/dateRanges.js';
import { Alert } from '../models/Alert.js';
import { Budget } from '../models/Budget.js';
import { CostRecord } from '../models/CostRecord.js';
import { ImportJob } from '../models/ImportJob.js';
import { User } from '../models/User.js';
import { Workspace } from '../models/Workspace.js';
import { evaluateWorkspaceAll } from '../services/alertEvaluator.js';
import { commitCsvImport } from '../services/import.js';

function buildSyntheticDemoCsv() {
  const now = new Date();
  const currMonth = getMonthKey(now);
  const prevMonth = getPreviousMonthKey(currMonth);
  const todayDay = Math.min(28, Math.max(8, now.getUTCDate()));

  const rows = [
    'Date,Provider,Service,Cost,Team,Project,Environment,Region,Account,Description'
  ];

  // Previous month synthetic baseline records
  for (let day = 1; day <= 20; day += 2) {
    const d = `${prevMonth}-${String(day).padStart(2, '0')}`;
    rows.push(`${d},aws,AmazonEC2,140.00,platform,core-api,prod,us-east-1,111122223333,Synthetic compute baseline`);
    rows.push(`${d},gcp,BigQuery,85.50,data,analytics-dw,prod,us-central1,proj-gcp-1,Synthetic analytics query usage`);
    rows.push(`${d},azure,Azure App Service,52.00,frontend,web-portal,staging,eastus,sub-001,Synthetic web hosting`);
  }

  // Current month synthetic records up to todayDay
  for (let day = 1; day <= todayDay; day += 1) {
    const d = `${currMonth}-${String(day).padStart(2, '0')}`;
    const ec2Cost = day === todayDay ? '540.00' : '155.00';
    rows.push(`${d},aws,AmazonEC2,${ec2Cost},platform,core-api,prod,us-east-1,111122223333,Synthetic compute usage`);
    if (day % 2 === 0) {
      rows.push(`${d},aws,AmazonRDS,92.25,data,orders-db,prod,us-east-1,111122223333,Synthetic managed Postgres`);
    }
    if (day % 3 === 0) {
      rows.push(`${d},gcp,Cloud Run,44.80,backend,webhooks,dev,us-central1,proj-gcp-1,Synthetic serverless workers`);
    }
    if (day % 5 === 0) {
      rows.push(`${d},aws,AmazonEC2,-25.00,platform,core-api,prod,us-east-1,111122223333,Synthetic Savings Plan credit`);
    }
  }

  return rows.join('\n');
}

export async function seedDemoWorkspace({ reset = false } = {}) {
  const demoEmail = 'admin@cloudledger.demo';
  await Promise.all(Object.values(mongoose.models).map((model) => model.createIndexes()));
  const existingAdmin = await User.findOne({ email: demoEmail });

  if (existingAdmin && !reset) {
    return {
      skipped: true,
      message: 'Demo workspace already exists. Pass --reset to recreate it.'
    };
  }

  if (existingAdmin && reset) {
    const wsId = existingAdmin.workspaceId;
    await Promise.all([
      Alert.deleteMany({ workspaceId: wsId }),
      Budget.deleteMany({ workspaceId: wsId }),
      CostRecord.deleteMany({ workspaceId: wsId }),
      ImportJob.deleteMany({ workspaceId: wsId }),
      User.deleteMany({ workspaceId: wsId }),
      Workspace.deleteOne({ _id: wsId })
    ]);
  }

  const workspace = await Workspace.create({
    name: 'Acme FinOps (Synthetic Demo)',
    currency: 'USD',
    requiredTagKeys: ['team', 'project']
  });

  const passwordHash = await bcrypt.hash('DemoPassword123!', 10);
  const [adminUser] = await User.create([
    {
      workspaceId: workspace._id,
      name: 'Alex Morgan (Admin)',
      email: 'admin@cloudledger.demo',
      passwordHash,
      role: 'admin'
    },
    {
      workspaceId: workspace._id,
      name: 'Sam Patel (Analyst)',
      email: 'analyst@cloudledger.demo',
      passwordHash,
      role: 'analyst'
    },
    {
      workspaceId: workspace._id,
      name: 'Jordan Lee (Viewer)',
      email: 'viewer@cloudledger.demo',
      passwordHash,
      role: 'viewer'
    }
  ]);

  await Budget.create([
    {
      workspaceId: workspace._id,
      name: 'Workspace Monthly Cloud Cap',
      scope: { dimension: 'all' },
      period: 'monthly',
      limitMinor: 350000,
      thresholds: [50, 80, 100],
      enabled: true,
      createdBy: adminUser._id
    },
    {
      workspaceId: workspace._id,
      name: 'Platform Team Compute Budget',
      scope: { dimension: 'team', value: 'platform' },
      period: 'monthly',
      limitMinor: 150000,
      thresholds: [50, 80, 100],
      enabled: true,
      createdBy: adminUser._id
    },
    {
      workspaceId: workspace._id,
      name: 'AWS Provider Monthly Budget',
      scope: { dimension: 'provider', value: 'aws' },
      period: 'monthly',
      limitMinor: 250000,
      thresholds: [50, 80, 100],
      enabled: true,
      createdBy: adminUser._id
    }
  ]);

  const csvContent = buildSyntheticDemoCsv();
  const buffer = Buffer.from(csvContent, 'utf8');

  const importJob = await commitCsvImport({
    workspaceId: workspace._id.toString(),
    workspaceCurrency: workspace.currency,
    userId: adminUser._id.toString(),
    file: {
      originalname: 'synthetic-demo-billing.csv',
      size: buffer.length,
      buffer
    },
    mappingJson: JSON.stringify({
      date: 'Date',
      provider: 'Provider',
      service: 'Service',
      cost: 'Cost',
      team: 'Team',
      project: 'Project',
      environment: 'Environment',
      region: 'Region',
      account: 'Account',
      description: 'Description'
    }),
    defaultProvider: 'other',
    dateFormat: 'auto'
  });

  const evaluation = await evaluateWorkspaceAll(workspace._id.toString());

  return {
    skipped: false,
    workspaceId: workspace._id.toString(),
    insertedRows: importJob.insertedRows,
    evaluation,
    credentials: {
      admin: 'admin@cloudledger.demo / DemoPassword123!',
      analyst: 'analyst@cloudledger.demo / DemoPassword123!',
      viewer: 'viewer@cloudledger.demo / DemoPassword123!'
    }
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const reset = process.argv.includes('--reset');
  connectDb()
    .then(() => seedDemoWorkspace({ reset }))
    .then((summary) => {
      console.log('Seed summary:', JSON.stringify(summary, null, 2));
      return disconnectDb();
    })
    .catch(async (err) => {
      console.error('Seed failed:', err.message);
      await disconnectDb();
      process.exit(1);
    });
}
