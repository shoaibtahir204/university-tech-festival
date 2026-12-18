import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  CalendarDays,
  ClipboardList,
  Home,
  LogIn,
  LogOut,
  Mail,
  Menu,
  Shield,
  User,
  UserCircle,
  UserPlus,
  Users,
  Bell,
  X
} from "lucide-react";

const roleRoutes = {
  Admin: [
    { label: "Admin Dashboard", to: "/admin", icon: Shield },
    { label: "Users", to: "/users", icon: Users }
  ],
  Organizer: [
    { label: "Organizer Dashboard", to: "/organizer", icon: ClipboardList },
    { label: "Manage Events", to: "/organizer/manage", icon: CalendarDays }
  ],
  Participant: [
    { label: "Participant Dashboard", to: "/participant", icon: User },
    { label: "My Registrations", to: "/participant/registrations", icon: ClipboardList },
    { label: "My Teams", to: "/participant/teams", icon: Users },
    { label: "Invitations", to: "/participant/invitations", icon: Mail },
    { label: "Notifications", to: "/participant/notifications", icon: Bell },
    { label: "My Profile", to: "/profile", icon: UserCircle }
  ],
  Judge: [{ label: "Judge Identity", to: "/judge", icon: Shield }]
};

export default function Navbar() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  const links = [
    { label: "Home", to: "/", icon: Home },
    { label: "Events", to: "/events", icon: CalendarDays },
    ...(user ? roleRoutes[user.role] || [] : [])
  ];

  const closeMenu = () => setMenuOpen(false);

  const handleLogout = () => {
    logout();
    closeMenu();
    navigate("/login");
  };

  const linkClass = (to) => {
    const active = location.pathname === to;
    return `inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 ${
      active
        ? "bg-indigo-50 text-indigo-700 shadow-sm"
        : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
    }`;
  };

  const renderLinks = (mobile = false) => links.map(({ label, to, icon: Icon }) => (
    <Link
      key={to}
      to={to}
      onClick={closeMenu}
      aria-current={location.pathname === to ? "page" : undefined}
      className={`${linkClass(to)} ${mobile ? "w-full justify-start px-4 py-3" : "whitespace-nowrap px-2 xl:px-3"}`}
    >
      <Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
      {label}
    </Link>
  ));

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/60 bg-white/80 backdrop-blur-md shadow-sm">
      <nav aria-label="Main navigation" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-[4.5rem] items-center justify-between gap-4">
          <Link
            to="/"
            onClick={closeMenu}
            className="inline-flex shrink-0 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
            aria-label="TechFest home"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-indigo-500 text-white shadow-lg shadow-indigo-200/50">
              <CalendarDays aria-hidden="true" className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              Tech<span className="text-indigo-600">Fest</span>
            </span>
          </Link>

          <div className="hidden min-w-0 flex-1 items-center justify-center gap-0.5 md:flex md:flex-wrap md:justify-center">
            {renderLinks()}
          </div>

          <div className="hidden shrink-0 items-center gap-2 md:flex">
            {token && user ? (
              <>
                <span className="mr-1 hidden max-w-[140px] truncate text-sm font-semibold text-slate-600 xl:block" title={user.name}>
                  Hi, {user.name}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-700 transition-all duration-200 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                >
                  <LogOut aria-hidden="true" className="h-4 w-4" />
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-600 transition-all duration-200 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                >
                  <LogIn aria-hidden="true" className="h-4 w-4" />
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-md shadow-indigo-200/40 transition-all duration-200 hover:bg-indigo-700 hover:shadow-lg hover:shadow-indigo-200/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                >
                  <UserPlus aria-hidden="true" className="h-4 w-4" />
                  Register
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition-all duration-200 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 md:hidden"
          >
            {menuOpen ? <X aria-hidden="true" className="h-5 w-5" /> : <Menu aria-hidden="true" className="h-5 w-5" />}
          </button>
        </div>

        {menuOpen && (
          <div id="mobile-navigation" className="border-t border-slate-200 bg-slate-50/50 backdrop-blur md:hidden">
            <div className="space-y-1 pb-3">{renderLinks(true)}</div>
            {token && user ? (
              <div className="mt-3 border-t border-slate-200 pt-3 px-3">
                <p className="truncate px-3 pb-2 text-sm font-semibold text-slate-500">{user.name}</p>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex w-full items-center gap-2 rounded-xl px-3.5 py-3 text-left text-sm font-semibold text-rose-700 transition-all duration-200 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
                >
                  <LogOut aria-hidden="true" className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200 pt-3 px-3">
                <Link
                  to="/login"
                  onClick={closeMenu}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-600 transition-all duration-200 hover:bg-slate-100 hover:text-slate-900"
                >
                  <LogIn aria-hidden="true" className="h-4 w-4" /> Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={closeMenu}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-indigo-700 hover:shadow-md"
                >
                  <UserPlus aria-hidden="true" className="h-4 w-4" /> Register
                </Link>
              </div>
            )}
          </div>
        )}
      </nav>
    </header>
  );
}
