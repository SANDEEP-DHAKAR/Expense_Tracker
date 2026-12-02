import { useState } from "react";
import { ArrowLeft, Check, KeyRound, Mail, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { forgotPassword } from "../api/auth";

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!email.trim()) {
      toast.error("Please enter your registered email");
      return;
    }

    try {
      setLoading(true);
      setSubmitted(false);

      const response = await forgotPassword({ email: email.trim() });
      const data = response.data;

      setSubmitted(true);
      setEmailSent(Boolean(data?.emailSent));
      toast.success(
        data?.message || "Password reset instructions have been processed."
      );
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Failed to process password reset request"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#080c14] px-4 py-10 text-white">
      {/* Background Glow */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute left-[-100px] top-[-100px] h-72 w-72 rounded-full bg-indigo-500/15 blur-3xl" />
        <div className="absolute bottom-[-120px] right-[-120px] h-72 w-72 rounded-full bg-sky-500/12 blur-3xl" />
      </div>

      {/* Grid Effect */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:40px_40px]" />

      {/* Card */}
      <section className="card-glass-luxury relative z-10 w-full max-w-md overflow-hidden rounded-[28px] p-8">
        {/* Logo */}
        <div className="mb-6 flex justify-center">
          <div className="relative h-20 w-20 overflow-hidden rounded-2xl border border-white/10 shadow-xl shadow-indigo-500/20">
            <img
              src="/Expense-frontend-logo.png"
              alt="Expense Tracker Logo"
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        {/* Heading */}
        <div className="text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-4 py-1.5 text-xs font-medium tracking-wide text-indigo-300">
            <KeyRound size={13} />
            Account Recovery
          </div>

          <h1 className="text-3xl font-bold tracking-tight">Forgot Password</h1>

          <p className="mt-3 text-sm leading-6 text-slate-300">
            Enter your registered email address and we&apos;ll create a secure password reset link for you.
          </p>
        </div>

        {/* Form */}
        <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-200">
              Registered Email
            </span>

            <div className="relative">
              <input
                type="email"
                required
                className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 pl-11 text-sm text-white outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white/10 focus:ring-4 focus:ring-indigo-500/20"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
              <Mail
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>
          </label>

          <button
            type="submit"
            disabled={loading}
            className="btn-indigo-glow relative inline-flex h-12 w-full items-center justify-center overflow-hidden rounded-2xl text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span className="relative z-10 flex items-center gap-2">
              <Sparkles size={16} />
              {loading ? "Generating Link..." : "Send Reset Link"}
            </span>
          </button>
        </form>

        {/* Confirmation Card */}
        {submitted && (
          <div className="mt-6 animate-fade-in rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-5 backdrop-blur-md">
            <div className="mb-2 flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-500/20 text-indigo-300">
                <Check size={14} />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                {emailSent ? "Email Sent!" : "Request Processed"}
              </span>
            </div>

            <p className="text-xs text-slate-300">
              {emailSent
                ? "A password reset link has been dispatched to your email address. Please check your inbox and spam folder."
                : "Your password reset request has been logged. Please check your configured email delivery."}
            </p>
          </div>
        )}

        {/* Footer */}
        <div className="mt-7 text-center">
          <button
            type="button"
            onClick={() => navigate("/login")}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-400 transition hover:text-white hover:underline"
          >
            <ArrowLeft size={16} />
            Back to Sign In
          </button>
        </div>
      </section>
    </main>
  );
}
