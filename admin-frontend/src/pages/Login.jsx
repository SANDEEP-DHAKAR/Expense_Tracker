import { useContext, useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Server,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { loginUser } from "../api/auth";
import { AdminAuthContext } from "../context/AdminAuthContextValue";

export default function Login() {
  const navigate = useNavigate();
  const { adminUser, login } = useContext(AdminAuthContext);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (adminUser?.accessToken && adminUser?.user?.role === "admin") {
      navigate("/dashboard", { replace: true });
    }
  }, [adminUser, navigate]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Email and security password are required.");
      return;
    }

    try {
      setLoading(true);

      const response = await loginUser({
        email: email.trim(),
        password,
      });

      const payload = response?.data?.data || response?.data;

      if (!payload?.user) {
        setError("Invalid authentication response received from server.");
        return;
      }

      if (payload.user.role !== "admin") {
        setError("Access Denied: Administrative credentials required.");
        return;
      }

      login(payload);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      const errorMsg =
        err?.response?.data?.message ||
        (typeof err?.response?.data === "string" ? err.response.data : null) ||
        err?.message ||
        "Administrative authentication failed. Verify credentials.";
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#060913] px-4 py-10 text-slate-100 sm:px-6 lg:px-8">
      {/* EXECUTIVE INDIGO & SKY AMBIENT GLOW */}
      <div className="pointer-events-none absolute -left-40 -top-40 h-[560px] w-[560px] rounded-full bg-indigo-600/[0.18] blur-[140px]" />
      <div className="pointer-events-none absolute -right-40 -bottom-40 h-[560px] w-[560px] rounded-full bg-sky-500/[0.12] blur-[140px]" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[360px] w-[660px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-indigo-500/[0.06] blur-[160px]" />

      {/* SUBTLE DOT MATRIX OVERLAY */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:30px_30px] [mask-image:radial-gradient(ellipse_at_center,black_45%,transparent_90%)]" />

      <div className="relative z-10 mx-auto w-full max-w-6xl">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
          {/* LEFT SHOWCASE PANEL (DESKTOP) */}
          <div className="hidden space-y-8 pr-4 lg:col-span-6 lg:block xl:col-span-7">
            <div className="inline-flex items-center gap-2.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-4 py-1.5 backdrop-blur-md">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-indigo-400" />
              </span>
              <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-indigo-300">
                Executive Governance Engine
              </span>
            </div>

            <div className="space-y-4">
              <h1 className="text-4xl font-extrabold leading-[1.15] tracking-tight xl:text-5xl">
                <span className="bg-gradient-to-r from-white via-slate-100 to-slate-300 bg-clip-text text-transparent">
                  Platform Command &amp;
                </span>
                <br />
                <span className="bg-gradient-to-r from-indigo-400 via-sky-300 to-indigo-300 bg-clip-text text-transparent">
                  Master Financial Oversight.
                </span>
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-slate-400">
                Centralized administrative console for real-time ledger monitoring, user governance, global category catalogs, and system-wide broadcasts.
              </p>
            </div>

            <div className="max-w-lg space-y-3.5 pt-1">
              <div className="rounded-2xl border border-slate-800/90 bg-[#0d1424]/85 p-5 shadow-xl shadow-black/40 backdrop-blur-xl transition duration-300 hover:border-indigo-500/40">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-300">
                      <Server size={20} />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Core Ledger Node
                      </p>
                      <p className="text-sm font-bold text-white">
                        Cluster 01 • Encrypted Session
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-300">
                    <CheckCircle2 size={12} />
                    Healthy
                  </span>
                </div>

                <div className="mt-3.5 flex items-center gap-3 border-t border-slate-800 pt-3 text-[11px] text-slate-400">
                  <span className="flex items-center gap-1">
                    <Database size={12} className="text-indigo-400" />
                    MySQL Pool: Online
                  </span>
                  <span className="text-slate-600">•</span>
                  <span>Role Guard: Strict</span>
                  <span className="text-slate-600">•</span>
                  <span>Live Telemetry</span>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800/90 bg-[#0d1424]/85 p-5 shadow-xl shadow-black/40 backdrop-blur-xl transition duration-300 hover:border-sky-500/40">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-300">
                      <ShieldCheck size={20} />
                    </div>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Access Control Gate
                      </p>
                      <p className="text-sm font-bold text-slate-100">
                        Role-Based Administrator Auth
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-sky-300">
                    Protected
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-slate-800 pt-2.5 text-[11px] text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <Activity size={12} className="text-sky-400" />
                    Token Verification
                  </span>
                  <span className="font-semibold text-indigo-300">
                    Admin Clearance Required
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 px-1 pt-1 text-xs text-slate-400">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-800 text-slate-300">
                  <Lock size={11} />
                </span>
                <span>Restricted Platform Console • Authorized Admins Only</span>
              </div>
            </div>
          </div>

          {/* RIGHT FORM CONSOLE */}
          <div className="w-full lg:col-span-6 xl:col-span-5">
            <section className="relative overflow-hidden rounded-3xl border border-slate-800/90 bg-[#0d1424]/90 p-7 shadow-2xl shadow-black/75 backdrop-blur-2xl sm:p-9">
              <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-indigo-500 via-sky-400 to-indigo-600" />

              <div className="mb-7">
                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-indigo-300">
                  <Sparkles size={12} className="text-indigo-400" />
                  Executive Authentication
                </div>

                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-indigo-500/30 bg-slate-900 shadow-lg shadow-indigo-950/50">
                    <img
                      src="/Expense-admin-logo.png"
                      alt="Admin Console"
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <div>
                    <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                      Admin Portal
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Smart Finance Platform Control
                    </p>
                  </div>
                </div>
              </div>

              {error ? (
                <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs font-medium text-rose-200 sm:text-sm">
                  <AlertCircle size={17} className="mt-0.5 shrink-0 text-rose-400" />
                  <div className="flex-1">{error}</div>
                </div>
              ) : null}

              <form className="space-y-4" onSubmit={handleSubmit}>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-300">
                    Administrator Email
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      className="w-full rounded-xl border border-slate-700/80 bg-[#070b14] px-4 py-3 pl-11 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                      placeholder="admin@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                    />
                    <Mail
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="block text-xs font-semibold tracking-wide text-slate-300">
                      Master Password
                    </label>
                    <span className="text-[11px] font-medium text-indigo-300">
                      Protected Credential
                    </span>
                  </div>

                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      className="w-full rounded-xl border border-slate-700/80 bg-[#070b14] px-4 py-3 pl-11 pr-11 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                      placeholder="Enter administrator password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                    />
                    <Lock
                      size={16}
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-white"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 text-xs text-slate-400">
                  <div className="flex items-center gap-1.5 text-indigo-300">
                    <ShieldCheck size={14} />
                    <span>Role Verification: Enforced</span>
                  </div>
                  <span className="text-[11px] text-slate-500">Admin Guard</span>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="group relative flex h-12 w-full items-center justify-center rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-sky-600 text-sm font-bold text-white shadow-lg shadow-indigo-950/60 transition-all duration-200 hover:from-indigo-500 hover:to-sky-500 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="flex items-center justify-center gap-2">
                    {loading ? "Authenticating Clearance..." : "Sign In to Admin Console"}
                    {!loading && (
                      <ArrowRight
                        size={16}
                        className="transition-transform duration-200 group-hover:translate-x-1"
                      />
                    )}
                  </span>
                </button>
              </form>

              <div className="mt-6 border-t border-slate-800 pt-5 text-center">
                <a
                  href="http://localhost:5173"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-indigo-300"
                >
                  <span>Switch to User Expense Portal</span>
                  <ArrowRight size={13} />
                </a>
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
