import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { importsApi } from '../api/endpoints.js';
import { getErrorMessage } from '../api/http.js';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { ConfirmModal } from '../components/ui/Modal.jsx';
import { Banner, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { Table } from '../components/ui/Table.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatBytes, formatDateTime, formatUtcDate } from '../utils/formatDate.js';

export default function ImportDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const { data, loading, error, refetch } = useApi(
    (signal) => importsApi.get(id, signal),
    [id]
  );

  if (loading && !data) {
    return <LoadingState label="Loading import job..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={refetch} />;
  }

  const job = data?.importJob;
  if (!job) return null;

  const handleDelete = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await importsApi.remove(job._id);
      navigate('/imports');
    } catch (err) {
      setDeleteError(getErrorMessage(err, 'Failed to delete import'));
      setDeleting(false);
      setConfirmOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/imports" className="text-xs font-medium text-brand-600 hover:underline">
            ← Back to Import History
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{job.filename}</h1>
        </div>
        {user?.role === 'admin' && (
          <Button variant="danger" onClick={() => setConfirmOpen(true)}>
            Delete Import
          </Button>
        )}
      </div>

      <Banner tone="error" message={deleteError} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <div className="text-xs text-slate-500">Status</div>
          <div className="mt-2">
            <Badge
              tone={
                job.status === 'completed'
                  ? 'success'
                  : job.status === 'completed_with_errors'
                    ? 'warning'
                    : 'danger'
              }
            >
              {job.status}
            </Badge>
          </div>
        </Card>
        <Card>
          <div className="text-xs text-slate-500">Inserted / Total Rows</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {job.insertedRows} / {job.totalRows}
          </div>
        </Card>
        <Card>
          <div className="text-xs text-slate-500">Duplicates / Rejected</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {job.duplicateRows} / {job.rejectedRows}
          </div>
        </Card>
        <Card>
          <div className="text-xs text-slate-500">Date Range</div>
          <div className="mt-1 text-sm font-semibold text-slate-900">
            {job.dateRange?.from
              ? `${formatUtcDate(job.dateRange.from)} → ${formatUtcDate(job.dateRange.to)}`
              : '—'}
          </div>
        </Card>
      </div>

      <Card title="Metadata & Column Mapping">
        <dl className="grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-slate-500">Uploaded By</dt>
            <dd className="font-medium text-slate-900">
              {job.uploadedBy?.name || '—'} ({job.uploadedBy?.email || ''})
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">File Size</dt>
            <dd className="font-medium text-slate-900">{formatBytes(job.sizeBytes)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Finished At</dt>
            <dd className="font-medium text-slate-900">{formatDateTime(job.finishedAt)}</dd>
          </div>
        </dl>

        <pre className="mt-4 overflow-x-auto rounded-lg bg-slate-900 p-4 text-xs text-slate-100">
          {JSON.stringify(job.mapping, null, 2)}
        </pre>
      </Card>

      <Card
        title="Rejected Row Samples"
        subtitle={`Showing ${job.rejectedSample?.length || 0} of ${job.rejectedRows} rejected row(s)`}
      >
        <Table
          keyField="row"
          rows={job.rejectedSample || []}
          emptyMessage="No rejected rows in this import."
          columns={[
            { key: 'row', header: 'Row #' },
            { key: 'reason', header: 'Reason' },
            { key: 'excerpt', header: 'Excerpt' }
          ]}
        />
      </Card>

      <ConfirmModal
        open={confirmOpen}
        title="Delete Import"
        message="This will remove all cost records inserted by this import and re-run budget evaluations."
        confirmLabel="Delete Import"
        loading={deleting}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
