import { describe, expect, it } from 'vitest';
import {
  normalizeProvider,
  parseTagsFromRow,
  sanitizeTagKey,
  suggestMapping,
  validateMapping
} from '../../src/domain/csvMapping.js';

describe('csvMapping domain module', () => {
  it('auto-suggests generic cloud billing headers case-insensitively', () => {
    const mapping = suggestMapping([
      'Date',
      'Provider',
      'Service',
      'Cost',
      'Team',
      'Project',
      'Environment',
      'Region',
      'Account',
      'Tags'
    ]);

    expect(mapping).toEqual({
      date: 'Date',
      provider: 'Provider',
      service: 'Service',
      cost: 'Cost',
      team: 'Team',
      project: 'Project',
      environment: 'Environment',
      region: 'Region',
      account: 'Account',
      tagsColumn: 'Tags'
    });
  });

  it('auto-suggests AWS CUR headers and extra resourceTags columns', () => {
    const mapping = suggestMapping([
      'lineItem/UsageStartDate',
      'lineItem/ProductCode',
      'lineItem/UnblendedCost',
      'lineItem/UsageAccountId',
      'product/region',
      'lineItem/ResourceId',
      'resourceTags/user:team',
      'resourceTags/user:project',
      'resourceTags/user:environment',
      'resourceTags/user:cost_center'
    ]);

    expect(mapping).toEqual({
      date: 'lineItem/UsageStartDate',
      service: 'lineItem/ProductCode',
      cost: 'lineItem/UnblendedCost',
      account: 'lineItem/UsageAccountId',
      region: 'product/region',
      resourceId: 'lineItem/ResourceId',
      team: 'resourceTags/user:team',
      project: 'resourceTags/user:project',
      environment: 'resourceTags/user:environment',
      tagColumns: ['resourceTags/user:cost_center']
    });
  });

  it('rejects missing required fields and unknown mapping keys', () => {
    expect(() => validateMapping({ date: 'Date', service: 'Service' })).toThrow(/cost/);
    expect(() =>
      validateMapping({ date: 'Date', service: 'Service', cost: 'Cost', rogue: 'X' })
    ).toThrow(/Unknown mapping field/);
    expect(() =>
      validateMapping({ date: 'Date', service: 'Service', cost: 'MissingCol' }, ['Date', 'Service'])
    ).toThrow(/does not exist/);
  });

  it('sanitizes tags, strips resourcetags/user: prefix, and enforces max 20 tags', () => {
    expect(sanitizeTagKey('resourceTags/user:Cost Center')).toBe('cost_center');
    expect(normalizeProvider('Amazon Web Services')).toBe('aws');
    expect(normalizeProvider('Azure')).toBe('azure');
    expect(normalizeProvider('Google Cloud')).toBe('gcp');

    const tags = parseTagsFromRow(
      {
        Tags: 'Env=Prod;Owner=Platform',
        'resourceTags/user:cost_center': 'eng-101',
        'resourceTags/user:empty': '   '
      },
      {
        tagsColumn: 'Tags',
        tagColumns: ['resourceTags/user:cost_center', 'resourceTags/user:empty']
      }
    );

    expect(tags).toEqual({
      env: 'Prod',
      owner: 'Platform',
      cost_center: 'eng-101'
    });

    const tooManyPairs = Array.from({ length: 21 }, (_, idx) => `k${idx}=v${idx}`).join(';');
    expect(() =>
      parseTagsFromRow({ Tags: tooManyPairs }, { tagsColumn: 'Tags' })
    ).toThrow(/Too many tags/);
  });
});
