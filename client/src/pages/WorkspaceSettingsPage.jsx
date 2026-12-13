import { useEffect, useState } from 'react';
import { workspaceApi } from '../api/endpoints.js';
import { getErrorMessage } from '../api/http.js';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Input } from '../components/ui/Input.jsx';
import { Banner, ErrorState, LoadingState } from '../components/ui/States.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';

export default function WorkspaceSettingsPage() {
  const { user, setWorkspace } = useAuth();
  const canEdit = user?.role === 'admin' || user?.role === 'analyst';

  const { data, loading, error, refetch } = useApi((signal) => workspaceApi.get(signal), []);
  const [name, setName] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (data?.workspace) {
      setName(data.workspace.name || '');
      setTagsInput((data.workspace.requiredTagKeys || []).join(', '));
    }
  }, [data]);

  if (loading && !data) {
    return <LoadingState label="Loading workspace settings..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={refetch} />;
  }

  const ws = data?.workspace;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    if (!name.trim() || name.trim().length < 2) {
      setFeedback({ tone: 'error', message: 'Workspace name must be at least 2 characters.' });
      return;
    }

    const requiredTagKeys = tagsInput
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    setSaving(true);
    try {
      const res = await workspaceApi.update({
        name: name.trim(),
        requiredTagKeys
      });
      setWorkspace(res.workspace);
      setFeedback({ tone: 'success', message: 'Workspace settings updated.' });
    } catch (err) {
      setFeedback({ tone: 'error', message: getErrorMessage(err, 'Failed to update settings') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Workspace Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage organization identity and FinOps tag governance.
        </p>
      </div>

      {feedback && (
        <Banner
          tone={feedback.tone}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            id="ws-name"
            label="Organization Name"
            value={name}
            disabled={!canEdit}
            onChange={(e) => setName(e.target.value)}
          />

          <Input
            id="ws-currency"
            label="Currency (Fixed at Creation)"
            value={ws?.currency || 'USD'}
            disabled
            hint="Workspace currency cannot be changed after creation."
          />

          <Input
            id="ws-tags"
            label="Required Tag Keys"
            value={tagsInput}
            disabled={!canEdit}
            onChange={(e) => setTagsInput(e.target.value)}
            hint="Comma-separated lowercase keys matching ^[a-z0-9_-]{1,40}$"
          />

          {canEdit && (
            <div className="flex justify-end pt-2">
              <Button type="submit" loading={saving}>
                Save Settings
              </Button>
            </div>
          )}
        </form>
      </Card>
    </div>
  );
}
