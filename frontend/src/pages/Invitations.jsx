
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  User,
  Mail,
  Send,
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
    Pending: "bg-blue-100 text-blue-700",
    Accepted: "bg-green-100 text-green-700",
    Declined: "bg-rose-100 text-rose-700",
    Revoked: "bg-gray-100 text-gray-700",
    Expired: "bg-gray-100 text-gray-700"
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${styles[status] || styles.Pending}`}
    >
      {status}
    </span>
  );
}

export default function Invitations() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [sent, setSent] = useState([]);
  const [received, setReceived] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sendOpen, setSendOpen] = useState(false);
  const [sendForm, setSendForm] = useState({ teamId: "", recipientEmail: "" });
  const [sendLoading, setSendLoading] = useState(false);
  const [sendError, setSendError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const [sRes, rRes] = await Promise.all([
          api.get("/api/invitations/sent"),
          api.get("/api/invitations/received")
        ]);
        if (cancelled) return;
        setSent(sRes.data.invitations || []);
        setReceived(rRes.data.invitations || []);
      } catch {
        if (!cancelled) setError("Failed to load invitations.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  const handleSend = async (e) => {
    e.preventDefault();
    setSendError("");
    if (!sendForm.teamId || !sendForm.recipientEmail) {
      setSendError("Team ID and recipient email are required.");
      return;
    }
    setSendLoading(true);
    try {
      await api.post("/api/invitations/send", {
        teamId: sendForm.teamId,
        recipientEmail: sendForm.recipientEmail
      });
      setSendOpen(false);
      setSendForm({ teamId: "", recipientEmail: "" });
      const rRes = await api.get("/api/invitations/received");
      const sRes = await api.get("/api/invitations/sent");
      setReceived(rRes.data.invitations || []);
      setSent(sRes.data.invitations || []);
    } catch (err) {
      setSendError(err.response?.data?.message || "Failed to send invitation.");
    } finally {
      setSendLoading(false);
    }
  };

  const handleAccept = async (invitationId) => {
    if (!window.confirm("Accept this invitation?")) return;
    try {
      await api.post(`/api/invitations/${invitationId}/accept`);
      const rRes = await api.get("/api/invitations/received");
      const sRes = await api.get("/api/invitations/sent");
      setReceived(rRes.data.invitations || []);
      setSent(sRes.data.invitations || []);
    } catch (err) {
      alert(err.response?.data?.message || "Accept failed.");
    }
  };

  const handleDecline = async (invitationId) => {
    if (!window.confirm("Decline this invitation?")) return;
    try {
      await api.post(`/api/invitations/${invitationId}/decline`);
      const rRes = await api.get("/api/invitations/received");
      setReceived(rRes.data.invitations || []);
    } catch (err) {
      alert(err.response?.data?.message || "Decline failed.");
    }
  };

  const handleRevoke = async (invitationId) => {
    if (!window.confirm("Revoke this invitation?")) return;
    try {
      await api.post(`/api/invitations/${invitationId}/revoke`);
      const sRes = await api.get("/api/invitations/sent");
      const rRes = await api.get("/api/invitations/received");
      setSent(sRes.data.invitations || []);
      setReceived(rRes.data.invitations || []);
    } catch (err) {
      alert(err.response?.data?.message || "Revoke failed.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading invitations...</p>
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
              <h1 className="text-2xl font-bold text-gray-900">Invitations</h1>
              <p className="text-gray-500">
                Send, receive, accept, and decline team invitations.
              </p>
            </div>
            <Link
              to="/participant"
              className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2"
            >
              <ChevronRight className="w-3 h-3" /> Back to Dashboard
            </Link>
          </div>

          {/* Send invitation */}
          <div className="bg-white p-6 rounded-xl shadow border border-gray-200 mb-8">
            <div className="flex items-center gap-3 mb-4">
              <Send className="w-5 h-5 text-indigo-600" />
              <h2 className="text-lg font-semibold text-gray-900">Send Invitation</h2>
            </div>
            <p className="text-sm text-gray-500 mb-4">
              Only captains can invite. Invitees do not reserve an event place.
            </p>
            <button
              onClick={() => setSendOpen(true)}
              className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2"
            >
              <Mail className="w-4 h-4 mr-2" /> Send Invitation
            </button>
          </div>

          {/* Received invitations */}
          <div className="bg-white rounded-xl shadow border border-gray-200 mb-8 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Mail className="w-5 h-5 text-indigo-600" /> Received Invitations
              </h2>
              <span className="text-sm font-semibold text-gray-900">{received.length}</span>
            </div>
            {received.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                No received invitations.
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {received.map((inv) => (
                  <div key={inv.id} className="px-6 py-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          Invitation to join <span className="font-bold">{inv.team}</span>
                        </p>
                        <p className="text-sm text-gray-600 mt-1">
                          From: {inv.sender?.name || inv.sender} &nbsp;|&nbsp;
                          Competition: {inv.competition}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          Sent {formatDateTime(inv.createdAt)}
                        </p>
                        {statusBadge(inv.status)}
                      </div>
                      <div className="flex items-center gap-2">
                        {inv.status === "Pending" && (
                          <>
                            <button
                              onClick={() => handleAccept(inv.id)}
                              className="text-xs font-medium text-green-600 hover:underline px-2 py-1"
                            >
                              Accept
                            </button>
                            <button
                              onClick={() => handleDecline(inv.id)}
                              className="text-xs font-medium text-rose-600 hover:underline px-2 py-1"
                            >
                              Decline
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sent invitations */}
          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <User className="w-5 h-5 text-indigo-600" /> Sent Invitations
              </h2>
              <span className="text-sm font-semibold text-gray-900">{sent.length}</span>
            </div>
            {sent.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                No sent invitations.
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {sent.map((inv) => (
                  <div key={inv.id} className="px-6 py-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          Invitation to <span className="font-bold">{inv.recipient?.name || inv.recipient}</span>
                          to join <span className="font-medium">{inv.team}</span>
                        </p>
                        <p className="text-sm text-gray-600 mt-1">
                          Competition: {inv.competition}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          Sent {formatDateTime(inv.createdAt)}
                        </p>
                        {statusBadge(inv.status)}
                      </div>
                      <div className="flex items-center gap-2">
                        {inv.status === "Pending" && (
                          <button
                            onClick={() => handleRevoke(inv.id)}
                            className="text-xs font-medium text-rose-600 hover:underline px-2 py-1"
                          >
                            Revoke
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Send invitation modal */}
        <div
          className={`fixed inset-0 z-50 ${sendOpen ? "flex" : "hidden"}`}
          aria-hidden="true"
        >
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setSendOpen(false)} />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-white rounded-xl shadow-2xl border border-gray-200 p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <Mail className="w-5 h-5 text-indigo-600" /> Send Invitation
              </h2>
              <button onClick={() => setSendOpen(false)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg">
                <ShieldAlert className="w-5 h-5" />
              </button>
            </div>
            {sendError && (
              <p className="text-sm text-rose-600 mb-4 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" /> {sendError}
              </p>
            )}
            <form onSubmit={handleSend} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Team ID</label>
                <input
                  type="text"
                  name="teamId"
                  value={sendForm.teamId}
                  onChange={(e) => setSendForm({ ...sendForm, teamId: e.target.value })}
                  placeholder="e.g. 64f..."
                  required
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Recipient Email</label>
                <input
                  type="email"
                  name="recipientEmail"
                  value={sendForm.recipientEmail}
                  onChange={(e) => setSendForm({ ...sendForm, recipientEmail: e.target.value })}
                  placeholder="participant@example.com"
                  required
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none"
                />
              </div>
              <p className="text-xs text-gray-500 mt-2">
                Only captains can send invitations. The recipient must not already belong to a team in the same competition.
              </p>
              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  disabled={sendLoading}
                  className="flex-1 bg-indigo-600 text-white py-3 rounded-lg font-semibold hover:bg-indigo-700 disabled:opacity-60 transition-colors"
                >
                  {sendLoading ? "Sending..." : "Send Invitation"}
                </button>
                <button
                  type="button"
                  onClick={() => setSendOpen(false)}
                  className="flex-1 bg-white text-gray-700 border border-gray-300 py-3 rounded-lg font-semibold hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
