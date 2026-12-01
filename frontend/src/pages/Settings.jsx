import { useCallback, useContext, useEffect, useState } from "react";
import {
  Bell,
  Download,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  LogOut,
  Mail,
  QrCode,
  Save,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import toast from "react-hot-toast";

import AppShell from "../components/AppShell";
import {
  PageHeader,
  controlClass,
  secondaryButtonClass,
} from "../components/ui/Primitives";
import { PanelSkeleton } from "../components/ui/Skeleton";
import { AuthContext } from "../context/AuthContextValue";
import {
  changePassword,
  exportFullBackup,
  getProfile,
  revokeAllSessions,
  updateProfile,
} from "../api/profile";
import { formatDate } from "../utils/format";

const CURRENCIES = [
  { code: "INR", label: "INR (₹) — Indian Rupee", locale: "en-IN" },
  { code: "USD", label: "USD ($) — US Dollar", locale: "en-US" },
  { code: "EUR", label: "EUR (€) — Euro", locale: "de-DE" },
  { code: "GBP", label: "GBP (£) — British Pound", locale: "en-GB" },
];

export default function Settings() {
  const { updateUserProfile, logout } = useContext(AuthContext);

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [downloadingBackup, setDownloadingBackup] = useState(false);

  const [profileInfo, setProfileInfo] = useState({
    name: "",
    email: "",
    role: "user",
    created_at: null,
  });

  const [prefs, setPrefs] = useState({
    currency: "INR",
    budgetAlertThreshold: 80,
    emailAlertsEnabled: false,
    weeklyDigestEnabled: false,
    upiId: "",
  });

  const [sessions, setSessions] = useState({ active_count: 0, items: [] });

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showPasswords, setShowPasswords] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      const res = await getProfile();
      const data = res?.data?.data || {};
      const u = data.user || {};
      const p = data.preferences || {};

      setProfileInfo({
        name: u.name || "",
        email: u.email || "",
        role: u.role || "user",
        created_at: u.created_at || null,
      });

      setPrefs({
        currency: p.currency || "INR",
        budgetAlertThreshold: Number(p.budget_alert_threshold || 80),
        emailAlertsEnabled: Boolean(p.email_alerts_enabled),
        weeklyDigestEnabled: Boolean(p.weekly_digest_enabled),
        upiId: p.upi_id || "",
      });

      setSessions(data.sessions || { active_count: 0, items: [] });
    } catch (err) {
      console.error("LOAD PROFILE ERROR:", err);
      toast.error(err?.response?.data?.message || "Unable to load profile");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!profileInfo.name.trim() || profileInfo.name.trim().length < 2) {
      toast.error("Name must be at least 2 characters");
      return;
    }

    try {
      setSavingProfile(true);
      const res = await updateProfile({
        name: profileInfo.name.trim(),
        currency: prefs.currency,
        budgetAlertThreshold: Number(prefs.budgetAlertThreshold),
        emailAlertsEnabled: Boolean(prefs.emailAlertsEnabled),
        weeklyDigestEnabled: Boolean(prefs.weeklyDigestEnabled),
        upiId: prefs.upiId.trim(),
      });

      const updated = res?.data?.data || {};
      updateUserProfile?.(updated.user, updated.preferences);
      toast.success("Profile & preferences saved!");
      await loadProfile();
    } catch (err) {
      console.error("UPDATE PROFILE ERROR:", err);
      toast.error(err?.response?.data?.message || "Failed to update settings");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!passwordForm.currentPassword) {
      toast.error("Enter your current password");
      return;
    }
    if (passwordForm.newPassword.length < 8) {
      toast.error("New password must be at least 8 characters");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }

    try {
      setSavingPassword(true);
      const res = await changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      toast.success(res?.data?.message || "Password changed successfully!");
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (err) {
      console.error("CHANGE PASSWORD ERROR:", err);
      toast.error(err?.response?.data?.message || "Password update failed");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRevokeAll = async () => {
    if (
      !window.confirm(
        "Revoke all active sessions? You will be signed out across all devices."
      )
    ) {
      return;
    }

    try {
      setRevoking(true);
      await revokeAllSessions();
      toast.success("All sessions revoked");
      await logout?.();
    } catch (err) {
      console.error("REVOKE SESSIONS ERROR:", err);
      toast.error("Failed to revoke sessions");
    } finally {
      setRevoking(false);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      setDownloadingBackup(true);
      const res = await exportFullBackup();
      const blob = new Blob([res.data], { type: "application/json" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        `expense-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Full JSON backup downloaded!");
    } catch (err) {
      console.error("BACKUP DOWNLOAD ERROR:", err);
      toast.error("Failed to download backup");
    } finally {
      setDownloadingBackup(false);
    }
  };

  const previewCurrencyFormat = new Intl.NumberFormat(
    CURRENCIES.find((c) => c.code === prefs.currency)?.locale || "en-IN",
    {
      style: "currency",
      currency: prefs.currency,
      maximumFractionDigits: 0,
    }
  ).format(45000);

  return (
    <AppShell>
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-[-120px] top-[-120px] h-[320px] w-[320px] rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute bottom-[-150px] right-[-120px] h-[320px] w-[320px] rounded-full bg-emerald-400/10 blur-3xl" />
      </div>

      <div className="relative z-10 space-y-6">
        <PageHeader
          eyebrow="Account, Security & Preferences"
          title="Profile & Settings"
          description="Customize your currency, smart budget alert thresholds, email alerts, password security, active sessions, and data backup."
          actions={
            <button
              type="button"
              onClick={handleDownloadBackup}
              disabled={downloadingBackup}
              className={`${secondaryButtonClass} border-emerald-200/80 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-900/40 dark:text-emerald-300`}
            >
              <Download size={15} />
              <span>
                {downloadingBackup ? "Preparing..." : "Download JSON Backup"}
              </span>
            </button>
          }
        />

        {loading ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-[30px] border border-white/20 bg-white/75 p-6 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
              <PanelSkeleton rows={6} />
            </div>
            <div className="rounded-[30px] border border-white/20 bg-white/75 p-6 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80">
              <PanelSkeleton rows={6} />
            </div>
          </div>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-2">
            {/* 1. PROFILE & PREFERENCES */}
            <form
              onSubmit={handleSaveProfile}
              className="rounded-[30px] border border-cyan-100/70 bg-white/85 p-6 shadow-[0_20px_80px_rgba(6,182,212,0.08)] backdrop-blur-2xl dark:border-slate-800 dark:bg-slate-900/85"
            >
              <div className="mb-5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-lg font-black text-white shadow-lg shadow-cyan-500/25">
                    {profileInfo.name?.charAt(0)?.toUpperCase() || "U"}
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      Profile &amp; Preferences
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Member since {formatDate(profileInfo.created_at)} •{" "}
                      <span className="uppercase font-bold text-cyan-600 dark:text-cyan-400">
                        {profileInfo.role}
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <User size={13} />
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={profileInfo.name}
                    onChange={(e) =>
                      setProfileInfo((p) => ({ ...p, name: e.target.value }))
                    }
                    className={`${controlClass} w-full`}
                    required
                  />
                </div>

                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <Mail size={13} />
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={profileInfo.email}
                    disabled
                    className={`${controlClass} w-full opacity-70`}
                  />
                </div>

                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <QrCode size={13} />
                    Your UPI ID (For Splits &amp; Udhar Reminders)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. sandeep@okicici or 9876543210@ybl"
                    value={prefs.upiId}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, upiId: e.target.value }))
                    }
                    className={`${controlClass} w-full`}
                  />
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Used to generate instant UPI payment links &amp; QR codes when reminding friends on WhatsApp.
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <Globe size={13} />
                    Preferred Display Currency
                  </label>
                  <select
                    value={prefs.currency}
                    onChange={(e) =>
                      setPrefs((p) => ({ ...p, currency: e.target.value }))
                    }
                    className={`${controlClass} w-full`}
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Preview: <strong className="text-emerald-600 dark:text-emerald-400">{previewCurrencyFormat}</strong> across all dashboards &amp; charts
                  </p>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <Bell size={13} />
                      Budget Warning Alert Threshold
                    </span>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                      {prefs.budgetAlertThreshold}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="50"
                    max="99"
                    value={prefs.budgetAlertThreshold}
                    onChange={(e) =>
                      setPrefs((p) => ({
                        ...p,
                        budgetAlertThreshold: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-emerald-600"
                  />
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Trigger warning notifications when monthly or category spending crosses {prefs.budgetAlertThreshold}%.
                  </p>
                </div>

                <div className="space-y-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                  <label className="flex cursor-pointer items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Email Budget Alerts
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Send an email via SMTP when budget warning or 100% limit is crossed
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={prefs.emailAlertsEnabled}
                      onChange={(e) =>
                        setPrefs((p) => ({
                          ...p,
                          emailAlertsEnabled: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-emerald-600"
                    />
                  </label>

                  <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-slate-200/70 pt-2.5 dark:border-slate-800">
                    <div>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Weekly Insights Digest Preference
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Store preference for weekly spending summary notifications
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={prefs.weeklyDigestEnabled}
                      onChange={(e) =>
                        setPrefs((p) => ({
                          ...p,
                          weeklyDigestEnabled: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-emerald-600"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 px-5 text-sm font-semibold text-white shadow-lg shadow-cyan-500/25 transition hover:scale-[1.01] disabled:opacity-60"
                >
                  <Save size={16} />
                  <span>
                    {savingProfile ? "Saving..." : "Save Profile & Preferences"}
                  </span>
                </button>
              </div>
            </form>

            {/* 2. SECURITY, PASSWORD & SESSIONS */}
            <div className="space-y-6">
              {/* CHANGE PASSWORD */}
              <form
                onSubmit={handleChangePassword}
                className="rounded-[30px] border border-emerald-100/70 bg-white/85 p-6 shadow-[0_20px_80px_rgba(16,185,129,0.08)] backdrop-blur-2xl dark:border-slate-800 dark:bg-slate-900/85"
              >
                <div className="mb-5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 text-white shadow-lg shadow-emerald-500/25">
                      <KeyRound size={20} />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                        Change Password
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Use at least 8 characters for strong security
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowPasswords((p) => !p)}
                    className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    title={showPasswords ? "Hide passwords" : "Show passwords"}
                  >
                    {showPasswords ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                <div className="space-y-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Current Password
                    </label>
                    <input
                      type={showPasswords ? "text" : "password"}
                      value={passwordForm.currentPassword}
                      onChange={(e) =>
                        setPasswordForm((p) => ({
                          ...p,
                          currentPassword: e.target.value,
                        }))
                      }
                      className={`${controlClass} w-full`}
                      required
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        New Password
                      </label>
                      <input
                        type={showPasswords ? "text" : "password"}
                        minLength={8}
                        value={passwordForm.newPassword}
                        onChange={(e) =>
                          setPasswordForm((p) => ({
                            ...p,
                            newPassword: e.target.value,
                          }))
                        }
                        className={`${controlClass} w-full`}
                        required
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Confirm Password
                      </label>
                      <input
                        type={showPasswords ? "text" : "password"}
                        minLength={8}
                        value={passwordForm.confirmPassword}
                        onChange={(e) =>
                          setPasswordForm((p) => ({
                            ...p,
                            confirmPassword: e.target.value,
                          }))
                        }
                        className={`${controlClass} w-full`}
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-green-600 px-5 text-sm font-semibold text-white shadow-md shadow-emerald-500/20 transition hover:scale-[1.01] disabled:opacity-60"
                  >
                    <ShieldCheck size={16} />
                    <span>
                      {savingPassword ? "Updating..." : "Update Password"}
                    </span>
                  </button>
                </div>
              </form>

              {/* ACTIVE SESSIONS & DATA BACKUP */}
              <section className="rounded-[30px] border border-rose-100/70 bg-white/85 p-6 shadow-sm backdrop-blur-2xl dark:border-slate-800 dark:bg-slate-900/85">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-md">
                      <Sparkles size={18} />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                        Active Sessions
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {sessions.active_count} active refresh token session(s)
                      </p>
                    </div>
                  </div>
                </div>

                {sessions.items?.length > 0 && (
                  <div className="mb-4 max-h-40 space-y-2 overflow-y-auto pr-1">
                    {sessions.items.slice(0, 5).map((s, idx) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                      >
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Session #{idx + 1}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          Issued: {formatDate(s.created_at)} • Expires:{" "}
                          {formatDate(s.expires_at)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  disabled={revoking}
                  onClick={handleRevokeAll}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 text-sm font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300"
                >
                  <LogOut size={16} />
                  <span>
                    {revoking ? "Revoking..." : "Logout From All Devices"}
                  </span>
                </button>
              </section>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
