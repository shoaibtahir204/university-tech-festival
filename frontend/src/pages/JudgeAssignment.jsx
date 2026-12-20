
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  Users,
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

export default function JudgeAssignment() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [competitions, setCompetitions] = useState([]);
  const [judges, setJudges] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedCompetition, setSelectedCompetition] = useState(null);

  const [assignOpen, setAssignOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({ judge1: "", judge2: "", judge3: "" });
  const [assignLoading, setAssignLoading] = useState(false);
  const [assignError, setAssignError] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [eRes, uRes] = await Promise.all([
        api.get("/api/events/organizer"),
        api.get("/api/users?role=Judge")
      ]);
      setCompetitions(eRes.data.events?.filter(e => e.format === "Competition") || []);
      setJudges(uRes.data.users || []);
      loadAssignments();
    } catch (err) {
      setError("Failed to load data.");
    } finally {
      setLoading(false);
    }
  };

  const loadAssignments = async () => {
    if (!selectedCompetition?._id) return;
    try {
      const res = await api.get(`/api/judge-assignments/competition/${selectedCompetition._id}`);
      setAssignments(res.data.assignments || []);
    } catch (err) {
      setAssignError(err.response?.data?.message || "Failed to load assignments.");
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    setAssignError("");
    setAssignLoading(true);
    try {
      const judgeIds = [assignForm.judge1, assignForm.judge2, assignForm.judge3].filter(Boolean);
      await api.post(`/api/judge-assignments/${selectedCompetition._id}`, { judgeIds });
      setAssignOpen(false);
      setAssignForm({ judge1: "", judge2: "", judge3: "" });
      loadAssignments();
    } catch (err) {
      setAssignError(err.response?.data?.message || "Judge assignment failed.");
    } finally {
      setAssignLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading data...</p>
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
              <h1 className="text-2xl font-bold text-gray-900">Judge Assignment</h1>
              <p className="text-gray-500">Assign exactly 3 judges to your competitions.</p>
            </div>
            <Link to="/organizer" className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2">
              <ChevronRight className="w-3 h-3" /> Back to Dashboard
            </Link>
          </div>

          {error && <div className="bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm px-4 py-3 mb-6">{error}</div>}

          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Your Competitions</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {competitions.length === 0 ? (
                <div className="px-6 py-8 text-center text-gray-500">No competitions found.</div>
              ) : (
                competitions.map((c) => (
                  <div key={c._id} className="px-6 py-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{c.code} — {c.title}</p>
                        <p className="text-xs text-gray-500">{allocStatus(c)}</p>
                      </div>
                      <button
                        onClick={() => {
                          setSelectedCompetition(c);
                          loadAssignments();
                        }}
                        className="text-xs font-medium text-indigo-600 hover:underline px-2 py-1"
                      >
                        Manage Judges
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {selectedCompetition && (
            <div className="mt-8 bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <Users className="w-5 h-5 text-indigo-600" /> Judges for {selectedCompetition.code}
                  </h2>
                  <p className="text-sm text-gray-500">Assign exactly 3 distinct judges.</p>
                </div>
                <Link to="/organizer" className="text-sm text-gray-500 hover:text-gray-700">Back</Link>
              </div>
              <div className="px-6 py-4">
                {assignments.length === 0 ? (
                  <div className="text-center text-gray-500 py-4">No judges assigned yet.</div>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {assignments.map((a) => (
                      <div key={a._id} className="px-4 py-3 flex justify-between items-center">
                        <div>
                          <p className="text-sm text-gray-700">{a.judge?.name || "Unknown"}</p>
                          <p className="text-xs text-gray-500">{a.judge?.email || ""}</p>
                        </div>
                        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${a.fixed ? "bg-gray-100 text-gray-700" : "bg-blue-100 text-blue-700"}`}>
                          {a.fixed ? "Fixed" : "Pending"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {assignments.length < 3 && (
                  <div className="mt-4 p-4 bg-indigo-50 rounded-lg border border-indigo-200">
                    <p className="text-sm text-indigo-700 mb-2">
                      Need {3 - assignments.length} more judge(s) to reach 3.
                    </p>
                    <button
                      onClick={() => setAssignOpen(true)}
                      className="text-xs font-medium text-indigo-600 hover:underline"
                    >
                      Assign Judges
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {assignOpen && selectedCompetition && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <button type="button" aria-label="Close" className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setAssignOpen(false)} />
              <div role="dialog" aria-modal="true" className="relative z-10 w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-2xl">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <Shield className="w-5 h-5 text-indigo-600" /> Assign Judges
                  </h2>
                  <button type="button" onClick={() => setAssignOpen(false)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                {assignError && <p className="text-sm text-red-600 mb-4">{assignError}</p>}
                <form onSubmit={handleAssign} className="space-y-4">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="space-y-2">
                      <label className="block text-sm font-medium text-gray-700">Judge {n}</label>
                      <select
                        name={`judge${n}`} value={assignForm[`judge${n}`] || ""}
                        onChange={(e) => setAssignForm({ ...assignForm, [`judge${n}`]: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                      >
                        <option value="">Select judge</option>
                        {judges.map(j => (
                          <option key={j._id} value={j._id}>{j.name} ({j.email})</option>
                        ))}
                      </select>
                    </div>
                  ))}
                  <p className="text-xs text-gray-500 mt-2">
                    Judges must be distinct and cannot have overlapping sessions.
                  </p>
                  <div className="modal-action-row">
                    <button type="submit" disabled={assignLoading} className="modal-primary-action">
                      <Save className="w-4 h-4 mr-2" /> {assignLoading ? "Assigning..." : "Assign Judges"}
                    </button>
                    <button type="button" onClick={() => setAssignOpen(false)} className="modal-secondary-action">Cancel</button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  function allocStatus(c) {
    return c.registrationState || "Unknown";
  }
}
