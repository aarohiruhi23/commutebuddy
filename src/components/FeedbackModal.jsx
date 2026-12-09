import { useState } from 'react';
import { CheckCircle2, MessageSquareHeart, Star } from 'lucide-react';
import { BRAND } from '../config/brand';
import { useApp } from '../context/AppContext';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { validateFeedbackPayload } from '../utils/validators';
import { BottomSheet, Button, Textarea, Toast } from './ui';

function StarScale({ label, value, onChange, idPrefix }) {
  return (
    <div>
      <span className="block text-xs font-semibold text-[#F5F0FF]/85 mb-2">{label}</span>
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
              className={`min-h-[44px] min-w-[44px] px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1 transition-all cursor-pointer ${
                active
                  ? 'bg-gradient-to-br from-[#A855F7] to-[#C084FC] border-[#C084FC] text-[#0B0912]'
                  : 'bg-[#1A1527] border-[rgba(168,85,247,0.24)] text-[#F5F0FF]/80 hover:bg-[#231C33] hover:border-[#C084FC]/50'
              }`}
            >
              <Star
                className={`w-3.5 h-3.5 ${active ? 'fill-current' : 'text-[#C084FC]'}`}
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
    <BottomSheet
      isOpen={isOpen}
      onClose={handleClose}
      title={`Help improve ${BRAND.name}`}
      subtitle="Tell us how accurate the ETAs and arrival notifications felt on your commute."
    >
      <div className="space-y-5">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C084FC]">
          <MessageSquareHeart className="w-4 h-4" aria-hidden="true" />
          <span>Pilot Feedback</span>
        </div>

        {submitted ? (
          <div className="rounded-2xl bg-[#1A1527] border border-[rgba(192,132,252,0.4)] p-6 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-[#C084FC] mx-auto" aria-hidden="true" />
            <h3 className="font-display text-lg font-bold text-[#F5F0FF]">
              Thank you for your feedback!
            </h3>
            <p className="text-sm text-[#F5F0FF]/72">
              Your response helps us tune live arrival estimates and alerts before wider release.
            </p>
            <Button onClick={handleClose}>Done</Button>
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

            <Textarea
              id="feedback-bugs"
              label="Any bugs or confusing screens? (optional)"
              rows={2}
              maxLength={1000}
              value={bugs}
              onChange={(e) => setBugs(e.target.value)}
              placeholder="Describe what happened and which stop/bus you were checking..."
            />

            <Textarea
              id="feedback-ideas"
              label="Ideas or missing routes? (optional)"
              rows={2}
              maxLength={1000}
              value={ideas}
              onChange={(e) => setIdeas(e.target.value)}
              placeholder="Which routes or features would help your daily trip?"
            />

            {errorMsg && (
              <Toast variant="warning">
                <span className="text-xs font-medium">{errorMsg}</span>
              </Toast>
            )}

            <div className="flex items-center gap-3 pt-1">
              <Button variant="secondary" onClick={handleClose}>
                Cancel
              </Button>
              <Button type="submit" loading={submitting} className="flex-1">
                {submitting ? 'Sending...' : 'Submit Feedback'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </BottomSheet>
  );
}
