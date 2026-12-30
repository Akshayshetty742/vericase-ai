import { AnimatePresence, motion } from 'framer-motion';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import { ShieldCheck, Activity, AlertTriangle } from 'lucide-react';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg bg-[#09090B]/95 border border-white/15 px-2.5 py-1.5 text-[11px] text-[#FAFAFA] shadow-xl">
      <div className="font-mono text-[#A1A1AA]">{label || payload[0].name}</div>
      <div className="font-semibold tabular-nums mt-0.5">
        {payload[0].value}
        {payload[0].unit || ''}
      </div>
    </div>
  );
}

export default function TelemetryStrip({ open, cases, activeCase, auditData, metrics }) {
  // Rule check breakdown S1–S10 + Clean controls (prefer live /api/metrics)
  const ruleCounts = { S1: 0, S2: 0, S3: 0, S4: 0, S5: 0, S6: 0, S7: 0, S8: 0, S9: 0, S10: 0 };
  let cleanControls = 0;
  let totalVerified = 0;
  let totalDropped = 0;

  if (metrics && metrics.counts_by_rule) {
    Object.keys(ruleCounts).forEach((rid) => {
      ruleCounts[rid] = metrics.counts_by_rule[rid] || 0;
    });
    cleanControls = metrics.clean_cases || 0;
    totalVerified = metrics.total_verified_findings || 0;
    totalDropped = metrics.total_dropped_findings || 0;
  } else {
    cases.forEach((c) => {
      if (!c.analyzed) return;
      if (c.finding_count === 0) cleanControls += 1;
      c.findings?.forEach((f) => {
        if (ruleCounts[f.rule_id] !== undefined) {
          ruleCounts[f.rule_id] += 1;
        }
      });
      if (c.verification) {
        totalVerified += c.verification.verified_count;
        totalDropped += c.verification.dropped_count;
      }
    });
  }

  const ruleChartData = [
    { name: 'S1', value: ruleCounts.S1, color: '#F43F5E' },
    { name: 'S2', value: ruleCounts.S2, color: '#F59E0B' },
    { name: 'S3', value: ruleCounts.S3, color: '#F97316' },
    { name: 'S4', value: ruleCounts.S4, color: '#F43F5E' },
    { name: 'S5', value: ruleCounts.S5, color: '#F97316' },
    { name: 'S6', value: ruleCounts.S6, color: '#F43F5E' },
    { name: 'S7', value: ruleCounts.S7, color: '#F59E0B' },
    { name: 'S8', value: ruleCounts.S8, color: '#F43F5E' },
    { name: 'S9', value: ruleCounts.S9, color: '#F43F5E' },
    { name: 'S10', value: ruleCounts.S10, color: '#F59E0B' },
    { name: 'OK', value: cleanControls, color: '#10B981' },
  ];

  const verificationRate = metrics?.verbatim_verification_rate ?? 100;

  const ocrChartData = (activeCase?.passages || []).map((p) => ({
    name: p.passage_id.split('-').pop(),
    value: Math.round(p.ocr_confidence * 100),
    color: p.ocr_confidence < 0.8 ? '#F59E0B' : '#10B981',
    unit: '%',
  }));

  const integrityData =
    totalVerified + totalDropped > 0
      ? [
          { name: 'Verified', value: totalVerified, color: '#10B981' },
          { name: 'Dropped', value: Math.max(totalDropped, 0), color: '#F43F5E' },
        ]
      : [{ name: 'Standby', value: 1, color: '#3F3F46' }];

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.section
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="overflow-hidden border-b border-white/10 bg-[#0D0D10] shrink-0"
        >
          <div className="px-3.5 sm:px-5 py-3.5 grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* 1. Rule check breakdown */}
            <div className="rounded-xl bg-[#111114] border border-white/10 p-3.5 min-w-0">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#A1A1AA] inline-flex items-center gap-1.5">
                  <Activity className="w-3 h-3 text-[#F97316]" />
                  Rule Hits vs. Clean Controls
                </span>
                <span className="font-mono text-[10px] text-[#71717A] tabular-nums">
                  {totalVerified} total
                </span>
              </div>
              <div className="h-[112px] sm:h-[96px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ruleChartData} margin={{ top: 4, right: 2, left: -26, bottom: 0 }}>
                    <XAxis
                      dataKey="name"
                      tick={{ fill: '#A1A1AA', fontSize: 9 }}
                      axisLine={false}
                      tickLine={false}
                      interval={0}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: '#71717A', fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={26}>
                      {ruleChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} fillOpacity={0.85} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 2. Active case passage OCR confidence */}
            <div className="rounded-xl bg-[#111114] border border-white/10 p-3.5 min-w-0">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  OCR Confidence · {activeCase?.case_id || '—'}
                </span>
                <span className="font-mono text-[10px] text-[#71717A] tabular-nums">
                  Threshold 80%
                </span>
              </div>
              <div className="h-[112px] sm:h-[96px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ocrChartData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                    <XAxis
                      dataKey="name"
                      tick={{ fill: '#A1A1AA', fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: '#71717A', fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={32}>
                      {ocrChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} fillOpacity={0.9} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 3. Real-time Audit Chain Integrity */}
            <div className="rounded-xl bg-[#111114] border border-white/10 p-3.5 flex items-center gap-4 min-w-0">
              <div className="w-[88px] h-[88px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={integrityData}
                      dataKey="value"
                      innerRadius={28}
                      outerRadius={39}
                      stroke="none"
                      paddingAngle={2}
                    >
                      {integrityData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="min-w-0 space-y-1.5">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[#A1A1AA]">
                  Audit Chain Integrity
                </div>

                <div
                  className={`inline-flex items-center gap-1.5 text-[11.5px] font-semibold ${
                    auditData?.chain_valid ? 'text-[#10B981]' : 'text-[#F43F5E]'
                  }`}
                >
                  {auditData?.chain_valid ? (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  )}
                  {auditData?.chain_valid ? 'SHA-256 Verified' : 'Chain Warning'}
                </div>

                <div className="text-[11px] text-[#71717A] font-mono tabular-nums space-y-0.5">
                  <div>{verificationRate}% verbatim citation rate</div>
                  <div>{auditData?.total_entries || 0} immutable log entries</div>
                  <div>
                    {totalVerified} grounded · {totalDropped} dropped
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
