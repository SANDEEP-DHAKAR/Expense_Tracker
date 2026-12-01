import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  QrCode,
  Save,
  Sparkles,
  X,
} from "lucide-react";
import toast from "react-hot-toast";

import { updateUpiId } from "../../api/profile";
import { markSplitContactReminded } from "../../api/splits";
import { controlClass, secondaryButtonClass } from "../ui/Primitives";
import { formatCurrency, formatDate } from "../../utils/format";

const UPI_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,32}$/;

const normalizeWhatsAppPhone = (rawPhone) => {
  const digits = String(rawPhone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  return digits;
};

const buildUpiDeepLink = ({ upiId, payeeName, amount, note }) => {
  if (!upiId || !UPI_REGEX.test(upiId.trim())) return "";
  const params = new URLSearchParams({
    pa: upiId.trim(),
    pn: (payeeName || "Expense Tracker").slice(0, 50),
    am: Number(amount || 0).toFixed(2),
    cu: "INR",
    tn: (note || "Split Settlement").slice(0, 60),
  });
  return `upi://pay?${params.toString()}`;
};

export default function SplitReminderModal({
  contact,
  bills = [],
  userProfile = {},
  onClose,
  onUpiSaved,
  onReminded,
}) {
  const amountOwed = Math.max(Number(contact?.net_balance || 0), 0);
  const savedUpi = userProfile?.upi_id || "";
  const userName = userProfile?.name || "Me";

  const [upiId, setUpiId] = useState(savedUpi);
  const [savingUpi, setSavingUpi] = useState(false);
  const [tone, setTone] = useState("hinglish"); // 'hinglish' | 'english'
  const [includeBills, setIncludeBills] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [sending, setSending] = useState(false);

  const recentBills = useMemo(() => {
    if (!contact?.id || !Array.isArray(bills)) return [];
    return bills
      .filter((b) =>
        (b.shares || []).some(
          (s) => Number(s.contact_id) === Number(contact.id) && s.direction === "they_owe"
        )
      )
      .slice(0, 3)
      .map((b) => {
        const share = (b.shares || []).find(
          (s) => Number(s.contact_id) === Number(contact.id) && s.direction === "they_owe"
        );
        return {
          title: b.title,
          date: b.transaction_date,
          shareAmount: Number(share?.amount || 0),
        };
      });
  }, [bills, contact?.id]);

  const cleanUpi = upiId.trim();
  const isValidUpi = Boolean(cleanUpi && UPI_REGEX.test(cleanUpi));

  const upiLink = useMemo(() => {
    if (!isValidUpi || amountOwed <= 0) return "";
    return buildUpiDeepLink({
      upiId: cleanUpi,
      payeeName: userName,
      amount: amountOwed,
      note: `Settlement from ${contact?.name || "Friend"}`,
    });
  }, [isValidUpi, cleanUpi, userName, amountOwed, contact?.name]);

  const generatedMessage = useMemo(() => {
    const amtText = formatCurrency(amountOwed);
    const firstName = String(contact?.name || "Dost").split(" ")[0];

    let lines = [];
    if (tone === "hinglish") {
      lines.push(
        `Hi ${firstName}! Ek chhota sa reminder — apna pending split/udhar balance *${amtText}* bacha hua hai.`
      );
    } else {
      lines.push(
        `Hi ${firstName}, gentle reminder regarding our pending split/udhar balance of *${amtText}*.`
      );
    }

    if (includeBills && recentBills.length > 0) {
      lines.push("");
      lines.push(tone === "hinglish" ? "Recent entries:" : "Recent bills:");
      recentBills.forEach((b) => {
        lines.push(
          `• ${b.title} (${formatDate(b.date)}): ${formatCurrency(b.shareAmount)}`
        );
      });
    }

    if (isValidUpi) {
      lines.push("");
      lines.push(`UPI ID: *${cleanUpi}*`);
      lines.push(`Pay directly: ${upiLink}`);
    }

    lines.push("");
    lines.push(
      tone === "hinglish"
        ? `Jab free ho bhej dena, thanks! - ${userName}`
        : `Please settle whenever convenient. Thanks! - ${userName}`
    );

    return lines.join("\n");
  }, [
    amountOwed,
    contact?.name,
    tone,
    includeBills,
    recentBills,
    isValidUpi,
    cleanUpi,
    upiLink,
    userName,
  ]);

  const [messageText, setMessageText] = useState(generatedMessage);

  useEffect(() => {
    setMessageText(generatedMessage);
  }, [generatedMessage]);

  useEffect(() => {
    let active = true;
    const renderQr = async () => {
      if (!upiLink) {
        setQrDataUrl("");
        return;
      }
      try {
        const QRCode = (await import("qrcode")).default;
        const url = await QRCode.toDataURL(upiLink, {
          width: 220,
          margin: 2,
          color: {
            dark: "#0f172a",
            light: "#ffffff",
          },
        });
        if (active) setQrDataUrl(url);
      } catch (err) {
        console.error("QR GENERATE ERROR:", err);
        if (active) setQrDataUrl("");
      }
    };
    renderQr();
    return () => {
      active = false;
    };
  }, [upiLink]);

  if (!contact) return null;

  const handleSaveUpi = async () => {
    if (cleanUpi && !UPI_REGEX.test(cleanUpi)) {
      toast.error("Invalid UPI ID (example: sandeep@okicici)");
      return;
    }

    try {
      setSavingUpi(true);
      await updateUpiId(cleanUpi);
      toast.success("Default UPI ID saved to your profile!");
      onUpiSaved?.(cleanUpi);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save UPI ID");
    } finally {
      setSavingUpi(false);
    }
  };

  const recordReminderTimestamp = async () => {
    try {
      const res = await markSplitContactReminded(contact.id);
      onReminded?.(contact.id, res?.data?.data?.last_reminded_at);
    } catch {
      // Non-blocking audit call
    }
  };

  const handleSendWhatsApp = async () => {
    setSending(true);
    const waPhone = normalizeWhatsAppPhone(contact.phone);
    const encoded = encodeURIComponent(messageText);
    const waUrl = waPhone
      ? `https://wa.me/${waPhone}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;

    await recordReminderTimestamp();
    window.open(waUrl, "_blank", "noopener,noreferrer");
    toast.success(
      waPhone
        ? `Opened WhatsApp reminder for ${contact.name}`
        : "Opened WhatsApp — select contact to send"
    );
    setSending(false);
  };

  const handleCopyMessage = async () => {
    await navigator.clipboard.writeText(messageText);
    await recordReminderTimestamp();
    toast.success("Reminder message copied!");
  };

  const handleCopyUpiLink = async () => {
    if (!upiLink) return;
    await navigator.clipboard.writeText(upiLink);
    setCopiedLink(true);
    toast.success("UPI payment link copied!");
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = `upi-qr-${contact.name.toLowerCase().replace(/\s+/g, "-")}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-emerald-200/60 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-emerald-600 dark:text-emerald-400">
              <MessageCircle size={13} />
              WhatsApp &amp; UPI Payment Reminder
            </div>
            <h3 className="mt-1 text-lg font-black text-slate-900 dark:text-white">
              Remind {contact.name} • {formatCurrency(amountOwed)}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {contact.phone
                ? `WhatsApp target: ${contact.phone}`
                : "No phone saved — WhatsApp will let you pick contact, or copy message."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X size={18} />
          </button>
        </div>

        {/* BODY */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* UPI ID + QR SECTION */}
          <div className="grid gap-4 rounded-2xl border border-emerald-200/70 bg-emerald-50/40 p-4 sm:grid-cols-[minmax(0,1fr)_165px] dark:border-emerald-900/40 dark:bg-emerald-950/20">
            <div className="space-y-3">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  <QrCode size={13} className="text-emerald-600" />
                  Your UPI ID (For Payment Link &amp; QR)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="e.g. sandeep@okicici"
                    className={`h-10 flex-1 text-xs ${controlClass}`}
                  />
                  <button
                    type="button"
                    disabled={savingUpi || cleanUpi === savedUpi}
                    onClick={handleSaveUpi}
                    className="inline-flex h-10 items-center gap-1 rounded-xl border border-emerald-300 bg-white px-3 text-xs font-bold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
                    title="Save as default UPI ID in Settings"
                  >
                    <Save size={13} />
                    {savingUpi ? "..." : "Save"}
                  </button>
                </div>
                {cleanUpi && !isValidUpi && (
                  <p className="mt-1 text-[11px] font-medium text-rose-600">
                    Enter a valid UPI ID (example: name@bank or number@ybl)
                  </p>
                )}
              </div>

              {isValidUpi && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyUpiLink}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    {copiedLink ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                    {copiedLink ? "Copied UPI Link" : "Copy UPI Link"}
                  </button>
                  <a
                    href={upiLink}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
                  >
                    <ExternalLink size={13} />
                    Open UPI App
                  </a>
                </div>
              )}
            </div>

            {/* LIVE QR BOX */}
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white p-3 text-center dark:border-slate-800 dark:bg-slate-900">
              {qrDataUrl ? (
                <>
                  <img
                    src={qrDataUrl}
                    alt="UPI Payment QR"
                    className="h-32 w-32 rounded-lg border border-slate-100"
                  />
                  <button
                    type="button"
                    onClick={handleDownloadQr}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 hover:underline dark:text-emerald-400"
                  >
                    <Download size={11} />
                    Download QR
                  </button>
                </>
              ) : (
                <div className="flex h-32 flex-col items-center justify-center px-2 text-[11px] text-slate-400">
                  <QrCode size={28} className="mb-1.5 opacity-40" />
                  Enter your UPI ID to generate scan-to-pay QR
                </div>
              )}
            </div>
          </div>

          {/* MESSAGE TEMPLATE & OPTIONS */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300">
                  <Sparkles size={13} className="text-amber-500" />
                  Tone:
                </span>
                {[
                  { id: "hinglish", label: "Friendly Hinglish" },
                  { id: "english", label: "Polite English" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTone(opt.id)}
                    className={`rounded-xl px-3 py-1 text-xs font-bold transition ${
                      tone === opt.id
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {recentBills.length > 0 && (
                <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={includeBills}
                    onChange={(e) => setIncludeBills(e.target.checked)}
                    className="h-3.5 w-3.5 accent-emerald-600"
                  />
                  Include recent bills ({recentBills.length})
                </label>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                WhatsApp Message Preview (Editable)
              </label>
              <textarea
                rows={7}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                className={`w-full rounded-2xl p-3.5 text-xs leading-relaxed ${controlClass}`}
              />
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/80 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/50">
          <button
            type="button"
            onClick={handleCopyMessage}
            className={secondaryButtonClass}
          >
            <Copy size={15} />
            Copy Message
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Close
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={handleSendWhatsApp}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 px-5 text-xs font-bold text-white shadow-lg shadow-emerald-500/25 transition hover:from-emerald-600 hover:to-green-700 disabled:opacity-60"
            >
              <MessageCircle size={15} />
              {sending ? "Opening..." : "Send on WhatsApp"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
