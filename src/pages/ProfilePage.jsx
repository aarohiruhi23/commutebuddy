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
        isDemoMode
          ? 'Profile details updated in Demo mode.'
          : 'Profile saved to your account.'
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
          app: 'CommuteBuddy (Demo mode)',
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
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <img
              src={user.avatarUrl}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-2xl object-cover border border-slate-200 dark:border-slate-700"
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
                  className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shadow-sm border-2 border-white dark:border-slate-900 disabled:opacity-60"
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
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {user.name}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">{user.email}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {user.commuterLabel} · {user.homeArea}
            </p>
            {avatarError && (
              <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                {avatarError}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/60 text-red-700 dark:text-red-300 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors self-start sm:self-auto"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Log Out</span>
        </button>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Edit Profile Form */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-4">
            <User className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Profile Details
            </h3>
          </div>

          <form onSubmit={handleProfileSave} className="space-y-4">
            <div>
              <label
                htmlFor="profile-name"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1"
              >
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                maxLength={100}
                value={profileForm.name}
                onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="profile-home-area"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1"
              >
                Home Area
              </label>
              <input
                id="profile-home-area"
                type="text"
                maxLength={100}
                value={profileForm.homeArea}
                onChange={(e) => setProfileForm((p) => ({ ...p, homeArea: e.target.value }))}
                placeholder="e.g., Salkia, Howrah"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1"
              >
                Email Address
              </label>
              <input
                id="profile-email"
                type="email"
                disabled={!isDemoMode}
                value={profileForm.email}
                onChange={(e) => setProfileForm((p) => ({ ...p, email: e.target.value }))}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white disabled:opacity-65 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {profileError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{profileError}</p>
            )}
            {profileMessage && (
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{profileMessage}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={profileSaving}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              {profileSaving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{profileSaving ? 'Saving...' : 'Save Profile'}</span>
            </button>
          </form>
        </section>

        {/* Change Password Form */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-4">
            <Lock className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Change Password
            </h3>
          </div>

          <form onSubmit={handlePasswordSave} className="space-y-4">
            <div>
              <label
                htmlFor="current-password"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1"
              >
                Current Password
              </label>
              <input
                id="current-password"
                type="password"
                value={passwordForm.currentPassword}
                onChange={(e) =>
                  setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))
                }
                placeholder="Enter current password"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="new-password"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1"
              >
                New Password
              </label>
              <input
                id="new-password"
                type="password"
                value={passwordForm.newPassword}
                onChange={(e) => setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))}
                placeholder="Minimum 6 characters"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-new-password"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1"
              >
                Confirm New Password
              </label>
              <input
                id="confirm-new-password"
                type="password"
                value={passwordForm.confirmPassword}
                onChange={(e) =>
                  setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))
                }
                placeholder="Re-enter new password"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {passwordError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{passwordError}</p>
            )}
            {passwordMessage && (
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{passwordMessage}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={passwordBusy}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              {passwordBusy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>{passwordBusy ? 'Updating...' : 'Update Password'}</span>
            </button>
          </form>
        </section>
      </div>

      {/* Preferences Section */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
        <div className="p-5 sm:p-6">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Commute &amp; App Preferences
          </h3>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Customize notifications, preferred transit modes, language, and display theme.
          </p>
        </div>

        {/* Notification Permission & App Install */}
        <div className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Push Notifications &amp; App Install
            </p>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Manage Web Push arrival alerts, scheduled trips, and quiet hours.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton variant="compact" />
            <Link
              to="/notifications"
              className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              <span>Manage Alerts</span>
            </Link>
          </div>
        </div>

        {/* Preferred Transport Modes */}
        <div className="p-5 sm:p-6 space-y-3">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Preferred Transport Modes
            </p>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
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
                  className={`min-h-[40px] px-4 py-2 rounded-xl text-sm font-medium border transition-colors ${
                    active
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {mode}
                </button>
              );
            })}
          </div>
        </div>

        {/* Language & Dark Mode */}
        <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div>
            <label
              htmlFor="language-select"
              className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white mb-2"
            >
              <Globe className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <span>Language</span>
            </label>
            <select
              id="language-select"
              value={preferences.language}
              onChange={(e) => updatePreferences({ language: e.target.value })}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="English">English</option>
              <option value="Bengali">Bengali (বাংলা)</option>
              <option value="Hindi">Hindi (हिन्दी)</option>
            </select>
          </div>

          <div className="flex items-center justify-between gap-4 sm:pt-6">
            <div className="flex items-center gap-2.5">
              {preferences.darkMode ? (
                <Moon className="w-4 h-4 text-blue-400" aria-hidden="true" />
              ) : (
                <Sun className="w-4 h-4 text-amber-500" aria-hidden="true" />
              )}
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">Dark Mode</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {preferences.darkMode ? 'Dark theme active' : 'Light theme active'}
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={preferences.darkMode}
              aria-label="Toggle dark mode"
              onClick={() => updatePreferences({ darkMode: !preferences.darkMode })}
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                preferences.darkMode ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                  preferences.darkMode ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </section>

      {/* Account Data Export & Permanent Deletion */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
        <div className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Export Your CommuteBuddy Data
            </p>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Download a JSON copy of your profile, saved routes, scheduled alerts, and reports.
            </p>
            {exportError && (
              <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">
                {exportError}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={exportBusy}
            onClick={handleExportData}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-2 transition-colors"
          >
            {exportBusy ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Export my data</span>
          </button>
        </div>

        <div className="p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-red-700 dark:text-red-400">
              Delete My Account
            </p>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Permanently remove your account, saved routes, alerts, and uploaded files.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDeleteError('');
              setDeleteConfirmText('');
              setDeletePassword('');
              setShowDeleteModal(true);
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/60 text-red-700 dark:text-red-300 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>Delete my account</span>
          </button>
        </div>
      </section>

      {showDeleteModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
        >
          <form
            onSubmit={handleDeleteAccount}
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h3
                  id="delete-account-title"
                  className="font-display text-lg font-bold text-slate-900 dark:text-white"
                >
                  Delete your account permanently?
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  This action cannot be undone. All your saved routes, push subscriptions, and
                  profile data will be erased.
                </p>
              </div>
            </div>

            {!isDemoMode && (
              <div>
                <label
                  htmlFor="delete-password"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                >
                  Current Password
                </label>
                <input
                  id="delete-password"
                  type="password"
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="delete-confirm-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
              >
                Type <strong>DELETE</strong> to confirm
              </label>
              <input
                id="delete-confirm-input"
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="DELETE"
                className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-tabular"
              />
            </div>

            {deleteError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{deleteError}</p>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deleteBusy}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5"
              >
                {deleteBusy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{deleteBusy ? 'Deleting...' : 'Permanently Delete'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
