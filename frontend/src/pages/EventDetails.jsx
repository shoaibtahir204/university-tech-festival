
import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  ArrowRight,
  Clock,
  User,
  Tag,
  Building,
  ShieldAlert,
  ArrowLeft,
  ChevronRight,
  Plus,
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

export default function EventDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [myTeams, setMyTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [accessDenied, setAccessDenied] = useState(false);
  const [registerLoading, setRegisterLoading] = useState(false);
  const [registerError, setRegisterError] = useState("");
  const [registerSuccess, setRegisterSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [eRes, tRes] = await Promise.all([
          api.get(`/api/events/${id}`),
          api.get("/api/teams/my").catch(() => ({ data: { teams: [] } }))
        ]);
        if (cancelled) return;
        setEvent(eRes.data.event);
        setMyTeams(tRes.data.teams || []);
        setAccessDenied(false);
      } catch (err) {
        if (cancelled) return;
        if (err.response && err.response.status === 403) {
          setAccessDenied(true);
          setError("You are not authorized to access this draft event.");
        } else {
          setError("Event not found.");
        }
      } finally {
        if (cancelled) return;
        setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [id]);

  const organizerName = event?.organizer?.name || event?.organizer || "\u2014";

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading event...</p>
        </div>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white p-10 rounded-xl shadow border border-gray-200 text-center max-w-md w-full">
          <ShieldAlert className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Access Denied</h3>
          <p className="text-gray-600 mb-6">{error}</p>
          <div className="flex gap-3 justify-center">
            <Link
              to="/events"
              className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-indigo-700 transition-colors"
            >
              Browse Events
            </Link>
            <button
              onClick={() => navigate(-1)}
              className="bg-white text-gray-700 border border-gray-300 px-6 py-2 rounded-lg font-medium hover:bg-gray-50 transition-colors"
            >
              Back
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white p-10 rounded-xl shadow border border-gray-200 text-center max-w-md w-full">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Event Not Found</h3>
          <p className="text-gray-600 mb-6">{error}</p>
          <Link
            to="/events"
            className="bg-indigo-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-indigo-700 transition-colors"
          >
            Browse Events <ArrowRight className="w-4 h-4 ml-2" />
          </Link>
        </div>
      </div>
    );
  }

  const isOwner = user && event.organizer && event.organizer._id
    ? event.organizer._id.toString() === user._id
    : false;
  const isParticipant = user && user.role === "Participant";
  const registrationOpen = event.registrationState === "Open";

  const handleRegister = async (teamId) => {
    setRegisterError("");
    setRegisterSuccess("");
    setRegisterLoading(true);
    try {
      const body = teamId ? { eventId: event._id, teamId } : { eventId: event._id };
      await api.post("/api/registrations/register", body);
      setRegisterSuccess(
        teamId ? "Team registration submitted." : "Registration submitted."
      );
      // Refresh event to show updated occupancy
      const eRes = await api.get(`/api/events/${id}`);
      setEvent(eRes.data.event);
    } catch (err) {
      setRegisterError(err.response?.data?.message || "Registration failed.");
    } finally {
      setRegisterLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="px-6 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-6">
            <Link to="/events" className="text-indigo-600 hover:underline text-sm font-medium">
              <ArrowLeft className="w-3 h-3 mr-1" /> Back to Events
            </Link>
          </div>

          {registerError && (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 mb-6">
              {registerError}
            </div>
          )}
          {registerSuccess && (
            <div role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700 mb-6">
              {registerSuccess}
            </div>
          )}

          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-start">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{event.title}</h1>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-sm font-medium text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded">
                    {event.code}
                  </span>
                  {event.status === "Draft" && (
                    <span className="text-xs font-medium text-yellow-700 bg-yellow-100 px-2 py-0.5 rounded">Draft</span>
                  )}
                </div>
              </div>
              <div className="text-right">
                {stateBadge(event.registrationState)}
              </div>
            </div>

            <div className="px-6 py-6">
              <p className="text-gray-600 mb-6">{event.description}</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="w-8 h-8 rounded bg-indigo-100 flex items-center justify-center text-indigo-600">
                      <User className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">Organizer</p>
                      <p className="text-sm text-gray-500">{organizerName}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="w-8 h-8 rounded bg-indigo-100 flex items-center justify-center text-indigo-600">
                      <Tag className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">Format</p>
                      <p className="text-sm text-gray-500 capitalize">{event.format}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="w-8 h-8 rounded bg-indigo-100 flex items-center justify-center text-indigo-600">
                      <Building className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">Capacity</p>
                      <p className="text-sm text-gray-500">{event.capacity}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="w-8 h-8 rounded bg-indigo-100 flex items-center justify-center text-indigo-600">
                      <Tag className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">Entry Fee</p>
                      <p className="text-sm text-gray-500">PKR {event.fee}</p>
                    </div>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="w-8 h-8 rounded bg-indigo-100 flex items-center justify-center text-indigo-600">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">Opening Time</p>
                      <p className="text-sm text-gray-500">{formatDateTime(event.openingAt)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="w-8 h-8 rounded bg-indigo-100 flex items-center justify-center text-indigo-600">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">Closing Time</p>
                      <p className="text-sm text-gray-500">{formatDateTime(event.closingAt)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="w-8 h-8 rounded bg-indigo-100 flex items-center justify-center text-indigo-600">
                      <ShieldAlert className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">Registration State</p>
                      <p className="text-sm text-gray-500">{event.registrationState}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="w-8 h-8 rounded bg-indigo-100 flex items-center justify-center text-indigo-600">
                      <Users className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">Occupancy / Vacancies</p>
                      <p className="text-sm text-gray-500">
                        {event.occupancy ?? 0} / {event.capacity} &nbsp;({event.vacancies ?? 0} left)
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100">
                    <div className="w-8 h-8 rounded bg-indigo-100 flex items-center justify-center text-indigo-600">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">Waiting List</p>
                      <p className="text-sm text-gray-500">{event.waitingListSize ?? 0} entry(ies)</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Registration section */}
            {isParticipant && registrationOpen && event.status === "Published" && (
              <div className="px-6 py-6 border-t border-gray-200 bg-gray-50">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Register for this event</h3>
                {event.format === "Workshop" ? (
                  <>
                    <button
                      onClick={() => handleRegister()}
                      disabled={registerLoading}
                      className="w-full bg-indigo-600 text-white py-3 rounded-lg font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
                    >
                      {registerLoading ? (
                        <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"></span>
                      ) : null}
                      Register for Workshop
                    </button>
                    <p className="mt-2 text-xs text-gray-500">
                      Individual registration. Consumes 1 allowance if confirmed.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-sm text-gray-600 mb-3">
                      Team-based registration. Select one of your teams for this competition:
                    </p>
                    {myTeams.length === 0 ? (
                      <div className="bg-white p-4 rounded-lg border border-gray-200 mb-3">
                        <p className="text-sm text-gray-600">
                          You have no teams for this competition.{" "}
                          <Link
                            to="/participant/teams"
                            className="text-indigo-600 hover:underline font-medium"
                          >
                            Create a team
                          </Link>
                          .
                        </p>
                      </div>
                    ) : (
                      <>
                        {myTeams
                          .filter((t) => {
                            const comp = t.competition;
                            return (
                              comp &&
                              (comp._id || comp) &&
                              String(comp._id || comp) === String(event._id)
                            );
                          })
                          .map((t) => (
                            <div key={t.id} className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-200 mb-2">
                              <div>
                                <p className="text-sm font-medium text-gray-900">{t.name}</p>
                                <p className="text-xs text-gray-500">
                                  {t.acceptedMembers.length} accepted member(s) &bull;
                                  {t.status}
                                </p>
                              </div>
                              <button
                                onClick={() => handleRegister(t.id)}
                                disabled={registerLoading || t.status !== "Unlocked"}
                                className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
                                  t.status !== "Unlocked"
                                    ? "bg-gray-200 text-gray-400"
                                    : "bg-indigo-600 text-white hover:bg-indigo-700"
                                }`}
                              >
                                {t.status !== "Unlocked" ? "Locked" : "Register Team"}
                              </button>
                            </div>
                          ))}
                        {myTeams.filter((t) => {
                          const comp = t.competition;
                          return (
                            comp &&
                            (comp._id || comp) &&
                            String(comp._id || comp) === String(event._id)
                          );
                        }).length === 0 && (
                          <p className="text-xs text-gray-500 mt-2">
                            No teams for this competition.{" "}
                            <Link
                              to="/participant/teams"
                              className="text-indigo-600 hover:underline font-medium"
                            >
                              Create one
                            </Link>
                            .
                          </p>
                        )}
                      </>
                    )}
                  </>
                )}
              </div>
            )}

            {!isParticipant && (
              <p className="px-6 py-4 text-sm text-gray-500">
                Sign in as a participant to register for this event.
              </p>
            )}

            {!registrationOpen && event.status === "Published" && (
              <p className="px-6 py-4 text-sm text-gray-500">
                Registration is currently {event.registrationState.toLowerCase()}.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
