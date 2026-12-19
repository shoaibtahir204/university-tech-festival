
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  User,
  Mail,
  Building,
  Search,
  Filter,
  Plus,
  Save,
  X,
  AlertCircle,
  CheckCircle
} from "lucide-react";

function roleBadge(role) {
  const styles = {
    Admin: "bg-gray-100 text-gray-700",
    Organizer: "bg-blue-100 text-blue-700",
    Participant: "bg-green-100 text-green-700",
    Judge: "bg-purple-100 text-purple-700"
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${styles[role] || styles.Admin}`}
    >
      {role}
    </span>
  );
}

export default function Users() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({ searchName: "", searchEmail: "", role: "" });

  // Create Organizer modal
  const [orgOpen, setOrgOpen] = useState(false);
  const [orgForm, setOrgForm] = useState({ name: "", email: "", password: "", university: "" });
  const [orgLoading, setOrgLoading] = useState(false);
  const [orgError, setOrgError] = useState("");
  const [orgSuccess, setOrgSuccess] = useState("");

  // Create Judge modal
  const [judgeOpen, setJudgeOpen] = useState(false);
  const [judgeForm, setJudgeForm] = useState({ name: "", email: "", password: "" });
  const [judgeLoading, setJudgeLoading] = useState(false);
  const [judgeError, setJudgeError] = useState("");
  const [judgeSuccess, setJudgeSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get("/api/users", {
          params: {
            search: filters.searchName || filters.searchEmail || undefined,
            role: filters.role || undefined
          }
        });
        if (cancelled) return;
        setUsers(res.data.users || []);
      } catch (err) {
        if (cancelled) return;
        setError("Failed to load users.");
      } finally {
        if (cancelled) return;
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [filters]);

  const filtered = users.filter((u) => {
    const n = filters.searchName.toLowerCase().trim();
    const e = filters.searchEmail.toLowerCase().trim();
    const r = filters.role;
    const matchName = !n || u.name.toLowerCase().includes(n);
    const matchEmail = !e || u.email.toLowerCase().includes(e);
    const matchRole = !r || u.role === r;
    return matchName && matchEmail && matchRole;
  });

  const handleCreateOrganizer = async (e) => {
    e.preventDefault();
    setOrgError("");
    setOrgSuccess("");
    if (!orgForm.name.trim() || !orgForm.email.trim() || !orgForm.password) {
      setOrgError("Name, email and password are required.");
      return;
    }
    if (orgForm.password.length < 8) {
      setOrgError("Password must be at least 8 characters.");
      return;
    }
    setOrgLoading(true);
    try {
      await api.post("/api/users/organizer", {
        name: orgForm.name.trim(),
        email: orgForm.email.trim(),
        password: orgForm.password,
        university: orgForm.university ? orgForm.university.trim() : undefined
      });
      setOrgSuccess("Organizer account created.");
      setOrgForm({ name: "", email: "", password: "", university: "" });
      // refresh
      const res = await api.get("/api/users", {
        params: { search: filters.searchName || filters.searchEmail || undefined, role: filters.role || undefined }
      });
      setUsers(res.data.users || []);
    } catch (err) {
      setOrgError(err.response?.data?.message || "Failed to create organizer.");
    } finally {
      setOrgLoading(false);
    }
  };

  const handleCreateJudge = async (e) => {
    e.preventDefault();
    setJudgeError("");
    setJudgeSuccess("");
    if (!judgeForm.name.trim() || !judgeForm.email.trim() || !judgeForm.password) {
      setJudgeError("Name, email and password are required.");
      return;
    }
    if (judgeForm.password.length < 8) {
      setJudgeError("Password must be at least 8 characters.");
      return;
    }
    setJudgeLoading(true);
    try {
      await api.post("/api/users/judge", {
        name: judgeForm.name.trim(),
        email: judgeForm.email.trim(),
        password: judgeForm.password
      });
      setJudgeSuccess("Judge account created.");
      setJudgeForm({ name: "", email: "", password: "" });
      const res = await api.get("/api/users", {
        params: { search: filters.searchName || filters.searchEmail || undefined, role: filters.role || undefined }
      });
      setUsers(res.data.users || []);
    } catch (err) {
      setJudgeError(err.response?.data?.message || "Failed to create judge.");
    } finally {
      setJudgeLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading users...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="px-6 py-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                <User className="w-5 h-5" /> Users
              </h1>
              <p className="text-gray-500">Manage platform accounts. Admins can create Organizer and Judge accounts.</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => { setOrgError(""); setOrgSuccess(""); setOrgOpen(true); }}
                className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium flex items-center gap-2 hover:bg-indigo-700 transition-colors"
              >
                <Plus className="w-4 h-4" /> Create Organizer
              </button>
              <button
                type="button"
                onClick={() => { setJudgeError(""); setJudgeSuccess(""); setJudgeOpen(true); }}
                className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium flex items-center gap-2 hover:bg-indigo-700 transition-colors"
              >
                <Plus className="w-4 h-4" /> Create Judge
              </button>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm px-4 py-3 mb-6">
              {error}
            </div>
          )}

          {/* Filters */}
          <div className="bg-white p-6 rounded-xl shadow border border-gray-200 mb-8">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-2">Search by Name</label>
                <input
                  type="text" placeholder="Name…" value={filters.searchName}
                  onChange={(e) => setFilters({ ...filters, searchName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                />
              </div>
              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-2">Search by Email</label>
                <input
                  type="email" placeholder="Email…" value={filters.searchEmail}
                  onChange={(e) => setFilters({ ...filters, searchEmail: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                />
              </div>
              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Role</label>
                <select
                  value={filters.role}
                  onChange={(e) => setFilters({ ...filters, role: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                >
                  <option value="">All Roles</option>
                  <option value="Admin">Admin</option>
                  <option value="Organizer">Organizer</option>
                  <option value="Participant">Participant</option>
                  <option value="Judge">Judge</option>
                </select>
              </div>
              <div className="flex-1 flex items-end">
                <button
                  onClick={() => setFilters({ searchName: "", searchEmail: "", role: "" })}
                  className="px-4 py-2.5 rounded-lg border border-gray-300 text-gray-600 font-medium hover:bg-gray-50 transition-colors"
                >
                  Clear
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 mb-4">
            <span className="text-sm font-semibold text-gray-900">
              {filtered.length} user(s)
            </span>
          </div>

          {/* Users table */}
          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Name</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Email</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">University</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Division</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="px-6 py-8 text-center text-gray-500">No users found.</td>
                  </tr>
                ) : (
                  filtered.map((u) => (
                    <tr key={u._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 text-sm text-gray-700">{u.name}</td>
                      <td className="px-6 py-4 text-sm text-gray-700">{u.email}</td>
                      <td className="px-6 py-4 text-sm text-gray-700">{u.university || "\u2014"}</td>
                      <td className="px-6 py-4 text-sm text-gray-700">{u.division || "\u2014"}</td>
                      <td className="px-6 py-4 text-sm">{roleBadge(u.role)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create Organizer Modal */}
      {orgOpen && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <button type="button" aria-label="Close create organizer dialog" className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setOrgOpen(false)} />
        <div role="dialog" aria-modal="true" aria-labelledby="create-organizer-title" className="relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl border border-gray-200 bg-white p-6 shadow-2xl">
          <div className="flex items-center justify-between mb-6">
            <h2 id="create-organizer-title" className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Plus className="w-5 h-5 text-indigo-600" /> Create Organizer
            </h2>
            <button type="button" onClick={() => setOrgOpen(false)} aria-label="Close" className="p-2 text-gray-400 hover:text-gray-600 rounded-lg">
              <X className="w-5 h-5" />
            </button>
          </div>
          {orgError && <p className="text-sm text-red-600 mb-4">{orgError}</p>}
          {orgSuccess && <p className="text-sm text-green-600 mb-4">{orgSuccess}</p>}
          <form onSubmit={handleCreateOrganizer} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
              <input type="text" name="name" value={orgForm.name} onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input type="email" name="email" value={orgForm.email} onChange={(e) => setOrgForm({ ...orgForm, email: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password (min 8)</label>
              <input type="password" name="password" value={orgForm.password} onChange={(e) => setOrgForm({ ...orgForm, password: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">University</label>
              <input type="text" name="university" value={orgForm.university} onChange={(e) => setOrgForm({ ...orgForm, university: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
            </div>
            <p className="text-xs text-gray-500 mt-2">Organizers manage their own events.</p>
            <div className="flex gap-3 pt-4">
              <button type="submit" disabled={orgLoading} className="flex-1 bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors">
                <Save className="w-4 h-4 mr-2" /> {orgLoading ? "Creating..." : "Create Organizer"}
              </button>
              <button type="button" onClick={() => setOrgOpen(false)} className="flex-1 bg-white text-gray-700 border border-gray-300 py-3 rounded-lg font-semibold hover:bg-gray-50 transition-colors">Cancel</button>
            </div>
          </form>
        </div>
      </div>
      )}

      {/* Create Judge Modal */}
      {judgeOpen && (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <button type="button" aria-label="Close create judge dialog" className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setJudgeOpen(false)} />
        <div role="dialog" aria-modal="true" aria-labelledby="create-judge-title" className="relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto rounded-xl border border-gray-200 bg-white p-6 shadow-2xl">
          <div className="flex items-center justify-between mb-6">
            <h2 id="create-judge-title" className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Plus className="w-5 h-5 text-indigo-600" /> Create Judge
            </h2>
            <button type="button" onClick={() => setJudgeOpen(false)} aria-label="Close" className="p-2 text-gray-400 hover:text-gray-600 rounded-lg">
              <X className="w-5 h-5" />
            </button>
          </div>
          {judgeError && <p className="text-sm text-red-600 mb-4">{judgeError}</p>}
          {judgeSuccess && <p className="text-sm text-green-600 mb-4">{judgeSuccess}</p>}
          <form onSubmit={handleCreateJudge} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
              <input type="text" name="name" value={judgeForm.name} onChange={(e) => setJudgeForm({ ...judgeForm, name: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input type="email" name="email" value={judgeForm.email} onChange={(e) => setJudgeForm({ ...judgeForm, email: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password (min 8)</label>
              <input type="password" name="password" value={judgeForm.password} onChange={(e) => setJudgeForm({ ...judgeForm, password: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
            </div>
            <p className="text-xs text-gray-500 mt-2">Judges can sign in and view their own identity only.</p>
            <div className="flex gap-3 pt-4">
              <button type="submit" disabled={judgeLoading} className="flex-1 bg-indigo-600 text-white py-3 rounded-xl font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors">
                <Save className="w-4 h-4 mr-2" /> {judgeLoading ? "Creating..." : "Create Judge"}
              </button>
              <button type="button" onClick={() => setJudgeOpen(false)} className="flex-1 bg-white text-gray-700 border border-gray-300 py-3 rounded-lg font-semibold hover:bg-gray-50 transition-colors">Cancel</button>
            </div>
          </form>
        </div>
      </div>
      )}
    </div>
  );
}

