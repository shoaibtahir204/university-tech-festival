
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  Clock,
  ClipboardList,
  FileText,
  ChevronRight,
  Users,
  Calendar,
  Maximize2,
  Lock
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

function statCard(label, value, icon, color) {
  return (
    <div className="bg-white p-6 rounded-xl shadow border border-gray-200">
      <div className="flex items-center gap-3 mb-3">
        <div className={`w-8 h-8 rounded flex items-center justify-center ${color}-100`}>
          {icon}
        </div>
        <p className="text-sm font-semibold text-gray-500 uppercase tracking-wider">{label}</p>
      </div>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
    </div>
  );
}

function stateBadge(state) {
  const styles = {
    Open: "bg-green-100 text-green-700",
    Upcoming: "bg-blue-100 text-blue-700",
    Closed: "bg-gray-100 text-gray-700",
    Draft: "bg-yellow-100 text-yellow-700"
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[state] || styles.Closed}`}>
      {state || "Unknown"}
    </span>
  );
}

export default function OrganizerDashboard() {
  const { user } = useAuth();
  const [festival, setFestival] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [fRes, eRes] = await Promise.all([
          api.get("/api/festival"),
          api.get("/api/events/organizer")
        ]);
        if (cancelled) return;
        setFestival(fRes.data?.festival || fRes.data || null);
        setEvents(Array.isArray(eRes.data?.events) ? eRes.data.events : []);
      } catch (err) {
        if (cancelled) return;
        setError("Unable to load dashboard.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const total = events.length;
  const drafts = events.filter((e) => e.status === "Draft").length;
  const upcoming = events.filter((e) => e.status === "Published" && e.registrationState === "Upcoming").length;
  const open = events.filter((e) => e.status === "Published" && e.registrationState === "Open").length;
  const closed = events.filter((e) => e.status === "Published" && e.registrationState === "Closed").length;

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
            <h1 className="text-2xl font-bold text-gray-900">Organizer Dashboard</h1>
            <p className="text-gray-500">Manage your events, {user ? user.name : "Organizer"}</p>
          </header>

          {/* Festival clock */}
          <div className="bg-white p-6 rounded-xl shadow border border-gray-200 mb-8">
            <div className="flex items-center gap-3 mb-3">
              <Clock className="w-5 h-5 text-indigo-600" />
              <h2 className="text-lg font-semibold text-gray-900">Festival Clock</h2>
            </div>
            <p className="text-2xl font-bold text-gray-900 mb-1">
              {festival ? formatDateTime(festival.festivalClock) : "\u2014"}
            </p>
            <p className="text-sm text-gray-500">Asia/Karachi</p>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6 mb-8">
            {statCard("Total Owned Events", total, <ClipboardList className="w-5 h-5" />, "indigo")}
            {statCard("Drafts", drafts, <FileText className="w-5 h-5" />, "yellow")}
            {statCard("Upcoming", upcoming, <Calendar className="w-5 h-5" />, "blue")}
            {statCard("Open", open, <Maximize2 className="w-5 h-5" />, "green")}
            {statCard("Closed", closed, <Lock className="w-5 h-5" />, "gray")}
          </div>

          {/* Recent events */}
          <div className="bg-white rounded-xl shadow border border-gray-200">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-indigo-600" /> Your Events
              </h2>
              <Link
                to="/organizer/manage"
                className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2"
              >
                Manage Events <ChevronRight className="w-3 h-3" />
              </Link>
            </div>
            {events.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                You haven't created any events yet.
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {events.slice(0, 5).map((e) => (
                  <div key={e._id} className="px-6 py-4 flex justify-between items-start">
                    <div>
                      <Link
                        to={`/events/${e._id}`}
                        className="text-lg font-bold text-gray-900 hover:text-indigo-600"
                      >
                        {e.title}
                      </Link>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-sm font-medium text-gray-600">{e.code}</span>
                        <span className={`text-xs font-medium px-2 py-0.5 rounded ${
                          e.status === "Draft" ? "bg-yellow-100 text-yellow-700" : "bg-gray-100 text-gray-700"
                        }`}>{e.status}</span>
                        {stateBadge(e.registrationState)}
                      </div>
                      <p className="text-sm text-gray-600 mt-1">
                        {e.occupancy ?? 0}/{e.capacity} occupied &bull;
                        {e.vacancies ?? 0} vacancies &bull;
                        {e.waitingListSize ?? 0} waiting
                      </p>
                    </div>
                    <Link
                      to="/organizer/manage"
                      className="text-indigo-600 text-sm font-medium hover:underline"
                    >
                      Manage <ChevronRight className="w-3 h-3 ml-1" />
                    </Link>
                  </div>
                ))}
                {events.length > 5 && (
                  <div className="px-6 py-4 text-center">
                    <Link to="/organizer/manage" className="text-indigo-600 hover:underline font-medium">
                      View all {events.length} events
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}



