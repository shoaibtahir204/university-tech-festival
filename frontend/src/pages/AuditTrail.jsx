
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

export default function AuditTrail() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({ eventId: "", actionType: "" });

  useEffect(() => {
    loadAudit();
  }, []);

  const loadAudit = async () => {
    try {
      setLoading(true);
      const params = {};
      if (filters.eventId) params.eventId = filters.eventId;
      if (filters.actionType) params.actionType = filters.actionType;
      const res = await api.get("/api/finance/audit", { params });
      setRecords(res.data.auditRecords || []);
    } catch (err) {
      setError("Failed to load audit trail.");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading audit trail...</p>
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
              <h1 className="text-2xl font-bold text-gray-900">Audit Trail</h1>
              <p className="text-gray-500">Trace all administrative actions and system events.</p>
            </div>
            <Link to="/admin" className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2">
              <ChevronRight className="w-3 h-3" /> Back to Admin
            </Link>
          </div>

          {error && <div className="bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm px-4 py-3 mb-6">{error}</div>}

          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Search className="w-5 h-5 text-indigo-600" /> Filters
              </h2>
            </div>
            <div className="px-6 py-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Event ID</label>
                  <input type="text" name="eventId" value={filters.eventId} onChange={(e) => setFilters({ ...filters, eventId: e.target.value })} placeholder="Event ID" className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Action Type</label>
                  <input type="text" name="actionType" value={filters.actionType} onChange={(e) => setFilters({ ...filters, actionType: e.target.value })} placeholder="e.g. EventCanceled" className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
                </div>
                <div className="flex items-end">
                  <button onClick={loadAudit} className="w-full bg-indigo-600 text-white py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors">
                    Apply Filters
                  </button>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-gray-200 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="px-4 py-2 text-xs font-semibold text-gray-600">Time</th>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-600">Event</th>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-600">Action</th>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-600">Actor</th>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-600">Before</th>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-600">After</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {records.length === 0 ? (
                    <tr><td colSpan="6" className="px-4 py-8 text-center text-gray-500">No audit records found.</td></tr>
                  ) : (
                    records.map((r) => (
                      <tr key={r._id} className="hover:bg-gray-50">
                        <td className="px-4 py-2 text-gray-500">{formatDateTime(r.createdAt)}</td>
                        <td className="px-4 py-2 text-gray-700">{r.event?.code || r.event || "System"}</td>
                        <td className="px-4 py-2 text-gray-700">{r.actionType}</td>
                        <td className="px-4 py-2 text-gray-700">{r.actor}</td>
                        <td className="px-4 py-2 text-gray-500">{r.beforeValues ? JSON.stringify(r.beforeValues).slice(0, 60) : "-"}</td>
                        <td className="px-4 py-2 text-gray-500">{r.afterValues ? JSON.stringify(r.afterValues).slice(0, 60) : "-"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
