
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  Calendar,
  Clock,
  Users,
  Lock,
  ArrowRight,
  ChevronRight,
  AlertCircle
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

function formatDateOnly(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("en-PK", {
    timeZone: "Asia/Karachi",
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

export default function Home() {
  const { user, token, login } = useAuth();
  const navigate = useNavigate();
  const [festival, setFestival] = useState(null);
  const [totalEvents, setTotalEvents] = useState(0);
  const [deadlines, setDeadlines] = useState([]);
  const [cancellations, setCancellations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [fRes, eRes, cRes] = await Promise.all([
          api.get("/api/festival"),
          api.get("/api/events?sort=closingAsc&page=1"),
          api.get("/api/cancellations/public")
        ]);
        if (cancelled) return;
        setFestival(fRes.data);
        const clock = fRes.data ? new Date(fRes.data.festivalClock) : null;
        setTotalEvents(eRes.data.totalCount || 0);
        const remainingPages = await Promise.all(
          Array.from({ length: Math.max(0, (eRes.data.totalPages || 1) - 1) }, (_, index) =>
            api.get(`/api/events?sort=closingAsc&page=${index + 2}`)
          )
        );
        const all = [eRes, ...remainingPages].flatMap((response) => response.data.events || []);
        const upcoming = all
          .filter((e) => clock && new Date(e.closingAt) > clock)
          .sort((a, b) => new Date(a.closingAt) - new Date(b.closingAt) || b.code.localeCompare(a.code))
          .slice(0, 3);
        setDeadlines(upcoming);
        setCancellations(cRes.data.cancellations || []);
      } catch (err) {
        if (cancelled) return;
        setError("Unable to load festival information.");
      } finally {
        if (cancelled) return;
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const festivalDates = festival
    ? `${formatDateOnly(festival.firstDate)} \u2013 ${formatDateOnly(
        new Date(new Date(festival.firstDate).getTime() + 2 * 86400000)
      )}`
    : "-";

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading festival...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {error && (
        <div className="px-6 py-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm mb-6">
          {error}
        </div>
      )}
      <section className="px-6 py-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold text-gray-900 mb-2">
              {festival ? festival.title : "University Technology Festival"}
            </h1>
            <p className="text-indigo-600 font-semibold text-lg mb-4">
              Profile ID: {festival ? festival.profileId : "\u2014"}
            </p>
            <p className="text-gray-600">
              Festival dates: <span className="font-medium">{festivalDates}</span>
            </p>
          </div>

          {cancellations.length > 0 && (
            <section aria-labelledby="cancellation-notices" className="mb-8 rounded-xl border border-amber-200 bg-amber-50 p-5">
              <h2 id="cancellation-notices" className="mb-3 text-lg font-semibold text-amber-950">Festival notices</h2>
              <ul className="space-y-2">
                {cancellations.map((item) => (
                  <li key={item._id} className="text-sm text-amber-900">
                    {item.publicRecord}
                    {item.event?._id && (
                      <Link className="ml-2 font-medium underline" to={`/events/${item.event._id}`}>Event details</Link>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Stats cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-10">
            <div className="bg-white p-6 rounded-xl shadow border border-gray-200">
              <p className="text-sm text-gray-500 uppercase tracking-wider font-semibold">Festival Clock</p>
              <p className="text-xl font-bold text-gray-900 mt-1">
                {festival ? formatDateTime(festival.festivalClock) : "\u2014"}
              </p>
              <p className="text-xs text-gray-400 mt-1">Asia/Karachi</p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow border border-gray-200">
              <p className="text-sm text-gray-500 uppercase tracking-wider font-semibold">Published Events</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{totalEvents}</p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow border border-gray-200">
              <p className="text-sm text-gray-500 uppercase tracking-wider font-semibold">Upcoming Deadlines</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">{deadlines.length}</p>
            </div>
            <div className="bg-white p-6 rounded-xl shadow border border-gray-200">
              <p className="text-sm text-gray-500 uppercase tracking-wider font-semibold">Your Role</p>
              <p className="text-2xl font-bold text-gray-900 mt-1">
                {user ? user.role : "Guest"}
              </p>
            </div>
          </div>

          {/* Next deadlines */}
          <div className="mb-10">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Clock className="w-5 h-5 text-indigo-600" /> Next Registration Deadlines
            </h2>
            {deadlines.length === 0 ? (
              <div className="bg-white p-6 rounded-xl border border-gray-200 text-center text-gray-500">
                No upcoming registration deadlines.
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <th className="px-6 py-3 text-sm font-semibold text-gray-600">Event Code</th>
                      <th className="px-6 py-3 text-sm font-semibold text-gray-600">Title</th>
                      <th className="px-6 py-3 text-sm font-semibold text-gray-600">Format</th>
                      <th className="px-6 py-3 text-sm font-semibold text-gray-600">Closes At</th>
                      <th className="px-6 py-3 text-sm font-semibold text-gray-600">State</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deadlines.map((e) => (
                      <tr key={e._id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-3 text-sm font-medium text-gray-900">{e.code}</td>
                        <td className="px-6 py-3 text-sm text-gray-700">{e.title}</td>
                        <td className="px-6 py-3 text-sm text-gray-700 capitalize">{e.format}</td>
                        <td className="px-6 py-3 text-sm text-gray-700">{formatDateTime(e.closingAt)}</td>
                        <td className="px-6 py-3 text-sm">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              e.registrationState === "Open"
                                ? "bg-green-100 text-green-700"
                                : e.registrationState === "Upcoming"
                                ? "bg-blue-100 text-blue-700"
                                : "bg-gray-100 text-gray-700"
                            }`}
                          >
                            {e.registrationState}
                          </span>
                        </td>
                        <td className="px-6 py-3 text-sm text-right">
                          <Link
                            to={`/events/${e._id}`}
                            className="text-indigo-600 font-medium hover:underline"
                          >
                            View <ArrowRight className="w-3 h-3 ml-0.5" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Link
              to="/events"
              className="bg-indigo-600 text-white px-6 py-4 rounded-xl font-semibold text-center hover:bg-indigo-700 transition-colors shadow-md hover:shadow-lg"
            >
              Browse Events
            </Link>
            {!token ? (
              <Link
                to="/register"
                className="bg-white text-indigo-600 border border-indigo-600 px-6 py-4 rounded-xl font-semibold text-center hover:bg-indigo-50 transition-colors"
              >
                Register
              </Link>
            ) : (
              <Link
                to="/redirect"
                className="bg-white text-gray-600 border border-gray-300 px-6 py-4 rounded-xl font-semibold text-center hover:bg-gray-50 transition-colors"
              >
                Go to Dashboard
              </Link>
            )}
            <Link
              to="/events"
              className="bg-white text-gray-700 border border-gray-300 px-6 py-4 rounded-xl font-semibold text-center hover:bg-gray-50 transition-colors"
            >
              View All Events
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

