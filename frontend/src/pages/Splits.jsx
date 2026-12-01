import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  Handshake,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Receipt,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import toast from "react-hot-toast";

import AppShell from "../components/AppShell";
import SplitReminderModal from "../components/splits/SplitReminderModal";
import {
  PageHeader,
  controlClass,
  secondaryButtonClass,
} from "../components/ui/Primitives";
import { PanelSkeleton } from "../components/ui/Skeleton";
import { getAccounts } from "../api/accounts";
import { getCategories } from "../api/categories";
import { getProfile } from "../api/profile";
import {
  createSplitBill,
  createSplitContact,
  createSplitSettlement,
  deleteSplitBill,
  deleteSplitContact,
  deleteSplitSettlement,
  getSplitsOverview,
  updateSplitContact,
} from "../api/splits";
import { formatCurrency, formatDate } from "../utils/format";

export default function Splits() {
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get("mode") || "udhar";
  const initialDir = searchParams.get("dir") === "i_owe" ? "i_owe" : "they_owe";

  const [contacts, setContacts] = useState([]);
  const [bills, setBills] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [summary, setSummary] = useState({
    total_contacts: 0,
    unsettled_count: 0,
    settled_count: 0,
    total_to_receive: 0,
    total_to_pay: 0,
    net_position: 0,
    total_bills_count: 0,
  });
  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [userProfile, setUserProfile] = useState({ name: "", upi_id: "" });
  const [remindContact, setRemindContact] = useState(null);
  const [khataContact, setKhataContact] = useState(null);
  const [loading, setLoading] = useState(true);

  // Left panel mode: 'udhar' | 'split' | 'contact'
  const [panelMode, setPanelMode] = useState(
    ["udhar", "split", "contact"].includes(initialMode) ? initialMode : "udhar"
  );
  const [submitting, setSubmitting] = useState(false);

  // Inline quick friend add (used inside udhar & split forms)
  const [inlineFriendOpen, setInlineFriendOpen] = useState(false);
  const [inlineFriendName, setInlineFriendName] = useState("");
  const [inlineFriendPhone, setInlineFriendPhone] = useState("");
  const [savingInlineFriend, setSavingInlineFriend] = useState(false);

  // Contact form
  const [editingContactId, setEditingContactId] = useState(null);
  const [contactForm, setContactForm] = useState({
    name: "",
    phone: "",
    email: "",
    note: "",
  });

  // Split bill form
  const [splitForm, setSplitForm] = useState({
    title: "",
    totalAmount: "",
    transactionDate: new Date().toISOString().slice(0, 10),
    paidBy: "me",
    paidByContactId: "",
    splitType: "equal",
    includeMe: true,
    participantIds: [],
    customValues: {},
    myValue: "",
    logMyShareToExpenses: false,
    categoryId: "",
    accountId: "",
    note: "",
  });

  // Direct Udhar (Lena-Dena) form
  const [udharForm, setUdharForm] = useState({
    contactId: "",
    direction: initialDir,
    amount: "",
    title: "",
    transactionDate: new Date().toISOString().slice(0, 10),
    note: "",
  });

  // Inline settlement drawer
  const [settleContactId, setSettleContactId] = useState(null);
  const [settleForm, setSettleForm] = useState({
    direction: "received",
    amount: "",
    settlementDate: new Date().toISOString().slice(0, 10),
    accountId: "",
    note: "",
  });
  const [savingSettlement, setSavingSettlement] = useState(false);
  const [quickSettlingId, setQuickSettlingId] = useState(null);

  // Right panel filters & ledger tab
  const [search, setSearch] = useState("");
  const [balanceFilter, setBalanceFilter] = useState("all");
  const [ledgerTab, setLedgerTab] = useState("bills"); // 'bills' | 'settlements'

  useEffect(() => {
    const modeParam = searchParams.get("mode");
    const dirParam = searchParams.get("dir");
    if (modeParam && ["udhar", "split", "contact"].includes(modeParam)) {
      setPanelMode(modeParam);
    }
    if (dirParam === "they_owe" || dirParam === "i_owe") {
      setUdharForm((p) => ({ ...p, direction: dirParam }));
    }
  }, [searchParams]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [splitsRes, catsRes, accRes, profRes] = await Promise.all([
        getSplitsOverview(),
        getCategories().catch(() => ({ data: { data: [] } })),
        getAccounts().catch(() => ({ data: { data: { accounts: [] } } })),
        getProfile().catch(() => ({ data: { data: {} } })),
      ]);

      const payload = splitsRes?.data?.data || {};
      const nextContacts = payload.contacts || [];
      setContacts(nextContacts);
      setBills(payload.bills || []);
      setSettlements(payload.settlements || []);
      setSummary(
        payload.summary || {
          total_contacts: 0,
          unsettled_count: 0,
          settled_count: 0,
          total_to_receive: 0,
          total_to_pay: 0,
          net_position: 0,
          total_bills_count: 0,
        }
      );
      setCategories(catsRes?.data?.data || []);
      setAccounts(accRes?.data?.data?.accounts || []);
      const profData = profRes?.data?.data || {};
      setUserProfile({
        name: profData.user?.name || "",
        upi_id: profData.preferences?.upi_id || "",
      });

      setKhataContact((curr) =>
        curr ? nextContacts.find((c) => c.id === curr.id) || null : null
      );
    } catch (err) {
      console.error("LOAD SPLITS ERROR:", err);
      toast.error(err?.response?.data?.message || "Failed to load splits & udhar");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const onGlobalUpdate = () => loadData();
    window.addEventListener("sf:data-updated", onGlobalUpdate);
    return () => window.removeEventListener("sf:data-updated", onGlobalUpdate);
  }, [loadData]);

  // Inline Quick Add Friend (without leaving Udhar or Split tab)
  const handleInlineAddFriend = async () => {
    const cleanName = inlineFriendName.trim();
    if (!cleanName) {
      toast.error("Friend name is required");
      return;
    }

    try {
      setSavingInlineFriend(true);
      const res = await createSplitContact({
        name: cleanName,
        phone: inlineFriendPhone.trim() || null,
      });
      const created = res?.data?.data;
      toast.success(`${cleanName} added!`);
      setInlineFriendName("");
      setInlineFriendPhone("");
      setInlineFriendOpen(false);
      await loadData();

      if (created?.id) {
        if (panelMode === "udhar") {
          setUdharForm((p) => ({ ...p, contactId: String(created.id) }));
        } else if (panelMode === "split") {
          setSplitForm((p) => ({
            ...p,
            participantIds: p.participantIds.includes(created.id)
              ? p.participantIds
              : [...p.participantIds, created.id],
          }));
        }
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add friend");
    } finally {
      setSavingInlineFriend(false);
    }
  };

  // Contact CRUD
  const resetContactForm = () => {
    setEditingContactId(null);
    setContactForm({ name: "", phone: "", email: "", note: "" });
  };

  const startEditContact = (contact) => {
    setEditingContactId(contact.id);
    setContactForm({
      name: contact.name || "",
      phone: contact.phone || "",
      email: contact.email || "",
      note: contact.note || "",
    });
    setPanelMode("contact");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSaveContact = async (e) => {
    e.preventDefault();
    if (!contactForm.name.trim()) {
      toast.error("Contact name is required");
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        name: contactForm.name.trim(),
        phone: contactForm.phone.trim() || null,
        email: contactForm.email.trim() || null,
        note: contactForm.note.trim() || null,
      };
      if (editingContactId) {
        await updateSplitContact(editingContactId, payload);
        toast.success("Contact updated!");
      } else {
        await createSplitContact(payload);
        toast.success("Friend / contact added!");
      }
      resetContactForm();
      await loadData();
    } catch (err) {
      console.error("SAVE CONTACT ERROR:", err);
      toast.error(err?.response?.data?.message || "Failed to save contact");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteContact = async (contact) => {
    if (
      !window.confirm(
        `Delete "${contact.name}" and all their split & settlement history?`
      )
    ) {
      return;
    }
    try {
      await deleteSplitContact(contact.id);
      if (editingContactId === contact.id) resetContactForm();
      if (khataContact?.id === contact.id) setKhataContact(null);
      toast.success("Contact removed");
      await loadData();
    } catch (err) {
      console.error("DELETE CONTACT ERROR:", err);
      toast.error("Failed to delete contact");
    }
  };

  // Split Bill Handlers
  const toggleParticipant = (cid) => {
    setSplitForm((prev) => {
      const exists = prev.participantIds.includes(cid);
      const nextIds = exists
        ? prev.participantIds.filter((id) => id !== cid)
        : [...prev.participantIds, cid];
      return { ...prev, participantIds: nextIds };
    });
  };

  const equalHeadcount =
    splitForm.participantIds.length + (splitForm.includeMe ? 1 : 0);
  const equalPerPerson =
    Number(splitForm.totalAmount) > 0 && equalHeadcount > 0
      ? Number(splitForm.totalAmount) / equalHeadcount
      : 0;

  const handleCreateSplitBill = async (e) => {
    e.preventDefault();
    const totalAmt = Number(splitForm.totalAmount);
    if (!splitForm.title.trim()) {
      toast.error("Bill title is required");
      return;
    }
    if (!totalAmt || totalAmt <= 0) {
      toast.error("Enter a valid positive amount");
      return;
    }
    if (splitForm.participantIds.length === 0) {
      toast.error("Select at least one friend to split with");
      return;
    }
    if (splitForm.paidBy === "contact" && !splitForm.paidByContactId) {
      toast.error("Select which friend paid the bill");
      return;
    }

    const customShares = splitForm.participantIds.map((cid) => ({
      contactId: cid,
      value: Number(splitForm.customValues[cid] || 0),
    }));

    try {
      setSubmitting(true);
      await createSplitBill({
        title: splitForm.title.trim(),
        totalAmount: totalAmt,
        paidBy: splitForm.paidBy,
        paidByContactId:
          splitForm.paidBy === "contact"
            ? Number(splitForm.paidByContactId)
            : null,
        splitType: splitForm.splitType,
        transactionDate: splitForm.transactionDate,
        includeMe: splitForm.includeMe,
        participantIds: splitForm.participantIds,
        customShares,
        myShare: Number(splitForm.myValue || 0),
        logMyShareToExpenses: splitForm.logMyShareToExpenses,
        categoryId: splitForm.categoryId ? Number(splitForm.categoryId) : null,
        accountId: splitForm.accountId ? Number(splitForm.accountId) : null,
        note: splitForm.note.trim() || null,
      });

      setSplitForm((p) => ({
        ...p,
        title: "",
        totalAmount: "",
        participantIds: [],
        customValues: {},
        myValue: "",
        note: "",
      }));
      toast.success("Bill split recorded!");
      await loadData();
    } catch (err) {
      console.error("CREATE SPLIT ERROR:", err);
      toast.error(err?.response?.data?.message || "Failed to record split");
    } finally {
      setSubmitting(false);
    }
  };

  // Direct Udhar (Lena-Dena) Handler
  const handleCreateUdhar = async (e) => {
    e.preventDefault();
    const amt = Number(udharForm.amount);
    if (!udharForm.contactId) {
      toast.error("Select or add a person first");
      return;
    }
    if (!amt || amt <= 0) {
      toast.error("Enter a valid positive amount");
      return;
    }

    const defaultTitle =
      udharForm.direction === "they_owe" ? "Udhar Given (Lena Hai)" : "Udhar Taken (Dena Hai)";

    try {
      setSubmitting(true);
      await createSplitBill({
        title: udharForm.title.trim() || defaultTitle,
        totalAmount: amt,
        splitType: "udhar",
        contactId: Number(udharForm.contactId),
        direction: udharForm.direction,
        transactionDate: udharForm.transactionDate,
        note: udharForm.note.trim() || null,
      });
      setUdharForm((p) => ({ ...p, amount: "", title: "", note: "" }));
      toast.success("Lena-Dena entry recorded!");
      await loadData();
    } catch (err) {
      console.error("CREATE UDHAR ERROR:", err);
      toast.error(err?.response?.data?.message || "Failed to record Udhar");
    } finally {
      setSubmitting(false);
    }
  };

  // 1-Tap Full Settle
  const handleQuickFullSettle = async (contact) => {
    const absAmount = Math.abs(Number(contact.net_balance || 0));
    if (absAmount <= 0) return;

    const direction = contact.net_balance > 0 ? "received" : "paid";
    try {
      setQuickSettlingId(contact.id);
      await createSplitSettlement({
        contactId: contact.id,
        direction,
        amount: absAmount,
        settlementDate: new Date().toISOString().slice(0, 10),
        note: "Full settlement",
      });
      toast.success(
        direction === "received"
          ? `Marked ${formatCurrency(absAmount)} received from ${contact.name}!`
          : `Marked ${formatCurrency(absAmount)} paid to ${contact.name}!`
      );
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Quick settle failed");
    } finally {
      setQuickSettlingId(null);
    }
  };

  // Partial / Custom Settlement Handlers
  const openSettlePanel = (contact) => {
    if (settleContactId === contact.id) {
      setSettleContactId(null);
      return;
    }
    setSettleContactId(contact.id);
    setSettleForm({
      direction: contact.net_balance >= 0 ? "received" : "paid",
      amount: contact.net_balance !== 0 ? String(Math.abs(contact.net_balance)) : "",
      settlementDate: new Date().toISOString().slice(0, 10),
      accountId: "",
      note: "",
    });
  };

  const handleSaveSettlement = async (e, contactId) => {
    e.preventDefault();
    const amt = Number(settleForm.amount);
    if (!amt || amt <= 0) {
      toast.error("Enter a valid settlement amount");
      return;
    }

    try {
      setSavingSettlement(true);
      await createSplitSettlement({
        contactId,
        direction: settleForm.direction,
        amount: amt,
        settlementDate: settleForm.settlementDate,
        ...(settleForm.accountId ? { accountId: Number(settleForm.accountId) } : {}),
        note: settleForm.note.trim() || null,
      });
      setSettleContactId(null);
      toast.success("Settlement recorded!");
      await loadData();
    } catch (err) {
      console.error("SETTLE ERROR:", err);
      toast.error(err?.response?.data?.message || "Settlement failed");
    } finally {
      setSavingSettlement(false);
    }
  };

  const handleDeleteBill = async (id) => {
    if (!window.confirm("Delete this split / Udhar entry?")) return;
    try {
      await deleteSplitBill(id);
      toast.success("Entry deleted");
      await loadData();
    } catch (err) {
      console.error("DELETE BILL ERROR:", err);
      toast.error("Delete failed");
    }
  };

  const handleDeleteSettlement = async (id) => {
    if (!window.confirm("Reverse and delete this settlement?")) return;
    try {
      await deleteSplitSettlement(id);
      toast.success("Settlement reversed");
      await loadData();
    } catch (err) {
      console.error("DELETE SETTLEMENT ERROR:", err);
      toast.error("Delete failed");
    }
  };

  const filteredContacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.phone || "").toLowerCase().includes(q) ||
        (c.note || "").toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (balanceFilter !== "all" && c.status !== balanceFilter) return false;
      return true;
    });
  }, [contacts, search, balanceFilter]);

  // Personal Khata entries for selected friend
  const khataEntries = useMemo(() => {
    if (!khataContact) return [];
    const cid = Number(khataContact.id);
    const items = [];

    bills.forEach((b) => {
      const share = (b.shares || []).find((s) => Number(s.contact_id) === cid);
      if (share) {
        items.push({
          id: `bill-${b.id}-${share.id}`,
          kind: "bill",
          rawId: b.id,
          date: b.transaction_date,
          title: b.title,
          note: b.note,
          splitType: b.split_type,
          direction: share.direction, // 'they_owe' | 'i_owe'
          amount: Number(share.amount || 0),
          totalBill: Number(b.total_amount || 0),
        });
      }
    });

    settlements.forEach((st) => {
      if (Number(st.contact_id) === cid) {
        items.push({
          id: `settle-${st.id}`,
          kind: "settlement",
          rawId: st.id,
          date: st.settlement_date,
          title:
            st.direction === "received"
              ? `${khataContact.name} paid you`
              : `You paid ${khataContact.name}`,
          note: st.note || st.account_name || "",
          direction: st.direction, // 'received' | 'paid'
          amount: Number(st.amount || 0),
        });
      }
    });

    return items.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  }, [khataContact, bills, settlements]);

  const inlineFriendBox = (
    <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/50 p-3 dark:border-indigo-900/50 dark:bg-indigo-950/20">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
          Quick Add Friend
        </span>
        <button
          type="button"
          onClick={() => setInlineFriendOpen(false)}
          className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
        >
          <X size={14} />
        </button>
      </div>
      <div className="space-y-2">
        <input
          type="text"
          value={inlineFriendName}
          onChange={(e) => setInlineFriendName(e.target.value)}
          placeholder="Friend name (e.g. Rahul)"
          className={`h-9 w-full text-xs ${controlClass}`}
        />
        <div className="flex gap-2">
          <input
            type="text"
            value={inlineFriendPhone}
            onChange={(e) => setInlineFriendPhone(e.target.value)}
            placeholder="Phone (optional)"
            className={`h-9 flex-1 text-xs ${controlClass}`}
          />
          <button
            type="button"
            disabled={savingInlineFriend}
            onClick={handleInlineAddFriend}
            className="inline-flex h-9 items-center gap-1 rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-indigo-600"
          >
            <Check size={13} />
            {savingInlineFriend ? "..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <AppShell>
      <div className="space-y-5">
        <PageHeader
          eyebrow="Lena-Dena & Group Splits"
          title="Lena-Dena & Split Expenses"
          description="Record money given or taken (Lena-Dena), split group bills, view person-wise Khata, and settle up in one tap."
        />

        {/* KPI CARDS */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="sf-card p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              To Receive (Lena Hai)
            </p>
            <h3 className="tabular-nums mt-2 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 sm:text-[26px]">
              {formatCurrency(summary.total_to_receive)}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Friends owe you
            </p>
          </div>

          <div className="sf-card p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              To Pay (Dena Hai)
            </p>
            <h3 className="tabular-nums mt-2 text-2xl font-extrabold text-rose-600 dark:text-rose-400 sm:text-[26px]">
              {formatCurrency(summary.total_to_pay)}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              You owe friends
            </p>
          </div>

          <div className="sf-card p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Net Position
            </p>
            <h3
              className={`tabular-nums mt-2 text-2xl font-extrabold sm:text-[26px] ${
                summary.net_position >= 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {summary.net_position >= 0 ? "+" : "-"}
              {formatCurrency(Math.abs(summary.net_position))}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Overall Lena-Dena balance
            </p>
          </div>

          <div className="sf-card p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Friends &amp; Entries
            </p>
            <h3 className="tabular-nums mt-2 text-2xl font-extrabold text-slate-900 dark:text-white sm:text-[26px]">
              {summary.total_contacts}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {summary.unsettled_count} unsettled • {summary.total_bills_count} entries
            </p>
          </div>
        </div>

        {/* MAIN GRID */}
        <div className="grid items-start gap-5 lg:grid-cols-[380px_minmax(0,1fr)] xl:grid-cols-[415px_minmax(0,1fr)]">
          {/* LEFT: 3-MODE FORM */}
          <div className="sf-card p-5 sm:p-6">
            {/* MODE TABS (LENA-DENA FIRST!) */}
            <div className="mb-5 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
              {[
                { id: "udhar", label: "Lena-Dena", icon: Handshake },
                { id: "split", label: "Split Bill", icon: Receipt },
                { id: "contact", label: editingContactId ? "Edit Friend" : "Friends", icon: UserPlus },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = panelMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setPanelMode(tab.id);
                      setInlineFriendOpen(false);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
                      active
                        ? "bg-white text-slate-900 shadow-sm dark:bg-indigo-600 dark:text-white"
                        : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    }`}
                  >
                    <Icon size={13} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* MODE 1: DIRECT LENA-DENA (UDHAR) */}
            {panelMode === "udhar" && (
              <form onSubmit={handleCreateUdhar} className="space-y-3.5">
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Transaction Type
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setUdharForm((p) => ({ ...p, direction: "they_owe" }))
                      }
                      className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border py-2.5 text-xs font-bold transition ${
                        udharForm.direction === "they_owe"
                          ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:border-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        <ArrowDownLeft size={14} />
                        Maine Diye
                      </span>
                      <span className="text-[10px] font-medium opacity-80">
                        Lena Hai (You receive)
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setUdharForm((p) => ({ ...p, direction: "i_owe" }))
                      }
                      className={`flex flex-col items-center justify-center gap-0.5 rounded-xl border py-2.5 text-xs font-bold transition ${
                        udharForm.direction === "i_owe"
                          ? "border-rose-500 bg-rose-50 text-rose-800 dark:border-rose-600 dark:bg-rose-950/40 dark:text-rose-300"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        <ArrowUpRight size={14} />
                        Maine Liye
                      </span>
                      <span className="text-[10px] font-medium opacity-80">
                        Dena Hai (You pay)
                      </span>
                    </button>
                  </div>
                </div>

                {/* FRIEND SELECTOR + INLINE QUICK ADD */}
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Person / Contact *
                    </label>
                    <button
                      type="button"
                      onClick={() => setInlineFriendOpen((p) => !p)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      <UserPlus size={12} />
                      {inlineFriendOpen ? "Close" : "+ New Friend"}
                    </button>
                  </div>

                  {inlineFriendOpen || contacts.length === 0 ? (
                    inlineFriendBox
                  ) : (
                    <select
                      value={udharForm.contactId}
                      onChange={(e) =>
                        setUdharForm((p) => ({ ...p, contactId: e.target.value }))
                      }
                      className={`${controlClass} w-full`}
                      required
                    >
                      <option value="">Select Friend...</option>
                      {contacts.map((c) => (
                        <option key={c.id} value={String(c.id)}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Amount (₹) *
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={udharForm.amount}
                      onChange={(e) =>
                        setUdharForm((p) => ({ ...p, amount: e.target.value }))
                      }
                      placeholder="500"
                      className={`${controlClass} w-full tabular-nums font-bold`}
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Date
                    </label>
                    <input
                      type="date"
                      value={udharForm.transactionDate}
                      onChange={(e) =>
                        setUdharForm((p) => ({
                          ...p,
                          transactionDate: e.target.value,
                        }))
                      }
                      className={`${controlClass} w-full`}
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Reason / Title <span className="font-normal lowercase text-slate-400">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={udharForm.title}
                    onChange={(e) =>
                      setUdharForm((p) => ({ ...p, title: e.target.value }))
                    }
                    placeholder="e.g. Lunch, Cab fare, Cash lent"
                    className={`${controlClass} w-full`}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Note <span className="font-normal lowercase text-slate-400">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={udharForm.note}
                    onChange={(e) =>
                      setUdharForm((p) => ({ ...p, note: e.target.value }))
                    }
                    placeholder="Return next week"
                    className={`${controlClass} w-full`}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  <Handshake size={16} />
                  <span>{submitting ? "Saving..." : "Save Lena-Dena Entry"}</span>
                </button>
              </form>
            )}

            {/* MODE 2: SPLIT BILL */}
            {panelMode === "split" && (
              <form onSubmit={handleCreateSplitBill} className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Bill Title *
                  </label>
                  <input
                    type="text"
                    value={splitForm.title}
                    onChange={(e) =>
                      setSplitForm((p) => ({ ...p, title: e.target.value }))
                    }
                    placeholder="e.g. Goa Trip Dinner, Flat WiFi"
                    className={`${controlClass} w-full`}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Total Bill (₹) *
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={splitForm.totalAmount}
                      onChange={(e) =>
                        setSplitForm((p) => ({
                          ...p,
                          totalAmount: e.target.value,
                        }))
                      }
                      placeholder="1200"
                      className={`${controlClass} w-full tabular-nums font-bold`}
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Date
                    </label>
                    <input
                      type="date"
                      value={splitForm.transactionDate}
                      onChange={(e) =>
                        setSplitForm((p) => ({
                          ...p,
                          transactionDate: e.target.value,
                        }))
                      }
                      className={`${controlClass} w-full`}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Paid By
                    </label>
                    <select
                      value={
                        splitForm.paidBy === "me"
                          ? "me"
                          : `contact:${splitForm.paidByContactId}`
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "me") {
                          setSplitForm((p) => ({
                            ...p,
                            paidBy: "me",
                            paidByContactId: "",
                          }));
                        } else {
                          setSplitForm((p) => ({
                            ...p,
                            paidBy: "contact",
                            paidByContactId: val.replace("contact:", ""),
                          }));
                        }
                      }}
                      className={`${controlClass} w-full`}
                    >
                      <option value="me">Me (You Paid)</option>
                      {contacts.map((c) => (
                        <option key={c.id} value={`contact:${c.id}`}>
                          {c.name} Paid
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Split Method
                    </label>
                    <select
                      value={splitForm.splitType}
                      onChange={(e) =>
                        setSplitForm((p) => ({ ...p, splitType: e.target.value }))
                      }
                      className={`${controlClass} w-full`}
                    >
                      <option value="equal">Equal Split</option>
                      <option value="exact">Exact Amounts (₹)</option>
                      <option value="percentage">Percentage (%)</option>
                    </select>
                  </div>
                </div>

                {/* PARTICIPANTS + INLINE ADD */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Split With
                    </label>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setInlineFriendOpen((p) => !p)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        <UserPlus size={11} />
                        + Add Friend
                      </button>
                      <label className="flex cursor-pointer items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={splitForm.includeMe}
                          onChange={(e) =>
                            setSplitForm((p) => ({
                              ...p,
                              includeMe: e.target.checked,
                            }))
                          }
                          className="h-3.5 w-3.5 accent-indigo-600"
                        />
                        Me
                      </label>
                    </div>
                  </div>

                  {(inlineFriendOpen || contacts.length === 0) && (
                    <div className="mb-2.5">{inlineFriendBox}</div>
                  )}

                  {contacts.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {contacts.map((c) => {
                        const selected = splitForm.participantIds.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => toggleParticipant(c.id)}
                            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                              selected
                                ? "bg-slate-900 text-white shadow-sm dark:bg-indigo-600"
                                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                            }`}
                          >
                            {c.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* EXACT / PERCENTAGE SHARE INPUTS */}
                {splitForm.splitType !== "equal" &&
                  (splitForm.participantIds.length > 0 || splitForm.includeMe) && (
                    <div className="sf-subcard space-y-2 p-3">
                      {splitForm.includeMe && (
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            My Share ({splitForm.splitType === "percentage" ? "%" : "₹"})
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={splitForm.myValue}
                            onChange={(e) =>
                              setSplitForm((p) => ({ ...p, myValue: e.target.value }))
                            }
                            className="h-8 w-28 rounded-lg border border-slate-200 bg-white px-2 text-right text-xs font-bold dark:border-slate-700 dark:bg-slate-900"
                            placeholder="0"
                          />
                        </div>
                      )}
                      {splitForm.participantIds.map((cid) => {
                        const c = contacts.find((item) => item.id === cid);
                        return (
                          <div
                            key={cid}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              {c?.name} ({splitForm.splitType === "percentage" ? "%" : "₹"})
                            </span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={splitForm.customValues[cid] || ""}
                              onChange={(e) =>
                                setSplitForm((p) => ({
                                  ...p,
                                  customValues: {
                                    ...p.customValues,
                                    [cid]: e.target.value,
                                  },
                                }))
                              }
                              className="h-8 w-28 rounded-lg border border-slate-200 bg-white px-2 text-right text-xs font-bold dark:border-slate-700 dark:bg-slate-900"
                              placeholder="0"
                            />
                          </div>
                        );
                      })}
                    </div>
                  )}

                {/* EQUAL PREVIEW */}
                {splitForm.splitType === "equal" && equalPerPerson > 0 && (
                  <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/70 px-3 py-2 text-xs font-semibold text-indigo-800 dark:border-indigo-900/40 dark:bg-indigo-950/25 dark:text-indigo-300">
                    Split across {equalHeadcount} people:{" "}
                    <strong className="tabular-nums">{formatCurrency(equalPerPerson)}</strong> per person
                  </div>
                )}

                {/* LOG MY SHARE TO EXPENSES */}
                <div className="sf-subcard space-y-2 p-3">
                  <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <span>Also log my share to Personal Expenses</span>
                    <input
                      type="checkbox"
                      checked={splitForm.logMyShareToExpenses}
                      onChange={(e) =>
                        setSplitForm((p) => ({
                          ...p,
                          logMyShareToExpenses: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-indigo-600"
                    />
                  </label>

                  {splitForm.logMyShareToExpenses && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <select
                        value={splitForm.categoryId}
                        onChange={(e) =>
                          setSplitForm((p) => ({ ...p, categoryId: e.target.value }))
                        }
                        className={`${controlClass} h-9 text-xs`}
                      >
                        <option value="">Category</option>
                        {categories.map((cat) => (
                          <option key={cat.id} value={String(cat.id)}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                      {accounts.length > 0 && (
                        <select
                          value={splitForm.accountId}
                          onChange={(e) =>
                            setSplitForm((p) => ({ ...p, accountId: e.target.value }))
                          }
                          className={`${controlClass} h-9 text-xs`}
                        >
                          <option value="">Wallet</option>
                          {accounts.map((acc) => (
                            <option key={acc.id} value={String(acc.id)}>
                              {acc.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  <Plus size={16} />
                  <span>{submitting ? "Saving..." : "Record Split Bill"}</span>
                </button>
              </form>
            )}

            {/* MODE 3: ADD / EDIT CONTACT */}
            {panelMode === "contact" && (
              <form onSubmit={handleSaveContact} className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {editingContactId ? "Update Contact" : "New Friend / Contact"}
                  </h3>
                  {editingContactId && (
                    <button
                      type="button"
                      onClick={resetContactForm}
                      className={secondaryButtonClass}
                    >
                      <X size={13} />
                      Cancel
                    </button>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Name *
                  </label>
                  <input
                    type="text"
                    value={contactForm.name}
                    onChange={(e) =>
                      setContactForm((p) => ({ ...p, name: e.target.value }))
                    }
                    placeholder="e.g. Rahul Sharma"
                    className={`${controlClass} w-full`}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Phone (Opt)
                    </label>
                    <input
                      type="text"
                      value={contactForm.phone}
                      onChange={(e) =>
                        setContactForm((p) => ({ ...p, phone: e.target.value }))
                      }
                      placeholder="9876543210"
                      className={`${controlClass} w-full`}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Email (Opt)
                    </label>
                    <input
                      type="email"
                      value={contactForm.email}
                      onChange={(e) =>
                        setContactForm((p) => ({ ...p, email: e.target.value }))
                      }
                      placeholder="rahul@mail.com"
                      className={`${controlClass} w-full`}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Note (Opt)
                  </label>
                  <input
                    type="text"
                    value={contactForm.note}
                    onChange={(e) =>
                      setContactForm((p) => ({ ...p, note: e.target.value }))
                    }
                    placeholder="e.g. Flatmate / College friend"
                    className={`${controlClass} w-full`}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  <UserPlus size={16} />
                  <span>
                    {submitting
                      ? "Saving..."
                      : editingContactId
                        ? "Update Contact"
                        : "Add Contact"}
                  </span>
                </button>
              </form>
            )}
          </div>

          {/* RIGHT: CONTACTS BALANCES & ACTIVITY LEDGER */}
          <div className="space-y-5">
            {loading ? (
              <PanelSkeleton rows={6} />
            ) : (
              <>
                {/* PEOPLE BALANCES */}
                <section className="sf-card p-5 sm:p-6">
                  <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                        People &amp; Balances ({filteredContacts.length})
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Open a friend&apos;s Khata or settle balances in one tap
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative min-w-[160px] flex-1 sm:flex-initial">
                        <Search
                          size={14}
                          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                        />
                        <input
                          type="text"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Search friend..."
                          className={`${controlClass} h-9 w-full pl-8 text-xs`}
                        />
                      </div>

                      <select
                        value={balanceFilter}
                        onChange={(e) => setBalanceFilter(e.target.value)}
                        className={`${controlClass} h-9 text-xs`}
                      >
                        <option value="all">All</option>
                        <option value="owed_to_me">Lena Hai</option>
                        <option value="i_owe">Dena Hai</option>
                        <option value="settled">Settled</option>
                      </select>
                    </div>
                  </div>

                  {filteredContacts.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500 dark:border-slate-800">
                      No contacts match this view. Add a friend on the left to start tracking Lena-Dena!
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {filteredContacts.map((contact) => {
                        const isSettling = settleContactId === contact.id;
                        const isPositive = contact.net_balance > 0;
                        const isNegative = contact.net_balance < 0;
                        const isQuickSettling = quickSettlingId === contact.id;

                        return (
                          <div
                            key={contact.id}
                            className="sf-subcard p-4 transition-colors hover:border-slate-300 dark:hover:border-slate-700"
                          >
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                              <div className="flex min-w-0 items-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => setKhataContact(contact)}
                                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-sm font-extrabold text-indigo-700 transition hover:bg-indigo-100 dark:bg-indigo-500/20 dark:text-indigo-300"
                                  title="Open personal Khata"
                                >
                                  {contact.name.charAt(0).toUpperCase()}
                                </button>
                                <div className="min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => setKhataContact(contact)}
                                    className="truncate text-left text-sm font-bold text-slate-900 hover:text-indigo-700 hover:underline dark:text-white dark:hover:text-indigo-300"
                                  >
                                    {contact.name}
                                  </button>
                                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                                    {contact.phone && (
                                      <span className="inline-flex items-center gap-1">
                                        <Phone size={10} />
                                        {contact.phone}
                                      </span>
                                    )}
                                    {contact.note && <span>• {contact.note}</span>}
                                  </div>
                                  {(contact.they_owe_total > 0 || contact.i_owe_total > 0) && (
                                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                                      <span className="tabular-nums rounded-md bg-emerald-50 px-1.5 py-0.5 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                                        Lena: {formatCurrency(contact.they_owe_total)}
                                      </span>
                                      <span className="tabular-nums rounded-md bg-rose-50 px-1.5 py-0.5 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                                        Dena: {formatCurrency(contact.i_owe_total)}
                                      </span>
                                      {(contact.received_total > 0 || contact.paid_total > 0) && (
                                        <span className="tabular-nums rounded-md bg-slate-200/70 px-1.5 py-0.5 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                          Settled: {formatCurrency(contact.received_total + contact.paid_total)}
                                        </span>
                                      )}
                                      {contact.last_reminded_at && (
                                        <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300">
                                          Reminded {formatDate(contact.last_reminded_at)}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                                <div className="text-left sm:text-right">
                                  {isPositive ? (
                                    <>
                                      <p className="tabular-nums text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                                        +{formatCurrency(contact.net_balance)}
                                      </p>
                                      <p className="text-[10px] font-bold uppercase text-emerald-600">
                                        Lena Hai
                                      </p>
                                    </>
                                  ) : isNegative ? (
                                    <>
                                      <p className="tabular-nums text-sm font-extrabold text-rose-600 dark:text-rose-400">
                                        -{formatCurrency(Math.abs(contact.net_balance))}
                                      </p>
                                      <p className="text-[10px] font-bold uppercase text-rose-600">
                                        Dena Hai
                                      </p>
                                    </>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/70 px-2.5 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                      <CheckCircle2 size={11} />
                                      Settled
                                    </span>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setKhataContact(contact)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                                    title="View full Khata history"
                                  >
                                    <BookOpen size={12} />
                                    Khata
                                  </button>

                                  {isPositive && (
                                    <button
                                      type="button"
                                      onClick={() => setRemindContact(contact)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                                      title="Send WhatsApp & UPI reminder"
                                    >
                                      <MessageCircle size={12} />
                                      Remind
                                    </button>
                                  )}

                                  {contact.net_balance !== 0 && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isQuickSettling}
                                        onClick={() => handleQuickFullSettle(contact)}
                                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                                        title="Settle entire pending balance in one tap"
                                      >
                                        <Check size={12} />
                                        {isQuickSettling
                                          ? "..."
                                          : isPositive
                                            ? "Got Full"
                                            : "Paid Full"}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openSettlePanel(contact)}
                                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                                      >
                                        Partial
                                      </button>
                                    </>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => startEditContact(contact)}
                                    className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                                    title="Edit contact"
                                  >
                                    <Pencil size={13} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteContact(contact)}
                                    className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-400"
                                    title="Delete contact"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>
                              </div>
                            </div>

                            {/* INLINE PARTIAL SETTLEMENT PANEL */}
                            {isSettling && (
                              <form
                                onSubmit={(e) => handleSaveSettlement(e, contact.id)}
                                className="mt-3 grid gap-2.5 rounded-xl border border-indigo-200/70 bg-indigo-50/40 p-3 sm:grid-cols-2 lg:grid-cols-5 dark:border-indigo-900/40 dark:bg-indigo-950/20"
                              >
                                <select
                                  value={settleForm.direction}
                                  onChange={(e) =>
                                    setSettleForm((p) => ({
                                      ...p,
                                      direction: e.target.value,
                                    }))
                                  }
                                  className={`${controlClass} h-9 text-xs`}
                                >
                                  <option value="received">They Paid Me</option>
                                  <option value="paid">I Paid Them</option>
                                </select>
                                <input
                                  type="number"
                                  min="1"
                                  step="0.01"
                                  value={settleForm.amount}
                                  onChange={(e) =>
                                    setSettleForm((p) => ({
                                      ...p,
                                      amount: e.target.value,
                                    }))
                                  }
                                  placeholder="Amount"
                                  className={`${controlClass} h-9 text-xs tabular-nums`}
                                  required
                                />
                                <input
                                  type="date"
                                  value={settleForm.settlementDate}
                                  onChange={(e) =>
                                    setSettleForm((p) => ({
                                      ...p,
                                      settlementDate: e.target.value,
                                    }))
                                  }
                                  className={`${controlClass} h-9 text-xs`}
                                  required
                                />
                                {accounts.length > 0 ? (
                                  <select
                                    value={settleForm.accountId}
                                    onChange={(e) =>
                                      setSettleForm((p) => ({
                                        ...p,
                                        accountId: e.target.value,
                                      }))
                                    }
                                    className={`${controlClass} h-9 text-xs`}
                                  >
                                    <option value="">Mode (Opt)</option>
                                    {accounts.map((a) => (
                                      <option key={a.id} value={String(a.id)}>
                                        {a.name}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <input
                                    type="text"
                                    placeholder="Note (UPI/Cash)"
                                    value={settleForm.note}
                                    onChange={(e) =>
                                      setSettleForm((p) => ({
                                        ...p,
                                        note: e.target.value,
                                      }))
                                    }
                                    className={`${controlClass} h-9 text-xs`}
                                  />
                                )}
                                <div className="flex gap-1.5">
                                  <button
                                    type="submit"
                                    disabled={savingSettlement}
                                    className="flex-1 rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600"
                                  >
                                    {savingSettlement ? "Saving..." : "Record"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSettleContactId(null)}
                                    className="rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                  >
                                    <X size={13} />
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* ACTIVITY LEDGER */}
                <section className="sf-card p-5 sm:p-6">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      Split &amp; Settlement Ledger
                    </h2>

                    <div className="flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
                      <button
                        type="button"
                        onClick={() => setLedgerTab("bills")}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                          ledgerTab === "bills"
                            ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white"
                            : "text-slate-500"
                        }`}
                      >
                        Bills &amp; Udhar ({bills.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setLedgerTab("settlements")}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                          ledgerTab === "settlements"
                            ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white"
                            : "text-slate-500"
                        }`}
                      >
                        Settlements ({settlements.length})
                      </button>
                    </div>
                  </div>

                  {ledgerTab === "bills" ? (
                    bills.length === 0 ? (
                      <p className="py-8 text-center text-xs text-slate-500">
                        No split bills or Udhar entries yet.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {bills.map((bill) => (
                          <div
                            key={bill.id}
                            className="sf-subcard p-4 text-xs"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                                    {bill.title}
                                  </h4>
                                  <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                                    {bill.split_type}
                                  </span>
                                  <span className="text-slate-400">
                                    {formatDate(bill.transaction_date)}
                                  </span>
                                </div>
                                <p className="mt-1 text-slate-500">
                                  Paid by:{" "}
                                  <strong>
                                    {bill.paid_by === "me"
                                      ? "Me"
                                      : bill.paid_by_contact_name || "Friend"}
                                  </strong>
                                  {bill.note ? ` • ${bill.note}` : ""}
                                </p>

                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {(bill.shares || []).map((s) => (
                                    <span
                                      key={s.id}
                                      className={`tabular-nums inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                                        s.direction === "they_owe"
                                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                                          : "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                                      }`}
                                    >
                                      {s.direction === "they_owe" ? (
                                        <ArrowDownLeft size={11} />
                                      ) : (
                                        <ArrowUpRight size={11} />
                                      )}
                                      {s.contact_name}{" "}
                                      {s.direction === "they_owe" ? "owes" : "owed"}{" "}
                                      {formatCurrency(s.amount)}
                                    </span>
                                  ))}
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-2">
                                <span className="tabular-nums text-sm font-extrabold text-slate-900 dark:text-white">
                                  {formatCurrency(bill.total_amount)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteBill(bill.id)}
                                  className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  ) : settlements.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-500">
                      No settlements recorded yet.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {settlements.map((st) => (
                        <div
                          key={st.id}
                          className="sf-subcard flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                        >
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white">
                              {st.direction === "received"
                                ? `${st.contact_name} paid you`
                                : `You paid ${st.contact_name}`}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {formatDate(st.settlement_date)}
                              {st.account_name ? ` • ${st.account_name}` : ""}
                              {st.note ? ` • ${st.note}` : ""}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`tabular-nums text-sm font-extrabold ${
                                st.direction === "received"
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-indigo-600 dark:text-indigo-400"
                              }`}
                            >
                              {formatCurrency(st.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteSettlement(st.id)}
                              className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        </div>
      </div>

      {/* PERSONAL KHATA MODAL */}
      {khataContact && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-sm"
            onClick={() => setKhataContact(null)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${khataContact.name} Khata`}
            className="relative z-10 flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0f1623]"
          >
            <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-sm font-extrabold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                  {khataContact.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {khataContact.name} — Khata
                  </h3>
                  <p className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                    {khataContact.net_balance > 0
                      ? `Lena Hai: +${formatCurrency(khataContact.net_balance)}`
                      : khataContact.net_balance < 0
                        ? `Dena Hai: -${formatCurrency(Math.abs(khataContact.net_balance))}`
                        : "All Settled"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setKhataContact(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
              {khataEntries.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">
                  No Lena-Dena history with {khataContact.name} yet.
                </p>
              ) : (
                khataEntries.map((item) => (
                  <div
                    key={item.id}
                    className="sf-subcard flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-900 dark:text-white">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {formatDate(item.date)}
                        {item.note ? ` • ${item.note}` : ""}
                      </p>
                    </div>
                    <span
                      className={`tabular-nums shrink-0 font-extrabold ${
                        item.kind === "bill"
                          ? item.direction === "they_owe"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                          : "text-indigo-600 dark:text-indigo-400"
                      }`}
                    >
                      {item.kind === "bill"
                        ? item.direction === "they_owe"
                          ? `+${formatCurrency(item.amount)}`
                          : `-${formatCurrency(item.amount)}`
                        : `Settled ${formatCurrency(item.amount)}`}
                    </span>
                  </div>
                ))
              )}
            </div>

            {khataContact.net_balance !== 0 && (
              <div className="flex items-center justify-end gap-2 border-t border-slate-200/80 px-5 py-3.5 dark:border-slate-800">
                {khataContact.net_balance > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = khataContact;
                      setKhataContact(null);
                      setRemindContact(target);
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                  >
                    <MessageCircle size={14} />
                    Remind on WhatsApp
                  </button>
                )}
                <button
                  type="button"
                  disabled={quickSettlingId === khataContact.id}
                  onClick={() => handleQuickFullSettle(khataContact)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                >
                  <Check size={14} />
                  {khataContact.net_balance > 0
                    ? `Mark Got ${formatCurrency(khataContact.net_balance)}`
                    : `Mark Paid ${formatCurrency(Math.abs(khataContact.net_balance))}`}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {remindContact && (
        <SplitReminderModal
          contact={remindContact}
          bills={bills}
          userProfile={userProfile}
          onClose={() => setRemindContact(null)}
          onUpiSaved={(newUpi) =>
            setUserProfile((prev) => ({ ...prev, upi_id: newUpi }))
          }
          onReminded={(contactId, ts) =>
            setContacts((prev) =>
              prev.map((c) =>
                c.id === contactId
                  ? { ...c, last_reminded_at: ts || new Date().toISOString() }
                  : c
              )
            )
          }
        />
      )}
    </AppShell>
  );
}
