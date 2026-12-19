
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  Clock,
  User,
  Users,
  ClipboardList,
  Shield,
  Save,
  Play,
  AlertCircle,
  CheckCircle
} from "lucide-react";

function formatDateTime(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-PK", {
    timeZone: "Asia/Karachi",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function toDateTimeLocal(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDateOnly(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-PK", {
    timeZone: "Asia/Karachi",
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function statCard(label, value, icon, color) {
  return (
    <div className="bg-white p-6 rounded-xl shadow border border-gray-200">
      <div className="flex items-center gap-3 mb-3">
        <div className={`w-8 h-8 rounded flex items-center justify-center ${color}-100`}>
          {icon}
        </div>
        <p className="text-sm font-semibold text-gray-500 uppercase tracking-wider">{label}</p>
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
    </div>
  );
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [festival, setFestival] = useState(null);
  const [roleTotals, setRoleTotals] = useState({ Admin: 0, Organizer: 0, Participant: 0, Judge: 0 });
  const [eventStats, setEventStats] = useState({ total: 0, drafts: 0, upcoming: 0, open: 0, closed: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Configure festival form
  const [configOpen, setConfigOpen] = useState(false);
  const [configForm, setConfigForm] = useState({
    title: "", profileId: "", firstDate: "", festivalClock: ""
  });
  const [configLoading, setConfigLoading] = useState(false);
  const [configError, setConfigError] = useState("");
  const [configSuccess, setConfigSuccess] = useState("");

  // Advance clock form
  const [advanceOpen, setAdvanceOpen] = useState(false);
  const [newClock, setNewClock] = useState("");
  const [advanceLoading, setAdvanceLoading] = useState(false);
  const [advanceError, setAdvanceError] = useState("");
  const [advanceSuccess, setAdvanceSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [fRes, rRes, eRes] = await Promise.all([
          api.get("/api/festival").catch(() => null),
          api.get("/api/users/role-totals"),
          api.get("/api/events/stats")
        ]);
        if (cancelled) return;
        if (fRes) setFestival(fRes.data);
        setRoleTotals(rRes.data || {});
        setEventStats(eRes.data || {});
      } catch (err) {
        if (cancelled) return;
        setError("Unable to load admin dashboard.");
      } finally {
        if (cancelled) return;
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const festivalEnd = festival?.firstDate
    ? formatDateOnly(new Date(new Date(festival.firstDate).getTime() + 2 * 86400000))
    : "\u2014";

  const handleConfigure = async (e) => {
    e.preventDefault();
    setConfigError("");
    setConfigSuccess("");
    setConfigLoading(true);
    try {
      await api.post("/api/festival", {
        title: configForm.title.trim(),
        profileId: configForm.profileId.trim(),
        firstDate: configForm.firstDate,
        festivalClock: configForm.festivalClock + "+05:00"
      });
      setConfigSuccess("Festival configured successfully.");
      setConfigForm({ title: "", profileId: "", firstDate: "", festivalClock: "" });
      const fRes = await api.get("/api/festival");
      setFestival(fRes.data);
    } catch (err) {
      setConfigError(err.response?.data?.message || "Configuration failed.");
    } finally {
      setConfigLoading(false);
    }
  };

  const handleAdvance = async (e) => {
    e.preventDefault();
    setAdvanceError("");
    setAdvanceSuccess("");
    setAdvanceLoading(true);
    try {
      await api.put("/api/festival/advance-clock", {
        newClock: newClock + "+05:00"
      });
      setAdvanceSuccess("Clock advanced successfully.");
      const fRes = await api.get("/api/festival");
      setFestival(fRes.data);
      // refresh stats
      const eRes = await api.get("/api/events/stats");
      setEventStats(eRes.data || {});
    } catch (err) {
      setAdvanceError(err.response?.data?.message || "Failed to advance clock.");
    } finally {
      setAdvanceLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading admin dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="px-6 py-8">
        <div className="max-w-7xl mx-auto">
          <header className="mb-8">
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <Shield className="w-5 h-5" /> Admin Dashboard
            </h1>
            <p className="text-gray-500">Festival configuration, clock management and platform overview.</p>
          </header>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm px-4 py-3 mb-6">
              {error}
            </div>
          )}

          {/* Festival configuration */}
          {!festival ? (
            <div className="bg-white p-6 rounded-xl shadow border border-gray-200 mb-8">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Configure Festival</h2>
              <p className="text-sm text-gray-600 mb-4">
                Set up the festival before organizers can publish events. The festival spans three consecutive days starting from the first date.
              </p>
              <form onSubmit={handleConfigure} className="space-y-4 max-w-md">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Festival Title</label>
                  <input
                    type="text" name="title" value={configForm.title} onChange={(e) => setConfigForm({ ...configForm, title: e.target.value })}
                    required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Profile ID</label>
                  <input
                    type="text" name="profileId" value={configForm.profileId} onChange={(e) => setConfigForm({ ...configForm, profileId: e.target.value })}
                    placeholder="e.g. UTF2027"
                    required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none uppercase"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">First Date (YYYY-MM-DD)</label>
                  <input
                    type="date" name="firstDate" value={configForm.firstDate} onChange={(e) => setConfigForm({ ...configForm, firstDate: e.target.value })}
                    required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Initial Clock (date-time)</label>
                  <input
                    type="datetime-local" name="festivalClock" value={configForm.festivalClock} onChange={(e) => setConfigForm({ ...configForm, festivalClock: e.target.value })}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                  />
                  <p className="text-xs text-gray-500 mt-1">Must be before the first festival day. Asia/Karachi time.</p>
                </div>
                {configError && (
                  <p className="text-sm text-red-600">{configError}</p>
                )}
                {configSuccess && (
                  <p className="text-sm text-green-600">{configSuccess}</p>
                )}
                <button
                  type="submit"
                  disabled={configLoading}
                  className="bg-indigo-600 text-white px-6 py-3 rounded-xl font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors flex items-center gap-2"
                >
                  <Save className="w-4 h-4 mr-2" /> {configLoading ? "Saving..." : "Save"}
                </button>
              </form>
            </div>
          ) : (
            <>
              {/* Festival info */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                <div className="bg-white p-6 rounded-xl shadow border border-gray-200">
                  <p className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Festival Title</p>
                  <p className="text-lg font-bold text-gray-900">{festival.title}</p>
                </div>
                <div className="bg-white p-6 rounded-xl shadow border border-gray-200">
                  <p className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Profile ID</p>
                  <p className="text-lg font-bold text-gray-900">{festival.profileId}</p>
                </div>
                <div className="bg-white p-6 rounded-xl shadow border border-gray-200">
                  <p className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Festival Dates</p>
                  <p className="text-lg font-bold text-gray-900">{formatDateOnly(festival.firstDate)} – {festivalEnd}</p>
                  <p className="text-xs text-gray-400 mt-1">3 consecutive days</p>
                </div>
                <div className="bg-white p-6 rounded-xl shadow border border-gray-200">
                  <p className="text-sm font-semibold text-gray-500 uppercase tracking-wider">Stored Clock</p>
                  <p className="text-lg font-bold text-gray-900">{formatDateTime(festival.festivalClock)}</p>
                  <p className="text-xs text-gray-400 mt-1">Asia/Karachi</p>
                </div>
              </div>

              <div className="flex gap-4 mb-8">
                <button
                  type="button"
                  onClick={() => {
                    setAdvanceError("");
                    setAdvanceSuccess("");
                    setNewClock(toDateTimeLocal(festival.festivalClock));
                    setAdvanceOpen(true);
                  }}
                  className="bg-indigo-600 text-white px-6 py-3 rounded-lg font-medium hover:bg-indigo-700 transition-colors shadow-md hover:shadow-lg flex items-center gap-2"
                >
                  <Play className="w-4 h-4" /> Advance Clock
                </button>
              </div>

              {/* User totals */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                {statCard("Total Users", roleTotals.Admin + roleTotals.Organizer + roleTotals.Participant + roleTotals.Judge, <Users className="w-5 h-5" />, "indigo")}
                {statCard("Admin", roleTotals.Admin, <Shield className="w-5 h-5" />, "gray")}
                {statCard("Organizers", roleTotals.Organizer, <ClipboardList className="w-5 h-5" />, "blue")}
                {statCard("Participants", roleTotals.Participant, <User className="w-5 h-5" />, "green")}
                {statCard("Judges", roleTotals.Judge, <User className="w-5 h-5" />, "purple")}
              </div>

              {/* Event totals */}
              <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-8">
                {statCard("Total Events", eventStats.total, <ClipboardList className="w-5 h-5" />, "indigo")}
                {statCard("Drafts", eventStats.drafts, <div className="text-yellow-600">★</div>, "yellow")}
                {statCard("Upcoming", eventStats.upcoming, <Clock className="w-5 h-5" />, "blue")}
                {statCard("Open", eventStats.open, <div className="text-green-600">✓</div>, "green")}
                {statCard("Closed", eventStats.closed, <div className="text-gray-600">✕</div>, "gray")}
              </div>

              {/* Advance clock modal */}
              {advanceOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                  <button type="button" aria-label="Close advance clock dialog" className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setAdvanceOpen(false)} />
                  <div role="dialog" aria-modal="true" aria-labelledby="advance-clock-title" className="relative z-10 w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-2xl">
                  <div className="flex items-center justify-between mb-6">
                    <h2 id="advance-clock-title" className="text-lg font-bold text-gray-900 flex items-center gap-2">
                      <Clock className="w-5 h-5 text-indigo-600" /> Advance Festival Clock
                    </h2>
                    <button type="button" onClick={() => setAdvanceOpen(false)} aria-label="Close" className="p-2 text-gray-400 hover:text-gray-600 rounded-lg">
                      <XIcon />
                    </button>
                  </div>
                  <p className="text-sm text-gray-600 mb-4">
                    Select a later date and time. The clock cannot move backwards.
                  </p>
                  <form onSubmit={handleAdvance} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">New Clock (date-time)</label>
                      <input
                        type="datetime-local" name="newClock" value={newClock} onChange={(e) => setNewClock(e.target.value)}
                        required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                      />
                    </div>
                    {advanceError && (
                      <p className="text-sm text-red-600">{advanceError}</p>
                    )}
                    {advanceSuccess && (
                      <p className="text-sm text-green-600">{advanceSuccess}</p>
                    )}
                    <div className="flex gap-3 pt-4">
                      <button
                        type="submit"
                        disabled={advanceLoading}
                        className="flex-1 bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors"
                      >
                        <Play className="w-4 h-4 mr-2" /> {advanceLoading ? "Advancing..." : "Advance Clock"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdvanceOpen(false)}
                        className="flex-1 bg-white text-gray-700 border border-gray-300 py-3 rounded-xl font-semibold hover:bg-gray-50 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function XIcon() {
  return (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

