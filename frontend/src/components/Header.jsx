import { ShieldCheck, ScrollText, Lock, RefreshCw } from 'lucide-react';

export default function Header({ auditCount, chainValid, onOpenAudit, onRefresh, loading }) {
  return (
    <header className="bg-navy-900 text-white border-b border-navy-800 shadow-sm shrink-0">
      <div className="px-5 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-9 h-9 rounded-lg bg-accent-500 flex items-center justify-center shadow-inner">
            <ShieldCheck className="w-5 h-5 text-white" strokeWidth={2.2} />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg font-semibold tracking-tight leading-none">
                VeriCase <span className="text-accent-500">AI</span>
              </h1>
              <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-navy-800 text-slate-300 border border-navy-700">
                Novartis NEST 3.0 · PS-01
              </span>
              <span className="hidden md:inline-flex text-[10px] font-medium px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/30">
                Synthetic Demo Data
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              Team Apex Squad · Citation-Verified ICSR Discrepancy Workbench
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden lg:flex items-center gap-1.5 text-xs text-slate-300 bg-navy-800/80 border border-navy-700 px-3 py-1.5 rounded-md">
            <Lock className="w-3.5 h-3.5 text-emerald-400" />
            <span>Read-only source · Zero write-back</span>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200 hover:text-white bg-navy-800 hover:bg-navy-700 border border-navy-700 px-3 py-2 rounded-md transition disabled:opacity-50"
            title="Reload cases and audit log"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            onClick={onOpenAudit}
            className="inline-flex items-center gap-2 text-xs font-semibold bg-white text-navy-900 hover:bg-slate-100 px-3.5 py-2 rounded-md shadow-sm transition"
          >
            <ScrollText className="w-4 h-4 text-accent-500" />
            <span>Audit Log</span>
            <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold bg-navy-900 text-white">
              {auditCount}
            </span>
            {chainValid && (
              <span
                className="w-2 h-2 rounded-full bg-emerald-500"
                title="SHA-256 hash chain verified"
              />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
