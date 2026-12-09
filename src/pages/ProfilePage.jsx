import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Camera,
  CheckCircle2,
  Download,
  Globe,
  Loader2,
  Lock,
  LogOut,
  Moon,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
import PWAInstallButton from '../components/PWAInstallButton';
import { Badge, Button, Card, Input, Modal, Select, Switch } from '../components/ui';
import { BRAND } from '../config/brand';
import { useApp } from '../context/AppContext';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { deleteAccountViaEdge, exportUserDataBundle } from '../services/accountService';

const transportModeChoices = ['Bus', 'Local Train', 'Metro', 'Walking'];

export default function ProfilePage() {
  const {
    user,
    isDemoMode,
    supabaseSession,
    savedRoutes,
    notifications,
    trackedTrips,
    notificationPrefs,
    updateProfile,
    uploadAvatar,
    updatePassword,
    preferences,
    updatePreferences,
    logout,
  } = useApp();
  const navigate = useNavigate();
  const avatarInputRef = useRef(null);

  const [profileForm, setProfileForm] = useState({
    name: user.name,
    email: user.email,
    homeArea: user.homeArea || 'Kolkata',
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [profileError, setProfileError] = useState('');

  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState('');

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const [exportBusy, setExportBusy] = useState(false);
  const [exportError, setExportError] = useState('');

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    setProfileForm({
      name: user.name,
      email: user.email,
      homeArea: user.homeArea || 'Kolkata',
    });
  }, [user.name, user.email, user.homeArea]);

  const handleAvatarChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setAvatarError('');
    setProfileMessage('');
    setAvatarBusy(true);
    try {
      await uploadAvatar(file);
      setProfileMessage('Profile photo updated.');
    } catch (err) {
      setAvatarError(err.message || 'Could not upload avatar image.');
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleProfileSave = async (event) => {
    event.preventDefault();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!profileForm.name.trim() || !profileForm.email.trim()) {
      setProfileError('Name and email address are required.');
      setProfileMessage('');
      return;
    }
    if (!emailPattern.test(profileForm.email.trim())) {
      setProfileError('Please enter a valid email address.');
      setProfileMessage('');
      return;
    }

    setProfileSaving(true);
    setProfileError('');
    setProfileMessage('');
    try {
      await updateProfile({
        name: profileForm.name.trim(),
        homeArea: profileForm.homeArea.trim() || 'Kolkata',
        ...(isDemoMode ? { email: profileForm.email.trim() } : {}),
      });
      setProfileMessage(
        isDemoMode ? 'Profile details updated in Demo mode.' : 'Profile saved to your account.'
      );
    } catch (err) {
      setProfileError(err.message || 'Could not save profile changes.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSave = async (event) => {
    event.preventDefault();
    setPasswordError('');
    setPasswordMessage('');

    if (!passwordForm.currentPassword || passwordForm.newPassword.length < 6) {
      setPasswordError('Enter your current password and a new password of at least 6 characters.');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setPasswordBusy(true);
    try {
      if (isSupabaseConfigured && supabase && user.email) {
        const { error: reauthErr } = await supabase.auth.signInWithPassword({
          email: user.email,
          password: passwordForm.currentPassword,
        });
        if (reauthErr) {
          throw new Error('Current password is incorrect.');
        }
        await updatePassword(passwordForm.newPassword);
        setPasswordMessage('Password updated successfully.');
      } else {
        setPasswordMessage('Password updated (Demo mode).');
      }
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPasswordError(err.message || 'Could not update password.');
    } finally {
      setPasswordBusy(false);
    }
  };

  const toggleTransportMode = (mode) => {
    const current = preferences.preferredModes;
    const exists = current.includes(mode);
    const next = exists ? current.filter((m) => m !== mode) : [...current, mode];
    updatePreferences({ preferredModes: next });
  };

  const handleExportData = async () => {
    setExportError('');
    setExportBusy(true);
    try {
      let bundle;
      if (!isDemoMode && supabaseSession?.user?.id) {
        bundle = await exportUserDataBundle(supabaseSession.user.id, user.email);
      } else {
        bundle = {
          exportedAt: new Date().toISOString(),
          app: `${BRAND.name} (Demo mode)`,
          account: {
            id: user.id,
            name: user.name,
            email: user.email,
            homeArea: user.homeArea,
          },
          preferences,
          notificationPrefs,
          savedRoutes,
          trackedTrips,
          notifications,
        };
      }

      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `commutebuddy-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(err.message || 'Unable to export account data.');
    } finally {
      setExportBusy(false);
    }
  };

  const handleDeleteAccount = async (event) => {
    event.preventDefault();
    setDeleteError('');

    if (deleteConfirmText.trim() !== 'DELETE') {
      setDeleteError('Type DELETE in all caps to confirm permanent account deletion.');
      return;
    }

    if (!isDemoMode && !deletePassword) {
      setDeleteError('Enter your current password to confirm.');
      return;
    }

    setDeleteBusy(true);
    try {
      if (!isDemoMode && supabaseSession?.access_token) {
        await deleteAccountViaEdge(supabaseSession.access_token, {
          password: deletePassword,
          confirmation: 'DELETE',
        });
      }
      await logout();
      navigate('/', { replace: true });
    } catch (err) {
      setDeleteError(err.message || 'Could not delete account.');
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* User Overview Header */}
      <Card
        as="section"
        variant="elevated"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <img
              src={user.avatarUrl}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-2xl object-cover border border-[rgba(192,132,252,0.45)] shadow-[0_0_24px_-8px_rgba(168,85,247,0.55)]"
            />
            {!isDemoMode && (
              <>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarChange}
                  className="hidden"
                  aria-label="Upload profile photo"
                />
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={() => avatarInputRef.current?.click()}
                  title="Upload profile photo (max 2 MB)"
                  className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] flex items-center justify-center shadow-sm border-2 border-[#120F1C] disabled:opacity-60 cursor-pointer"
                >
                  {avatarBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </>
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-bold text-[#F5F0FF]">{user.name}</h2>
              {isDemoMode && <Badge variant="muted">Demo profile</Badge>}
            </div>
            <p className="text-sm text-[#F5F0FF]/75">{user.email}</p>
            <p className="text-xs text-[#C084FC] mt-0.5">
              {user.commuterLabel} · {user.homeArea}
            </p>
            {avatarError && (
              <p role="alert" className="mt-1 text-xs font-medium text-[#C084FC]">
                {avatarError}
              </p>
            )}
          </div>
        </div>

        <Button
          type="button"
          variant="danger"
          onClick={handleLogout}
          leftIcon={<LogOut className="w-4 h-4" aria-hidden="true" />}
          className="self-start sm:self-auto"
        >
          Log Out
        </Button>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Edit Profile Form */}
        <Card as="section">
          <div className="flex items-center gap-2 mb-4">
            <User className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
            <h3 className="font-display text-base font-bold text-[#F5F0FF]">Profile Details</h3>
          </div>

          <form onSubmit={handleProfileSave} className="space-y-4">
            <Input
              id="profile-name"
              label="Full Name"
              type="text"
              maxLength={100}
              value={profileForm.name}
              onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
            />

            <Input
              id="profile-home-area"
              label="Home Area"
              type="text"
              maxLength={100}
              value={profileForm.homeArea}
              onChange={(e) => setProfileForm((p) => ({ ...p, homeArea: e.target.value }))}
              placeholder="e.g., Salkia, Howrah"
            />

            <Input
              id="profile-email"
              label="Email Address"
              type="email"
              disabled={!isDemoMode}
              value={profileForm.email}
              onChange={(e) => setProfileForm((p) => ({ ...p, email: e.target.value }))}
              inputClassName="disabled:opacity-65"
            />

            {profileError && (
              <p
                role="alert"
                className="rounded-xl border border-[#C084FC]/60 bg-[#231C33] px-3 py-2 text-xs font-medium text-[#F5F0FF]"
              >
                {profileError}
              </p>
            )}
            {profileMessage && (
              <p className="text-xs font-medium text-[#C084FC] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{profileMessage}</span>
              </p>
            )}

            <Button type="submit" variant="primary" loading={profileSaving}>
              {profileSaving ? 'Saving...' : 'Save Profile'}
            </Button>
          </form>
        </Card>

        {/* Change Password Form */}
        <Card as="section">
          <div className="flex items-center gap-2 mb-4">
            <Lock className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
            <h3 className="font-display text-base font-bold text-[#F5F0FF]">Change Password</h3>
          </div>

          <form onSubmit={handlePasswordSave} className="space-y-4">
            <Input
              id="current-password"
              label="Current Password"
              type="password"
              value={passwordForm.currentPassword}
              onChange={(e) => setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))}
              placeholder="Enter current password"
            />

            <Input
              id="new-password"
              label="New Password"
              type="password"
              value={passwordForm.newPassword}
              onChange={(e) => setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))}
              placeholder="Minimum 6 characters"
            />

            <Input
              id="confirm-new-password"
              label="Confirm New Password"
              type="password"
              value={passwordForm.confirmPassword}
              onChange={(e) => setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))}
              placeholder="Re-enter new password"
            />

            {passwordError && (
              <p
                role="alert"
                className="rounded-xl border border-[#C084FC]/60 bg-[#231C33] px-3 py-2 text-xs font-medium text-[#F5F0FF]"
              >
                {passwordError}
              </p>
            )}
            {passwordMessage && (
              <p className="text-xs font-medium text-[#C084FC] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{passwordMessage}</span>
              </p>
            )}

            <Button type="submit" variant="secondary" loading={passwordBusy}>
              {passwordBusy ? 'Updating...' : 'Update Password'}
            </Button>
          </form>
        </Card>
      </div>

      {/* Preferences Section */}
      <Card
        as="section"
        padding="p-0"
        className="divide-y divide-[rgba(168,85,247,0.14)] overflow-hidden"
      >
        <div className="p-5 sm:p-6">
          <h3 className="font-display text-base font-bold text-[#F5F0FF]">
            Commute &amp; App Preferences
          </h3>
          <p className="mt-0.5 text-sm text-[#F5F0FF]/65">
            Customize notifications, preferred transit modes, language, and display theme.
          </p>
        </div>

        {/* Notification Permission & App Install */}
        <div className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#F5F0FF]">
              Push Notifications &amp; App Install
            </p>
            <p className="text-xs sm:text-sm text-[#F5F0FF]/65 mt-0.5">
              Manage Web Push arrival alerts, scheduled trips, and quiet hours.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton variant="compact" />
            <Link
              to="/notifications"
              className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 hover:brightness-110 transition-all"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              <span>Manage Alerts</span>
            </Link>
          </div>
        </div>

        {/* Preferred Transport Modes */}
        <div className="p-5 sm:p-6 space-y-3">
          <div>
            <p className="text-sm font-semibold text-[#F5F0FF]">Preferred Transport Modes</p>
            <p className="text-xs sm:text-sm text-[#F5F0FF]/65 mt-0.5">
              Prioritize these modes when searching for routes.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {transportModeChoices.map((mode) => {
              const active = preferences.preferredModes.includes(mode);
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => toggleTransportMode(mode)}
                  aria-pressed={active}
                  className={`min-h-[40px] px-4 py-2 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-br from-[#A855F7] to-[#C084FC] border-[#C084FC] text-[#0B0912] font-bold'
                      : 'bg-[#1A1527] border-[rgba(168,85,247,0.24)] text-[#F5F0FF]/80 hover:border-[#C084FC]/60'
                  }`}
                >
                  {mode}
                </button>
              );
            })}
          </div>
        </div>

        {/* Language & Dark Mode */}
        <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-6 items-end">
          <div>
            <label
              htmlFor="language-select"
              className="flex items-center gap-1.5 text-sm font-semibold text-[#F5F0FF] mb-2"
            >
              <Globe className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
              <span>Language</span>
            </label>
            <Select
              id="language-select"
              value={preferences.language}
              onChange={(e) => updatePreferences({ language: e.target.value })}
            >
              <option value="English">English</option>
              <option value="Bengali">Bengali (বাংলা)</option>
              <option value="Hindi">Hindi (हिन्दी)</option>
            </Select>
          </div>

          <div className="flex items-center justify-between gap-4 py-1">
            <div className="flex items-center gap-2.5">
              {preferences.darkMode ? (
                <Moon className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
              ) : (
                <Sun className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
              )}
              <div>
                <p className="text-sm font-semibold text-[#F5F0FF]">Dark Mode</p>
                <p className="text-xs text-[#F5F0FF]/65">
                  {preferences.darkMode ? 'Dark theme active' : 'Purple-on-black night canvas'}
                </p>
              </div>
            </div>

            <Switch
              checked={preferences.darkMode}
              onChange={() => updatePreferences({ darkMode: !preferences.darkMode })}
              ariaLabel="Toggle dark mode"
            />
          </div>
        </div>
      </Card>

      {/* Account Data Export & Permanent Deletion */}
      <Card
        as="section"
        padding="p-0"
        className="divide-y divide-[rgba(168,85,247,0.14)] overflow-hidden"
      >
        <div className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#F5F0FF]">Export Your {BRAND.name} Data</p>
            <p className="text-xs sm:text-sm text-[#F5F0FF]/65 mt-0.5">
              Download a JSON copy of your profile, saved routes, scheduled alerts, and reports.
            </p>
            {exportError && (
              <p role="alert" className="mt-1 text-xs font-medium text-[#C084FC]">
                {exportError}
              </p>
            )}
          </div>
          <Button
            type="button"
            variant="secondary"
            loading={exportBusy}
            onClick={handleExportData}
            leftIcon={<Download className="w-4 h-4" aria-hidden="true" />}
          >
            Export my data
          </Button>
        </div>

        <div className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 bg-[#1A1527]/35">
          <div>
            <p className="text-sm font-semibold text-[#C084FC]">Delete My Account</p>
            <p className="text-xs sm:text-sm text-[#F5F0FF]/65 mt-0.5">
              Permanently remove your account, saved routes, alerts, and uploaded files.
            </p>
          </div>
          <Button
            type="button"
            variant="danger"
            onClick={() => {
              setDeleteError('');
              setDeleteConfirmText('');
              setDeletePassword('');
              setShowDeleteModal(true);
            }}
            leftIcon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
          >
            Delete my account
          </Button>
        </div>
      </Card>

      <Modal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Delete your account permanently?"
        subtitle="This action cannot be undone. All saved routes, push subscriptions, and profile data will be erased."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleDeleteAccount} className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl bg-[#231C33] border border-[#C084FC]/50 p-3.5">
            <AlertTriangle className="w-5 h-5 text-[#C084FC] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-xs text-[#F5F0FF]/85 leading-relaxed">
              This removes your account immediately from {BRAND.name}.
            </p>
          </div>

          {!isDemoMode && (
            <Input
              id="delete-password"
              label="Current Password"
              type="password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              placeholder="Enter your password"
            />
          )}

          <div>
            <label
              htmlFor="delete-confirm-input"
              className="block text-xs font-semibold text-[#F5F0FF]/85 mb-1.5"
            >
              Type <strong>DELETE</strong> to confirm
            </label>
            <Input
              id="delete-confirm-input"
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="DELETE"
              inputClassName="font-mono-tabular"
            />
          </div>

          {deleteError && (
            <p
              role="alert"
              className="rounded-xl border border-[#C084FC]/60 bg-[#231C33] px-3 py-2 text-xs font-medium text-[#F5F0FF]"
            >
              {deleteError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowDeleteModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="danger" size="sm" loading={deleteBusy}>
              {deleteBusy ? 'Deleting...' : 'Permanently Delete'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
