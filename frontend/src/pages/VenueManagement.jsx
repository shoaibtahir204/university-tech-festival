
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  User,
  Plus,
  Save,
  X,
  Search,
  Trash2,
  Edit,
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

export default function VenueManagement() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ code: "", name: "", seats: "" });
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState("");

  const [editOpen, setEditOpen] = useState(false);
  const [editId, setEditId] = useState("");
  const [editForm, setEditForm] = useState({ name: "", seats: "" });
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState("");

  useEffect(() => {
    loadVenues();
  }, []);

  const loadVenues = async () => {
    try {
      setLoading(true);
      const res = await api.get("/api/venues");
      setVenues(res.data.venues || []);
    } catch (err) {
      setError("Failed to load venues.");
    } finally {
      setLoading(false);
    }
  };

  const filtered = venues.filter((v) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return v.code.toLowerCase().includes(q) || v.name.toLowerCase().includes(q);
  });

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setCreateError("");
    if (!createForm.code.trim()) { setCreateError("Venue code is required."); return; }
    if (!createForm.name.trim()) { setCreateError("Venue name is required."); return; }
    const seats = parseInt(createForm.seats, 10);
    if (!Number.isInteger(seats) || seats < 1) { setCreateError("Seats must be a positive whole number."); return; }
    setCreateLoading(true);
    try {
      await api.post("/api/venues", {
        code: createForm.code.trim().toUpperCase(),
        name: createForm.name.trim(),
        seats
      });
      setCreateOpen(false);
      setCreateForm({ code: "", name: "", seats: "" });
      loadVenues();
    } catch (err) {
      setCreateError(err.response?.data?.message || "Failed to create venue.");
    } finally {
      setCreateLoading(false);
    }
  };

  const openEdit = (v) => {
    setEditId(v._id);
    setEditForm({ name: v.name, seats: String(v.seats) });
    setEditError("");
    setEditOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setEditError("");
    const seats = parseInt(editForm.seats, 10);
    if (!Number.isInteger(seats) || seats < 1) { setEditError("Seats must be a positive whole number."); return; }
    setEditLoading(true);
    try {
      await api.put(`/api/venues/${editId}`, {
        name: editForm.name.trim(),
        seats
      });
      setEditOpen(false);
      loadVenues();
    } catch (err) {
      setEditError(err.response?.data?.message || "Failed to update venue.");
    } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this venue? It must have no session allocations.")) return;
    try {
      await api.delete(`/api/venues/${id}`);
      loadVenues();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to delete venue.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading venues...</p>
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
              <h1 className="text-2xl font-bold text-gray-900">Venue Management</h1>
              <p className="text-gray-500">Create and manage festival venues.</p>
            </div>
            <button
              onClick={() => setCreateOpen(true)}
              className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium flex items-center gap-2 hover:bg-indigo-700 transition-colors"
            >
              <Plus className="w-4 h-4" /> Add Venue
            </button>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm px-4 py-3 mb-6">
              {error}
            </div>
          )}

          <div className="mb-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search by venue code or name…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
              />
            </div>
          </div>

          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Code</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Name</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Seats</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Created</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="px-6 py-8 text-center text-gray-500">No venues found.</td>
                  </tr>
                ) : (
                  filtered.map((v) => (
                    <tr key={v._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 text-sm font-medium text-gray-900">{v.code}</td>
                      <td className="px-6 py-4 text-sm text-gray-700">{v.name}</td>
                      <td className="px-6 py-4 text-sm text-gray-700">{v.seats}</td>
                      <td className="px-6 py-4 text-sm text-gray-500">{formatDateTime(v.createdAt)}</td>
                      <td className="px-6 py-4 text-sm">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => openEdit(v)}
                            className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors" title="Edit"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(v._id)}
                            className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors" title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" aria-label="Close" className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setCreateOpen(false)} />
          <div role="dialog" aria-modal="true" className="relative z-10 w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <Plus className="w-5 h-5 text-indigo-600" /> Add Venue
              </h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            {createError && <p className="text-sm text-red-600 mb-4">{createError}</p>}
            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Venue Code</label>
                <input type="text" name="code" value={createForm.code} onChange={(e) => setCreateForm({ ...createForm, code: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none uppercase" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Venue Name</label>
                <input type="text" name="name" value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Seats (positive whole number)</label>
                <input type="number" name="seats" value={createForm.seats} onChange={(e) => setCreateForm({ ...createForm, seats: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
              </div>
              <div className="modal-action-row">
                <button type="submit" disabled={createLoading} className="modal-primary-action">
                  <Save className="w-4 h-4 mr-2" /> {createLoading ? "Creating..." : "Create Venue"}
                </button>
                <button type="button" onClick={() => setCreateOpen(false)} className="modal-secondary-action">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" aria-label="Close" className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setEditOpen(false)} />
          <div role="dialog" aria-modal="true" className="relative z-10 w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <Edit className="w-5 h-5 text-indigo-600" /> Edit Venue
              </h2>
              <button type="button" onClick={() => setEditOpen(false)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            {editError && <p className="text-sm text-red-600 mb-4">{editError}</p>}
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Venue Name</label>
                <input type="text" name="name" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Seats</label>
                <input type="number" name="seats" value={editForm.seats} onChange={(e) => setEditForm({ ...editForm, seats: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
              </div>
              <div className="modal-action-row">
                <button type="submit" disabled={editLoading} className="modal-primary-action">
                  <Save className="w-4 h-4 mr-2" /> {editLoading ? "Saving..." : "Save Changes"}
                </button>
                <button type="button" onClick={() => setEditOpen(false)} className="modal-secondary-action">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
