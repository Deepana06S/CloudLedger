import { Select } from '../ui/Select.jsx';

const MAPPING_FIELDS = [
  { key: 'date', label: 'Usage Date', required: true },
  { key: 'service', label: 'Service', required: true },
  { key: 'cost', label: 'Cost Amount', required: true },
  { key: 'provider', label: 'Provider', required: false },
  { key: 'account', label: 'Account ID', required: false },
  { key: 'region', label: 'Region', required: false },
  { key: 'team', label: 'Team', required: false },
  { key: 'project', label: 'Project', required: false },
  { key: 'environment', label: 'Environment', required: false },
  { key: 'resourceId', label: 'Resource ID', required: false },
  { key: 'description', label: 'Description', required: false },
  { key: 'usageQuantity', label: 'Usage Quantity', required: false },
  { key: 'usageUnit', label: 'Usage Unit', required: false },
  { key: 'tagsColumn', label: 'Tags Column (key=val;...)', required: false }
];

export function CsvPreviewMapper({
  headers = [],
  sampleRows = [],
  delimiter = ',',
  mapping,
  onMappingChange,
  defaultProvider,
  onDefaultProviderChange,
  dateFormat,
  onDateFormatChange
}) {
  const toggleTagColumn = (col) => {
    const existing = mapping.tagColumns || [];
    const next = existing.includes(col) ? existing.filter((c) => c !== col) : [...existing, col];
    onMappingChange({ ...mapping, tagColumns: next });
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
        <div>
          <div className="text-xs font-medium text-slate-500">Detected Delimiter</div>
          <div className="mt-1 font-mono text-sm font-semibold text-slate-900">
            {delimiter === '\t' ? 'TAB (\\t)' : `"${delimiter}"`}
          </div>
        </div>

        <Select
          id="default-provider"
          label="Default Provider"
          value={defaultProvider}
          onChange={(e) => onDefaultProviderChange(e.target.value)}
        >
          <option value="other">Other</option>
          <option value="aws">AWS</option>
          <option value="azure">Azure</option>
          <option value="gcp">GCP</option>
        </Select>

        <Select
          id="date-format"
          label="Date Format"
          value={dateFormat}
          onChange={(e) => onDateFormatChange(e.target.value)}
        >
          <option value="auto">Auto (ISO / MM/DD/YYYY)</option>
          <option value="MM/DD/YYYY">MM/DD/YYYY</option>
          <option value="DD/MM/YYYY">DD/MM/YYYY</option>
        </Select>
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold text-slate-900">Column Mapping</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MAPPING_FIELDS.map((field) => (
            <Select
              key={field.key}
              id={`map-${field.key}`}
              label={`${field.label}${field.required ? ' *' : ''}`}
              value={mapping[field.key] || ''}
              onChange={(e) =>
                onMappingChange({
                  ...mapping,
                  [field.key]: e.target.value || undefined
                })
              }
            >
              <option value="">-- Not mapped --</option>
              {headers.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </Select>
          ))}
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-slate-900">
          Additional Individual Tag Columns
        </h3>
        <div className="flex flex-wrap gap-2">
          {headers.map((h) => {
            const active = (mapping.tagColumns || []).includes(h);
            return (
              <button
                key={h}
                type="button"
                onClick={() => toggleTagColumn(h)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'border-brand-600 bg-brand-50 text-brand-700'
                    : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {active ? `✓ ${h}` : h}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-slate-900">
          Preview Rows (first {sampleRows.length})
        </h3>
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50">
              <tr>
                {headers.map((h) => (
                  <th key={h} className="whitespace-nowrap px-3 py-2 text-left font-semibold text-slate-600">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {sampleRows.map((row, idx) => (
                <tr key={idx}>
                  {headers.map((h) => (
                    <td key={h} className="whitespace-nowrap px-3 py-2 text-slate-700">
                      {row[h] ?? ''}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
