import { useState } from 'react';
import { CheckCircle2, Loader2, MessageSquareHeart, Star, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { validateFeedbackPayload } from '../utils/validators';

function StarScale({ label, value, onChange, idPrefix }) {
  return (
    <div>
      <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
        {label}
      </span>
      <div className="flex items-center gap-2" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((score) => {
          const active = value === score;
          return (
            <button
              key={`${idPrefix}_${score}`}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(score)}
              className={`min-h-[42px] min-w-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors ${
                active
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Star
                className={`w-3.5 h-3.5 ${active ? 'fill-current' : 'text-amber-500'}`}
                aria-hidden="true"
              />
              <span>{score}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function FeedbackModal({ isOpen, onClose }) {
  const { supabaseSession, isDemoMode } = useApp();
  const [etaRating, setEtaRating] = useState(5);
  const [notificationRating, setNotificationRating] = useState(5);
  const [bugs, setBugs] = useState('');
  const [ideas, setIdeas] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen) return null;

  const handleClose = () => {
    setSubmitted(false);
    setErrorMsg('');
    onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMsg('');

    const checked = validateFeedbackPayload({ etaRating, notificationRating, bugs, ideas });
    if (!checked.valid) {
      setErrorMsg(checked.error);
      return;
    }

    setSubmitting(true);
    try {
      if (isSupabaseConfigured && supabase && !isDemoMode) {
        const { error } = await supabase.from('feedback').insert({
          user_id: supabaseSession?.user?.id || null,
          eta_accuracy_rating: checked.value.etaRating,
          notification_usefulness_rating: checked.value.notificationRating,
          bugs_found: checked.value.bugs || null,
          feature_ideas: checked.value.ideas || null,
          app_version: 'pilot-v1',
        });
        if (error) throw error;
      }

      setSubmitted(true);
      setBugs('');
      setIdeas('');
    } catch (err) {
      setErrorMsg(err.message || 'Unable to save feedback right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-modal-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                <MessageSquareHeart className="w-4 h-4" aria-hidden="true" />
                <span>Pilot Feedback</span>
              </div>
              <h2
                id="feedback-modal-title"
                className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white"
              >
                Help improve CommuteBuddy
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Tell us how accurate the ETAs and arrival notifications felt on your commute.
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close feedback dialog"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {submitted ? (
            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-6 text-center space-y-3">
              <CheckCircle2
                className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mx-auto"
                aria-hidden="true"
              />
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Thank you for your feedback!
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Your response helps us tune live arrival estimates and alerts before wider release.
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <StarScale
                idPrefix="eta"
                label="How accurate were the bus ETAs? (1 = poor, 5 = spot on)"
                value={etaRating}
                onChange={setEtaRating}
              />

              <StarScale
                idPrefix="notif"
                label="How useful were the arrival notifications? (1 = not useful, 5 = very helpful)"
                value={notificationRating}
                onChange={setNotificationRating}
              />

              <div>
                <label
                  htmlFor="feedback-bugs"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Any bugs or confusing screens? (optional)
                </label>
                <textarea
                  id="feedback-bugs"
                  rows={2}
                  maxLength={1000}
                  value={bugs}
                  onChange={(e) => setBugs(e.target.value)}
                  placeholder="Describe what happened and which stop/bus you were checking..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="feedback-ideas"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Ideas or missing routes? (optional)
                </label>
                <textarea
                  id="feedback-ideas"
                  rows={2}
                  maxLength={1000}
                  value={ideas}
                  onChange={(e) => setIdeas(e.target.value)}
                  placeholder="Which routes or features would help your daily trip?"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                />
              </div>

              {errorMsg && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">{errorMsg}</p>
              )}

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleClose}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 min-h-[44px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{submitting ? 'Sending...' : 'Submit Feedback'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
