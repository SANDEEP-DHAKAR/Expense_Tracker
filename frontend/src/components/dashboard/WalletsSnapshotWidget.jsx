import { Link } from "react-router-dom";
import { ArrowRight, CreditCard, Wallet, WalletCards } from "lucide-react";
import { useDashboard } from "../../context/DashboardContextValue";
import { formatCurrency } from "../../utils/format";

export default function WalletsSnapshotWidget() {
  const { summary } = useDashboard();
  const accountsData = summary?.accounts || {};
  const accounts = accountsData.items || [];
  const accSummary = accountsData.summary || {};

  return (
    <section className="relative overflow-hidden rounded-[28px] border border-white/60 bg-white/80 p-5 shadow-[0_20px_60px_-20px_rgba(6,182,212,0.25)] backdrop-blur-2xl dark:border-slate-800/70 dark:bg-slate-900/85">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/30">
            <WalletCards size={18} />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Wallets &amp; Accounts
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {accounts.length > 0
                ? `Liquid: ${formatCurrency(accSummary.total_liquid_balance)}`
                : "Track Cash, UPI, Bank & Cards"}
            </p>
          </div>
        </div>

        {Number(accSummary.total_credit_due || 0) > 0 && (
          <span className="rounded-full bg-rose-100 px-2.5 py-1 text-[11px] font-bold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
            Due: {formatCurrency(accSummary.total_credit_due)}
          </span>
        )}
      </div>

      {accounts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-cyan-200/70 bg-cyan-50/30 p-4 text-center dark:border-cyan-900/30 dark:bg-cyan-950/10">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
            No wallets configured yet. Set up UPI, Cash, or Credit Card to track live balances.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {accounts.slice(0, 4).map((acc) => {
            const isCard = acc.type === "credit_card";
            return (
              <div
                key={acc.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white/75 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/50"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-300">
                    {isCard ? <CreditCard size={14} /> : <Wallet size={14} />}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {acc.name}
                    </p>
                    <p className="text-[11px] font-medium uppercase text-slate-400">
                      {acc.type.replace("_", " ")}
                    </p>
                  </div>
                </div>

                <span
                  className={`shrink-0 text-sm font-bold ${
                    isCard && acc.outstanding_due > 0
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-slate-900 dark:text-white"
                  }`}
                >
                  {isCard
                    ? formatCurrency(acc.outstanding_due)
                    : formatCurrency(acc.current_balance)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      <Link
        to="/accounts"
        className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 py-2.5 text-xs font-bold text-white shadow-md shadow-cyan-500/20 transition hover:scale-[1.01]"
      >
        <span>Manage Wallets &amp; Transfers</span>
        <ArrowRight size={14} />
      </Link>
    </section>
  );
}
