import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Globe, Lock, LogOut, Moon, Sun, User } from 'lucide-react';
import { useApp } from '../context/AppContext';

const transportModeChoices = ['Bus', 'Local Train', 'Metro', 'Walking'];

export default function ProfilePage() {
  const { user, updateProfile, preferences, updatePreferences, logout } = useApp();
  const navigate = useNavigate();

  const [profileForm, setProfileForm] = useState({
    name: user.name,
    email: user.email,
  });
  const [profileMessage, setProfileMessage] = useState('');
  const [profileError, setProfileError] = useState('');

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const handleProfileSave = (event) => {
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
    updateProfile({
      name: profileForm.name.trim(),
      email: profileForm.email.trim(),
    });
    setProfileError('');
    setProfileMessage('Profile details updated in demo session.');
  };

  const handlePasswordSave = (event) => {
    event.preventDefault();
    if (!passwordForm.currentPassword || passwordForm.newPassword.length < 6) {
      setPasswordError('Enter your current password and a new password of at least 6 characters.');
      setPasswordMessage('');
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('New passwords do not match.');
      setPasswordMessage('');
      return;
    }
    setPasswordError('');
    setPasswordMessage('Password updated (UI demo only).');
    setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
  };

  const toggleTransportMode = (mode) => {
    const current = preferences.preferredModes;
    const exists = current.includes(mode);
    const next = exists ? current.filter((m) => m !== mode) : [...current, mode];
    updatePreferences({ preferredModes: next });
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* User Overview Header */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={user.avatarUrl}
            alt={user.name}
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
          />
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              {user.name}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">{user.email}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {user.commuterLabel} · {user.homeArea}
            </p>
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
                value={profileForm.name}
                onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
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
                value={profileForm.email}
                onChange={(e) => setProfileForm((p) => ({ ...p, email: e.target.value }))}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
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
              className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
            >
              Save Profile
            </button>
          </form>
        </section>

        {/* Change Password Form (UI only) */}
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
              className="min-h-[44px] px-5 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 dark:hover:bg-slate-600 text-white text-sm font-semibold transition-colors"
            >
              Update Password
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

        {/* Notification Permission Toggle */}
        <div className="p-5 sm:p-6 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Notification Permission
            </p>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Allow CommuteBuddy to show browser push alerts when buses approach.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.pushPermission}
            aria-label="Notification permission"
            onClick={() =>
              updatePreferences({ pushPermission: !preferences.pushPermission })
            }
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              preferences.pushPermission ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              aria-hidden="true"
              className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                preferences.pushPermission ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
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
    </div>
  );
}
