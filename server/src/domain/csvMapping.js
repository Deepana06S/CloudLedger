export const REQUIRED_MAPPING_FIELDS = ['date', 'cost', 'service'];

export const OPTIONAL_MAPPING_FIELDS = [
  'provider',
  'account',
  'region',
  'team',
  'project',
  'environment',
  'resourceId',
  'description',
  'usageQuantity',
  'usageUnit',
  'tagsColumn'
];

export const ALL_SCALAR_MAPPING_FIELDS = new Set([
  ...REQUIRED_MAPPING_FIELDS,
  ...OPTIONAL_MAPPING_FIELDS
]);

const HEADER_CANDIDATES = {
  date: ['lineitem/usagestartdate', 'usagestartdate', 'usage_date', 'usagedate', 'date', 'billing_date'],
  service: ['lineitem/productcode', 'productcode', 'service', 'service_name', 'servicename', 'product'],
  cost: ['lineitem/unblendedcost', 'unblendedcost', 'cost', 'amount', 'charge', 'unblended_cost'],
  provider: ['provider', 'cloud', 'cloud_provider', 'vendor'],
  account: ['lineitem/usageaccountid', 'usageaccountid', 'account', 'account_id', 'accountid'],
  region: ['product/region', 'region', 'location', 'availability_zone'],
  team: ['resourcetags/user:team', 'team', 'owner_team', 'department'],
  project: ['resourcetags/user:project', 'project', 'project_name'],
  environment: ['resourcetags/user:environment', 'resourcetags/user:env', 'environment', 'env'],
  resourceId: ['lineitem/resourceid', 'resourceid', 'resource_id', 'resource'],
  description: ['lineitem/lineitemdescription', 'lineitemdescription', 'description', 'line_description'],
  usageQuantity: ['lineitem/usageamount', 'usageamount', 'usage_quantity', 'usagequantity', 'quantity'],
  usageUnit: ['pricing/unit', 'usage_unit', 'usageunit', 'unit'],
  tagsColumn: ['tags', 'tag_list', 'resource_tags']
};

const TAG_KEY_REGEX = /^[a-z0-9_-]{1,40}$/;

export function sanitizeTagKey(rawKey) {
  if (!rawKey) return '';
  let key = String(rawKey).trim().toLowerCase();
  if (key.startsWith('resourcetags/user:')) {
    key = key.slice('resourcetags/user:'.length);
  }
  key = key.replace(/[^a-z0-9_-]+/g, '_').replace(/^[_-]+|[_-]+$/g, '');
  if (key.length > 40) {
    key = key.slice(0, 40);
  }
  return TAG_KEY_REGEX.test(key) ? key : '';
}

export function suggestMapping(headers = []) {
  const lowerToOriginal = new Map();
  for (const h of headers) {
    const clean = String(h).trim();
    if (clean && !lowerToOriginal.has(clean.toLowerCase())) {
      lowerToOriginal.set(clean.toLowerCase(), clean);
    }
  }

  const suggested = {};
  const usedHeaders = new Set();

  for (const [field, candidates] of Object.entries(HEADER_CANDIDATES)) {
    for (const candidate of candidates) {
      const matched = lowerToOriginal.get(candidate);
      if (matched) {
        suggested[field] = matched;
        usedHeaders.add(matched.toLowerCase());
        break;
      }
    }
  }

  const tagColumns = [];
  for (const h of headers) {
    const clean = String(h).trim();
    const lower = clean.toLowerCase();
    if (lower.startsWith('resourcetags/user:') && !usedHeaders.has(lower)) {
      tagColumns.push(clean);
    }
  }

  if (tagColumns.length > 0) {
    suggested.tagColumns = tagColumns;
  }

  return suggested;
}

export function validateMapping(mapping, availableHeaders = null) {
  if (!mapping || typeof mapping !== 'object' || Array.isArray(mapping)) {
    throw new Error('Mapping must be a JSON object');
  }

  const normalized = {};
  const headerSet = availableHeaders ? new Set(availableHeaders.map((h) => String(h))) : null;

  for (const [key, value] of Object.entries(mapping)) {
    if (key === 'tagColumns') {
      if (!Array.isArray(value)) {
        throw new Error('tagColumns must be an array of header names');
      }
      const cols = value.map((c) => String(c).trim()).filter(Boolean);
      if (headerSet) {
        for (const col of cols) {
          if (!headerSet.has(col)) {
            throw new Error(`Mapped tag column "${col}" does not exist in CSV headers`);
          }
        }
      }
      normalized.tagColumns = [...new Set(cols)];
      continue;
    }

    if (!ALL_SCALAR_MAPPING_FIELDS.has(key)) {
      throw new Error(`Unknown mapping field: ${key}`);
    }

    if (value === undefined || value === null || String(value).trim() === '') {
      continue;
    }

    const colName = String(value).trim();
    if (headerSet && !headerSet.has(colName)) {
      throw new Error(`Mapped column "${colName}" for "${key}" does not exist in CSV headers`);
    }
    normalized[key] = colName;
  }

  for (const reqField of REQUIRED_MAPPING_FIELDS) {
    if (!normalized[reqField]) {
      throw new Error(`Missing required mapping field: ${reqField}`);
    }
  }

  return normalized;
}

export function normalizeProvider(raw, defaultProvider = 'other') {
  const value = String(raw || '').trim().toLowerCase();
  if (!value) return defaultProvider;
  if (value === 'aws' || value.includes('amazon')) return 'aws';
  if (value === 'azure' || value.includes('microsoft')) return 'azure';
  if (value === 'gcp' || value.includes('google')) return 'gcp';
  if (value === 'other') return 'other';
  return 'other';
}

export function parseTagsFromRow(row, mapping) {
  const tags = {};

  if (mapping.tagsColumn && row[mapping.tagsColumn]) {
    const rawStr = String(row[mapping.tagsColumn]).trim();
    if (rawStr) {
      for (const pair of rawStr.split(';')) {
        const eqIdx = pair.indexOf('=');
        if (eqIdx <= 0) continue;
        const key = sanitizeTagKey(pair.slice(0, eqIdx));
        const val = pair.slice(eqIdx + 1).trim();
        if (key && val) {
          tags[key] = val;
        }
      }
    }
  }

  if (Array.isArray(mapping.tagColumns)) {
    for (const col of mapping.tagColumns) {
      const rawVal = row[col];
      if (rawVal === undefined || rawVal === null) continue;
      const val = String(rawVal).trim();
      if (!val) continue;
      const key = sanitizeTagKey(col);
      if (key) {
        tags[key] = val;
      }
    }
  }

  const keys = Object.keys(tags);
  if (keys.length > 20) {
    throw new Error('Too many tags');
  }

  return keys.length > 0 ? tags : undefined;
}
