
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  Building,
  Clock,
  Calendar,
  Users,
  Save,
  X,
  Search,
  AlertCircle,
  CheckCircle,
  ChevronRight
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

export default function SessionScheduling() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [allocations, setAllocations] = useState([]);

  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({ eventId: "", venueId: "", festivalDay: "", startTime: "", endTime: "", version: "" });
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [scheduleError, setScheduleError] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [eRes, vRes, aRes] = await Promise.all([
        api.get("/api/events/organizer"),
        api.get("/api/venues"),
        api.get("/api/sessions/organizer")
      ]);
      setEvents(eRes.data.events || []);
      setVenues(vRes.data.venues || []);
      setAllocations(aRes.data.allocations || []);
    } catch (err) {
      setError("Failed to load data.");
    } finally {
      setLoading(false);
    }
  };

  const publishedEvents = events.filter((e) => e.status === "Published");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setScheduleError("");
    setScheduleLoading(true);
    try {
      await api.post("/api/sessions", {
        eventId: scheduleForm.eventId,
        venueId: scheduleForm.venueId,
        festivalDay: parseInt(scheduleForm.festivalDay, 10),
        startTime: scheduleForm.startTime,
        endTime: scheduleForm.endTime,
        version: scheduleForm.version ? parseInt(scheduleForm.version, 10) : undefined
      });
      setScheduleOpen(false);
      setScheduleForm({ eventId: "", venueId: "", festivalDay: "", startTime: "", endTime: "", version: "" });
      loadData();
    } catch (err) {
      setScheduleError(err.response?.data?.message || "Scheduling failed.");
    } finally {
      setScheduleLoading(false);
    }
  };

  const getAllocation = (eventId) => allocations.find(a => a.event && a.event._id === eventId);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading scheduling data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="px-6 py-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Event Scheduling</h1>
              <p className="text-gray-500">Assign venues, days and session times to your published events.</p>
            </div>
            <button
              onClick={() => setScheduleOpen(true)}
              className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium flex items-center gap-2 hover:bg-indigo-700 transition-colors"
            >
              <Building className="w-4 h-4" /> Schedule Event
            </button>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm px-4 py-3 mb-6">
              {error}
            </div>
          )}

          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Event</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Format</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Venue</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Day</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Session</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Version</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {publishedEvents.length === 0 ? (
                  <tr><td colSpan="7" className="px-6 py-8 text-center text-gray-500">No published events to schedule.</td></tr>
                ) : (
                  publishedEvents.map((e) => {
                    const alloc = getAllocation(e._id);
                    return (
                      <tr key={e._id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 text-sm text-gray-900">{e.code} - {e.title}</td>
                        <td className="px-6 py-4 text-sm text-gray-700 capitalize">{e.format}</td>
                        <td className="px-6 py-4 text-sm">{alloc ? alloc.venue?.code || "-" : "-"}</td>
                        <td className="px-6 py-4 text-sm">{alloc ? alloc.festivalDay || "-" : "-"}</td>
                        <td className="px-6 py-4 text-sm">{alloc ? `${alloc.startTime} - ${alloc.endTime}` : "-"}</td>
                        <td className="px-6 py-4 text-sm">{alloc ? alloc.version || "-" : "-"}</td>
                        <td className="px-6 py-4 text-sm">
                          <button
                            onClick={() => {
                              setScheduleForm({
                                eventId: e._id,
                                venueId: alloc ? alloc.venue._id : "",
                                festivalDay: alloc ? alloc.festivalDay : "",
                                startTime: alloc ? alloc.startTime : "",
                                endTime: alloc ? alloc.endTime : "",
                                version: alloc ? alloc.version : ""
                              });
                              setScheduleOpen(true);
                            }}
                            className="text-xs font-medium text-indigo-600 hover:underline px-2 py-1"
                          >
                            {alloc ? "Reschedule" : "Schedule"}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {scheduleOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" aria-label="Close" className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setScheduleOpen(false)} />
          <div role="dialog" aria-modal="true" className="relative z-10 w-full max-w-lg rounded-xl border border-gray-200 bg-white p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-indigo-600" /> {scheduleForm.eventId ? "Reschedule" : "Schedule"} Event
              </h2>
              <button type="button" onClick={() => setScheduleOpen(false)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            {scheduleError && <p className="text-sm text-red-600 mb-4">{scheduleError}</p>}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Event</label>
                <select
                  name="eventId" value={scheduleForm.eventId} onChange={(e) => setScheduleForm({ ...scheduleForm, eventId: e.target.value })}
                  required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                >
                  <option value="">Select event</option>
                  {publishedEvents.map(ev => (
                    <option key={ev._id} value={ev._id}>{ev.code} — {ev.title}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Venue</label>
                <select
                  name="venueId" value={scheduleForm.venueId} onChange={(e) => setScheduleForm({ ...scheduleForm, venueId: e.target.value })}
                  required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                >
                  <option value="">Select venue</option>
                  {venues.map(v => (
                    <option key={v._id} value={v._id}>{v.code} — {v.name} ({v.seats} seats)</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Festival Day (1-3)</label>
                  <input type="number" name="festivalDay" value={scheduleForm.festivalDay} min="1" max="3" onChange={(e) => setScheduleForm({ ...scheduleForm, festivalDay: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Start Time</label>
                  <input type="time" name="startTime" value={scheduleForm.startTime} onChange={(e) => setScheduleForm({ ...scheduleForm, startTime: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">End Time</label>
                  <input type="time" name="endTime" value={scheduleForm.endTime} onChange={(e) => setScheduleForm({ ...scheduleForm, endTime: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
                </div>
              </div>
              {scheduleForm.eventId && getAllocation(scheduleForm.eventId) && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Current Version (for optimistic concurrency)</label>
                  <input type="number" name="version" value={scheduleForm.version} onChange={(e) => setScheduleForm({ ...scheduleForm, version: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none bg-gray-100" />
                  <p className="text-xs text-gray-500 mt-1">Provide the current version to reschedule. Omit for first allocation.</p>
                </div>
              )}
              <p className="text-xs text-gray-500 mt-2">
                Sessions must be between 09:00 and 18:00 Pakistan time, on the hour or half hour, with positive duration.
              </p>
              <div className="modal-action-row">
                <button type="submit" disabled={scheduleLoading} className="modal-primary-action">
                  <Save className="w-4 h-4 mr-2" /> {scheduleLoading ? "Saving..." : scheduleForm.eventId ? "Reschedule" : "Schedule"}
                </button>
                <button type="button" onClick={() => setScheduleOpen(false)} className="modal-secondary-action">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
