
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  FileText,
  Users,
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

export default function ResultsPublication() {
  const { user } = useAuth();
  const navigate = useNavigate();
  [competitions, setCompetitions] = useState([]);
  [publications, setPublications] = useState([]);
  [results, setResults] = useState(null);
  [loading, setLoading] = useState(true);
  [error, setError] = useState("");
  [selectedCompetition, setSelectedCompetition] = useState(null);

  [publishOpen, setPublishOpen] = useState(false);
  [publishLoading, setPublishLoading] = useState(false);
  [publishError, setPublishError] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [eRes] = await Promise.all([api.get("/api/events/organizer")]);
      setComps(eRes.data.events?.filter(e => e.format === "Competition") || []);
    } catch (err) {
      setError("Failed to load competitions.");
    } finally {
      setLoading(false);
    }
  };

  const loadPublications = async (compId) => {
    try {
      const res = await api.get(`/api/publications/competition/${compId}`);
      setPublications(res.data.publications || []);
    } catch (err) {
      setPublishError(err.response?.data?.message || "Failed to load publications.");
    }
  };

  const loadResults = async (compId) => {
    try {
      const res = await api.get(`/api/results/competition/${compId}`);
      setResults(res.data);
    } catch (err) {
      setError("Failed to load results.");
    }
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    setPublishError("");
    setPublishLoading(true);
    try {
      await api.post(`/api/publications/${selectedCompetition._id}/publish`);
      setPublishOpen(false);
      loadPublications(selectedCompetition._id);
      loadResults(selectedCompetition._id);
    } catch (err) {
      setPublishError(err.response?.data?.message || "Publication failed.");
    } finally {
      setPublishLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading competitions...</p>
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
              <h1 className="text-2xl font-bold text-gray-900">Results Publication</h1>
              <p className="text-gray-500">Publish competition results after attendance is finalized.</p>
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
                        <p className="text-xs text-gray-500">{c.registrationState || "Unknown"}</p>
                      </div>
                      <button
                        onClick={() => {
                          setSelectedCompetition(c);
                          loadPublications(c._id);
                          loadResults(c._id);
                        }}
                        className="text-xs font-medium text-indigo-600 hover:underline px-2 py-1"
                      >
                        View Results
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {selectedCompetition && results && (
            <div className="mt-8 bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <FileText className="w-5 h-5 text-indigo-600" /> Results for {selectedCompetition.code}
                  </h2>
                  <p className="text-sm text-gray-500">{results.results.length} team(s)</p>
                </div>
                <Link to="/organizer/results" className="text-sm text-gray-500 hover:text-gray-700">Back</Link>
              </div>
              <div className="px-6 py-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200">
                        <th className="px-4 py-2 text-xs font-semibold text-gray-600">Rank</th>
                        <th className="px-4 py-2 text-xs font-semibold text-gray-600">Team</th>
                        <th className="px-4 py-2 text-xs font-semibold text-gray-600">Design</th>
                        <th className="px-4 py-2 text-xs font-semibold text-gray-600">Execution</th>
                        <th className="px-4 py-2 text-xs font-semibold text-gray-600">Impact</th>
                        <th className="px-4 py-2 text-xs font-semibold text-gray-600">Final Score</th>
                        <th className="px-4 py-2 text-xs font-semibold text-gray-600">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {results.results.map((r) => (
                        <tr key={r.team?.id || r.team} className="hover:bg-gray-50">
                          <td className="px-4 py-2 text-sm">{r.rank || "—"}</td>
                          <td className="px-4 py-2 text-sm text-gray-700">{r.team?.name || "Unknown"}</td>
                          <td className="px-4 py-2 text-sm">{r.designAverage !== null ? r.designAverage : "—"}</td>
                          <td className="px-4 py-2 text-sm">{r.executionAverage !== null ? r.executionAverage : "—"}</td>
                          <td className="px-4 py-2 text-sm">{r.impactAverage !== null ? r.impactAverage : "—"}</td>
                          <td className="px-4 py-2 text-sm">{r.finalScore !== null ? r.finalScore : "—"}</td>
                          <td className="px-4 py-2 text-sm">
                            {r.qualified ? (
                              <span className="text-xs font-medium text-green-600 bg-green-50 px-2 py-0.5 rounded">Qualified</span>
                            ) : (
                              <span className="text-xs font-medium text-rose-600 bg-rose-50 px-2 py-0.5 rounded">Excluded</span>
                            )}
                            {r.exclusionReason && (
                              <>
                                <br />
                                <span className="text-[10px] text-rose-500">{r.exclusionReason}</span>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {results.attendanceFinalized && !publications.some(p => p.version === 1) && (
                  <div className="mt-6 p-4 bg-indigo-50 rounded-lg border border-indigo-200">
                    <p className="text-sm text-indigo-700 mb-2">
                      Attendance is finalized. You can publish results now.
                    </p>
                    <button
                      onClick={() => setPublishOpen(true)}
                      className="text-xs font-medium text-indigo-600 hover:underline"
                    >
                      Publish Results
                    </button>
                  </div>
                )}
                {publications.length > 0 && (
                  <div className="mt-6">
                    <h3 className="text-sm font-semibold text-gray-700 mb-2">Publication History</h3>
                    <div className="divide-y divide-gray-100">
                      {publications.map((p) => (
                        <div key={p.version} className="px-4 py-3">
                          <p className="text-sm text-gray-700">
                            Version {p.version} &bull; Published {formatDateTime(p.publishedAt)} &bull; By {p.publishedBy?.name || "Unknown"}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {publishOpen && selectedCompetition && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <button type="button" aria-label="Close" className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setPublishOpen(false)} />
              <div role="dialog" aria-modal="true" className="relative z-10 w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-2xl">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <Users className="w-5 h-5 text-indigo-600" /> Publish Results
                  </h2>
                  <button type="button" onClick={() => setPublishOpen(false)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                {publishError && <p className="text-sm text-red-600 mb-4">{publishError}</p>}
                <form onSubmit={handlePublish} className="space-y-4">
                  <p className="text-sm text-gray-600">
                    Publishing will lock evaluations and make results publicly accessible. This cannot be undone.
                  </p>
                  <div className="modal-action-row">
                    <button type="submit" disabled={publishLoading} className="modal-primary-action">
                      <Save className="w-4 h-4 mr-2" /> {publishLoading ? "Publishing..." : "Publish Results"}
                    </button>
                    <button type="button" onClick={() => setPublishOpen(false)} className="modal-secondary-action">Cancel</button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
