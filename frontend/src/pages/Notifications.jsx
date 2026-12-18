
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  Bell,
  ChevronRight,
  AlertCircle,
  CheckCircle,
  Clock,
  Mail,
  User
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

function actionIcon(action) {
  const icons = {
    Registration: <User className="w-4 h-4 text-green-600" />,
    Confirmation: <CheckCircle className="w-4 h-4 text-green-600" />,
    WaitingList: <Clock className="w-4 h-4 text-blue-600" />,
    Promotion: <Clock className="w-4 h-4 text-purple-600" />,
    Withdrawal: <Mail className="w-4 h-4 text-rose-600" />,
    InvitationReceived: <Mail className="w-4 h-4 text-indigo-600" />,
    InvitationRevoked: <Mail className="w-4 h-4 text-gray-600" />,
    InvitationAccepted: <CheckCircle className="w-4 h-4 text-green-600" />,
    InvitationDeclined: <Mail className="w-4 h-4 text-rose-600" />,
    Expiration: <Clock className="w-4 h-4 text-gray-600" />
  };
  return icons[action] || <Bell className="w-4 h-4 text-gray-500" />;
}

export default function Notifications() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [nRes, cRes] = await Promise.all([
          api.get("/api/notifications"),
          api.get("/api/notifications/unread-count")
        ]);
        if (cancelled) return;
        setNotifications(nRes.data.notifications || []);
        setUnreadCount(cRes.data.unreadCount || 0);
      } catch {
        if (!cancelled) setError("Failed to load notifications.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  const handleMarkRead = async (id) => {
    try {
      await api.post(`/api/notifications/${id}/read`);
      setNotifications(notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ));
      setUnreadCount(Math.max(0, unreadCount - 1));
    } catch {
      alert("Failed to mark as read.");
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.post("/api/notifications/read-all");
      setNotifications(notifications.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch {
      alert("Failed to mark all as read.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading notifications...</p>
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
              <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                <Bell className="w-5 h-5 text-indigo-600" /> Notifications
              </h1>
              <p className="text-gray-500">
                {unreadCount > 0
                  ? `${unreadCount} unread`
                  : "No unread notifications"}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="text-xs font-medium text-indigo-600 hover:underline px-3 py-1.5 rounded-lg border border-indigo-200 text-indigo-700 hover:bg-indigo-50 transition-colors"
                >
                  Mark all as read
                </button>
              )}
              <Link
                to="/participant"
                className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2"
              >
                <ChevronRight className="w-3 h-3" /> Back to Dashboard
              </Link>
            </div>
          </div>

          {notifications.length === 0 ? (
            <div className="bg-white p-12 rounded-xl shadow border border-gray-200 text-center">
              <Bell className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No notifications</h3>
              <p className="text-gray-500">
                Your notifications will appear here.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
              <div className="divide-y divide-gray-100">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`px-6 py-4 flex items-start justify-between gap-4 ${!n.read ? "bg-indigo-50" : "bg-white"}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex-shrink-0 p-2 rounded-lg bg-gray-100">
                        {actionIcon(n.action)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900">{n.message}</p>
                        <p className="text-xs text-gray-500 mt-1">
                          {n.action} &nbsp;·&nbsp; {formatDateTime(n.createdAt)}
                        </p>
                        {n.event && (
                          <p className="text-xs text-indigo-600 font-medium mt-1">
                            Event: {n.event?.code || n.event}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex-shrink-0">
                      {!n.read && (
                        <button
                          onClick={() => handleMarkRead(n.id)}
                          className="text-xs font-medium text-indigo-600 hover:underline"
                        >
                          Mark as read
                        </button>
                      )}
                      {n.read && (
                        <span className="text-xs text-gray-400">Read</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
