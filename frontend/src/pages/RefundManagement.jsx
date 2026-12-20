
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
  Save,
  X,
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

export default function RefundManagement() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [entries, setEntries] = useState([]);
  const [installments, setInstallments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedEntry, setSelectedEntry] = useState(null);

  const [settleOpen, setSettleOpen] = useState(false);
  const [settleForm, setSettleForm] = useState({ entryId: "", transactionId: "", amount: "" });
  const [settleLoading, setSettleLoading] = useState(false);
  const [settleError, setSettleError] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await api.get("/api/invoices");
      setEntries(res.data.invoices || []);
    } catch (err) {
      setError("Failed to load invoices.");
    } finally {
      setLoading(false);
    }
  };

  const loadInstallments = async (entryId) => {
    try {
      const res = await api.get(`/api/invoices/entry/${entryId}`);
      const inv = res.data.invoice;
      setSelectedEntry(inv);
      setInstallments(inv.payments || []);
      setSettleForm({ entryId, transactionId: "", amount: "" });
    } catch (err) {
      setSettleError(err.response?.data?.message || "Failed to load installments.");
    }
  };

  const handleSettle = async (e) => {
    e.preventDefault();
    setSettleError("");
    setSettleLoading(true);
    try {
      await api.post("/api/finance/refunds/settle", {
        entryId: settleForm.entryId,
        transactionId: settleForm.transactionId,
        amount: parseFloat(settleForm.amount)
      });
      setSettleOpen(false);
      setSettleForm({ entryId: "", transactionId: "", amount: "" });
      loadInstallments(settleForm.entryId);
    } catch (err) {
      setSettleError(err.response?.data?.message || "Refund settlement failed.");
    } finally {
      setSettleLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading refunds...</p>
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
              <h1 className="text-2xl font-bold text-gray-900">Refund Management</h1>
              <p className="text-gray-500">Settle refund installments for withdrawn or canceled entries.</p>
            </div>
            <Link to="/admin" className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2">
              <ChevronRight className="w-3 h-3" /> Back to Admin
            </Link>
          </div>

          {error && <div className="bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm px-4 py-3 mb-6">{error}</div>}

          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Invoices</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="px-4 py-2 text-xs font-semibold text-gray-600">Entry</th>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-600">Event</th>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-600">Final Charge</th>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-600">Verified</th>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-600">Outstanding</th>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-600">Status</th>
                    <th className="px-4 py-2 text-xs font-semibold text-gray-600">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {entries.length === 0 ? (
                    <tr><td colSpan="7" className="px-4 py-8 text-center text-gray-500">No invoices found.</td></tr>
                  ) : (
                    entries.map((inv) => (
                      <tr key={inv.id} className="hover:bg-gray-50">
                        <td className="px-4 py-2 text-sm">{inv.entryId || "—"}</td>
                        <td className="px-4 py-2 text-sm">{inv.event?.code || "—"}</td>
                        <td className="px-4 py-2 text-sm">PKR {inv.finalCharge}</td>
                        <td className="px-4 py-2 text-sm">PKR {inv.verifiedAmount}</td>
                        <td className="px-4 py-2 text-sm">PKR {inv.outstandingBalance}</td>
                        <td className="px-4 py-2 text-sm">{inv.status}</td>
                        <td className="px-4 py-2 text-sm">
                          <button
                            onClick={() => loadInstallments(inv.id)}
                            className="text-xs font-medium text-indigo-600 hover:underline"
                          >
                            Manage Refunds
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {selectedEntry && (
            <div className="mt-8 bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <FileText className="w-5 h-5 text-indigo-600" /> Refund Installments
                  </h2>
                  <p className="text-sm text-gray-500">Entry: {selectedEntry.entryId}</p>
                </div>
                <Link to="/admin/refunds" className="text-sm text-gray-500 hover:text-gray-700">Back</Link>
              </div>
              <div className="px-6 py-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200">
                        <th className="px-4 py-2 text-xs font-semibold text-gray-600">Transaction ID</th>
                        <th className="px-4 py-2 text-xs font-semibold text-gray-600">Amount</th>
                        <th className="px-4 py-2 text-xs font-semibold text-gray-600">Settled At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {installments.length === 0 ? (
                        <tr><td colSpan="3" className="px-4 py-8 text-center text-gray-500">No refund installments yet.</td></tr>
                      ) : (
                        installments.map((inst) => (
                          <tr key={inst.id} className="hover:bg-gray-50">
                            <td className="px-4 py-2 text-sm">{inst.reference || inst.transactionId}</td>
                            <td className="px-4 py-2 text-sm">PKR {inst.amount}</td>
                            <td className="px-4 py-2 text-sm">{formatDateTime(inst.settledAt)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                {selectedEntry.outstandingBalance > 0 && (
                  <div className="mt-4 p-4 bg-indigo-50 rounded-lg border border-indigo-200">
                    <p className="text-sm text-indigo-700 mb-2">
                      Remaining refund entitlement: PKR {selectedEntry.outstandingBalance}
                    </p>
                    <button
                      onClick={() => setSettleOpen(true)}
                      className="text-xs font-medium text-indigo-600 hover:underline"
                    >
                      Settle Installment
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {settleOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <button type="button" aria-label="Close" className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setSettleOpen(false)} />
              <div role="dialog" aria-modal="true" className="relative z-10 w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-2xl">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                    <Users className="w-5 h-5 text-indigo-600" /> Settle Refund Installment
                  </h2>
                  <button type="button" onClick={() => setSettleOpen(false)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                {settleError && <p className="text-sm text-red-600 mb-4">{settleError}</p>}
                <form onSubmit={handleSettle} className="space-y-4">
                  <input type="hidden" name="entryId" value={settleForm.entryId} />
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Transaction ID</label>
                    <p className="text-xs text-gray-500 mb-1">Must be unique across the festival.</p>
                    <input type="text" name="transactionId" value={settleForm.transactionId} onChange={(e) => setSettleForm({ ...settleForm, transactionId: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" placeholder="e.g. REF-001" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Amount (PKR)</label>
                    <p className="text-xs text-gray-500 mb-1">Cannot exceed unpaid refund entitlement.</p>
                    <input type="number" name="amount" value={settleForm.amount} onChange={(e) => setSettleForm({ ...settleForm, amount: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
                  </div>
                  <div className="modal-action-row">
                    <button type="submit" disabled={settleLoading} className="modal-primary-action">
                      <Save className="w-4 h-4 mr-2" /> {settleLoading ? "Settling..." : "Settle Installment"}
                    </button>
                    <button type="button" onClick={() => setSettleOpen(false)} className="modal-secondary-action">Cancel</button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
