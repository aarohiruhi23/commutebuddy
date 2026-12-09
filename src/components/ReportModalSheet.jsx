import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bus,
  CheckCircle2,
  Clock,
  Construction,
  MessageSquarePlus,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { Button, IconButton, Select, Textarea } from './ui';
import { validateReportNote } from '../utils/validators';

const REPORT_BUTTONS = [
  {
    type: 'bus_arrived',
    label: 'Bus arrived',
    icon: CheckCircle2,
    tone: 'border-[rgba(168,85,247,0.34)] bg-[#1A1527] text-[#F5F0FF]',
  },
  {
    type: 'bus_delayed',
    label: 'Bus is delayed',
    icon: Clock,
    tone: 'border-[rgba(168,85,247,0.26)] bg-[#1A1527]/80 text-[#F5F0FF]',
  },
  {
    type: 'overcrowded',
    label: 'Bus is overcrowded',
    icon: Users,
    tone: 'border-[rgba(192,132,252,0.32)] bg-[#1A1527] text-[#F5F0FF]',
  },
  {
    type: 'not_operating',
    label: 'Bus not operating',
    icon: WifiOff,
    tone: 'border-dashed border-[rgba(168,85,247,0.38)] bg-[#120F1C] text-[#F5F0FF]/90',
  },
  {
    type: 'road_blocked',
    label: 'Road blocked',
    icon: Construction,
    tone: 'border-dashed border-[rgba(192,132,252,0.42)] bg-[#120F1C] text-[#F5F0FF]/90',
  },
  {
    type: 'other',
    label: 'Other',
    icon: MessageSquarePlus,
    tone: 'border-[rgba(168,85,247,0.2)] bg-[#120F1C] text-[#F5F0FF]/80',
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B0912]/80 backdrop-blur-md p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg bg-[#120F1C] border-t sm:border border-[rgba(168,85,247,0.3)] rounded-t-3xl sm:rounded-3xl shadow-[0_24px_60px_rgba(5,3,10,0.95)] max-h-[92vh] overflow-y-auto">
        <div className="p-5 sm:p-6 space-y-5">
          {/* Mobile drag handle */}
          <div className="sm:hidden w-12 h-1.5 rounded-full bg-[rgba(192,132,252,0.35)] mx-auto" />

          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C084FC]">
                <Bus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Community Report · {busNumber}</span>
              </div>
              <h2
                id="report-sheet-title"
                className="mt-1 font-display text-xl font-bold text-[#F5F0FF]"
              >
                {editingReport ? 'Edit your report' : 'What are you seeing right now?'}
              </h2>
              <p className="mt-0.5 text-xs text-[#F5F0FF]/65">
                Shared with fellow commuters for 45 mins. Clearly labeled separately from Official
                GPS.
              </p>
            </div>
            <IconButton label="Close report sheet" variant="surface" onClick={onClose}>
              <X className="w-4 h-4" aria-hidden="true" />
            </IconButton>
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
                    className={`min-h-[56px] px-3.5 py-3 rounded-xl border-2 text-left flex items-center gap-2.5 transition-all cursor-pointer ${
                      active
                        ? 'border-[#C084FC] bg-[#231C33] text-[#F5F0FF] shadow-[0_0_20px_-6px_rgba(168,85,247,0.6)]'
                        : `${item.tone} hover:border-[#A855F7]/60`
                    }`}
                  >
                    <Icon
                      className={`w-5 h-5 shrink-0 ${active ? 'text-[#C084FC]' : 'text-[#C084FC]/80'}`}
                      aria-hidden="true"
                    />
                    <span className="text-xs sm:text-sm font-semibold leading-tight">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Overcrowding level picker */}
            {reportType === 'overcrowded' && (
              <div className="rounded-xl bg-[#1A1527] border border-[rgba(192,132,252,0.32)] p-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-[#F5F0FF]">How crowded is {busNumber}?</p>
                <div className="grid grid-cols-3 gap-2">
                  {CROWD_OPTIONS.map((lvl) => {
                    const chosen = crowdLevel === lvl.id;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => setCrowdLevel(lvl.id)}
                        aria-pressed={chosen}
                        className={`min-h-[42px] px-2.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                          chosen
                            ? 'bg-gradient-to-br from-[#A855F7] to-[#C084FC] border-[#C084FC] text-[#0B0912] font-bold'
                            : 'bg-[#120F1C] border-[rgba(168,85,247,0.24)] text-[#F5F0FF]/80 hover:border-[#C084FC]/60'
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
              <Select
                id="report-stop-select"
                label="Stop / Location"
                value={selectedStop?.id || ''}
                onChange={(e) => setStopId(e.target.value)}
              >
                {stops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            )}

            {/* Optional short note */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="report-note" className="text-xs font-semibold text-[#F5F0FF]/85">
                  Short Note (optional)
                </label>
                <span className="text-[11px] font-mono-tabular text-[#F5F0FF]/55">
                  {note.length}/200
                </span>
              </div>
              <Textarea
                id="report-note"
                rows={2}
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Traffic jam near bridge entrance, or bus full at Golabari"
                textareaClassName="resize-none"
              />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl bg-[#231C33] border-2 border-[#C084FC] p-3 text-xs text-[#F5F0FF] flex items-start gap-2"
              >
                <AlertTriangle
                  className="w-4 h-4 text-[#C084FC] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center gap-3 pt-1">
              <Button type="button" variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={submitting} className="flex-1">
                {editingReport ? 'Save Changes' : 'Submit Community Report'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
