import { useState } from 'react';
import { authApi } from '../api/endpoints.js';
import { getErrorMessage } from '../api/http.js';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Input } from '../components/ui/Input.jsx';
import { Banner } from '../components/ui/States.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProfileSettingsPage() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);

    const payload = {};
    if (name.trim() && name.trim() !== user?.name) {
      payload.name = name.trim();
    }
    if (newPassword) {
      if (!currentPassword) {
        setFeedback({ tone: 'error', message: 'Enter your current password to set a new one.' });
        return;
      }
      payload.currentPassword = currentPassword;
      payload.newPassword = newPassword;
    }

    if (Object.keys(payload).length === 0) {
      setFeedback({ tone: 'info', message: 'No changes to save.' });
      return;
    }

    setSaving(true);
    try {
      const res = await authApi.updateProfile(payload);
      setUser(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setFeedback({ tone: 'success', message: 'Profile updated successfully.' });
    } catch (err) {
      setFeedback({ tone: 'error', message: getErrorMessage(err, 'Failed to update profile') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Profile & Account Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Update your display name or rotate your account password.
        </p>
      </div>

      {feedback && (
        <Banner
          tone={feedback.tone}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      <Card title="Account Identity">
        <div className="mb-4 flex items-center gap-3 text-sm">
          <span className="text-slate-500">Email:</span>
          <span className="font-medium text-slate-900">{user?.email}</span>
          <Badge tone="info">{user?.role}</Badge>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            id="profile-name"
            label="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          <div className="border-t border-slate-100 pt-4">
            <h3 className="mb-3 text-sm font-semibold text-slate-900">Change Password</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                id="profile-curr-pass"
                label="Current Password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
              <Input
                id="profile-new-pass"
                label="New Password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" loading={saving}>
              Save Profile
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
