
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  FileText,
  Shield,
  Clock,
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

export default function Cancellations() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [cancellations, setCancellations] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelForm, setCancelForm] = useState({ eventId: "", reason: "" });
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelError, setCancelError] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [cRes, eRes] = await Promise.all([
        api.get("/api/cancellations"),
        api.get("/api/events/stats")
      ]);
      setCancellations(cRes.data.cancellations || []);
      // load published events for cancel dropdown
      const evRes = await api.get("/api/events?status=Published");
      setEvents(evRes.data.events || []);
    } catch (err) {
      setError("Failed to load data.");
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (e) => {
    e.preventDefault();
    setCancelError("");
    setCancelLoading(true);
    try {
      await api.post(`/api/cancellations/${cancelForm.eventId}`, { reason: cancelForm.reason });
      setCancelOpen(false);
      setCancelForm({ eventId: "", reason: "" });
      loadData();
    } catch (err) {
      setCancelError(err.response?.data?.message || "Cancellation failed.");
    } finally {
      setCancelLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading cancellations...</p>
        </div>
      </div>
    );
  }

  const publishedEvents = events.filter(e => e.status === "Published");
  const canceledEventIds = new Set(cancellations.map(c => c.event));

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="px-6 py-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Event Cancellations</h1>
              <p className="text-gray-500">Cancel published events and manage cancellation records.</p>
            </div>
            <Link to="/admin" className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2">
              <ChevronRight className="w-3 h-3" /> Back to Admin
            </Link>
          </div>

          {error && <div className="bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm px-4 py-3 mb-6">{error}</div>}

          <div className="bg-white rounded-xl shadow border border-gray-200 mb-8 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Shield className="w-5 h-5 text-indigo-600" /> Cancel Event
              </h2>
            </div>
            <div className="px-6 py-4">
              <form onSubmit={handleCancel} className="space-y-4">
                {cancelError && <p className="text-sm text-red-600">{cancelError}</p>}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Event</label>
                  <select name="eventId" value={cancelForm.eventId} onChange={(e) => setCancelForm({ ...cancelForm, eventId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none">
                    <option value="">Select event</option>
                    {publishedEvents.filter(e => !canceledEventIds.has(e._id)).map(ev => (
                      <option key={ev._id} value={ev._id}>{ev.code} — {ev.title}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                  <textarea name="reason" value={cancelForm.reason} onChange={(e) => setCancelForm({ ...cancelForm, reason: e.target.value })} rows="3" className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" placeholder="Reason for cancellation..." />
                </div>
                <div className="modal-action-row">
                  <button type="submit" disabled={cancelLoading} className="modal-primary-action">
                    <Save className="w-4 h-4 mr-2" /> {cancelLoading ? "Canceling..." : "Cancel Event"}
                  </button>
                  <button type="button" onClick={() => setCancelOpen(false)} className="modal-secondary-action">Cancel</button>
                </div>
              </form>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Cancellation Records</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="px-4 py-2 text-xs font-semibold text-gray-600">Event</th>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-600">Canceled At</th>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-600">Canceled By</th>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-600">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {cancellations.length === 0 ? (
                    <tr><td colSpan="4" className="px-4 py-8 text-center text-gray-500">No cancellation records.</td></tr>
                  ) : (
                    cancellations.map((c) => (
                      <tr key={c._id} className="hover:bg-gray-50">
                        <td className="px-4 py-2 text-sm text-gray-700">{c.event?.code || "Unknown"} — {c.event?.title || "Unknown"}</td>
                        <td className="px-4 py-2 text-sm text-gray-500">{formatDateTime(c.canceledAt)}</td>
                        <td className="px-4 py-2 text-sm text-gray-500">{c.canceledBy?.name || "Unknown"}</td>
                        <td className="px-4 py-2 text-sm text-gray-500">{c.reason || "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
