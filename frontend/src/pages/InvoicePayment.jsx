
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  CreditCard,
  FileText,
  Clock,
  AlertCircle,
  CheckCircle,
  ChevronRight,
  RefreshCw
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

function StatusBadge({ status }) {
  const styles = {
    Unpaid: "bg-yellow-100 text-yellow-700",
    PartiallyPaid: "bg-blue-100 text-blue-700",
    Settled: "bg-green-100 text-green-700",
    Voided: "bg-gray-100 text-gray-700"
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${styles[status] || styles.Unpaid}`}>
      {status}
    </span>
  );
}

export default function InvoicePayment() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({ invoiceId: "", reference: "", amount: "" });
  const [payLoading, setPayLoading] = useState(false);
  const [payError, setPayError] = useState("");

  const [selectedInvoice, setSelectedInvoice] = useState(null);

  useEffect(() => {
    loadRegistrations();
  }, []);

  const loadRegistrations = async () => {
    try {
      setLoading(true);
      const res = await api.get("/api/registrations/my");
      const regs = res.data.registrations || [];
      setEntries(regs.filter((registration) =>
        ["Confirmed", "Withdrawn"].includes(registration.status)
      ));
    } catch (err) {
      setError("Failed to load registrations.");
    } finally {
      setLoading(false);
    }
  };

  const loadInvoice = async (entryId) => {
    try {
      const res = await api.get(`/api/invoices/entry/${entryId}`);
      setSelectedInvoice(res.data.invoice);
      setPayForm({ invoiceId: res.data.invoice.id, reference: "", amount: String(res.data.invoice.outstandingBalance || 0) });
      setPayOpen(true);
    } catch (err) {
      alert(err.response?.data?.message || "Failed to load invoice.");
    }
  };

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    setPayError("");
    setPayLoading(true);
    try {
      await api.post("/api/payments/submit", {
        invoiceId: payForm.invoiceId,
        reference: payForm.reference,
        amount: parseFloat(payForm.amount)
      });
      setPayOpen(false);
      setPayForm({ invoiceId: "", reference: "", amount: "" });
      loadRegistrations();
      setSelectedInvoice(null);
    } catch (err) {
      setPayError(err.response?.data?.message || "Payment submission failed.");
    } finally {
      setPayLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-500">Loading invoices...</p>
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
              <h1 className="text-2xl font-bold text-gray-900">Invoices & Payments</h1>
              <p className="text-gray-500">View invoices and submit simulated payments.</p>
            </div>
            <Link to="/participant" className="bg-indigo-600 text-white px-5 py-2.5 rounded-lg font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2">
              <ChevronRight className="w-3 h-3" /> Back to Dashboard
            </Link>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm px-4 py-3 mb-6">
              {error}
            </div>
          )}

          <div className="bg-white rounded-xl shadow border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Your Invoices</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {entries.length === 0 ? (
                <div className="px-6 py-8 text-center text-gray-500">No confirmed registrations with invoices.</div>
              ) : (
                entries.map((e) => (
                  <div key={e.entryId} className="px-6 py-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-sm font-medium text-gray-900">{e.eventTitle}</p>
                        <p className="text-xs text-gray-500">Entry: {e.entryId} &bull; {e.format}</p>
                      </div>
                      <button
                        onClick={() => loadInvoice(e.entryId)}
                        className="text-xs font-medium text-indigo-600 hover:underline px-2 py-1"
                      >
                        View Invoice
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {payOpen && selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" aria-label="Close" className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setPayOpen(false)} />
          <div role="dialog" aria-modal="true" className="relative z-10 w-full max-w-md rounded-xl border border-gray-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-indigo-600" />
                {selectedInvoice.status === "Voided" ? "Financial Statement" : "Invoice and Payment"}
              </h2>
              <button type="button" onClick={() => setPayOpen(false)} className="p-2 text-gray-400 hover:text-gray-600 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg border border-gray-100 mb-6">
              <p className="text-sm text-gray-600 mb-2">
                <span className="font-semibold">Event:</span> {selectedInvoice.event?.title || "Unknown"}
              </p>
              <p className="text-sm text-gray-600 mb-2">
                <span className="font-semibold">Original Fee:</span> PKR {selectedInvoice.originalFee}
              </p>
              <p className="text-sm text-gray-600 mb-2">
                <span className="font-semibold">Discount:</span> {selectedInvoice.discountPercentage}% (PKR {selectedInvoice.discountAmount})
              </p>
              <p className="text-sm text-gray-600 mb-2">
                <span className="font-semibold">Final Charge:</span> PKR {selectedInvoice.finalCharge}
              </p>
              <p className="text-sm text-gray-600 mb-2">
                <span className="font-semibold">Outstanding Balance:</span> PKR {selectedInvoice.outstandingBalance}
              </p>
              <p className="text-sm text-gray-600 mb-2">
                <span className="font-semibold">Refund Entitlement:</span> PKR {selectedInvoice.refundEntitlement || 0}
              </p>
              <p className="text-sm text-gray-600 mb-2">
                <span className="font-semibold">Refunds Paid:</span> PKR {selectedInvoice.refundsPaid || 0}
              </p>
              <p className="text-sm text-gray-600 mb-2">
                <span className="font-semibold">Refund Still Due:</span> PKR {selectedInvoice.refundStillDue || 0}
              </p>
              {(selectedInvoice.refunds || []).map((refund) => (
                <p key={refund.transactionId} className="text-xs text-gray-500 mb-1">
                  Refund {refund.transactionId}: PKR {refund.amount}
                </p>
              ))}
              <p className="text-sm text-gray-600">
                <span className="font-semibold">Status:</span> <StatusBadge status={selectedInvoice.status} />
              </p>
            </div>
            {payError && <p className="text-sm text-red-600 mb-4">{payError}</p>}
            {selectedInvoice.status !== "Voided" && selectedInvoice.outstandingBalance > 0 && <form onSubmit={handlePaySubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Payment Reference</label>
                <p className="text-xs text-gray-500 mb-1">Must be unique across the festival. Case-insensitive.</p>
                <input type="text" name="reference" value={payForm.reference} onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" placeholder="e.g. PAY-001" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Amount (PKR)</label>
                <p className="text-xs text-gray-500 mb-1">Must cover the full outstanding balance.</p>
                <input type="number" name="amount" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} required className="w-full px-3 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none" />
              </div>
              <div className="modal-action-row">
                <button type="submit" disabled={payLoading} className="modal-primary-action">
                  {payLoading ? "Submitting..." : "Submit Payment"}
                </button>
                <button type="button" onClick={() => setPayOpen(false)} className="modal-secondary-action">Cancel</button>
              </div>
            </form>}
          </div>
        </div>
      )}
    </div>
  );
}
