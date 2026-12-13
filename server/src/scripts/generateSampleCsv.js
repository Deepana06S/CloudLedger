import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sampleDir = path.resolve(__dirname, '../../../sample-data');

function writeCsv(filename, rows) {
  const filePath = path.join(sampleDir, filename);
  fs.writeFileSync(filePath, `${rows.join('\n')}\n`, 'utf8');
  return filePath;
}

export function generateAllSampleCsvs() {
  fs.mkdirSync(sampleDir, { recursive: true });

  // 1. Generic cloud billing CSV
  writeCsv('generic-cloud-billing.csv', [
    'Date,Provider,Service,Cost,Team,Project,Environment,Region,Account,Tags',
    '2026-12-01,aws,AmazonEC2,145.50,platform,core-api,prod,us-east-1,111122223333,cost_center=eng-101;tier=compute',
    '2026-12-01,aws,AmazonRDS,88.25,data,analytics-dw,prod,us-east-1,111122223333,cost_center=data-202',
    '2026-12-02,azure,Azure Kubernetes Service,112.00,platform,core-api,staging,eastus,sub-001,cost_center=eng-101',
    '2026-12-03,gcp,BigQuery,64.80,data,ml-pipeline,prod,us-central1,proj-gcp-1,cost_center=data-202',
    '2026-12-04,aws,AmazonS3,29.40,backend,media-store,dev,us-west-2,111122223333,cost_center=eng-105'
  ]);

  // 2. AWS-style Cost & Usage Report (CUR) CSV
  writeCsv('aws-cur-style.csv', [
    'lineItem/UsageStartDate,lineItem/ProductCode,lineItem/UnblendedCost,lineItem/UsageAccountId,product/region,lineItem/ResourceId,lineItem/LineItemDescription,lineItem/UsageAmount,pricing/unit,resourceTags/user:team,resourceTags/user:project,resourceTags/user:environment,resourceTags/user:owner',
    '2026-12-01T00:00:00Z,AmazonEC2,210.75,111122223333,us-east-1,i-0abc123def,m6i.large Linux On-Demand,72,Hrs,platform,checkout,prod,alice',
    '2026-12-02T00:00:00Z,AmazonS3,42.10,111122223333,us-east-1,arn:aws:s3:::ledger-logs,Standard storage GB-Month,1800,GB-Mo,platform,observability,prod,alice',
    '2026-12-03T00:00:00Z,AWSLambda,18.45,111122223333,us-west-2,fn:invoice-worker,Lambda GB-Seconds,95000,Seconds,backend,billing-engine,staging,bob',
    '2026-12-04T00:00:00Z,AmazonRDS,135.00,111122223333,us-east-1,db:orders-primary,db.r6g.large Single-AZ,24,Hrs,data,orders-db,prod,carol'
  ]);

  // 3. CSV with missing required values
  writeCsv('missing-values.csv', [
    'Date,Provider,Service,Cost,Team,Project,Environment',
    '2026-12-05,aws,AmazonEC2,55.00,platform,core-api,prod',
    ',aws,AmazonS3,12.00,platform,core-api,prod',
    '2026-12-06,aws,,30.00,platform,core-api,prod',
    '2026-12-07,gcp,Cloud Run,,backend,webhooks,dev'
  ]);

  // 4. CSV with legitimately repeated rows (for occurrence-index deduplication testing)
  writeCsv('duplicate-rows.csv', [
    'Date,Provider,Service,Cost,Team,Project,Environment',
    '2026-12-08,aws,AWSLambda,15.00,backend,worker,prod',
    '2026-12-08,aws,AWSLambda,15.00,backend,worker,prod',
    '2026-12-08,aws,AmazonS3,22.50,data,lake,prod'
  ]);

  // 5. CSV with invalid dates & European decimal commas
  writeCsv('invalid-dates-and-costs.csv', [
    'Date,Provider,Service,Cost,Team,Project,Environment',
    '2026-12-09,aws,AmazonEC2,75.00,platform,core-api,prod',
    '2026-02-30,aws,AmazonS3,19.00,platform,core-api,prod',
    'not-a-date,gcp,Compute Engine,45.00,data,etl,dev',
    '2026-12-10,azure,Azure SQL,"12,34",data,reporting,prod'
  ]);

  // 6. CSV with negative credit entries (both -12.30 and (12.30) formats)
  writeCsv('negative-credits.csv', [
    'Date,Provider,Service,Cost,Team,Project,Environment,Description',
    '2026-12-10,aws,AmazonEC2,180.00,platform,core-api,prod,On-demand compute',
    '2026-12-10,aws,AmazonEC2,-35.50,platform,core-api,prod,Savings Plan credit',
    '2026-12-11,gcp,Cloud Storage,"(14.25)",data,backups,prod,Promotional credit adjustment'
  ]);

  // 7. Multi-team & multi-project synthetic billing dataset (for rich dashboard/analytics demos)
  writeCsv('multi-team-projects.csv', [
    'Date,Provider,Service,Cost,Team,Project,Environment,Region',
    '2026-11-18,aws,AmazonEC2,240.00,platform,core-api,prod,us-east-1',
    '2026-11-22,aws,AmazonRDS,190.00,data,analytics-dw,prod,us-east-1',
    '2026-11-25,gcp,BigQuery,145.00,data,ml-pipeline,staging,us-central1',
    '2026-11-28,azure,Azure App Service,95.00,frontend,web-portal,prod,eastus',
    '2026-12-01,aws,AmazonEC2,260.00,platform,core-api,prod,us-east-1',
    '2026-12-02,aws,AmazonEKS,175.00,platform,service-mesh,prod,us-east-1',
    '2026-12-03,gcp,BigQuery,210.00,data,analytics-dw,prod,us-central1',
    '2026-12-04,azure,Azure Cosmos DB,130.00,backend,orders-api,staging,westeurope',
    '2026-12-05,aws,AmazonS3,48.50,security,audit-archive,prod,us-east-1',
    '2026-12-06,gcp,Cloud Run,62.40,frontend,web-portal,dev,us-central1',
    '2026-12-07,aws,AmazonEC2,255.00,platform,core-api,prod,us-east-1',
    '2026-12-08,aws,AmazonSageMaker,820.00,data,ml-pipeline,prod,us-west-2'
  ]);

  return sampleDir;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = generateAllSampleCsvs();
  console.log(`Generated synthetic sample CSV files in: ${dir}`);
}
