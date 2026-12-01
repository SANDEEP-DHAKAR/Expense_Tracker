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
    <section className="sf-card flex h-full flex-col justify-between p-5">
      <div>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
              <WalletCards size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Wallets &amp; Accounts
              </h2>
              <p className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                {accounts.length > 0
                  ? `Liquid: ${formatCurrency(accSummary.total_liquid_balance)}`
                  : "Track Cash, UPI, Bank & Cards"}
              </p>
            </div>
          </div>

          {Number(accSummary.total_credit_due || 0) > 0 && (
            <span className="tabular-nums rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
              Due: {formatCurrency(accSummary.total_credit_due)}
            </span>
          )}
        </div>

        {accounts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center dark:border-slate-800 dark:bg-slate-900/40">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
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
                  className="sf-subcard flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                      {isCard ? <CreditCard size={14} /> : <Wallet size={14} />}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {acc.name}
                      </p>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {acc.type.replace("_", " ")}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`tabular-nums shrink-0 text-sm font-bold ${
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
      </div>

      <Link
        to="/accounts"
        className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
      >
        <span>Manage Wallets &amp; Transfers</span>
        <ArrowRight size={13} />
      </Link>
    </section>
  );
}
