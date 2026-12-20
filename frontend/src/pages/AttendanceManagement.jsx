
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  Clock,
  Users,
  AlertCircle,
  CheckCircle,
  ChevronRight,
  Save,
  X,
  Search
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

function decisionBadge(decision) {
  if (!decision) return <span className="text-xs text-gray-500">Pending</span>;
  const styles = { Present: "bg-green-100 text-green-700", Absent: "bg-rose-100 text-rose-700" };
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${styles[decision]}`}>
      {decision}
    </span>
  );
}

export default function AttendanceManagement() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [attendance, setAttendance] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [openLoading, setOpenLoading] = useState(false);
  const [markLoading, setMarkLoading] = useState(false);
  const [finalizeLoading, setFinalizeLoading] = useState(false);
  const [msgError, setMsgError] = useState("");
  const [msgSuccess, setMsgSuccess] = useState("");

  useEffect(() => {
    loadEvents();
  }, []);

  const loadEvents = async () => {
    try {
      setLoading(true);
      const [eRes] = await Promise.all([api.get("/api/events/organizer")]);
      setEvents(eRes.data.events || []);
    } catch (err) {
      setError("Failed to load events.");
    } finally {
      setLoading(false);
    }
  };

  const loadAttendance = async (eventId) => {
    try {
      const res = await api.get(`/api/attendance/event/${eventId}`);
      setAttendance(res.data.attendance);
      setSelectedEvent(events.find(e => e._id === eventId) || null);
    } catch (err) {
      setMsgError(err.response?.data?.message || "Failed to load attendance.");
    }
  };

  const handleOpenAttendance = async (eventId) => {
    setMsgError(""); setMsgSuccess("");
    setOpenLoading(true);
    try {
      await api.post(`/api/attendance/${eventId}/open`);
      setOpenLoading(false);
      setMsgSuccess("Attendance opened successfully.");
      loadAttendance(eventId);
    } catch (err) {
      setOpenLoading(false);
      setMsgError(err.response?.data?.message || "Failed to open attendance.");
    }
  };

  const handleMarkAttendance = async (decisions) => {
    if (!attendance?._id) return;
    setMsgError(""); setMsgSuccess("");
    setMarkLoading(true);
    try {
      await api.post(`/api/attendance/${attendance._id}/mark`, { decisions });
      setMarkLoading(false);
      setMsgSuccess("Attendance decisions recorded.");
      loadAttendance(attendance.event);
    } catch (err) {
      setMarkLoading(false);
      setMsgError(err.response?.data?.message || "Failed to mark attendance.");
    }
  };

  const handleFinalize = async () => {
    if (!attendance?._id) return;
    if (!window.confirm("Finalize attendance? This cannot be undone.")) return;
    setMsgError(""); setMsgSuccess("");
    setFinalizeLoading(true);
    try {
      await api.post(`/api/attendance/${attendance._id}/finalize`);
      setFinalizeLoading(false);
      setMsgSuccess("Attendance finalized.");
      loadAttendance(attendance.event);
    } catch (err) {
      setFinalizeLoading(false);
      setMsgError(err.response?.data?.message || "Failed to finalize attendance.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading events...</p>
        </div>
      </div>
    );
  }

  const publishedEvents = events.filter(e => e.status === "Published" && e.registrationState === "Closed");

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="px-6 py-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Attendance Management</h1>
              <p className="text-gray-500">Open attendance, mark present/absent, and finalize.</p>
            </div>
            <Link to="/organizer" className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2">
              <ChevronRight className="w-3 h-3" /> Back to Dashboard
            </Link>
          </div>

          {error && <div className="bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm px-4 py-3 mb-6">{error}</div>}
          {msgError && <div className="bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm px-4 py-3 mb-6">{msgError}</div>}
          {msgSuccess && <div className="bg-green-50 border border-green-200 rounded-lg text-green-700 text-sm px-4 py-3 mb-6">{msgSuccess}</div>}

          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Open Attendance</h2>
              <p className="text-sm text-gray-500">Available for closed events with session allocation.</p>
            </div>
            <div className="divide-y divide-gray-100">
              {publishedEvents.length === 0 ? (
                <div className="px-6 py-8 text-center text-gray-500">No closed events available for attendance.</div>
              ) : (
                publishedEvents.map((e) => (
                  <div key={e._id} className="px-6 py-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{e.code} — {e.title}</p>
                        <p className="text-xs text-gray-500">{e.format}</p>
                      </div>
                      <button
                        onClick={() => handleOpenAttendance(e._id)}
                        disabled={openLoading}
                        className="px-3 py-1.5 rounded-lg border border-gray-300 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                      >
                        {openLoading ? "Opening..." : "Open Attendance"}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {attendance && (
            <div className="mt-8 bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-indigo-600" /> Attendance Roster
                </h2>
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${attendance.status === "Finalized" ? "bg-gray-100 text-gray-700" : "bg-green-100 text-green-700"}`}>
                  {attendance.status}
                </span>
              </div>
              <div className="px-6 py-4">
                <p className="text-sm text-gray-600 mb-4">
                  {selectedEvent?.code} — {selectedEvent?.title} &bull; Day {attendance.festivalDay} &bull; {attendance.startTime} - {attendance.endTime}
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200">
                        <th className="px-4 py-2 text-xs font-semibold text-gray-600">Member</th>
                        <th className="px-4 py-2 text-xs font-semibold text-gray-600">Division</th>
                        <th className="px-4 py-2 text-xs font-semibold text-gray-600">Decision</th>
                        <th className="px-4 py-2 text-xs font-semibold text-gray-600">Decided</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {attendance.roster.map((r, i) => (
                        <tr key={i} className="hover:bg-gray-50">
                          <td className="px-4 py-2 text-sm text-gray-700">{r.user?.name || "Unknown"}</td>
                          <td className="px-4 py-2 text-sm text-gray-500">{r.user?.division || "-"}</td>
                          <td className="px-4 py-2 text-sm">{decisionBadge(r.decision)}</td>
                          <td className="px-4 py-2 text-sm text-gray-500">{r.decidedAt ? formatDateTime(r.decidedAt) : "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {attendance.status !== "Finalized" && attendance.roster.some(r => !r.decision) && (
                  <div className="mt-4 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
                    <p className="text-sm text-yellow-700">
                      Some members still need a decision. Attendance cannot be finalized until all members have a decision.
                    </p>
                  </div>
                )}
                {attendance.status !== "Finalized" && (
                  <div className="mt-6">
                    <button
                      onClick={handleFinalize}
                      disabled={finalizeLoading || attendance.roster.some(r => !r.decision)}
                      className="w-full bg-rose-600 text-white py-3 rounded-lg font-semibold hover:bg-rose-700 disabled:opacity-50 transition-colors"
                    >
                      {finalizeLoading ? "Finalizing..." : "Finalize Attendance"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
