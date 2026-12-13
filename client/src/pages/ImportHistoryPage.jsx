import { useState } from 'react';
import { Link } from 'react-router-dom';
import { importsApi } from '../api/endpoints.js';
import { getErrorMessage } from '../api/http.js';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { ConfirmModal } from '../components/ui/Modal.jsx';
import { Pagination } from '../components/ui/Pagination.jsx';
import { Select } from '../components/ui/Select.jsx';
import { Banner, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { Table } from '../components/ui/Table.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatBytes, formatDateTime } from '../utils/formatDate.js';

export default function ImportHistoryPage() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [targetDelete, setTargetDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const params = { page, limit: 15, ...(status ? { status } : {}) };
  const { data, loading, error, refetch } = useApi(
    (signal) => importsApi.list(params, signal),
    [page, status]
  );

  const handleConfirmDelete = async () => {
    if (!targetDelete) return;
    setDeleting(true);
    try {
      const res = await importsApi.remove(targetDelete._id);
      setFeedback({
        tone: 'success',
        message: `Deleted "${targetDelete.filename}" and removed ${res.deletedCostRecords} cost record(s).`
      });
      setTargetDelete(null);
      refetch();
    } catch (err) {
      setFeedback({ tone: 'error', message: getErrorMessage(err, 'Failed to delete import') });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Import History</h1>
          <p className="mt-1 text-sm text-slate-500">
            Audit uploaded billing files, row counts, and rejection logs.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Select
            id="import-status-filter"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="w-48"
          >
            <option value="">All statuses</option>
            <option value="completed">Completed</option>
            <option value="completed_with_errors">Completed with errors</option>
            <option value="failed">Failed</option>
          </Select>

          {user?.role !== 'viewer' && (
            <Link
              to="/imports/new"
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              New Import
            </Link>
          )}
        </div>
      </div>

      {feedback && (
        <Banner
          tone={feedback.tone}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {loading && !data ? (
        <LoadingState label="Loading import history..." />
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : (
        <Card>
          <Table
            rows={data?.items || []}
            emptyMessage="No CSV imports found."
            columns={[
              {
                key: 'filename',
                header: 'File',
                render: (row) => (
                  <Link
                    to={`/imports/${row._id}`}
                    className="font-medium text-brand-600 hover:underline"
                  >
                    {row.filename}
                  </Link>
                )
              },
              {
                key: 'status',
                header: 'Status',
                render: (row) => (
                  <Badge
                    tone={
                      row.status === 'completed'
                        ? 'success'
                        : row.status === 'completed_with_errors'
                          ? 'warning'
                          : 'danger'
                    }
                  >
                    {row.status}
                  </Badge>
                )
              },
              { key: 'insertedRows', header: 'Inserted', align: 'right' },
              { key: 'duplicateRows', header: 'Duplicates', align: 'right' },
              { key: 'rejectedRows', header: 'Rejected', align: 'right' },
              {
                key: 'sizeBytes',
                header: 'Size',
                align: 'right',
                render: (row) => formatBytes(row.sizeBytes)
              },
              {
                key: 'startedAt',
                header: 'Imported At',
                render: (row) => formatDateTime(row.startedAt)
              },
              {
                key: 'actions',
                header: '',
                align: 'right',
                render: (row) => (
                  <div className="flex justify-end gap-2">
                    <Link
                      to={`/imports/${row._id}`}
                      className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Details
                    </Link>
                    {user?.role === 'admin' && (
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => setTargetDelete(row)}
                      >
                        Delete
                      </Button>
                    )}
                  </div>
                )
              }
            ]}
          />
          <Pagination pagination={data?.pagination} onPageChange={setPage} />
        </Card>
      )}

      <ConfirmModal
        open={Boolean(targetDelete)}
        title="Delete Import & Associated Records"
        message={`Deleting "${targetDelete?.filename}" will permanently remove all cost records inserted by this import and re-evaluate workspace budgets.`}
        confirmLabel="Delete Import"
        loading={deleting}
        onCancel={() => setTargetDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
