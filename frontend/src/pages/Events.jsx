
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import {
  Search,
  Filter,
  Clock,
  RefreshCw,
  ArrowRight,
  ChevronLeft,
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

export default function Events() {
  const [filters, setFilters] = useState({
    search: "",
    format: "",
    state: "",
    sort: "default",
    page: 1
  });
  const [data, setData] = useState({ events: [], totalCount: 0, currentPage: 1, totalPages: 1, limit: 6 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const loadEvents = async () => {
      try {
        const res = await api.get("/api/events", {
          params: {
            search: filters.search.trim(),
            format: filters.format || undefined,
            state: filters.state || undefined,
            sort: filters.sort,
            page: filters.page
          },
          signal: controller.signal
        });
        if (cancelled) return;
        setData(res.data);
        setError("");
      } catch {
        if (!cancelled) setError("Failed to load events.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadEvents();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [filters]);

  const setPage = (page) => {
    setLoading(true);
    setFilters({ ...filters, page });
  };

  const updateFilter = (key, value) => {
    setLoading(true);
    setFilters({ ...filters, [key]: value, page: 1 });
  };

  const clearFilters = () => {
    setLoading(true);
    setFilters({ search: "", format: "", state: "", sort: "default", page: 1 });
  };

  const sortOptions = [
    { value: "default", label: "Default (State \u2192 Closing Time)" },
    { value: "feeAsc", label: "Fee: Low to High" },
    { value: "feeDesc", label: "Fee: High to Low" },
    { value: "closingAsc", label: "Closing Time: Early to Late" },
    { value: "closingDesc", label: "Closing Time: Late to Early" }
  ];

  const hasActiveFilters =
    filters.search.trim() !== "" ||
    filters.format !== "" ||
    filters.state !== "" ||
    filters.sort !== "default";

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="px-6 py-8">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="mb-2 text-sm font-semibold uppercase tracking-[0.16em] text-indigo-600">Discover</p>
              <h1 className="text-3xl font-bold tracking-tight text-slate-950">Event Catalog</h1>
              <p className="mt-1 text-sm text-slate-500">
                Browse published events and find the right one for you.
              </p>
            </div>
            {error && (
              <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}
          </div>

          {/* Filters */}
          <section aria-label="Search and filter events" className="mb-7 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Filter aria-hidden="true" className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-semibold text-slate-900">Find an event</h2>
                  <p className="text-sm text-slate-500">Search and narrow the catalog.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={clearFilters}
                disabled={!hasActiveFilters}
                className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RefreshCw aria-hidden="true" className="h-4 w-4" />
                Clear filters
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
              <div className="lg:col-span-2">
                <label htmlFor="event-search" className="mb-1.5 block text-sm font-medium text-slate-700">Search by title</label>
                <div className="relative">
                  <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="event-search"
                    type="text"
                    placeholder="Search event title…"
                    value={filters.search}
                    onChange={(e) => updateFilter("search", e.target.value)}
                    className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-900 outline-none transition-shadow placeholder:text-slate-400 hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="event-format" className="mb-1.5 block text-sm font-medium text-slate-700">Format</label>
                <select
                  id="event-format"
                  value={filters.format}
                  onChange={(e) => updateFilter("format", e.target.value)}
                  className="h-11 w-full appearance-none rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition-shadow hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                >
                  <option value="">All Formats</option>
                  <option value="Workshop">Workshop</option>
                  <option value="Competition">Competition</option>
                </select>
              </div>
              <div>
                <label htmlFor="event-state" className="mb-1.5 block text-sm font-medium text-slate-700">Registration state</label>
                <select
                  id="event-state"
                  value={filters.state}
                  onChange={(e) => updateFilter("state", e.target.value)}
                  className="h-11 w-full appearance-none rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition-shadow hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                >
                  <option value="">All States</option>
                  <option value="Upcoming">Upcoming</option>
                  <option value="Open">Open</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
              <div>
                <label htmlFor="event-sort" className="mb-1.5 block text-sm font-medium text-slate-700">Sort by</label>
                <select
                  id="event-sort"
                  value={filters.sort}
                  onChange={(e) => updateFilter("sort", e.target.value)}
                  className="h-11 w-full appearance-none rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition-shadow hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                >
                  {sortOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Results count */}
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Published events</h2>
              <p className="mt-0.5 text-sm text-slate-500">Showing {data.events.length} of {data.totalCount} results</p>
            </div>
            <span className="text-sm text-slate-500">Page {data.currentPage} of {data.totalPages}</span>
          </div>

          {/* Empty state */}
          {data.totalCount === 0 && !loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
              <div className="mb-4 inline-flex items-center justify-center rounded-full bg-slate-100 p-4 text-slate-400">
                <Search aria-hidden="true" className="h-8 w-8" />
              </div>
              <h3 className="mb-2 text-lg font-semibold text-slate-900">No events found</h3>
              <p className="mb-6 text-sm text-slate-500">
                Try adjusting your search or filters.
              </p>
              {hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                >
                  Clear Filters
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Mobile event cards */}
              <div className="space-y-3 md:hidden">
                {data.events.map((e) => (
                  <article key={e._id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="inline-flex rounded-md bg-indigo-50 px-2 py-1 text-xs font-bold tracking-wide text-indigo-700">{e.code}</span>
                        <Link to={`/events/${e._id}`} className="mt-2 block break-words text-base font-semibold text-slate-900 hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">
                          {e.title}
                        </Link>
                      </div>
                      {stateBadge(e.registrationState)}
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-sm">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Format</p>
                        <p className="mt-1 font-medium text-slate-700">{e.format}</p>
                      </div>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Fee</p>
                        <p className="mt-1 font-medium text-slate-700">PKR {e.fee}</p>
                      </div>
                      <div className="col-span-2">
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Registration closes</p>
                        <p className="mt-1 inline-flex items-center gap-1.5 font-medium text-slate-700"><Clock aria-hidden="true" className="h-4 w-4 text-slate-400" />{formatDateTime(e.closingAt)}</p>
                      </div>
                    </div>
                    <Link to={`/events/${e._id}`} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-indigo-700 hover:text-indigo-900">
                      View details <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </Link>
                  </article>
                ))}
              </div>

              {/* Desktop and tablet events table */}
              <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
                <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left">
                  <thead className="border-b border-slate-200 bg-slate-50/80">
                    <tr>
                      <th scope="col" className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">Event code</th>
                      <th scope="col" className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">Event</th>
                      <th scope="col" className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">Format</th>
                      <th scope="col" className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">Fee</th>
                      <th scope="col" className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">Closing time</th>
                      <th scope="col" className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.events.map((e) => (
                      <tr key={e._id} className="transition-colors hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-5 py-4 text-sm font-bold tracking-wide text-indigo-700">{e.code}</td>
                        <td className="max-w-xs px-5 py-4 text-sm">
                          <Link to={`/events/${e._id}`} className="font-semibold text-slate-900 transition-colors hover:text-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500">{e.title}</Link>
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">{e.format}</td>
                        <td className="whitespace-nowrap px-5 py-4 text-sm font-medium text-slate-700">PKR {e.fee}</td>
                        <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">{formatDateTime(e.closingAt)}</td>
                        <td className="whitespace-nowrap px-5 py-4 text-sm">{stateBadge(e.registrationState)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
              </div>

              {/* Pagination */}
              {data.totalPages > 1 && (
                <div className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:px-5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPage(data.currentPage - 1)}
                      disabled={data.currentPage === 1}
                      aria-label="Previous page"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPage(data.currentPage + 1)}
                      disabled={data.currentPage >= data.totalPages}
                      aria-label="Next page"
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-sm font-medium text-slate-600">
                    Page {data.currentPage} of {data.totalPages}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

