import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bus,
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import {
  assignBusDriver,
  createOfficialDisruption,
  fetchAdminOverview,
  moderateReportStatus,
  toggleDisruptionActive,
} from '../services/accountService';

export default function AdminPage() {
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  const [reports, setReports] = useState([]);
  const [disruptions, setDisruptions] = useState([]);
  const [buses, setBuses] = useState([]);
  const [driverProfiles, setDriverProfiles] = useState([]);

  const [disruptionForm, setDisruptionForm] = useState({
    busId: '',
    title: '',
    description: '',
    severity: 'warning',
  });
  const [submittingDisruption, setSubmittingDisruption] = useState(false);

  const [driverAssignments, setDriverAssignments] = useState({});

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const overview = await fetchAdminOverview();
      if (overview) {
        setReports(overview.reports);
        setDisruptions(overview.disruptions);
        setBuses(overview.buses);
        setDriverProfiles(overview.driverProfiles);
        const map = {};
        overview.buses.forEach((b) => {
          map[b.id] = b.driver_id || '';
        });
        setDriverAssignments(map);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Unable to load admin moderation data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleModerateReport = async (reportId, nextStatus) => {
    setErrorMsg('');
    setActionMsg('');
    try {
      await moderateReportStatus(reportId, nextStatus);
      setReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, status: nextStatus } : r)));
      setActionMsg(`Report marked as ${nextStatus}.`);
    } catch (err) {
      setErrorMsg(err.message || 'Could not update report status.');
    }
  };

  const handleCreateDisruption = async (event) => {
    event.preventDefault();
    if (!disruptionForm.title.trim() || !disruptionForm.description.trim()) {
      setErrorMsg('Disruption title and description are required.');
      return;
    }
    setSubmittingDisruption(true);
    setErrorMsg('');
    setActionMsg('');
    try {
      const created = await createOfficialDisruption(disruptionForm);
      if (created) {
        setDisruptions((prev) => [created, ...prev]);
      }
      setDisruptionForm({ busId: '', title: '', description: '', severity: 'warning' });
      setActionMsg('Official service disruption published.');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to publish official disruption.');
    } finally {
      setSubmittingDisruption(false);
    }
  };

  const handleToggleDisruption = async (id, currentActive) => {
    setErrorMsg('');
    try {
      await toggleDisruptionActive(id, !currentActive);
      setDisruptions((prev) =>
        prev.map((d) => (d.id === id ? { ...d, is_active: !currentActive } : d))
      );
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update disruption.');
    }
  };

  const handleAssignDriver = async (busId) => {
    setErrorMsg('');
    setActionMsg('');
    try {
      const nextDriverId = driverAssignments[busId]?.trim() || null;
      await assignBusDriver(busId, nextDriverId);
      setBuses((prev) => prev.map((b) => (b.id === busId ? { ...b, driver_id: nextDriverId } : b)));
      setActionMsg('Bus driver assignment saved.');
    } catch (err) {
      setErrorMsg(err.message || 'Could not assign driver ID.');
    }
  };

  const flaggedReports = reports.filter((r) => r.flagCount > 0 || r.status === 'hidden');

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
            <ShieldAlert className="w-4 h-4" aria-hidden="true" />
            <span>Administrator Console</span>
          </div>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
            Moderation, Disruptions &amp; Fleet Assignment
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/health"
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5"
          >
            <Activity
              className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <span>System Health</span>
          </Link>
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-4 text-sm text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {actionMsg && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 text-sm text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{actionMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 flex items-center justify-center gap-3 text-sm text-slate-600 dark:text-slate-300">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" aria-hidden="true" />
          <span>Loading moderation queue...</span>
        </div>
      ) : (
        <>
          {/* 1. Flagged & Moderated Community Reports */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Flag className="w-4 h-4 text-orange-600 dark:text-orange-400" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Flagged &amp; Hidden Community Reports ({flaggedReports.length})
                </h3>
              </div>
            </div>

            {flaggedReports.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No flagged or hidden reports right now.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {flaggedReports.map((r) => (
                  <div
                    key={r.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                          {r.report_type}
                        </span>
                        <span className="font-semibold text-orange-600 dark:text-orange-400">
                          {r.flagCount} {r.flagCount === 1 ? 'flag' : 'flags'}
                        </span>
                        <span className="text-slate-500">Status: {r.status}</span>
                      </div>
                      <p className="text-sm text-slate-800 dark:text-slate-100">
                        {r.note || 'No note provided'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {r.status !== 'hidden' ? (
                        <button
                          type="button"
                          onClick={() => handleModerateReport(r.id, 'hidden')}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Hide</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleModerateReport(r.id, 'active')}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Restore</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 2. Official Service Disruptions */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-2">
              <AlertTriangle
                className="w-4 h-4 text-blue-600 dark:text-blue-400"
                aria-hidden="true"
              />
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Official Service Disruptions
              </h3>
            </div>

            <form
              onSubmit={handleCreateDisruption}
              className="grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <div>
                <label
                  htmlFor="disr-title"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Notice Title
                </label>
                <input
                  id="disr-title"
                  type="text"
                  maxLength={120}
                  value={disruptionForm.title}
                  onChange={(e) => setDisruptionForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g., Howrah Bridge lane maintenance"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="disr-severity"
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1"
                  >
                    Severity
                  </label>
                  <select
                    id="disr-severity"
                    value={disruptionForm.severity}
                    onChange={(e) => setDisruptionForm((p) => ({ ...p, severity: e.target.value }))}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="info">Info</option>
                    <option value="warning">Warning</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="disr-bus"
                    className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1"
                  >
                    Affected Bus
                  </label>
                  <select
                    id="disr-bus"
                    value={disruptionForm.busId}
                    onChange={(e) => setDisruptionForm((p) => ({ ...p, busId: e.target.value }))}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  >
                    <option value="">All routes</option>
                    {buses.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.bus_number}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="disr-desc"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1"
                >
                  Details
                </label>
                <textarea
                  id="disr-desc"
                  rows={2}
                  maxLength={500}
                  value={disruptionForm.description}
                  onChange={(e) =>
                    setDisruptionForm((p) => ({ ...p, description: e.target.value }))
                  }
                  placeholder="Describe expected delays or diversion details..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={submittingDisruption}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{submittingDisruption ? 'Publishing...' : 'Publish Official Notice'}</span>
                </button>
              </div>
            </form>

            {disruptions.length > 0 && (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {disruptions.map((d) => (
                  <div key={d.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold uppercase px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                          {d.source} · {d.severity}
                        </span>
                        <span
                          className={
                            d.is_active ? 'text-emerald-600 font-semibold' : 'text-slate-400'
                          }
                        >
                          {d.is_active ? 'Active' : 'Resolved'}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">
                        {d.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{d.description}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleDisruption(d.id, d.is_active)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {d.is_active ? 'Mark Resolved' : 'Re-activate'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. Driver Assignment to Buses */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Bus className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Assign Drivers to Buses
              </h3>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {buses.map((bus) => (
                <div
                  key={bus.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {bus.bus_number}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{bus.operator}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Assign driver for ${bus.bus_number}`}
                      value={driverAssignments[bus.id] || ''}
                      onChange={(e) =>
                        setDriverAssignments((p) => ({ ...p, [bus.id]: e.target.value }))
                      }
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs sm:text-sm"
                    >
                      <option value="">Unassigned</option>
                      {driverProfiles.map((prof) => (
                        <option key={prof.id} value={prof.id}>
                          {prof.full_name} ({prof.role})
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => handleAssignDriver(bus.id)}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Save</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
