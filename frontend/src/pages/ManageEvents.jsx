
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  Plus,
  Trash2,
  Edit,
  Play,
  Eye,
  Clock,
  Save,
  X,
  Search,
  AlertCircle,
  CheckCircle,
  Users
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

function stateBadge(state) {
  const styles = {
    Open: "bg-green-100 text-green-700",
    Upcoming: "bg-blue-100 text-blue-700",
    Closed: "bg-gray-100 text-gray-700",
    Draft: "bg-yellow-100 text-yellow-700"
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${styles[state] || styles.Closed}`}
    >
      {state}
    </span>
  );
}

function statusBadge(status) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
        status === "Draft"
          ? "bg-yellow-100 text-yellow-700"
          : "bg-green-100 text-green-700"
      }`}
    >
      {status}
    </span>
  );
}

export default function ManageEvents() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    code: "", title: "", description: "", format: "Workshop",
    capacity: "", fee: "", openingAt: "", closingAt: ""
  });
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createSuccess, setCreateSuccess] = useState("");

  // Edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [editId, setEditId] = useState("");
  const [editForm, setEditForm] = useState({
    title: "", description: "", format: "Workshop",
    capacity: "", fee: "", openingAt: "", closingAt: ""
  });
  const [editOrig, setEditOrig] = useState(null);
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState("");
  const [editSuccess, setEditSuccess] = useState("");

  // Registrations modal
  const [regOpen, setRegOpen] = useState(false);
  const [regEvent, setRegEvent] = useState(null);
  const [regLoading, setRegLoading] = useState(false);
  const [regData, setRegData] = useState(null);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      const res = await api.get("/api/events/organizer");
      setEvents(res.data.events || []);
    } catch (err) {
      setError("Failed to load your events.");
    } finally {
      setLoading(false);
    }
  };

  const fetchRegistrations = async (eventId) => {
    setRegLoading(true);
    try {
      const res = await api.get(`/api/registrations/event/${eventId}`);
      setRegData(res.data);
      setRegOpen(true);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to load registrations.");
    } finally {
      setRegLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const filtered = events.filter((e) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      e.title.toLowerCase().includes(q) ||
      e.code.toLowerCase().includes(q)
    );
  });

  const canEditAll = (e) => {
    if (!e) return false;
    if (e.status === "Draft") return true;
    if (e.status === "Published" && e.registrationState === "Upcoming") return true;
    return false;
  };

  const canPublish = (e) =>
    e.status === "Draft" && e.registrationState === "Upcoming";

  const canUnpublish = (e) =>
    e.status === "Published" && e.registrationState === "Upcoming";

  const handlePublish = async (e) => {
    try {
      await api.patch(`/api/events/${e._id}/publish`);
      setEditSuccess("");
      fetchEvents();
    } catch (err) {
      alert(err.response?.data?.message || "Publish failed.");
    }
  };

  const handleUnpublish = async (e) => {
    if (!window.confirm("Unpublish this event? It will become a Draft.")) return;
    try {
      await api.patch(`/api/events/${e._id}/unpublish`);
      fetchEvents();
    } catch (err) {
      alert(err.response?.data?.message || "Unpublish failed.");
    }
  };

  // ---- Create ----
  const handleCreateChange = (e) => {
    setCreateForm({ ...createForm, [e.target.name]: e.target.value });
    setCreateError("");
    setCreateSuccess("");
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setCreateError("");
    setCreateSuccess("");
    if (!/^[A-Z0-9]+$/.test(createForm.code)) {
      setCreateError("Event code must contain only uppercase letters and digits.");
      return;
    }
    if (!createForm.title.trim()) {
      setCreateError("Title is required.");
      return;
    }
    if (!createForm.description.trim()) {
      setCreateError("Description is required.");
      return;
    }
    const cap = parseInt(createForm.capacity, 10);
    const fee = parseInt(createForm.fee, 10);
    if (!Number.isInteger(cap) || cap < 1 || cap > 28) {
      setCreateError("Capacity must be a whole number from 1 to 28.");
      return;
    }
    if (!Number.isInteger(fee) || fee < 0 || fee > 7000) {
      setCreateError("Fee must be a whole number from PKR 0 to PKR 7,000.");
      return;
    }
    if (new Date(createForm.openingAt) >= new Date(createForm.closingAt)) {
      setCreateError("Opening time must be before closing time.");
      return;
    }
    setCreateLoading(true);
    try {
      await api.post("/api/events", {
        code: createForm.code.trim().toUpperCase(),
        title: createForm.title.trim(),
        description: createForm.description.trim(),
        format: createForm.format,
        capacity: cap,
        fee: fee,
        openingAt: createForm.openingAt + "+05:00",
        closingAt: createForm.closingAt + "+05:00"
      });
      setCreateSuccess("Event created as a Draft.");
      setCreateForm({
        code: "", title: "", description: "", format: "Workshop",
        capacity: "", fee: "", openingAt: "", closingAt: ""
      });
      fetchEvents();
    } catch (err) {
      setCreateError(err.response?.data?.message || "Failed to create event.");
    } finally {
      setCreateLoading(false);
    }
  };

  // ---- Edit ----
  const openEdit = (e) => {
    setEditId(e._id);
    setEditOrig(e);
    setEditForm({
      title: e.title,
      description: e.description,
      format: e.format,
      capacity: String(e.capacity),
      fee: String(e.fee),
      openingAt: e.openingAt ? new Date(e.openingAt).toISOString().slice(0, 16) : "",
      closingAt: e.closingAt ? new Date(e.closingAt).toISOString().slice(0, 16) : ""
    });
    setEditError("");
    setEditSuccess("");
    setEditOpen(true);
  };

  const handleEditChange = (e) => {
    setEditForm({ ...editForm, [e.target.name]: e.target.value });
    setEditError("");
    setEditSuccess("");
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditError("");
    setEditSuccess("");
    const updates = {};
    if (canEditAll(editOrig)) {
      if (!editForm.title.trim()) { setEditError("Title is required."); return; }
      if (!editForm.description.trim()) { setEditError("Description is required."); return; }
      const cap = parseInt(editForm.capacity, 10);
      const fee = parseInt(editForm.fee, 10);
      if (!Number.isInteger(cap) || cap < 1 || cap > 28) {
        setEditError("Capacity must be a whole number from 1 to 28."); return;
      }
      if (!Number.isInteger(fee) || fee < 0 || fee > 7000) {
        setEditError("Fee must be a whole number from PKR 0 to PKR 7,000."); return;
      }
      if (new Date(editForm.openingAt) >= new Date(editForm.closingAt)) {
        setEditError("Opening time must be before closing time."); return;
      }
      updates.title = editForm.title.trim();
      updates.description = editForm.description.trim();
      updates.format = editForm.format;
      updates.capacity = cap;
      updates.fee = fee;
      updates.openingAt = editForm.openingAt + "+05:00";
      updates.closingAt = editForm.closingAt + "+05:00";
    } else {
      // After opening: only title and description
      if (!editForm.title.trim()) { setEditError("Title is required."); return; }
      if (!editForm.description.trim()) { setEditError("Description is required."); return; }
      updates.title = editForm.title.trim();
      updates.description = editForm.description.trim();
    }
    setEditLoading(true);
    try {
      await api.put(`/api/events/${editId}`, updates);
      setEditSuccess("Event updated successfully.");
      fetchEvents();
    } catch (err) {
      setEditError(err.response?.data?.message || "Update failed.");
    } finally {
      setEditLoading(false);
    }
  };

  const datetimeInput = (value) => {
    if (!value) return "";
    const d = new Date(value);
    return d.toISOString().slice(0, 16);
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

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="px-6 py-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-3 mb-8">
            <Link to="/organizer" className="text-indigo-600 hover:underline text-sm font-medium">
              <Eye className="w-3 h-3 mr-1" /> Back to Dashboard
            </Link>
          </div>

          <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Manage Events</h1>
              <p className="text-gray-500">Create, edit, publish and unpublish your events.</p>
            </div>
            <button
              onClick={() => setCreateOpen(true)}
              className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium flex items-center gap-2 hover:bg-indigo-700 transition-colors shadow-md hover:shadow-lg"
            >
              <Plus className="w-4 h-4" /> Create Event
            </button>
          </header>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm px-4 py-3 mb-6">
              {error}
            </div>
          )}

          {/* Search */}
          <div className="mb-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search by event title or code…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              />
            </div>
          </div>

          {/* Events list */}
          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Code</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Title</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Format</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Fee</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">State</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-6 py-8 text-center text-gray-500">
                      No events found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((e) => (
                    <tr key={e._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 text-sm font-medium text-gray-900">{e.code}</td>
                      <td className="px-6 py-4 text-sm text-gray-700">{e.title}</td>
                      <td className="px-6 py-4 text-sm text-gray-700 capitalize">{e.format}</td>
                      <td className="px-6 py-4 text-sm text-gray-700">PKR {e.fee}</td>
                      <td className="px-6 py-4 text-sm">{statusBadge(e.status)} {stateBadge(e.registrationState)}</td>
                      <td className="px-6 py-4 text-sm">
                        <div className="flex items-center gap-1">
                          {canEditAll(e) && (
                            <button
                              onClick={() => openEdit(e)}
                              className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors" title="Edit"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                          )}
                          {canPublish(e) && (
                            <button
                              onClick={() => handlePublish(e)}
                              className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors" title="Publish"
                            >
                              <Play className="w-4 h-4" />
                            </button>
                          )}
                          {canUnpublish(e) && (
                            <button
                              onClick={() => handleUnpublish(e)}
                              className="p-2 text-yellow-600 hover:bg-yellow-50 rounded-lg transition-colors" title="Unpublish"
                            >
                              <Play className="w-4 h-4" rotate={180} />
                            </button>
                          )}
                          <Link
                            to={`/events/${e._id}`}
                            className="p-2 text-gray-500 hover:text-gray-700 rounded-lg transition-colors" title="View"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                          <button
                            onClick={() => fetchRegistrations(e._id)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="Registrations"
                          >
                            <Users className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-6 text-sm text-gray-500">
            Drafts are visible only to you and the Admin. Publishing is allowed only before an event opens.
            After an event opens, only its title and description can be edited.
          </div>
        </div>
      </div>

      {/* Create Modal */}
      <div
        className={`fixed inset-0 z-50 ${createOpen ? "flex" : "hidden"}`}
        aria-hidden="true"
      >
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setCreateOpen(false)} />
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-white rounded-xl shadow-2xl border border-gray-200 p-6 max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Plus className="w-5 h-5 text-indigo-600" /> Create Event
            </h2>
            <button onClick={() => setCreateOpen(false)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg">
              <X className="w-5 h-5" />
            </button>
          </div>
          {createError && (
            <p className="text-sm text-red-600 mb-4 flex items-center gap-2">
              <AlertCircle className="w-4 h-4" /> {createError}
            </p>
          )}
          {createSuccess && (
            <p className="text-sm text-green-600 mb-4 flex items-center gap-2">
              <CheckCircle className="w-4 h-4" /> {createSuccess}
            </p>
          )}
          <form onSubmit={handleCreateSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Event Code</label>
                <input
                  type="text" name="code" value={createForm.code} onChange={handleCreateChange}
                  placeholder="e.g. WS001"
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none uppercase"
                />
                <p className="text-xs text-gray-500 mt-1">Uppercase letters & digits only</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Format</label>
                <select
                  name="format" value={createForm.format} onChange={handleCreateChange}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none bg-white"
                >
                  <option value="Workshop">Workshop</option>
                  <option value="Competition">Competition</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
              <input
                type="text" name="title" value={createForm.title} onChange={handleCreateChange}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <textarea
                name="description" value={createForm.description} onChange={handleCreateChange}
                rows="3"
                className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Capacity (1–28)</label>
                <input
                  type="number" name="capacity" value={createForm.capacity} onChange={handleCreateChange}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Fee (PKR 0–7000)</label>
                <input
                  type="number" name="fee" value={createForm.fee} onChange={handleCreateChange}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Opening Time</label>
                <input
                  type="datetime-local" name="openingAt" value={createForm.openingAt} onChange={handleCreateChange}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Closing Time</label>
                <input
                  type="datetime-local" name="closingAt" value={createForm.closingAt} onChange={handleCreateChange}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                />
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              New events are created as Drafts. Times are treated as Asia/Karachi.
            </p>
            <div className="flex gap-3 pt-4">
              <button
                type="submit"
                disabled={createLoading}
                className="flex-1 bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors"
              >
                <Save className="w-4 h-4 mr-2" /> {createLoading ? "Creating..." : "Create Draft"}
              </button>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="flex-1 bg-white text-gray-700 border border-gray-300 py-3 rounded-xl font-semibold hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Edit Modal */}
      <div
        className={`fixed inset-0 z-50 ${editOpen ? "flex" : "hidden"}`}
        aria-hidden="true"
      >
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setEditOpen(false)} />
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg bg-white rounded-xl shadow-2xl border border-gray-200 p-6 max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Edit className="w-5 h-5 text-indigo-600" /> Edit Event
            </h2>
            <button onClick={() => setEditOpen(false)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg">
              <X className="w-5 h-5" />
            </button>
          </div>
          {editOrig && (
            <div className="mb-4 p-3 bg-blue-50 rounded-lg text-sm text-blue-800">
              Editing <strong>{editOrig.code}</strong>. {canEditAll(editOrig) ? "All fields editable." : "Event has opened \u2014 only title and description can be changed."}
            </div>
          )}
          {editError && (
            <p className="text-sm text-red-600 mb-4 flex items-center gap-2">
              <AlertCircle className="w-4 h-4" /> {editError}
            </p>
          )}
          {editSuccess && (
            <p className="text-sm text-green-600 mb-4 flex items-center gap-2">
              <CheckCircle className="w-4 h-4" /> {editSuccess}
            </p>
          )}
          <form onSubmit={handleEditSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
              <input
                type="text" name="title" value={editForm.title} onChange={handleEditChange}
                disabled={!canEditAll(editOrig)}
                className={`w-full px-3 py-2 rounded-lg border focus:ring-2 focus:border-transparent outline-none ${
                  canEditAll(editOrig)
                    ? "border-gray-300 focus:ring-indigo-500"
                    : "border-gray-200 bg-gray-100 text-gray-500"
                }`}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <textarea
                name="description" value={editForm.description} onChange={handleEditChange}
                disabled={!canEditAll(editOrig)}
                rows="3"
                className={`w-full px-3 py-2 rounded-lg border focus:ring-2 focus:border-transparent outline-none ${
                  canEditAll(editOrig)
                    ? "border-gray-300 focus:ring-indigo-500"
                    : "border-gray-200 bg-gray-100 text-gray-500"
                }`}
              />
            </div>
            {canEditAll(editOrig) && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Format</label>
                    <select
                      name="format" value={editForm.format} onChange={handleEditChange}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none bg-white"
                    >
                      <option value="Workshop">Workshop</option>
                      <option value="Competition">Competition</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Capacity (1–28)</label>
                    <input
                      type="number" name="capacity" value={editForm.capacity} onChange={handleEditChange}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Fee (PKR 0–7000)</label>
                    <input
                      type="number" name="fee" value={editForm.fee} onChange={handleEditChange}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Opening Time</label>
                    <input
                      type="datetime-local" name="openingAt" value={editForm.openingAt} onChange={handleEditChange}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Closing Time</label>
                    <input
                      type="datetime-local" name="closingAt" value={editForm.closingAt} onChange={handleEditChange}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                    />
                  </div>
                </div>
              </div>
            )}
            <p className="text-xs text-gray-500 mt-2">
              Event code cannot be changed. Times are treated as Asia/Karachi.
            </p>
            <div className="flex gap-3 pt-4">
              <button
                type="submit"
                disabled={editLoading}
                className="flex-1 bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors"
              >
                <Save className="w-4 h-4 mr-2" /> {editLoading ? "Saving..." : "Save Changes"}
              </button>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="flex-1 bg-white text-gray-700 border border-gray-300 py-3 rounded-xl font-semibold hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    {/* Registrations modal */}
    <div
      className={`fixed inset-0 z-50 ${regOpen ? "flex" : "hidden"}`}
      aria-hidden="true"
    >
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setRegOpen(false)} />
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-2xl bg-white rounded-xl shadow-2xl border border-gray-200 p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-600" /> Registrations
          </h2>
          <button onClick={() => setRegOpen(false)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>
        {regLoading ? (
          <div className="flex flex-col items-center justify-center h-64">
            <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="mt-2 text-sm text-gray-500">Loading registrations...</p>
          </div>
        ) : regData ? (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-1">
                {regData.event.code} – {regData.event.title}
              </h3>
              <p className="text-xs text-gray-500">
                Capacity: {regData.event.capacity} &bull; Occupancy: {regData.event.occupancy} &bull;
                Vacancies: {regData.event.vacancies} &bull; Waiting: {regData.event.waitingListSize}
              </p>
            </div>

            <div className="border rounded-lg border-gray-200">
              <div className="bg-gray-50 px-4 py-2 border-b border-gray-200">
                <h4 className="text-xs font-semibold text-gray-700 uppercase">Confirmed Entries ({regData.confirmedEntries.length})</h4>
              </div>
              <div className="divide-y divide-gray-100">
                {regData.confirmedEntries.length === 0 ? (
                  <div className="px-4 py-4 text-center text-sm text-gray-500">No confirmed entries.</div>
                ) : (
                  regData.confirmedEntries.map((e) => (
                    <div key={e.entryId} className="px-4 py-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="text-sm font-medium text-gray-900">{e.team || "Individual"}</p>
                          <p className="text-xs text-gray-500">
                            Entry: {e.entryId} &bull; Captain: {e.captain}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-green-600 bg-green-50 px-2 py-0.5 rounded">Confirmed</span>
                      </div>
                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                        {e.members.map((m) => (
                          <span key={m.user} className="px-2 py-1 rounded bg-gray-50 border border-gray-100">
                            {m.name} ({m.division})
                          </span>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="border rounded-lg border-gray-200 mt-4">
              <div className="bg-gray-50 px-4 py-2 border-b border-gray-200">
                <h4 className="text-xs font-semibold text-gray-700 uppercase">
                  Waiting Claims ({regData.waitingClaims.length})
                </h4>
              </div>
              <div className="divide-y divide-gray-100">
                {regData.waitingClaims.length === 0 ? (
                  <div className="px-4 py-4 text-center text-sm text-gray-500">No waiting claims.</div>
                ) : (
                  regData.waitingClaims.map((e) => (
                    <div key={e.entryId} className="px-4 py-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="text-sm font-medium text-gray-900">{e.team || "Individual"}</p>
                          <p className="text-xs text-gray-500">
                            Entry: {e.entryId} &bull; Division {e.division}
                          </p>
                        </div>
                        <span className="text-xs font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded">Waiting</span>
                      </div>
                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
                        {e.members.map((m) => (
                          <span key={m.user} className="px-2 py-1 rounded bg-gray-50 border border-gray-100">
                            {m.name} ({m.division})
                          </span>
                        ))}
                      </div>
                      {e.blockingMembers.length > 0 && (
                        <div className="mt-2">
                          <p className="text-xs font-semibold text-rose-600 mb-1">Blocked by:</p>
                          <div className="flex gap-1 flex-wrap">
                            {e.blockingMembers.map((b) => (
                              <span key={b.user} className="text-xs bg-rose-50 text-rose-700 px-2 py-1 rounded border border-rose-100">
                                {b.name || "Unknown"}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  </div>
  );
}

