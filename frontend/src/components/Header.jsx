import { useRef, useEffect } from 'react';
import { Activity, RefreshCw, ScrollText, Search, ShieldCheck, Upload, X } from 'lucide-react';

export default function Header({
  auditCount,
  chainValid,
  onOpenAudit,
  onOpenUpload,
  onToggleTelemetry,
  telemetryOpen,
  onRefresh,
  loading,
  searchQuery,
  onSearchChange,
  onJumpToFirstMatch,
}) {
  const inputRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <header className="h-14 bg-[#111114]/90 backdrop-blur-md border-b border-white/10 shrink-0 px-4 lg:px-5 flex items-center justify-between gap-4 z-30">
      {/* Left: Brand mark */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-glow-orange">
          <ShieldCheck className="w-4 h-4 text-white" strokeWidth={2.4} />
        </div>
        <div className="leading-tight">
          <div className="flex items-center gap-2">
            <span className="text-[14px] font-semibold tracking-tight text-[#FAFAFA]">
              VeriCase <span className="text-[#F97316]">AI</span>
            </span>
            <span className="hidden xl:inline-flex text-[10px] font-medium px-1.5 py-0.5 rounded bg-white/[0.06] text-[#A1A1AA] border border-white/10">
              NEST 3.0 · PS-01
            </span>
          </div>
          <p className="hidden sm:block text-[10px] text-[#71717A] tracking-wide uppercase">
            Apex Squad · Clinical Command Center
          </p>
        </div>
      </div>

      {/* Center: Live case search / quick-switcher pill */}
      <div className="hidden md:flex flex-1 max-w-md mx-2">
        <div className="relative w-full group">
          <Search className="w-3.5 h-3.5 text-[#71717A] group-focus-within:text-[#F97316] transition-colors absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                onJumpToFirstMatch?.();
              } else if (e.key === 'Escape') {
                onSearchChange('');
                inputRef.current?.blur();
              }
            }}
            placeholder="Search cases, drugs, or events…"
            className="w-full h-9 pl-9 pr-16 rounded-full bg-[#18181B] border border-white/10 text-[12.5px] text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none focus:border-[#F97316]/70 focus:ring-2 focus:ring-[#F97316]/20 transition"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#71717A] hover:text-[#FAFAFA] rounded-full transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono text-[#71717A] bg-white/[0.05] border border-white/10 rounded px-1.5 py-0.5 pointer-events-none">
              ⌘K
            </kbd>
          )}
        </div>
      </div>

      {/* Right: Status & Audit Log */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden lg:flex items-center gap-1.5 text-[11px] text-[#A1A1AA] px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/10">
          <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
          <span>Read-only</span>
        </div>

        <button
          type="button"
          onClick={onOpenUpload}
          className="h-9 px-3 inline-flex items-center gap-1.5 rounded-lg text-[12px] font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] shadow-glow-orange transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/60"
          title="Upload .txt or .pdf follow-up document"
        >
          <Upload className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Upload Doc</span>
        </button>

        <button
          type="button"
          onClick={onToggleTelemetry}
          className={`h-9 px-3 inline-flex items-center gap-1.5 rounded-lg text-[12px] font-medium border transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/50 ${
            telemetryOpen
              ? 'bg-orange-500/15 text-[#F97316] border-orange-500/40'
              : 'text-[#FAFAFA] bg-[#18181B] hover:bg-[#222227] border-white/10 hover:border-white/20'
          }`}
          title="Toggle pipeline telemetry charts"
        >
          <Activity className="w-3.5 h-3.5 text-[#F97316]" />
          <span className="hidden sm:inline">Telemetry</span>
        </button>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          title="Refresh cases & audit log"
          className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-[#A1A1AA] hover:text-[#FAFAFA] bg-[#18181B] hover:bg-[#222227] border border-white/10 transition disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>

        <button
          type="button"
          onClick={onOpenAudit}
          className="h-9 px-3 inline-flex items-center gap-2 rounded-lg text-[12px] font-medium text-[#FAFAFA] bg-[#18181B] hover:bg-[#222227] border border-white/10 hover:border-white/20 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/50"
        >
          <ScrollText className="w-3.5 h-3.5 text-[#F97316]" />
          <span>Audit Log</span>
          <span className="font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded bg-white/[0.08] text-[#FAFAFA]">
            {auditCount}
          </span>
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              chainValid ? 'bg-[#10B981]' : 'bg-[#F43F5E]'
            }`}
            title={chainValid ? 'SHA-256 hash chain valid' : 'Hash chain warning'}
          />
        </button>
      </div>
    </header>
  );
}
