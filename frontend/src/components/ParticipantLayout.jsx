import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  Bell,
  CalendarDays,
  ClipboardList,
  Home,
  LogOut,
  Mail,
  UserCircle,
  Users
} from "lucide-react";

const participantLinks = [
  { label: "Home", to: "/", icon: Home },
  { label: "Explore Events", to: "/events", icon: CalendarDays },
  { label: "Dashboard", to: "/participant", icon: Home },
  { label: "My Registrations", to: "/participant/registrations", icon: ClipboardList },
  { label: "My Teams", to: "/participant/teams", icon: Users },
  { label: "Invitations", to: "/participant/invitations", icon: Mail },
  { label: "Notifications", to: "/participant/notifications", icon: Bell },
  { label: "My Profile", to: "/profile", icon: UserCircle }
];

export default function ParticipantLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const signOut = () => {
    logout();
    navigate("/login");
  };

  const linkClass = (to) => {
    const active = location.pathname === to;
    return `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
      active
        ? "bg-indigo-50 text-indigo-700"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white px-4 py-6 lg:flex">
        <Link to="/participant" className="mb-8 flex items-center gap-3 px-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white">TF</span>
          <span className="text-lg font-bold text-slate-900">TechFest</span>
        </Link>
        <p className="mb-3 px-3 text-xs font-bold uppercase tracking-wider text-slate-400">Participant</p>
        <nav aria-label="Participant sidebar" className="flex-1 space-y-1">
          {participantLinks.map(({ label, to, icon: Icon }) => (
            <Link key={to} to={to} className={linkClass(to)} aria-current={location.pathname === to ? "page" : undefined}>
              <Icon aria-hidden="true" className="h-4 w-4" />
              {label}
            </Link>
          ))}
        </nav>
        <div className="border-t border-slate-200 pt-4">
          <p className="truncate px-3 pb-3 text-sm font-semibold text-slate-700">{user?.name || "Participant"}</p>
          <button type="button" onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50">
            <LogOut aria-hidden="true" className="h-4 w-4" /> Sign Out
          </button>
        </div>
      </aside>

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <div className="mb-3 flex items-center justify-between">
          <Link to="/participant" className="flex items-center gap-2 font-bold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-xs text-white">TF</span>
            TechFest
          </Link>
          <button type="button" onClick={signOut} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50">
            <LogOut aria-hidden="true" className="h-4 w-4" /> Sign Out
          </button>
        </div>
        <nav aria-label="Participant navigation" className="flex gap-2 overflow-x-auto pb-1">
          {participantLinks.map(({ label, to, icon: Icon }) => (
            <Link key={to} to={to} className={`${linkClass(to)} shrink-0`} aria-current={location.pathname === to ? "page" : undefined}>
              <Icon aria-hidden="true" className="h-4 w-4" /> {label}
            </Link>
          ))}
        </nav>
      </header>

      <main className="lg:pl-64">
        <Outlet />
      </main>
    </div>
  );
}
