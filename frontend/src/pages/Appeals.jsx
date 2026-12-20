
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

function statusBadge(status) {
  const styles = {
    Pending: "bg-yellow-100 text-yellow-700",
    Accepted: "bg-green-100 text-green-700",
    Rejected: "bg-rose-100 text-rose-700"
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${styles[status] || styles.Pending}`}>
      {status}
    </span>
  );
}

export default function Appeals() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user.role === "Admin";
  const [appeals, setAppeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [decideOpen, setDecideOpen] = useState(false);
  const [decideForm, setDecideForm] = useState({ appealId: "", decision: "", reasons: "", certifiedScore: "" });
  const [decideLoading, setDecideLoading] = useState(false);
  const [decideError, setDecideError] = useState("");

  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitForm, setSubmitForm] = useState({ competitionId: "", criterion: "Design", grounds: "" });
  const [submitLoading, setSubmitLoading] = useState(false);
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    loadAppeals();
  }, []);

  const loadAppeals = async () => {
    try {
      setLoading(true);
      const res = await api.get("/api/appeals/my");
      setAppeals(res.data.appeals || []);
    } catch (err) {
      setError("Failed to load appeals.");
    } finally {
      setLoading(false);
    }
  };

  const handleDecide = async (e) => {
    e.preventDefault();
    setDecideError("");
    setDecideLoading(true);
    try {
      const body = {
        decision: decideForm.decision,
        reasons: decideForm.reasons
      };
      if (decideForm.decision === "Accepted") {
        body.certifiedScore = parseInt(decideForm.certifiedScore, 10);
      }
      await api.patch(`/api/appeals/${decideForm.appealId}/decide`, body);
      setDecideOpen(false);
      setDecideForm({ appealId: "", decision: "", reasons: "", certifiedScore: "" });
      loadAppeals();
    } catch (err) {
      setDecideError(err.response?.data?.message || "Decision failed.");
    } finally {
      setDecideLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError("");
    setSubmitLoading(true);
    try {
      await api.post("/api/appeals", {
        competitionId: submitForm.competitionId,
        criterion: submitForm.criterion,
        grounds: submitForm.grounds
      });
      setSubmitOpen(false);
      setSubmitForm({ competitionId: "", criterion: "Design", grounds: "" });
      loadAppeals();
    } catch (err) {
      setSubmitError(err.response?.data?.message || "Appeal submission failed.");
    } finally {
      setSubmitLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading appeals...</p>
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
              <h1 className="text-2xl font-bold text-gray-900">{isAdmin ? "Appeal Decisions" : "Appeals"}</h1>
              <p className="text-gray-500">{isAdmin ? "Review and decide on competition appeals." : "Submit and track your team's appeals."}</p>
            </div>
            <Link to={isAdmin ? "/admin" : "/participant"} className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2">
              <ChevronRight className="w-3 h-3" /> Back
            </Link>
          </div>

          {error && <div className="bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm px-4 py-3 mb-6">{error}</div>}

          {!isAdmin && (
            <div className="bg-white rounded-xl shadow border border-gray-200 mb-8 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Shield className="w-5 h-5 text-indigo-600" /> Submit Appeal
                </h2>
                <p className="text-sm text-gray-500">As a team captain, you may challenge one criterion once per competition.</p>
              </div>
              <div className="px-6 py-4">
                <form onSubmit={handleSubmit} className="space-y-4">
                  {submitError && <p className="text-sm text-red-600">{submitError}</p>}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Competition ID</label>
                    <input type="text" name="competitionId" value={submitForm.competitionId} onChange={(e) => setSubmitForm({ ...submitForm, competitionId: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" placeholder="e.g. 64f..." />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Criterion</label>
                    <select name="criterion" value={submitForm.criterion} onChange={(e) => setSubmitForm({ ...submitForm, criterion: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none">
                      <option value="Design">Design</option>
                      <option value="Execution">Execution</option>
                      <option value="Impact">Impact</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Written Grounds</label>
                    <textarea name="grounds" value={submitForm.grounds} onChange={(e) => setSubmitForm({ ...submitForm, grounds: e.target.value })} rows="4" required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" placeholder="Explain why you are challenging this criterion..." />
                  </div>
                  <div className="modal-action-row">
                    <button type="submit" disabled={submitLoading} className="modal-primary-action">
                      {submitLoading ? "Submitting..." : "Submit Appeal"}
                    </button>
                    <button type="button" onClick={() => setSubmitOpen(false)} className="modal-secondary-action">Cancel</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">
                {isAdmin ? "Pending Appeals" : "Your Appeals"}
              </h2>
            </div>
            <div className="divide-y divide-gray-100">
              {appeals.length === 0 ? (
                <div className="px-6 py-8 text-center text-gray-500">No appeals found.</div>
              ) : (
                appeals.map((a) => (
                  <div key={a._id} className="px-6 py-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{a.competition?.code || "Unknown"} — {a.competition?.title || "Unknown"}</p>
                        <p className="text-xs text-gray-500">{a.criterion} &bull; {a.team?.name || "Unknown team"}</p>
                        <p className="text-xs text-gray-500 mt-1">{a.grounds}</p>
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${statusBadge(a.status)}`}>
                          {a.status}
                        </span>
                        {a.decisionReasons && (
                          <p className="text-xs text-gray-500 mt-1"><strong>Decision:</strong> {a.decisionReasons}</p>
                        )}
                      </div>
                      {isAdmin && a.status === "Pending" && (
                        <button
                          onClick={() => {
                            setDecideForm({ appealId: a._id, decision: "", reasons: "", certifiedScore: "" });
                            setDecideOpen(true);
                          }}
                          className="text-xs font-medium text-indigo-600 hover:underline px-2 py-1"
                        >
                          Decide
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {decideOpen && isAdmin && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <button type="button" aria-label="Close" className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setDecideOpen(false)} />
              <div role="dialog" aria-modal="true" className="relative z-10 w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-2xl">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <Shield className="w-5 h-5 text-indigo-600" /> Decide Appeal
                  </h2>
                  <button type="button" onClick={() => setDecideOpen(false)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                {decideError && <p className="text-sm text-red-600 mb-4">{decideError}</p>}
                <form onSubmit={handleDecide} className="space-y-4">
                  <input type="hidden" name="appealId" value={decideForm.appealId} />
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Decision</label>
                    <select name="decision" value={decideForm.decision} onChange={(e) => setDecideForm({ ...decideForm, decision: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none">
                      <option value="">Select decision</option>
                      <option value="Accepted">Accepted</option>
                      <option value="Rejected">Rejected</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Written Reasons</label>
                    <textarea name="reasons" value={decideForm.reasons} onChange={(e) => setDecideForm({ ...decideForm, reasons: e.target.value })} rows="4" required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" placeholder="Explain your decision..." />
                  </div>
                  <div className="md:hidden" style={{ display: decideForm.decision === "Accepted" ? "block" : "none" }}>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Certified Score (0-100)</label>
                      <input type="number" name="certifiedScore" min="0" max="100" value={decideForm.certifiedScore} onChange={(e) => setDecideForm({ ...decideForm, certifiedScore: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
                    </div>
                  </div>
                  <div className="modal-action-row">
                    <button type="submit" disabled={decideLoading} className="modal-primary-action">
                      <Save className="w-4 h-4 mr-2" /> {decideLoading ? "Deciding..." : "Decide Appeal"}
                    </button>
                    <button type="button" onClick={() => setDecideOpen(false)} className="modal-secondary-action">Cancel</button>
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
