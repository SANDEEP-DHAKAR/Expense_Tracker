export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <section className="sf-admin-card relative overflow-hidden p-5 sm:p-6">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-slate-800 via-indigo-600 to-sky-500 opacity-90 dark:from-indigo-500 dark:via-indigo-400 dark:to-sky-400" />
      <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-72 rounded-full bg-gradient-to-bl from-indigo-500/[0.08] via-sky-500/[0.03] to-transparent blur-2xl dark:from-indigo-500/[0.14]" />

      <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          {eyebrow ? (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-indigo-50/85 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-700 shadow-sm dark:border-indigo-500/30 dark:bg-indigo-950/60 dark:text-indigo-300">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 dark:bg-indigo-400" />
              {eyebrow}
            </div>
          ) : null}

          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {title}
          </h1>

          {description ? (
            <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-slate-500 dark:text-slate-400 sm:text-sm">
              {description}
            </p>
          ) : null}
        </div>

        {actions ? (
          <div className="flex w-full flex-wrap items-center gap-2.5 lg:w-auto lg:justify-end">
            {actions}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export const controlClass =
  "min-w-0 appearance-none rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 outline-none transition-all duration-200 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900/90 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-indigo-500 dark:focus:bg-slate-900";

export const primaryButtonClass =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-slate-900 to-indigo-900 px-4 text-xs sm:text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:from-slate-800 hover:to-indigo-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 dark:from-indigo-600 dark:to-indigo-500 dark:hover:from-indigo-500 dark:hover:to-indigo-400";

export const secondaryButtonClass =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-slate-200/90 bg-white px-4 text-xs sm:text-sm font-semibold text-slate-700 shadow-sm transition-all duration-200 hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-300";
