
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  Users,
  Clock,
  FileText,
  AlertCircle,
  CheckCircle,
  ChevronRight,
  Save,
  X,
  Search,
  RefreshCw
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

export default function JudgeEvaluations() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [competitions, setCompetitions] = useState([]);
  const [teams, setTeams] = useState([]);
  const [evaluations, setEvaluations] = useState([]);
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedCompetition, setSelectedCompetition] = useState(null);
  const [selectedTeam, setSelectedTeam] = useState(null);

  const [draftOpen, setDraftOpen] = useState(false);
  const [draftForm, setDraftForm] = useState({ teamId: "", design: "", execution: "", impact: "" });
  const [draftLoading, setDraftLoading] = useState(false);
  const [draftError, setDraftError] = useState("");

  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [eRes] = await Promise.all([api.get("/api/judge-assignments/my")]);
      const comps = (eRes.data.assignments || []).map(a => a.competition);
      setCompetitions(comps);
    } catch (err) {
      setError("Failed to load competitions.");
    } finally {
      setLoading(false);
    }
  };

  const loadTeams = async (compId) => {
    try {
      const res = await api.get(`/api/judge-assignments/competition/${compId}`);
      // Use teams endpoint instead
      const tRes = await api.get(`/api/teams/competition/${compId}`);
      setTeams(tRes.data.teams || []);
      setSelectedCompetition(comps.find(c => c._id === compId) || null);
      loadProgress(compId);
    } catch (err) {
      setError("Failed to load teams.");
    }
  };

  const loadProgress = async (compId) => {
    try {
      const res = await api.get(`/api/evaluations/progress/${compId}`);
      setProgress(res.data);
    } catch (err) {
      console.error("Progress load failed:", err.message);
    }
  };

  const loadEvaluations = async (teamId) => {
    try {
      const res = await api.get(`/api/evaluations/history/${teamId}`);
      setEvaluations(res.data.evaluations || []);
      setSelectedTeam(teams.find(t => t.id === teamId) || null);
    } catch (err) {
      setError("Failed to load evaluations.");
    }
  };

  const handleSaveDraft = async (e) => {
    e.preventDefault();
    setDraftError("");
    setDraftLoading(true);
    try {
      const body = {
        competitionId: selectedCompetition._id,
        teamId: draftForm.teamId,
        design: draftForm.design ? parseInt(draftForm.design, 10) : undefined,
        execution: draftForm.execution ? parseInt(draftForm.execution, 10) : undefined,
        impact: draftForm.impact ? parseInt(draftForm.impact, 10) : undefined
      };
      await api.post("/api/evaluations/draft", body);
      setDraftOpen(false);
      setDraftForm({ teamId: "", design: "", execution: "", impact: "" });
      loadEvaluations(draftForm.teamId);
    } catch (err) {
      setDraftError(err.response?.data?.message || "Draft save failed.");
    } finally {
      setDraftLoading(false);
    }
  };

  const handleSubmitEvaluation = async (e) => {
    e.preventDefault();
    setSubmitError("");
    setSubmitLoading(true);
    try {
      const body = {
        competitionId: selectedCompetition._id,
        teamId: draftForm.teamId,
        design: parseInt(draftForm.design, 10),
        execution: parseInt(draftForm.execution, 10),
        impact: parseInt(draftForm.impact, 10)
      };
      await api.post("/api/evaluations/submit", body);
      setSubmitOpen(false);
      setDraftForm({ teamId: "", design: "", execution: "", impact: "" });
      loadEvaluations(draftForm.teamId);
      loadProgress(selectedCompetition._id);
    } catch (err) {
      setSubmitError(err.response?.data?.message || "Submission failed.");
    } finally {
      setSubmitLoading(false);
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
              <h1 className="text-2xl font-bold text-gray-900">Judge Evaluations</h1>
              <p className="text-gray-500">Save drafts and submit evaluations for your assigned competitions.</p>
            </div>
            <Link to="/judge" className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2">
              <ChevronRight className="w-3 h-3" /> Back to Identity
            </Link>
          </div>

          {error && <div className="bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm px-4 py-3 mb-6">{error}</div>}

          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Assigned Competitions</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {competitions.length === 0 ? (
                <div className="px-6 py-8 text-center text-gray-500">No assigned competitions.</div>
              ) : (
                competitions.map((c) => (
                  <div key={c._id} className="px-6 py-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{c.code} — {c.title}</p>
                        {progress && progress.totalTeams && (
                          <p className="text-xs text-gray-500">
                            {progress.submittedCount} of {progress.totalTeams} teams evaluated
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => loadTeams(c._id)}
                        className="text-xs font-medium text-indigo-600 hover:underline px-2 py-1"
                      >
                        View Teams
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {selectedCompetition && teams.length > 0 && (
            <div className="mt-8 bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <Users className="w-5 h-5 text-indigo-600" /> Teams for {selectedCompetition.code}
                  </h2>
                  <p className="text-sm text-gray-500">Select a team to evaluate.</p>
                </div>
                <Link to="/judge/evaluations" className="text-sm text-gray-500 hover:text-gray-700">Back</Link>
              </div>
              <div className="px-6 py-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                  {teams.map((t) => (
                    <div key={t.id} className="p-4 rounded-lg border border-gray-200 bg-white">
                      <p className="text-sm font-medium text-gray-900">{t.name}</p>
                      <p className="text-xs text-gray-500">{t.acceptedMembers || 0} members</p>
                      <button
                        onClick={() => {
                          setSelectedTeam(t);
                          loadEvaluations(t.id);
                        }}
                        className="mt-3 w-full text-xs font-medium text-indigo-600 hover:underline"
                      >
                        Evaluate
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {selectedTeam && (
            <div className="mt-8 bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <FileText className="w-5 h-5 text-indigo-600" /> Evaluate {selectedTeam.name}
                  </h2>
                  <p className="text-sm text-gray-500">Scores from 0 to 100 for each criterion.</p>
                </div>
                <Link to={`/judge/evaluations?comp=${selectedCompetition._id}`} className="text-sm text-gray-500 hover:text-gray-700">Back to Teams</Link>
              </div>
              <div className="px-6 py-4">
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Design</label>
                    <input
                      type="number" min="0" max="100"
                      value={draftForm.design} onChange={(e) => setDraftForm({ ...draftForm, design: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Execution</label>
                    <input
                      type="number" min="0" max="100"
                      value={draftForm.execution} onChange={(e) => setDraftForm({ ...draftForm, execution: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Impact</label>
                    <input
                      type="number" min="0" max="100"
                      value={draftForm.impact} onChange={(e) => setDraftForm({ ...draftForm, impact: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                    />
                  </div>
                  <p className="text-xs text-gray-500">
                    Save as draft to preserve incomplete work. Submit when all three scores are ready.
                  </p>
                  <div className="mt-4 flex gap-3">
                    <button
                      onClick={(e) => { e.preventDefault(); setDraftForm({ ...draftForm, teamId: selectedTeam.id }); setDraftOpen(true); }}
                      className="flex-1 bg-blue-500 text-white py-2.5 rounded-lg font-medium hover:bg-blue-600 transition-colors"
                    >
                      Save Draft
                    </button>
                    <button
                      onClick={(e) => { e.preventDefault(); setDraftForm({ ...draftForm, teamId: selectedTeam.id }); setSubmitOpen(true); }}
                      className="flex-1 bg-indigo-600 text-white py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors"
                    >
                      Submit Evaluation
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {draftOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <button type="button" aria-label="Close" className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setDraftOpen(false)} />
              <div role="dialog" aria-modal="true" className="relative z-10 w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-2xl">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <Clock className="w-5 h-5 text-indigo-600" /> Save Draft
                  </h2>
                  <button type="button" onClick={() => setDraftOpen(false)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                {draftError && <p className="text-sm text-red-600 mb-4">{draftError}</p>}
                <form onSubmit={handleSaveDraft} className="space-y-4">
                  <input type="hidden" name="teamId" value={draftForm.teamId} />
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Design</label>
                    <input type="number" name="design" value={draftForm.design || ""} onChange={(e) => setDraftForm({ ...draftForm, design: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Execution</label>
                    <input type="number" name="execution" value={draftForm.execution || ""} onChange={(e) => setDraftForm({ ...draftForm, execution: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Impact</label>
                    <input type="number" name="impact" value={draftForm.impact || ""} onChange={(e) => setDraftForm({ ...draftForm, impact: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
                  </div>
                  <div className="modal-action-row">
                    <button type="submit" disabled={draftLoading} className="modal-primary-action">
                      <Save className="w-4 h-4 mr-2" /> {draftLoading ? "Saving..." : "Save Draft"}
                    </button>
                    <button type="button" onClick={() => setDraftOpen(false)} className="modal-secondary-action">Cancel</button>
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
