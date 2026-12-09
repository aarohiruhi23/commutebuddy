import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bus,
  CheckCircle2,
  Clock,
  Construction,
  Loader2,
  MessageSquarePlus,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { validateReportNote } from '../utils/validators';

const REPORT_BUTTONS = [
  {
    type: 'bus_arrived',
    label: 'Bus arrived',
    icon: CheckCircle2,
    tone: 'border-emerald-200 bg-emerald-50/70 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200',
  },
  {
    type: 'bus_delayed',
    label: 'Bus is delayed',
    icon: Clock,
    tone: 'border-orange-200 bg-orange-50/70 text-orange-800 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-200',
  },
  {
    type: 'overcrowded',
    label: 'Bus is overcrowded',
    icon: Users,
    tone: 'border-amber-200 bg-amber-50/70 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200',
  },
  {
    type: 'not_operating',
    label: 'Bus not operating',
    icon: WifiOff,
    tone: 'border-red-200 bg-red-50/70 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200',
  },
  {
    type: 'road_blocked',
    label: 'Road blocked',
    icon: Construction,
    tone: 'border-red-200 bg-red-50/70 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200',
  },
  {
    type: 'other',
    label: 'Other',
    icon: MessageSquarePlus,
    tone: 'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200',
  },
];

const CROWD_OPTIONS = [
  { id: 'seats_available', label: 'Seats available' },
  { id: 'standing_room', label: 'Standing room' },
  { id: 'very_crowded', label: 'Very crowded' },
];

export default function ReportModalSheet({
  isOpen,
  onClose,
  onSubmit,
  busNumber = 'Bus 56',
  busId = null,
  stops = [],
  defaultStopId = '',
  defaultStopName = '',
  editingReport = null,
}) {
  const [reportType, setReportType] = useState('bus_delayed');
  const [crowdLevel, setCrowdLevel] = useState('standing_room');
  const [stopId, setStopId] = useState(defaultStopId || '');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    if (editingReport) {
      setReportType(editingReport.reportType || 'bus_delayed');
      setCrowdLevel(editingReport.crowdLevel || 'standing_room');
      setStopId(editingReport.stopId || defaultStopId || stops[0]?.id || '');
      setNote(editingReport.note || '');
    } else {
      setReportType('bus_delayed');
      setCrowdLevel('standing_room');
      setStopId(defaultStopId || stops[0]?.id || '');
      setNote('');
    }
  }, [isOpen, editingReport, defaultStopId, stops]);

  if (!isOpen) return null;

  const selectedStop =
    stops.find((s) => s.id === stopId) ||
    stops.find((s) => s.name === defaultStopName) ||
    stops[0] ||
    null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMsg('');

    const noteCheck = validateReportNote(note);
    if (!noteCheck.valid) {
      setErrorMsg(noteCheck.error);
      return;
    }

    setSubmitting(true);

    try {
      const stopCoords =
        selectedStop?.coords ||
        (selectedStop?.lat != null ? [selectedStop.lat, selectedStop.lng] : null);

      await onSubmit({
        busId,
        busNumber,
        stopId: selectedStop?.id || stopId || null,
        stopName: selectedStop?.name || defaultStopName || 'Selected stop',
        reportType,
        crowdLevel: reportType === 'overcrowded' ? crowdLevel : null,
        note: noteCheck.value,
        latitude: stopCoords ? stopCoords[0] : null,
        longitude: stopCoords ? stopCoords[1] : null,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Could not submit report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-sheet-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="p-5 sm:p-6 space-y-5">
          {/* Mobile drag handle */}
          <div className="sm:hidden w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto" />

          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                <Bus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Community Report · {busNumber}</span>
              </div>
              <h2
                id="report-sheet-title"
                className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white"
              >
                {editingReport ? 'Edit your report' : 'What are you seeing right now?'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Shared with fellow commuters for 45 mins. Clearly labeled separately from Official
                GPS.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close report sheet"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Large 6-option report type grid */}
            <div className="grid grid-cols-2 gap-2.5">
              {REPORT_BUTTONS.map((item) => {
                const Icon = item.icon;
                const active = reportType === item.type;
                return (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => setReportType(item.type)}
                    aria-pressed={active}
                    className={`min-h-[56px] px-3.5 py-3 rounded-xl border-2 text-left flex items-center gap-2.5 transition-all ${
                      active
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-white ring-2 ring-blue-600/20'
                        : `${item.tone} hover:opacity-90`
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <span className="text-xs sm:text-sm font-semibold leading-tight">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Overcrowding level picker */}
            {reportType === 'overcrowded' && (
              <div className="rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                  How crowded is {busNumber}?
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {CROWD_OPTIONS.map((lvl) => {
                    const chosen = crowdLevel === lvl.id;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => setCrowdLevel(lvl.id)}
                        aria-pressed={chosen}
                        className={`min-h-[42px] px-2.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                          chosen
                            ? 'bg-amber-600 border-amber-600 text-white'
                            : 'bg-white dark:bg-slate-900 border-amber-200 dark:border-amber-800 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {lvl.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Stop selector */}
            {!editingReport && stops.length > 0 && (
              <div>
                <label
                  htmlFor="report-stop-select"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Stop / Location
                </label>
                <select
                  id="report-stop-select"
                  value={selectedStop?.id || ''}
                  onChange={(e) => setStopId(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {stops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Optional short note */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="report-note"
                  className="text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Short Note (optional)
                </label>
                <span className="text-[11px] font-mono-tabular text-slate-400">
                  {note.length}/200
                </span>
              </div>
              <textarea
                id="report-note"
                rows={2}
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Traffic jam near bridge entrance, or bus full at Golabari"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 resize-none"
              />
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 min-h-[46px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{editingReport ? 'Save Changes' : 'Submit Community Report'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
