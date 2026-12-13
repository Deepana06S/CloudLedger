import { useState } from 'react';
import { workspaceApi } from '../api/endpoints.js';
import { getErrorMessage } from '../api/http.js';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Input } from '../components/ui/Input.jsx';
import { ConfirmModal, Modal } from '../components/ui/Modal.jsx';
import { Select } from '../components/ui/Select.jsx';
import { Banner, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { Table } from '../components/ui/Table.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatDateTime } from '../utils/formatDate.js';

export default function MembersPage() {
  const { user } = useAuth();
  const { data, loading, error, refetch } = useApi(
    (signal) => workspaceApi.listMembers(signal),
    []
  );

  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'viewer' });
  const [adding, setAdding] = useState(false);
  const [targetRemove, setTargetRemove] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const handleAddMember = async (e) => {
    e.preventDefault();
    setAdding(true);
    setFeedback(null);
    try {
      await workspaceApi.addMember(form);
      setAddOpen(false);
      setForm({ name: '', email: '', password: '', role: 'viewer' });
      setFeedback({ tone: 'success', message: 'Member added to workspace.' });
      refetch();
    } catch (err) {
      setFeedback({ tone: 'error', message: getErrorMessage(err, 'Failed to add member') });
    } finally {
      setAdding(false);
    }
  };

  const handleRoleChange = async (memberId, role) => {
    setFeedback(null);
    try {
      await workspaceApi.updateMemberRole(memberId, { role });
      setFeedback({ tone: 'success', message: 'Member role updated.' });
      refetch();
    } catch (err) {
      setFeedback({ tone: 'error', message: getErrorMessage(err, 'Failed to update role') });
    }
  };

  const handleRemove = async () => {
    if (!targetRemove) return;
    setRemoving(true);
    try {
      await workspaceApi.removeMember(targetRemove.id);
      setTargetRemove(null);
      setFeedback({ tone: 'success', message: 'Member removed from workspace.' });
      refetch();
    } catch (err) {
      setFeedback({ tone: 'error', message: getErrorMessage(err, 'Failed to remove member') });
    } finally {
      setRemoving(false);
    }
  };

  if (loading && !data) {
    return <LoadingState label="Loading workspace members..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={refetch} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Team & Members</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage workspace users and role-based access permissions.
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)}>Add Member</Button>
      </div>

      {feedback && (
        <Banner
          tone={feedback.tone}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      <Card>
        <Table
          keyField="id"
          rows={data?.members || []}
          columns={[
            { key: 'name', header: 'Name' },
            { key: 'email', header: 'Email' },
            {
              key: 'role',
              header: 'Role',
              render: (row) =>
                row.id === user?.id ? (
                  <Badge tone="info">{row.role} (you)</Badge>
                ) : (
                  <Select
                    aria-label={`Role for ${row.email}`}
                    value={row.role}
                    onChange={(e) => handleRoleChange(row.id, e.target.value)}
                    className="w-32"
                  >
                    <option value="admin">admin</option>
                    <option value="analyst">analyst</option>
                    <option value="viewer">viewer</option>
                  </Select>
                )
            },
            {
              key: 'createdAt',
              header: 'Joined',
              render: (row) => formatDateTime(row.createdAt)
            },
            {
              key: 'actions',
              header: '',
              align: 'right',
              render: (row) =>
                row.id !== user?.id && (
                  <Button size="sm" variant="danger" onClick={() => setTargetRemove(row)}>
                    Remove
                  </Button>
                )
            }
          ]}
        />
      </Card>

      <Modal open={addOpen} title="Add Workspace Member" onClose={() => setAddOpen(false)}>
        <form onSubmit={handleAddMember} className="space-y-4">
          <Input
            id="member-name"
            label="Full Name"
            required
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
          />
          <Input
            id="member-email"
            label="Email"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
          />
          <Input
            id="member-password"
            label="Initial Password"
            type="password"
            required
            minLength={8}
            value={form.password}
            onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
          />
          <Select
            id="member-role"
            label="Role"
            value={form.role}
            onChange={(e) => setForm((p) => ({ ...p, role: e.target.value }))}
          >
            <option value="viewer">Viewer (Read-only)</option>
            <option value="analyst">Analyst (Imports, Budgets, Alerts)</option>
            <option value="admin">Admin (Full access)</option>
          </Select>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={adding}>
              Create Member
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(targetRemove)}
        title="Remove Workspace Member"
        message={`Remove ${targetRemove?.name} (${targetRemove?.email}) from this workspace?`}
        confirmLabel="Remove"
        loading={removing}
        onCancel={() => setTargetRemove(null)}
        onConfirm={handleRemove}
      />
    </div>
  );
}
