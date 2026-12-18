
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  User,
  Plus,
  AlertCircle,
  CheckCircle,
  ChevronRight,
  RefreshCw,
  ShieldAlert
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
    Unlocked: "bg-blue-100 text-blue-700",
    Locked: "bg-gray-100 text-gray-700"
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${styles[status] || styles.Unlocked}`}
    >
      {status}
    </span>
  );
}

export default function MyTeams() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [competitions, setCompetitions] = useState([]);
  const [competitionsLoading, setCompetitionsLoading] = useState(true);
  const [competitionsError, setCompetitionsError] = useState("");

  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await api.get("/api/teams/my");
        if (cancelled) return;
        setTeams(res.data.teams || []);
      } catch {
        if (!cancelled) setError("Failed to load teams.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadCompetitions = async () => {
      try {
        const res = await api.get("/api/events?format=Competition&state=Open&page=1");
        if (!cancelled) setCompetitions(res.data.events || []);
      } catch (err) {
        if (!cancelled) {
          setCompetitionsError(
            err.response?.data?.message || "Could not load open competitions. Please try again."
          );
        }
      } finally {
        if (!cancelled) setCompetitionsLoading(false);
      }
    };
    loadCompetitions();
    return () => { cancelled = true; };
  }, []);

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setCreateError("");
    const formData = new FormData(e.target);
    const competitionId = formData.get("competitionId");
    const name = formData.get("name")?.trim();
    if (!competitionId || !name) {
      setCreateError("Competition ID and team name are required.");
      return;
    }
    setCreateLoading(true);
    try {
      await api.post("/api/teams", { competitionId, name });
      e.target.reset();
      const res = await api.get("/api/teams/my");
      setTeams(res.data.teams || []);
    } catch (err) {
      setCreateError(err.response?.data?.message || "Failed to create team.");
    } finally {
      setCreateLoading(false);
    }
  };

  const handleLeave = async (teamId) => {
    if (!window.confirm("Leave this team?")) return;
    try {
      await api.post(`/api/teams/${teamId}/leave`);
      setTeams(teams.filter((t) => t.id !== teamId));
    } catch (err) {
      alert(err.response?.data?.message || "Failed to leave team.");
    }
  };

  const handleTransfer = (teamId) => {
    const newCaptain = window.prompt("Enter the user ID of the new captain:");
    if (!newCaptain) return;
    api
      .post(`/api/teams/${teamId}/transfer-captaincy`, { newCaptainId: newCaptain })
      .then(() => {
        const t = teams.find((t) => t.id === teamId);
        if (t) {
          t.captain = newCaptain;
          setTeams([...teams]);
        }
      })
      .catch((err) => {
        alert(err.response?.data?.message || "Transfer failed.");
      });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading teams...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {error && (
        <div className="px-6 py-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm mb-6 max-w-2xl mx-auto">
          {error}
        </div>
      )}
      <div className="px-6 py-8">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">My Teams</h1>
              <p className="text-gray-500">
                Teams you belong to across competitions.
              </p>
            </div>
            <Link
              to="/participant"
              className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2"
            >
              <ChevronRight className="w-3 h-3" /> Back to Dashboard
            </Link>
          </div>

          {/* Create team form */}
          <div className="bg-white p-6 rounded-xl shadow border border-gray-200 mb-8">
            <div className="flex items-center gap-3 mb-4">
              <Plus className="w-5 h-5 text-indigo-600" />
              <h2 className="text-lg font-semibold text-gray-900">Create a Team</h2>
            </div>
            <p className="text-sm text-gray-500 mb-4">
              Create a team for a published competition. You will become the captain. Teams need 2–4 accepted members before registration.
            </p>
            <form onSubmit={handleCreateSubmit} className="space-y-3" id="createTeamForm">
              {createError && (
                <p className="text-sm text-rose-600 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4" /> {createError}
                </p>
              )}
              {competitionsError && (
                <p className="text-sm text-rose-600" role="alert">{competitionsError}</p>
              )}
              <div>
                <label htmlFor="competitionId" className="block text-sm font-medium text-gray-700 mb-1">Open Competition</label>
                <select
                  id="competitionId"
                  name="competitionId"
                  required
                  defaultValue=""
                  disabled={competitionsLoading || competitions.length === 0}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none disabled:bg-gray-100"
                >
                  <option value="" disabled>
                    {competitionsLoading ? "Loading open competitions…" : "Select a competition"}
                  </option>
                  {competitions.map((competition) => (
                    <option key={competition._id} value={competition.code}>
                      {competition.code} — {competition.title}
                    </option>
                  ))}
                </select>
                {!competitionsLoading && !competitionsError && competitions.length === 0 && (
                  <p className="mt-1 text-sm text-gray-500">There are no open competitions available for team creation right now.</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Team Name</label>
                <input
                  type="text"
                  name="name"
                  defaultValue=""
                  placeholder="Your team name"
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={createLoading || competitionsLoading || competitions.length === 0}
                className="w-full bg-indigo-600 text-white py-3 rounded-lg font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-60"
              >
                {createLoading ? "Creating..." : "Create Team"}
              </button>
            </form>
          </div>

          {/* Teams list */}
          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <User className="w-5 h-5 text-indigo-600" /> Your Teams
              </h2>
              <span className="text-sm font-semibold text-gray-900">{teams.length} team(s)</span>
            </div>
            {teams.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                You haven't created or joined any teams yet.
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {teams.map((t) => (
                  <div key={t.id} className="px-6 py-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <Link
                          to={`/teams/${t.id}`}
                          className="text-lg font-bold text-gray-900 hover:text-indigo-600"
                        >
                          {t.name}
                        </Link>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-sm font-medium text-gray-500">{t.competition?.code || t.competition}</span>
                          {statusBadge(t.status)}
                          {t.registrationStatus === "registered" && (
                            <span className="text-xs font-medium text-green-600 bg-green-50 px-2 py-0.5 rounded">Registered</span>
                          )}
                        </div>
                        <p className="text-sm text-gray-600 mt-1">
                          {t.members.filter((member) => member.status === "accepted").length} accepted member(s) · Captain: {t.captain?.name || "You"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {t.captain?._id === user?._id && t.status === "Unlocked" && (
                          <button
                            onClick={() => handleTransfer(t.id)}
                            className="text-xs font-medium text-indigo-600 hover:underline px-2 py-1"
                          >
                            Transfer Captaincy
                          </button>
                        )}
                        <button
                          onClick={() => handleLeave(t.id)}
                          className="text-xs font-medium text-rose-600 hover:underline px-2 py-1"
                        >
                          Leave Team
                        </button>
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-4 gap-2 text-sm">
                      {t.members.map((m) => (
                        <div key={m.user} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-50 border border-gray-100">
                          <span className="font-medium">{m.name}</span>
                          <span className={`text-xs font-medium px-1.5 py-0.5 rounded-full ${
                            m.role === "Captain" ? "bg-indigo-100 text-indigo-700" : "bg-gray-200 text-gray-600"
                          }`}>{m.role}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
