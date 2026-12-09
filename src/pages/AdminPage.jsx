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
import { Badge, Button, Card, Input, Select, Textarea } from '../components/ui';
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
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C084FC]">
            <ShieldAlert className="w-4 h-4" aria-hidden="true" />
            <span>Administrator Console</span>
          </div>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#F5F0FF] tracking-tight">
            Moderation, Disruptions &amp; Fleet Assignment
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/health"
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[rgba(168,85,247,0.34)] bg-[#1A1527] hover:bg-[#231C33] text-xs sm:text-sm font-semibold text-[#F5F0FF] inline-flex items-center gap-1.5 transition-colors"
          >
            <Activity className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
            <span>System Health</span>
          </Link>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={loadData}
            disabled={loading}
            leftIcon={
              <RefreshCw
                className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            }
          >
            Refresh
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-[#231C33] border-2 border-[#C084FC] p-4 text-sm text-[#F5F0FF]"
        >
          {errorMsg}
        </div>
      )}

      {actionMsg && (
        <div className="rounded-xl bg-[#1A1527] border border-[#A855F7]/60 p-4 text-sm text-[#F5F0FF] flex items-center gap-2 shadow-[0_0_24px_-10px_rgba(168,85,247,0.5)]">
          <CheckCircle2 className="w-4 h-4 text-[#C084FC] shrink-0" aria-hidden="true" />
          <span>{actionMsg}</span>
        </div>
      )}

      {loading ? (
        <Card className="p-10 flex items-center justify-center gap-3 text-sm text-[#F5F0FF]/75">
          <Loader2 className="w-5 h-5 animate-spin text-[#C084FC]" aria-hidden="true" />
          <span>Loading moderation queue...</span>
        </Card>
      ) : (
        <>
          {/* 1. Flagged & Moderated Community Reports */}
          <Card as="section" className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Flag className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
                <h3 className="font-display text-lg font-bold text-[#F5F0FF]">
                  Flagged &amp; Hidden Community Reports ({flaggedReports.length})
                </h3>
              </div>
            </div>

            {flaggedReports.length === 0 ? (
              <p className="text-sm text-[#F5F0FF]/65">No flagged or hidden reports right now.</p>
            ) : (
              <div className="divide-y divide-[rgba(168,85,247,0.16)] border border-[rgba(168,85,247,0.22)] rounded-xl overflow-hidden">
                {flaggedReports.map((r) => (
                  <div
                    key={r.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B0912]/45"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <Badge variant="outline">{r.report_type}</Badge>
                        <span className="font-semibold text-[#C084FC]">
                          {r.flagCount} {r.flagCount === 1 ? 'flag' : 'flags'}
                        </span>
                        <span className="text-[#F5F0FF]/60">Status: {r.status}</span>
                      </div>
                      <p className="text-sm text-[#F5F0FF]">{r.note || 'No note provided'}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {r.status !== 'hidden' ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          onClick={() => handleModerateReport(r.id, 'hidden')}
                          leftIcon={<EyeOff className="w-3.5 h-3.5" aria-hidden="true" />}
                        >
                          Hide
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="primary"
                          onClick={() => handleModerateReport(r.id, 'active')}
                          leftIcon={<Eye className="w-3.5 h-3.5" aria-hidden="true" />}
                        >
                          Restore
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* 2. Official Service Disruptions */}
          <Card as="section" className="space-y-5">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
              <h3 className="font-display text-lg font-bold text-[#F5F0FF]">
                Official Service Disruptions
              </h3>
            </div>

            <form
              onSubmit={handleCreateDisruption}
              className="grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <Input
                id="disr-title"
                label="Notice Title"
                type="text"
                maxLength={120}
                value={disruptionForm.title}
                onChange={(e) => setDisruptionForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g., Howrah Bridge lane maintenance"
              />

              <div className="grid grid-cols-2 gap-3">
                <Select
                  id="disr-severity"
                  label="Severity"
                  value={disruptionForm.severity}
                  onChange={(e) => setDisruptionForm((p) => ({ ...p, severity: e.target.value }))}
                >
                  <option value="info">Info</option>
                  <option value="warning">Warning</option>
                  <option value="critical">Critical</option>
                </Select>

                <Select
                  id="disr-bus"
                  label="Affected Bus"
                  value={disruptionForm.busId}
                  onChange={(e) => setDisruptionForm((p) => ({ ...p, busId: e.target.value }))}
                >
                  <option value="">All routes</option>
                  {buses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bus_number}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="sm:col-span-2">
                <Textarea
                  id="disr-desc"
                  label="Details"
                  rows={2}
                  maxLength={500}
                  value={disruptionForm.description}
                  onChange={(e) =>
                    setDisruptionForm((p) => ({ ...p, description: e.target.value }))
                  }
                  placeholder="Describe expected delays or diversion details..."
                />
              </div>

              <div className="sm:col-span-2">
                <Button
                  type="submit"
                  variant="primary"
                  loading={submittingDisruption}
                  leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
                >
                  {submittingDisruption ? 'Publishing...' : 'Publish Official Notice'}
                </Button>
              </div>
            </form>

            {disruptions.length > 0 && (
              <div className="divide-y divide-[rgba(168,85,247,0.16)] border border-[rgba(168,85,247,0.22)] rounded-xl overflow-hidden">
                {disruptions.map((d) => (
                  <div
                    key={d.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-3 bg-[#0B0912]/45"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs">
                        <Badge variant={d.severity === 'critical' ? 'critical' : 'outline'}>
                          {d.source} · {d.severity}
                        </Badge>
                        <Badge variant={d.is_active ? 'solid' : 'muted'}>
                          {d.is_active ? 'Active' : 'Resolved'}
                        </Badge>
                      </div>
                      <p className="mt-1.5 text-sm font-bold text-[#F5F0FF]">{d.title}</p>
                      <p className="text-xs text-[#F5F0FF]/70">{d.description}</p>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => handleToggleDisruption(d.id, d.is_active)}
                    >
                      {d.is_active ? 'Mark Resolved' : 'Re-activate'}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* 3. Driver Assignment to Buses */}
          <Card as="section" className="space-y-4">
            <div className="flex items-center gap-2">
              <Bus className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
              <h3 className="font-display text-lg font-bold text-[#F5F0FF]">
                Assign Drivers to Buses
              </h3>
            </div>

            <div className="divide-y divide-[rgba(168,85,247,0.16)] border border-[rgba(168,85,247,0.22)] rounded-xl overflow-hidden">
              {buses.map((bus) => (
                <div
                  key={bus.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B0912]/45"
                >
                  <div>
                    <p className="text-sm font-bold text-[#F5F0FF]">{bus.bus_number}</p>
                    <p className="text-xs text-[#F5F0FF]/65">{bus.operator}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Assign driver for ${bus.bus_number}`}
                      value={driverAssignments[bus.id] || ''}
                      onChange={(e) =>
                        setDriverAssignments((p) => ({ ...p, [bus.id]: e.target.value }))
                      }
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[rgba(168,85,247,0.28)] bg-[#120F1C] text-xs sm:text-sm text-[#F5F0FF] focus:outline-none focus:ring-2 focus:ring-[#A855F7]/70"
                    >
                      <option value="">Unassigned</option>
                      {driverProfiles.map((prof) => (
                        <option key={prof.id} value={prof.id}>
                          {prof.full_name} ({prof.role})
                        </option>
                      ))}
                    </select>

                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={() => handleAssignDriver(bus.id)}
                      leftIcon={<UserCheck className="w-3.5 h-3.5" aria-hidden="true" />}
                    >
                      Save
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
