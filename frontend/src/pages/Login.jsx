import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false); // NEW: show/hide password

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const user = await login(formData.email, formData.password);

      // Role-based redirection
      const rolePath = {
        Admin: "/admin",
        Organizer: "/organizer",
        Participant: "/participant",
        Judge: "/judge",
      };
      navigate(rolePath[user.role] || "/");
    } catch (err) {
      setError(
        err.response?.data?.message || "Sign in failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    // Page background: soft light gray
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      {/* Main card: two columns on large screens */}
      <div className="w-full max-w-5xl bg-white rounded-2xl shadow-xl overflow-hidden grid lg:grid-cols-2">

        {/* ================= LEFT PANEL (branding) ================= */}
        <div className="hidden lg:flex relative flex-col justify-between p-12 text-white bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-900 overflow-hidden">
          {/* Soft decorative circles */}
          <div className="absolute -top-24 -right-24 w-72 h-72 bg-indigo-500/20 rounded-full blur-3xl"></div>
          <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-sky-500/20 rounded-full blur-3xl"></div>

          {/* Logo */}
          <div className="relative flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-500 flex items-center justify-center font-bold">
              TF
            </div>
            <span className="text-lg font-semibold tracking-wide">
              Tech Festival
            </span>
          </div>

          {/* Heading + text */}
          <div className="relative">
            <h2 className="text-4xl font-bold leading-tight mb-4">
              University <br /> Tech Festival
            </h2>
            <p className="text-slate-300 leading-relaxed mb-8">
              One platform to manage events, participants, and judging,
              all in one place.
            </p>

            {/* Roles */}
            <div className="flex flex-wrap gap-2">
              {["Admin", "Organizer", "Participant", "Judge"].map((role) => (
                <span
                  key={role}
                  className="px-3 py-1 text-xs font-medium rounded-full bg-white/10 border border-white/20 text-slate-200"
                >
                  {role}
                </span>
              ))}
            </div>
          </div>

          <p className="relative text-xs text-slate-400">
            © {new Date().getFullYear()} University Tech Festival
          </p>
        </div>

        {/* ================= RIGHT PANEL (form) ================= */}
        <div className="p-8 sm:p-12 flex flex-col justify-center">
          <h1 className="text-3xl font-bold text-slate-900 mb-2">
            Welcome back
          </h1>
          <p className="text-slate-500 text-sm mb-8">
            Sign in to your University Tech Festival account.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email */}
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-slate-700 mb-2"
              >
                Email address
              </label>
              <input
                id="email"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="you@example.com"
                required
                className="w-full px-4 py-3 rounded-lg border border-slate-300 bg-slate-50 text-slate-900 placeholder-slate-400 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition"
              />
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-slate-700 mb-2"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Enter your password"
                  required
                  className="w-full px-4 py-3 pr-16 rounded-lg border border-slate-300 bg-slate-50 text-slate-900 placeholder-slate-400 focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 px-4 text-sm font-medium text-indigo-600 hover:text-indigo-700"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {/* Error message */}
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {/* Submit button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-3 rounded-lg font-semibold hover:bg-indigo-700 focus:ring-4 focus:ring-indigo-200 transition disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading && (
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"></span>
              )}
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-slate-600">
            Don't have an account?{" "}
            <Link
              to="/register"
              className="text-indigo-600 font-semibold hover:underline"
            >
              Register
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default Login;