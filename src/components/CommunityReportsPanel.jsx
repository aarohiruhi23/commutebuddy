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
import { Badge, Button, Card } from './ui';
import {
  CROWD_LEVEL_META,
  evaluateReportVerification,
  formatReportAge,
  isWithinEditWindow,
  REPORT_TYPE_META,
} from '../services/communityService';

const verificationStyles = {
  'Matches live data': 'solid',
  'Community confirmed': 'outline',
  Unverified: 'muted',
  Disputed: 'muted',
  'Contradicts live data': 'critical',
};

const trustStyles = {
  Trusted: 'text-[#C084FC]',
  Regular: 'text-[#F5F0FF]/85',
  New: 'text-[#F5F0FF]/60',
};

const severityStyles = {
  critical:
    'bg-[#231C33] border-2 border-[#C084FC] text-[#F5F0FF] shadow-[0_0_24px_-8px_rgba(168,85,247,0.65)]',
  warning: 'bg-[#1A1527] border border-[#A855F7]/60 text-[#F5F0FF]',
  info: 'bg-[#1A1527]/70 border border-[rgba(168,85,247,0.24)] text-[#F5F0FF]/90',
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
    <Card as="section" aria-labelledby="community-reports-heading" className="space-y-5">
      {/* Clear separation header: Community report vs Official GPS */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" icon={<Users className="w-3.5 h-3.5" aria-hidden="true" />}>
              Community report
            </Badge>
            <span className="text-xs text-[#F5F0FF]/65">
              Separate from Official GPS · Expires after 45 mins
            </span>
          </div>
          <h3
            id="community-reports-heading"
            className="mt-2 font-display text-lg sm:text-xl font-bold text-[#F5F0FF]"
          >
            Live Commuter Updates
          </h3>
        </div>

        <Button
          type="button"
          size="sm"
          variant="primary"
          onClick={() => onOpenReportModal()}
          leftIcon={<Megaphone className="w-4 h-4" aria-hidden="true" />}
          className="whitespace-nowrap"
        >
          Report
        </Button>
      </div>

      {/* Active Official / Community Disruptions */}
      {disruptions.length > 0 && (
        <div className="space-y-2.5">
          {disruptions.map((d) => {
            const sevClass = severityStyles[d.severity] || severityStyles.info;
            const isOfficial = d.source === 'official';
            return (
              <div key={d.id} className={`rounded-xl p-4 flex items-start gap-3 ${sevClass}`}>
                {d.severity === 'info' ? (
                  <Info className="w-5 h-5 text-[#C084FC] shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertTriangle
                    className="w-5 h-5 text-[#C084FC] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#0B0912]/80 border border-[rgba(168,85,247,0.35)] text-[#C084FC]">
                      {isOfficial ? 'Official notice' : 'Community disruption'}
                    </span>
                    <p className="text-sm font-bold text-[#F5F0FF]">{d.title}</p>
                  </div>
                  <p className="mt-1 text-xs sm:text-sm text-[#F5F0FF]/80 leading-relaxed">
                    {d.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {actionError && (
        <p
          role="alert"
          className="rounded-xl border border-[#C084FC]/60 bg-[#231C33] px-3.5 py-2 text-xs font-medium text-[#F5F0FF]"
        >
          {actionError}
        </p>
      )}

      {/* Active Reports List */}
      {reports.length > 0 ? (
        <div className="divide-y divide-[rgba(168,85,247,0.16)] border border-[rgba(168,85,247,0.22)] rounded-2xl overflow-hidden">
          {reports.map((report) => {
            const meta = REPORT_TYPE_META[report.reportType] || REPORT_TYPE_META.other;
            const verification = evaluateReportVerification(report, liveTelemetry);
            const verVariant = verificationStyles[verification] || 'muted';
            const isOwn = report.userId === currentActorId;
            const canModify = isOwn && isWithinEditWindow(report.createdAt);
            const myVote = userVotes[report.id] || null;
            const isFlagged = flaggedReportIds.includes(report.id);

            return (
              <article
                key={report.id}
                className="p-4 sm:p-5 space-y-3 bg-[#0B0912]/45 hover:bg-[#1A1527]/55 transition-colors"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-[#F5F0FF]/65">
                        Community report
                      </span>
                      <span aria-hidden="true" className="text-[#C084FC]/45">
                        ·
                      </span>
                      <span className="text-xs font-mono-tabular text-[#F5F0FF]/65">
                        {formatReportAge(report.createdAt)}
                      </span>
                      <span aria-hidden="true" className="text-[#C084FC]/45">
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

                    <h4 className="font-display text-sm sm:text-base font-bold text-[#F5F0FF]">
                      {meta.label} · {report.busNumber} at {report.stopName}
                    </h4>
                  </div>

                  {/* Verification badge */}
                  <Badge
                    variant={verVariant}
                    className="whitespace-nowrap"
                    icon={
                      verification === 'Contradicts live data' ? (
                        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : verification === 'Matches live data' ||
                        verification === 'Community confirmed' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : null
                    }
                  >
                    {verification}
                  </Badge>
                </div>

                {report.crowdLevel && CROWD_LEVEL_META[report.crowdLevel] && (
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#231C33] text-[#C084FC] border border-[rgba(192,132,252,0.3)]">
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Crowd level: {CROWD_LEVEL_META[report.crowdLevel]}</span>
                  </p>
                )}

                {report.note && (
                  <p className="text-sm text-[#F5F0FF]/85 leading-relaxed">{report.note}</p>
                )}

                {/* Confirm / Dispute / Flag / 5-min Author Edit & Delete */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isOwn}
                      onClick={() => handleVote(report.id, 'confirm')}
                      title={isOwn ? 'You cannot vote on your own report' : 'Confirm this report'}
                      className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        myVote === 'confirm'
                          ? 'bg-gradient-to-r from-[#A855F7] to-[#C084FC] border-[#C084FC] text-[#0B0912]'
                          : 'border-[rgba(168,85,247,0.26)] bg-[#1A1527] text-[#F5F0FF]/85 hover:border-[#C084FC]/60'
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
                      className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        myVote === 'dispute'
                          ? 'bg-[#231C33] border-2 border-[#C084FC] text-[#F5F0FF]'
                          : 'border-[rgba(168,85,247,0.26)] bg-[#1A1527] text-[#F5F0FF]/85 hover:border-[#C084FC]/60'
                      }`}
                    >
                      <ThumbsDown className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Dispute ({report.disputeCount})</span>
                    </button>

                    <button
                      type="button"
                      disabled={isFlagged}
                      onClick={() => handleFlag(report.id)}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[rgba(168,85,247,0.2)] bg-[#120F1C] text-xs font-medium text-[#F5F0FF]/65 hover:text-[#F5F0FF] hover:border-[#C084FC]/60 disabled:opacity-50 inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isFlagged ? 'Flagged' : 'Flag'}</span>
                    </button>
                  </div>

                  {canModify && (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => onEditReport(report)}
                        leftIcon={<Edit3 className="w-3.5 h-3.5" aria-hidden="true" />}
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        onClick={() => handleDelete(report.id)}
                        leftIcon={<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
                      >
                        Delete
                      </Button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl bg-[#0B0912]/60 border border-dashed border-[rgba(168,85,247,0.26)] p-6 text-center text-sm text-[#F5F0FF]/65">
          No recent community reports in the last 45 minutes. Tap{' '}
          <strong className="text-[#C084FC]">Report</strong> to share what you see at your stop.
        </div>
      )}
    </Card>
  );
}
