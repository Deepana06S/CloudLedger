import { parse } from 'csv-parse';
import mongoose from 'mongoose';
import { Readable } from 'node:stream';
import {
  normalizeProvider,
  parseTagsFromRow,
  suggestMapping,
  validateMapping
} from '../domain/csvMapping.js';
import { listMonthKeysInRange, parseUsageDate } from '../domain/dateRanges.js';
import { createOccurrenceTracker } from '../domain/dedupe.js';
import { parseMoneyToMinor } from '../domain/money.js';
import { CostRecord } from '../models/CostRecord.js';
import { ImportJob } from '../models/ImportJob.js';
import { AppError } from '../utils/AppError.js';
import {
  evaluateAnomaliesForWorkspace,
  evaluateBudgetsForMonths
} from './alertEvaluator.js';

const BATCH_SIZE = 1000;
const MAX_REJECTED_SAMPLES = 100;
const FORBIDDEN_HEADER_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeHeaderColumns(cols) {
  return cols.map((c) => {
    const cleaned = String(c).trim();
    if (FORBIDDEN_HEADER_KEYS.has(cleaned.toLowerCase())) {
      throw new Error(`Unsafe CSV header name "${cleaned}" is not permitted`);
    }
    return cleaned;
  });
}

export function detectDelimiter(buffer) {
  const sample = buffer.subarray(0, 4096).toString('utf8').replace(/^\uFEFF/, '');
  const firstLine = sample.split(/\r?\n/).find((line) => line.trim().length > 0) || '';
  const candidates = [',', ';', '\t', '|'];
  const counts = new Map(candidates.map((c) => [c, 0]));

  let inQuotes = false;
  for (let i = 0; i < firstLine.length; i += 1) {
    const ch = firstLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes && counts.has(ch)) {
      counts.set(ch, counts.get(ch) + 1);
    }
  }

  let bestDelimiter = ',';
  let bestCount = 0;
  for (const [delim, count] of counts.entries()) {
    if (count > bestCount) {
      bestCount = count;
      bestDelimiter = delim;
    }
  }
  return bestDelimiter;
}

function cleanOptionalString(value, maxLen = 250) {
  if (value === undefined || value === null) return undefined;
  const trimmed = String(value).trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

function buildRowExcerpt(rawRow) {
  const snippet = Object.entries(rawRow)
    .slice(0, 5)
    .map(([k, v]) => `${k}=${String(v ?? '').slice(0, 30)}`)
    .join(' | ');
  return snippet.slice(0, 200);
}

function assertValidObjectId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(404, 'NOT_FOUND', 'Import job not found');
  }
}

export async function previewCsvFile(file) {
  if (!file || !file.buffer || file.buffer.length === 0) {
    throw new AppError(400, 'EMPTY_FILE', 'Uploaded CSV file is empty');
  }

  const delimiter = detectDelimiter(file.buffer);
  let headers = [];
  const sampleRows = [];

  const parser = Readable.from(file.buffer).pipe(
    parse({
      delimiter,
      bom: true,
      trim: true,
      skip_empty_lines: true,
      relax_column_count: true,
      to_line: 21,
      columns: (cols) => {
        const cleaned = sanitizeHeaderColumns(cols);
        headers = cleaned.filter(Boolean);
        return cleaned;
      }
    })
  );

  try {
    for await (const row of parser) {
      if (sampleRows.length < 20) {
        sampleRows.push(row);
      }
    }
  } catch (err) {
    throw new AppError(400, 'INVALID_CSV', `Unable to parse CSV preview: ${err.message}`);
  }

  if (headers.length === 0) {
    throw new AppError(400, 'INVALID_CSV', 'CSV file contains no readable header columns');
  }

  return {
    headers,
    sampleRows,
    delimiter,
    suggestedMapping: suggestMapping(headers)
  };
}

async function flushCostBatch(batch) {
  if (batch.length === 0) return { inserted: 0, duplicates: 0 };
  const result = await CostRecord.bulkWrite(batch, { ordered: false });
  const inserted = result.upsertedCount || 0;
  const duplicates = batch.length - inserted;
  return { inserted, duplicates };
}

export async function commitCsvImport({
  workspaceId,
  workspaceCurrency,
  userId,
  file,
  mappingJson,
  defaultProvider = 'other',
  dateFormat = 'auto'
}) {
  if (!file || !file.buffer || file.buffer.length === 0) {
    throw new AppError(400, 'EMPTY_FILE', 'Uploaded CSV file is empty');
  }

  let rawMapping;
  try {
    rawMapping = JSON.parse(mappingJson);
  } catch {
    throw new AppError(400, 'INVALID_MAPPING', 'Mapping must be valid JSON');
  }

  let mapping;
  try {
    mapping = validateMapping(rawMapping);
  } catch (err) {
    throw new AppError(400, 'INVALID_MAPPING', err.message);
  }

  const importJob = await ImportJob.create({
    workspaceId,
    uploadedBy: userId,
    filename: file.originalname || 'upload.csv',
    sizeBytes: file.size || file.buffer.length,
    status: 'processing',
    mapping,
    startedAt: new Date()
  });

  const delimiter = detectDelimiter(file.buffer);
  const nextDedupeHash = createOccurrenceTracker();

  let totalRows = 0;
  let insertedRows = 0;
  let duplicateRows = 0;
  let rejectedRows = 0;
  const rejectedSample = [];
  let minDate = null;
  let maxDate = null;
  let batch = [];
  let headerValidated = false;

  const parser = Readable.from(file.buffer).pipe(
    parse({
      delimiter,
      bom: true,
      trim: true,
      skip_empty_lines: true,
      relax_column_count: true,
      columns: (cols) => {
        const cleaned = sanitizeHeaderColumns(cols);
        validateMapping(mapping, cleaned);
        headerValidated = true;
        return cleaned;
      }
    })
  );

  try {
    for await (const row of parser) {
      totalRows += 1;

      try {
        const usageDate = parseUsageDate(row[mapping.date], dateFormat);
        const amountMinor = parseMoneyToMinor(row[mapping.cost], workspaceCurrency);

        const rawService = cleanOptionalString(row[mapping.service], 100);
        if (!rawService) {
          throw new Error('Missing service');
        }

        const provider = normalizeProvider(
          mapping.provider ? row[mapping.provider] : undefined,
          defaultProvider
        );

        const account = mapping.account ? cleanOptionalString(row[mapping.account], 120) : undefined;
        const region = mapping.region ? cleanOptionalString(row[mapping.region], 80) : undefined;
        const team = mapping.team ? cleanOptionalString(row[mapping.team], 100) : undefined;
        const project = mapping.project ? cleanOptionalString(row[mapping.project], 100) : undefined;
        const environment = mapping.environment
          ? cleanOptionalString(row[mapping.environment], 60)
          : undefined;
        const resourceId = mapping.resourceId
          ? cleanOptionalString(row[mapping.resourceId], 256)
          : undefined;
        const description = mapping.description
          ? cleanOptionalString(row[mapping.description], 500)
          : undefined;
        const usageUnit = mapping.usageUnit
          ? cleanOptionalString(row[mapping.usageUnit], 60)
          : undefined;

        let usageQuantity;
        if (mapping.usageQuantity && row[mapping.usageQuantity] !== undefined) {
          const qtyStr = String(row[mapping.usageQuantity]).trim();
          if (qtyStr !== '') {
            const parsedQty = Number(qtyStr.replace(/,/g, ''));
            if (!Number.isFinite(parsedQty)) {
              throw new Error('Invalid usageQuantity');
            }
            usageQuantity = parsedQty;
          }
        }

        const tags = parseTagsFromRow(row, mapping);

        const identityFields = {
          workspaceId,
          usageDate,
          provider,
          account,
          region,
          service: rawService,
          resourceId,
          description,
          team,
          project,
          environment,
          tags,
          amountMinor
        };

        const dedupeHash = nextDedupeHash(identityFields);

        const recordDoc = {
          workspaceId: new mongoose.Types.ObjectId(workspaceId),
          importId: importJob._id,
          usageDate,
          provider,
          service: rawService,
          account,
          region,
          team,
          project,
          environment,
          resourceId,
          description,
          tags,
          amountMinor,
          usageQuantity,
          usageUnit,
          dedupeHash
        };

        batch.push({
          updateOne: {
            filter: {
              workspaceId: recordDoc.workspaceId,
              dedupeHash
            },
            update: { $setOnInsert: recordDoc },
            upsert: true
          }
        });

        if (!minDate || usageDate < minDate) minDate = usageDate;
        if (!maxDate || usageDate > maxDate) maxDate = usageDate;

        if (batch.length >= BATCH_SIZE) {
          const stats = await flushCostBatch(batch);
          insertedRows += stats.inserted;
          duplicateRows += stats.duplicates;
          batch = [];
        }
      } catch (rowErr) {
        rejectedRows += 1;
        if (rejectedSample.length < MAX_REJECTED_SAMPLES) {
          rejectedSample.push({
            row: totalRows,
            reason: rowErr.message,
            excerpt: buildRowExcerpt(row)
          });
        }
      }
    }

    if (!headerValidated) {
      throw new Error('CSV file has no readable headers');
    }

    if (batch.length > 0) {
      const stats = await flushCostBatch(batch);
      insertedRows += stats.inserted;
      duplicateRows += stats.duplicates;
      batch = [];
    }
  } catch (err) {
    importJob.status = 'failed';
    importJob.errorMessage = err.message;
    importJob.finishedAt = new Date();
    await importJob.save();

    throw new AppError(400, 'IMPORT_FAILED', err.message, {
      importId: importJob._id.toString()
    });
  }

  importJob.status = rejectedRows > 0 ? 'completed_with_errors' : 'completed';
  importJob.totalRows = totalRows;
  importJob.insertedRows = insertedRows;
  importJob.duplicateRows = duplicateRows;
  importJob.rejectedRows = rejectedRows;
  importJob.rejectedSample = rejectedSample;
  importJob.dateRange = { from: minDate, to: maxDate };
  importJob.finishedAt = new Date();
  await importJob.save();

  if (insertedRows > 0 && minDate && maxDate) {
    const affectedMonths = listMonthKeysInRange(minDate, maxDate);
    await evaluateBudgetsForMonths(workspaceId, affectedMonths, maxDate);
    await evaluateAnomaliesForWorkspace(workspaceId, maxDate);
  }

  return importJob.toObject();
}

export async function listImportJobs(workspaceId, { page = 1, limit = 20, status } = {}) {
  const filter = { workspaceId };
  if (status) {
    filter.status = status;
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    ImportJob.find(filter)
      .populate('uploadedBy', 'name email')
      .sort({ startedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ImportJob.countDocuments(filter)
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  };
}

export async function getImportJobById(workspaceId, importId) {
  assertValidObjectId(importId);

  const job = await ImportJob.findOne({ _id: importId, workspaceId })
    .populate('uploadedBy', 'name email')
    .lean();

  if (!job) {
    throw new AppError(404, 'NOT_FOUND', 'Import job not found');
  }

  return job;
}

export async function deleteImportJob(workspaceId, importId) {
  assertValidObjectId(importId);

  const job = await ImportJob.findOne({ _id: importId, workspaceId });
  if (!job) {
    throw new AppError(404, 'NOT_FOUND', 'Import job not found');
  }

  const affectedMonths =
    job.dateRange?.from && job.dateRange?.to
      ? listMonthKeysInRange(job.dateRange.from, job.dateRange.to)
      : [];

  const deleteResult = await CostRecord.deleteMany({
    workspaceId,
    importId: job._id
  });

  await ImportJob.deleteOne({ _id: job._id, workspaceId });

  if (affectedMonths.length > 0) {
    await evaluateBudgetsForMonths(workspaceId, affectedMonths);
  }

  return {
    deletedImportId: importId,
    deletedCostRecords: deleteResult.deletedCount || 0
  };
}
