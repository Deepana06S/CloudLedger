import { useState } from 'react';
import { Link } from 'react-router-dom';
import { importsApi } from '../api/endpoints.js';
import { getErrorMessage } from '../api/http.js';
import { CsvPreviewMapper } from '../components/imports/CsvPreviewMapper.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Banner } from '../components/ui/States.jsx';

export default function CsvImportPage() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [mapping, setMapping] = useState({});
  const [defaultProvider, setDefaultProvider] = useState('other');
  const [dateFormat, setDateFormat] = useState('auto');
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0] || null;
    setFile(selected);
    setPreview(null);
    setResult(null);
    setError(null);
  };

  const handlePreview = async (e) => {
    e.preventDefault();
    if (!file) {
      setError('Please select a CSV file to preview.');
      return;
    }

    setLoadingPreview(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await importsApi.preview(formData);
      setPreview(res);
      setMapping(res.suggestedMapping || {});
      if (res.headers.some((h) => h.toLowerCase().startsWith('lineitem/'))) {
        setDefaultProvider('aws');
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to preview CSV file'));
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleCommit = async () => {
    if (!file || !mapping.date || !mapping.service || !mapping.cost) {
      setError('Date, Service, and Cost column mappings are required before importing.');
      return;
    }

    setCommitting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('mapping', JSON.stringify(mapping));
      formData.append('defaultProvider', defaultProvider);
      formData.append('dateFormat', dateFormat);

      const res = await importsApi.commit(formData);
      setResult(res.importJob);
      window.dispatchEvent(new Event('cloudledger:alerts-changed'));
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to import CSV file'));
    } finally {
      setCommitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Import Cloud Billing CSV</h1>
          <p className="mt-1 text-sm text-slate-500">
            Supports generic cloud CSVs and AWS Cost & Usage Report headers with automatic deduplication.
          </p>
        </div>
        <Link
          to="/imports"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          View Import History
        </Link>
      </div>

      <Banner tone="error" message={error} onDismiss={() => setError(null)} />

      <Card title="Step 1: Select & Preview CSV">
        <form onSubmit={handlePreview} className="flex flex-wrap items-center gap-4">
          <input
            type="file"
            accept=".csv,text/csv"
            aria-label="CSV billing file"
            onChange={handleFileChange}
            className="block w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand-700"
          />
          <Button type="submit" loading={loadingPreview} disabled={!file}>
            Preview CSV
          </Button>
        </form>
      </Card>

      {preview && (
        <Card
          title="Step 2: Verify Column Mapping & Commit"
          action={
            <Button onClick={handleCommit} loading={committing}>
              Commit Import
            </Button>
          }
        >
          <CsvPreviewMapper
            headers={preview.headers}
            sampleRows={preview.sampleRows}
            delimiter={preview.delimiter}
            mapping={mapping}
            onMappingChange={setMapping}
            defaultProvider={defaultProvider}
            onDefaultProviderChange={setDefaultProvider}
            dateFormat={dateFormat}
            onDateFormatChange={setDateFormat}
          />
        </Card>
      )}

      {result && (
        <Card title="Import Summary">
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <Badge
              tone={
                result.status === 'completed'
                  ? 'success'
                  : result.status === 'completed_with_errors'
                    ? 'warning'
                    : 'danger'
              }
            >
              {result.status}
            </Badge>
            <span>Total rows: {result.totalRows}</span>
            <span className="font-semibold text-emerald-700">Inserted: {result.insertedRows}</span>
            <span className="text-slate-600">Duplicates skipped: {result.duplicateRows}</span>
            <span className="text-red-700">Rejected: {result.rejectedRows}</span>
            <Link
              to={`/imports/${result._id}`}
              className="ml-auto font-medium text-brand-600 hover:underline"
            >
              Inspect full import details →
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}
