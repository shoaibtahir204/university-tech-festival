
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  Clock,
  User,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  ChevronRight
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
    Confirmed: "bg-green-100 text-green-700",
    Waiting: "bg-blue-100 text-blue-700",
    Withdrawn: "bg-rose-100 text-rose-700",
    Expired: "bg-gray-100 text-gray-700"
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${styles[status] || styles.Confirmed}`}
    >
      {status}
    </span>
  );
}

export default function MyRegistrations() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState({
    confirmedEntryCount: 0,
    remainingAllowance: 0,
    maxAllowance: 4,
    waitingListEntries: [],
    registrations: []
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await api.get("/api/registrations/my");
        if (cancelled) return;
        setData(res.data);
      } catch {
        if (!cancelled) setError("Failed to load registrations.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  const handleWithdraw = async (entryId) => {
    if (!window.confirm("Withdraw this registration? Allowance will be released.")) return;
    try {
      await api.post(`/api/registrations/${entryId}/withdraw`);
      const res = await api.get("/api/registrations/my");
      setData(res.data);
    } catch (err) {
      alert(err.response?.data?.message || "Withdrawal failed.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading registrations...</p>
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
              <h1 className="text-2xl font-bold text-gray-900">My Registrations</h1>
              <p className="text-gray-500">
                Your registration history, allowance, and waiting-list entries.
              </p>
            </div>
            <Link
              to="/participant"
              className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2"
            >
              <ChevronRight className="w-3 h-3" /> Back to Dashboard
            </Link>
          </div>

          {/* Allowance card */}
          <div className="bg-white p-6 rounded-xl shadow border border-gray-200 mb-8">
            <div className="flex items-center gap-3 mb-4">
              <User className="w-5 h-5 text-indigo-600" />
              <h2 className="text-lg font-semibold text-gray-900">Registration Allowance</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-100">
                <p className="text-xs font-semibold text-gray-500 uppercase">Confirmed Entries</p>
                <p className="text-2xl font-bold text-gray-900">
                  {data.confirmedEntryCount} / {data.maxAllowance}
                </p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-100">
                <p className="text-xs font-semibold text-gray-500 uppercase">Remaining Allowance</p>
                <p className="text-2xl font-bold text-gray-900">
                  {data.remainingAllowance}
                </p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-100">
                <p className="text-xs font-semibold text-gray-500 uppercase">Waiting-List Entries</p>
                <p className="text-2xl font-bold text-gray-900">
                  {data.waitingListEntries.length}
                </p>
              </div>
            </div>
            <p className="mt-4 text-sm text-gray-500">
              Each confirmed workshop consumes 1 allowance. Each confirmed competition consumes 1 allowance per team member. Maximum: {data.maxAllowance}.
            </p>
          </div>

          {/* Waiting-list entries */}
          {data.waitingListEntries.length > 0 && (
            <div className="bg-white rounded-xl shadow border border-gray-200 mb-8 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-blue-600" /> Waiting-List Entries
                </h2>
              </div>
              <div className="divide-y divide-gray-100">
                {data.waitingListEntries.map((e) => (
                  <div key={e.entryId} className="px-6 py-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <Link
                          to={`/events`}
                          className="text-lg font-bold text-gray-900 hover:text-indigo-600"
                        >
                          {e.eventTitle}
                        </Link>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-sm font-medium text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded">
                            {e.eventCode}
                          </span>
                          <span className="text-xs font-medium text-gray-500 capitalize">{e.format}</span>
                          {statusBadge(e.status)}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium text-gray-900">{e.status}</p>
                        <p className="text-xs text-gray-500">Submitted {formatDateTime(e.submittedAt)}</p>
                      </div>
                    </div>
                    {e.team && (
                      <p className="mt-2 text-sm text-gray-600">
                        Team: <span className="font-medium">{e.team}</span>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Registration history */}
          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <RefreshCw className="w-5 h-5 text-indigo-600" /> Registration History
              </h2>
              <span className="text-sm font-semibold text-gray-900">
                {data.registrations.length} entries
              </span>
            </div>
            {data.registrations.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                No registration history yet. Browse events to register.
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {data.registrations.map((e) => (
                  <div key={e.entryId} className="px-6 py-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <Link
                          to="/events"
                          className="text-lg font-bold text-gray-900 hover:text-indigo-600"
                        >
                          {e.eventTitle}
                        </Link>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-sm font-medium text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded">
                            {e.eventCode}
                          </span>
                          <span className="text-xs font-medium text-gray-500 capitalize">{e.format}</span>
                          {statusBadge(e.status)}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium text-gray-900">{e.status}</p>
                        {e.confirmedAt && (
                          <p className="text-xs text-gray-500">Confirmed {formatDateTime(e.confirmedAt)}</p>
                        )}
                        <p className="text-xs text-gray-500">Submitted {formatDateTime(e.submittedAt)}</p>
                      </div>
                    </div>
                    {e.team && (
                      <p className="mt-2 text-sm text-gray-600">
                        Team: <span className="font-medium">{e.team}</span>
                      </p>
                    )}
                    {e.withdrawalReason && (
                      <p className="mt-2 text-sm text-rose-600">
                        Withdrawal reason: {e.withdrawalReason}
                      </p>
                    )}
                    {e.status === "Confirmed" && (
                      <button
                        onClick={() => handleWithdraw(e.entryId)}
                        className="mt-3 text-xs font-medium text-rose-600 hover:underline"
                      >
                        Withdraw Entry
                      </button>
                    )}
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
