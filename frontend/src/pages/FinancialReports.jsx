
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  FileText,
  Users,
  Clock,
  AlertCircle,
  CheckCircle,
  ChevronRight,
  Search,
  Filter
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

export default function FinancialReports() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({ organizerId: "", eventId: "" });

  useEffect(() => {
    loadEvents();
  }, []);

  const loadEvents = async () => {
    try {
      setLoading(true);
      const res = await api.get("/api/events/stats");
      const eRes = await api.get("/api/users?role=Organizer");
      setEvents(eRes.data.users || []);
    } catch (err) {
      setError("Failed to load organizers.");
    } finally {
      setLoading(false);
    }
  };

  const loadReport = async () => {
    try {
      const params = {};
      if (filters.organizerId) params.organizerId = filters.organizerId;
      if (filters.eventId) params.eventId = filters.eventId;
      const res = await api.get("/api/finance/reports/financial", { params });
      setReport(res.data);
    } catch (err) {
      setError("Failed to generate report.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading...</p>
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
              <h1 className="text-2xl font-bold text-gray-900">Financial Reports</h1>
              <p className="text-gray-500">View financial reports by organizer and event.</p>
            </div>
            <Link to="/admin" className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2">
              <ChevronRight className="w-3 h-3" /> Back to Admin
            </Link>
          </div>

          {error && <div className="bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm px-4 py-3 mb-6">{error}</div>}

          <div className="bg-white rounded-xl shadow border border-gray-200 mb-8 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Filter className="w-5 h-5 text-indigo-600" /> Filters
              </h2>
            </div>
            <div className="px-6 py-4">
              <form onSubmit={(e) => { e.preventDefault(); loadReport(); }} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Organizer</label>
                    <select name="organizerId" value={filters.organizerId} onChange={(e) => setFilters({ ...filters, organizerId: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none">
                      <option value="">All Organizers</option>
                      {events.map(o => (
                        <option key={o._id} value={o._id}>{o.name} ({o.email})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Event</label>
                    <input type="text" name="eventId" value={filters.eventId} onChange={(e) => setFilters({ ...filters, eventId: e.target.value })} placeholder="Event ID" className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
                  </div>
                  <div className="flex items-end">
                    <button type="submit" className="w-full bg-indigo-600 text-white py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors">
                      Generate Report
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>

          {report && (
            <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-indigo-600" /> Report Summary
                </h2>
              </div>
              <div className="px-6 py-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                  <div className="bg-gray-50 p-4 rounded-lg border border-gray-100">
                    <p className="text-xs font-semibold text-gray-500 uppercase">Verified Receipts</p>
                    <p className="text-2xl font-bold text-gray-900">PKR {report.verifiedReceipts || 0}</p>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-lg border border-gray-100">
                    <p className="text-xs font-semibold text-gray-500 uppercase">Refunds Paid</p>
                    <p className="text-2xl font-bold text-gray-900">PKR {report.refundsPaid || 0}</p>
                  </div>
                  <div className="bg-gray-50 p-4 rounded-lg border border-gray-100">
                    <p className="text-xs font-semibold text-gray-500 uppercase">Net Cash Retained</p>
                    <p className="text-2xl font-bold text-gray-900">PKR {report.netCashRetained || 0}</p>
                  </div>
                </div>
                <div className="bg-gray-50 p-4 rounded-lg border border-gray-100">
                  <p className="text-xs font-semibold text-gray-500 uppercase">Refunds Outstanding</p>
                  <p className="text-2xl font-bold text-gray-900">PKR {report.refundsOutstanding || 0}</p>
                </div>
                <div className="mt-4">
                  <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Entry Counts by Status</p>
                  <div className="flex gap-4">
                    {Object.entries(report.entryCounts || {}).map(([status, count]) => (
                      <div key={status} className="flex items-center gap-2">
                        <span className="text-sm text-gray-700 capitalize">{status}</span>
                        <span className="text-sm font-bold text-indigo-600">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-4">
                  <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Events in Scope</p>
                  <div className="flex gap-4 flex-wrap">
                    {(report.events || []).map((e) => (
                      <div key={e.id} className="flex items-center gap-2 text-sm">
                        <span className="text-gray-700">{e.code}</span>
                        <span className="text-xs text-gray-500 bg-gray-200 px-2 py-0.5 rounded">{e.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
