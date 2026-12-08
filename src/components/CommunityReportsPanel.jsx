import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Flag,
  Info,
  Megaphone,
  ShieldAlert,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Users,
} from 'lucide-react';
import {
  CROWD_LEVEL_META,
  evaluateReportVerification,
  formatReportAge,
  isWithinEditWindow,
  REPORT_TYPE_META,
} from '../services/communityService';

const verificationStyles = {
  'Matches live data':
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  'Community confirmed':
    'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800',
  Unverified:
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  Disputed:
    'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800',
  'Contradicts live data':
    'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-800',
};

const trustStyles = {
  Trusted: 'text-emerald-700 dark:text-emerald-400',
  Regular: 'text-blue-700 dark:text-blue-400',
  New: 'text-slate-500 dark:text-slate-400',
};

const severityStyles = {
  critical:
    'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200',
  warning:
    'bg-orange-50 dark:bg-orange-950/40 border-orange-200 dark:border-orange-800 text-orange-900 dark:text-orange-200',
  info: 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200',
};

export default function CommunityReportsPanel({
  reports = [],
  disruptions = [],
  liveTelemetry = null,
  currentActorId,
  userVotes = {},
  flaggedReportIds = [],
  onOpenReportModal,
  onEditReport,
  onDeleteReport,
  onVoteReport,
  onFlagReport,
}) {
  const [actionError, setActionError] = useState('');

  const handleVote = async (reportId, vote) => {
    setActionError('');
    try {
      await onVoteReport(reportId, vote);
    } catch (err) {
      setActionError(err.message || 'Unable to submit vote.');
    }
  };

  const handleFlag = async (reportId) => {
    setActionError('');
    try {
      await onFlagReport(reportId, 'inaccurate_or_spam');
    } catch (err) {
      setActionError(err.message || 'Unable to flag report.');
    }
  };

  const handleDelete = async (reportId) => {
    setActionError('');
    try {
      await onDeleteReport(reportId);
    } catch (err) {
      setActionError(err.message || 'Unable to delete report.');
    }
  };

  return (
    <section
      aria-labelledby="community-reports-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
    >
      {/* Clear separation header: Community report vs Official GPS */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Community report</span>
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Separate from Official GPS · Expires after 45 mins
            </span>
          </div>
          <h3
            id="community-reports-heading"
            className="mt-1.5 font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white"
          >
            Live Commuter Updates
          </h3>
        </div>

        <button
          type="button"
          onClick={() => onOpenReportModal()}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
        >
          <Megaphone className="w-4 h-4" aria-hidden="true" />
          <span>Report</span>
        </button>
      </div>

      {/* Active Official / Community Disruptions */}
      {disruptions.length > 0 && (
        <div className="space-y-2.5">
          {disruptions.map((d) => {
            const sevClass = severityStyles[d.severity] || severityStyles.info;
            const isOfficial = d.source === 'official';
            return (
              <div
                key={d.id}
                className={`rounded-xl border p-4 flex items-start gap-3 ${sevClass}`}
              >
                {d.severity === 'info' ? (
                  <Info className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-white/80 dark:bg-slate-900/70">
                      {isOfficial ? 'Official notice' : 'Community disruption'}
                    </span>
                    <p className="text-sm font-bold">{d.title}</p>
                  </div>
                  <p className="mt-1 text-xs sm:text-sm opacity-90 leading-relaxed">
                    {d.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {actionError && (
        <p className="text-xs font-medium text-red-600 dark:text-red-400">{actionError}</p>
      )}

      {/* Active Reports List */}
      {reports.length > 0 ? (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          {reports.map((report) => {
            const meta = REPORT_TYPE_META[report.reportType] || REPORT_TYPE_META.other;
            const verification = evaluateReportVerification(report, liveTelemetry);
            const verClass = verificationStyles[verification] || verificationStyles.Unverified;
            const isOwn = report.userId === currentActorId;
            const canModify = isOwn && isWithinEditWindow(report.createdAt);
            const myVote = userVotes[report.id] || null;
            const isFlagged = flaggedReportIds.includes(report.id);

            return (
              <article key={report.id} className="p-4 sm:p-5 space-y-3 bg-white dark:bg-slate-900">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Community report
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                      <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                        {formatReportAge(report.createdAt)}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                      <span
                        className={`text-xs font-semibold inline-flex items-center gap-1 ${
                          trustStyles[report.reporterTrustLevel] || trustStyles.New
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{report.reporterTrustLevel} reporter</span>
                      </span>
                    </div>

                    <h4 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      {meta.label} · {report.busNumber} at {report.stopName}
                    </h4>
                  </div>

                  {/* Verification badge */}
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border whitespace-nowrap ${verClass}`}
                  >
                    {verification === 'Contradicts live data' ? (
                      <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : verification === 'Matches live data' ||
                      verification === 'Community confirmed' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : null}
                    <span>{verification}</span>
                  </span>
                </div>

                {report.crowdLevel && CROWD_LEVEL_META[report.crowdLevel] && (
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Crowd level: {CROWD_LEVEL_META[report.crowdLevel]}</span>
                  </p>
                )}

                {report.note && (
                  <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    {report.note}
                  </p>
                )}

                {/* Confirm / Dispute / Flag / 5-min Author Edit & Delete */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isOwn}
                      onClick={() => handleVote(report.id, 'confirm')}
                      title={isOwn ? 'You cannot vote on your own report' : 'Confirm this report'}
                      className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 ${
                        myVote === 'confirm'
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Confirm ({report.confirmCount})</span>
                    </button>

                    <button
                      type="button"
                      disabled={isOwn}
                      onClick={() => handleVote(report.id, 'dispute')}
                      title={isOwn ? 'You cannot vote on your own report' : 'Dispute this report'}
                      className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 ${
                        myVote === 'dispute'
                          ? 'bg-orange-600 border-orange-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <ThumbsDown className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Dispute ({report.disputeCount})</span>
                    </button>

                    <button
                      type="button"
                      disabled={isFlagged}
                      onClick={() => handleFlag(report.id)}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-red-600 hover:border-red-200 disabled:opacity-50 inline-flex items-center gap-1 transition-colors"
                    >
                      <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isFlagged ? 'Flagged' : 'Flag'}</span>
                    </button>
                  </div>

                  {canModify && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEditReport(report)}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(report.id)}
                        className="min-h-[36px] px-3 py-1.5 rounded-xl border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Delete</span>
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-6 text-center text-sm text-slate-500 dark:text-slate-400">
          No recent community reports in the last 45 minutes. Tap <strong>Report</strong> to share
          what you see at your stop.
        </div>
      )}
    </section>
  );
}
