
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  Clock,
  User,
  Calendar,
  ChevronRight,
  PencilLine,
  AlertCircle,
  Bell,
  ClipboardList,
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

function acceptedMemberCount(team) {
  if (Array.isArray(team.members)) {
    return team.members.filter((member) => member.status === "accepted").length;
  }
  return Array.isArray(team.acceptedMembers) ? team.acceptedMembers.length : 0;
}

export default function ParticipantDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [festival, setFestival] = useState(null);
  const [openEvents, setOpenEvents] = useState([]);
  const [allowance, setAllowance] = useState({
    confirmedEntryCount: 0,
    remainingAllowance: 4,
    maxAllowance: 4,
    waitingListEntries: []
  });
  const [myTeams, setMyTeams] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [fRes, eRes, aRes, tRes, nRes] = await Promise.all([
          api.get("/api/festival"),
          api.get("/api/events?state=Open&page=1"),
          api.get("/api/registrations/my"),
          api.get("/api/teams/my"),
          api.get("/api/notifications/unread-count")
        ]);
        if (cancelled) return;
        setFestival(fRes.data);
        setOpenEvents(eRes.data.events || []);
        setAllowance(aRes.data || {});
        setMyTeams(tRes.data.teams || []);
        setUnreadCount(nRes.data.unreadCount || 0);
      } catch (err) {
        if (cancelled) return;
        setError("Unable to load dashboard.");
      } finally {
        if (cancelled) return;
        setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading dashboard...</p>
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
          <header className="mb-8">
            <h1 className="text-2xl font-bold text-gray-900">Participant Dashboard</h1>
            <p className="text-gray-500">Welcome, {user ? user.name : "Participant"}</p>
          </header>

          {/* Festival clock */}
          <div className="bg-white p-6 rounded-xl shadow border border-gray-200 mb-8">
            <div className="flex items-center gap-3 mb-4">
              <Clock className="w-5 h-5 text-indigo-600" />
              <h2 className="text-lg font-semibold text-gray-900">Festival Clock</h2>
            </div>
            <p className="text-2xl font-bold text-gray-900 mb-1">
              {festival ? formatDateTime(festival.festivalClock) : "\u2014"}
            </p>
            <p className="text-sm text-gray-500">
              Asia/Karachi · Festival: {festival ? festival.title : "\u2014"}
            </p>
          </div>

          {/* Allowance card */}
          <div className="bg-white p-6 rounded-xl shadow border border-gray-200 mb-8">
            <div className="flex items-center gap-3 mb-4">
              <Users className="w-5 h-5 text-indigo-600" />
              <h2 className="text-lg font-semibold text-gray-900">Registration Allowance</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-100">
                <p className="text-xs font-semibold text-gray-500 uppercase">Confirmed Entries</p>
                <p className="text-2xl font-bold text-gray-900">
                  {allowance.confirmedEntryCount} / {allowance.maxAllowance}
                </p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-100">
                <p className="text-xs font-semibold text-gray-500 uppercase">Remaining</p>
                <p className="text-2xl font-bold text-gray-900">{allowance.remainingAllowance}</p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-100">
                <p className="text-xs font-semibold text-gray-500 uppercase">Waiting Entries</p>
                <p className="text-2xl font-bold text-gray-900">
                  {allowance.waitingListEntries ? allowance.waitingListEntries.length : 0}
                </p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-100">
                <p className="text-xs font-semibold text-gray-500 uppercase">Unread Notifications</p>
                <p className="text-2xl font-bold text-gray-900">{unreadCount}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-col sm:flex-row gap-3">
              <Link
                to="/participant/registrations"
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 sm:w-auto"
              >
                <ClipboardList aria-hidden="true" className="h-4 w-4" />
                View Registrations
              </Link>
              <Link
                to="/participant/notifications"
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 sm:w-auto"
              >
                <Bell aria-hidden="true" className="h-4 w-4" />
                Notifications
              </Link>
            </div>
          </div>

          {/* My teams preview */}
          {myTeams.length > 0 && (
            <div className="bg-white rounded-xl shadow border border-gray-200 mb-8 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-indigo-600" /> My Teams
                </h2>
                <Link
                  to="/participant/teams"
                  className="text-sm font-semibold text-indigo-600 hover:underline"
                >
                  View all <ChevronRight className="w-3 h-3 ml-1" />
                </Link>
              </div>
              <div className="divide-y divide-gray-100">
                {myTeams.slice(0, 3).map((t) => (
                  <div key={t.id} className="px-6 py-3 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{t.name}</p>
                      <p className="text-xs text-gray-500">
                        {acceptedMemberCount(t)} members &bull; {t.status}
                      </p>
                    </div>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                      t.status === "Locked" ? "bg-gray-100 text-gray-700" : "bg-blue-100 text-blue-700"
                    }`}>{t.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Open events */}
          <div className="bg-white rounded-xl shadow border border-gray-200">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-indigo-600" /> Open Events
              </h2>
              <span className="text-sm font-semibold text-gray-900">
                {openEvents.length} available
              </span>
            </div>
            {openEvents.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                No open events available for registration at the moment.
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {openEvents.map((e) => (
                  <div key={e._id} className="px-6 py-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <Link
                          to={`/events/${e._id}`}
                          className="text-lg font-bold text-gray-900 hover:text-indigo-600"
                        >
                          {e.title}
                        </Link>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-sm font-medium text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded">
                            {e.code}
                          </span>
                          {stateBadge(e.registrationState)}
                        </div>
                      </div>
                      <Link
                        to={`/events/${e._id}`}
                        className="text-indigo-600 text-sm font-medium hover:underline"
                      >
                        View details <ChevronRight className="w-3 h-3 ml-1" />
                      </Link>
                    </div>
                    <p className="text-sm text-gray-600 mt-2">
                      Closes {formatDateTime(e.closingAt)} &bull; Fee: PKR {e.fee} &bull;
                      {e.vacancies ?? 0} vacancies &bull; {e.waitingListSize ?? 0} waiting
                    </p>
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
