import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  EyeOff,
  FileWarning,
  GitCompare,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import VerificationCore3D from '../components/VerificationCore3D';
import TiltCard from '../components/TiltCard';
import { useAuth } from '../auth';

const HERO_DEMO_CASE = {
  case_id: 'HERO-ORB',
  analyzed: true,
  highest_severity: 'HIGH',
  finding_count: 1,
  passages: [
    { passage_id: 'P01' },
    { passage_id: 'P02' },
    { passage_id: 'P03' },
    { passage_id: 'P04' },
  ],
  findings: [
    {
      finding_id: 'HERO-F1',
      evidence: { passage_id: 'P03' },
    },
  ],
};

const BLIND_SPOTS = [
  {
    icon: EyeOff,
    title: 'Cross-Document Blindness',
    body: 'Single-form schema checks validate fields in isolation — missing a 5 mg vs. 50 mg conflict buried on page 2 of a scanned GP follow-up letter.',
  },
  {
    icon: FileWarning,
    title: 'Paraphrase & OCR Drift',
    body: 'Ungrounded LLM summaries invent citations or silently trust 62% OCR scans without flagging character-level uncertainty to the human reviewer.',
  },
  {
    icon: GitCompare,
    title: 'Partial Follow-Up Updates',
    body: 'When v2 corrections arrive, structured dose updates happen while narratives, listedness versions, and 3 of 4 new facts remain stale.',
  },
];

const SCENARIOS = [
  { id: 'S1', name: 'Strength / Unit Conflict', sev: 'HIGH', desc: '10× dose mismatch across intake & follow-up with OCR confidence gating.' },
  { id: 'S2', name: 'Uncoded Symptom Term', sev: 'MEDIUM', desc: 'Narrative mentions pruritus/itching while only Rash is coded.' },
  { id: 'S3', name: 'Seriousness / Outcome Tension', sev: 'MEDIUM', desc: 'Hospitalisation paired with Recovered outcome without duration check.' },
  { id: 'S4', name: 'Onset Date / TTO Conflict', sev: 'HIGH', desc: '12 May vs. 21 May shifting time-to-onset from 2 to 11 days.' },
  { id: 'S5', name: 'Frequency / Daily-Dose Mismatch', sev: 'HIGH', desc: 'Structured once daily vs. pharmacy dispensing twice daily (2× exposure).' },
  { id: 'S6', name: 'Correction Not Carried Through', sev: 'HIGH', desc: 'v2 dose correction applied in structured field but narrative stays v1.' },
  { id: 'S7', name: 'Causality Differs in Similar Cases', sev: 'MEDIUM', desc: 'Assigned Unlikely vs. historical cohort majority rated Probable.' },
  { id: 'S8', name: 'Listedness vs. Label Version', sev: 'HIGH', desc: 'Onset occurred under v1 (Unlisted) but evaluated against v2 (Listed).' },
  { id: 'S9', name: 'Regimen Outside Label', sev: 'HIGH', desc: 'Daily dose and duration exceed reference Core Data Sheet maximums.' },
  { id: 'S10', name: 'Partial Follow-up Applied', sev: 'MEDIUM', desc: 'Follow-up lists 4 new facts; only 1 applied to the structured case.' },
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-[#09090B] text-[#FAFAFA] overflow-x-hidden">
      {/* Subtle top glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[420px] bg-[radial-gradient(ellipse_at_top,_rgba(249,115,22,0.14),_transparent_65%)]"
      />

      {/* Top navigation */}
      <header className="relative z-20 border-b border-white/10 bg-[#09090B]/80 backdrop-blur-md sticky top-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-glow-orange">
              <ShieldCheck className="w-4 h-4 text-white" strokeWidth={2.4} />
            </div>
            <div className="leading-tight">
              <div className="text-[14px] font-semibold tracking-tight">
                VeriCase <span className="text-[#F97316]">AI</span>
              </div>
              <div className="hidden sm:block text-[10px] uppercase tracking-wider text-[#71717A]">
                Novartis NEST 3.0 · PS-01 · Apex Squad
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              to="/login"
              className="h-9 px-3.5 inline-flex items-center rounded-lg text-[12.5px] font-medium text-[#D4D4D8] hover:text-[#FAFAFA] hover:bg-white/[0.06] border border-white/10 transition"
            >
              {isAuthenticated ? 'Switch Account' : 'Sign In'}
            </Link>
            <Link
              to={isAuthenticated ? '/workbench' : '/login'}
              className="h-9 px-4 inline-flex items-center gap-1.5 rounded-lg text-[12.5px] font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] shadow-glow-orange transition"
            >
              <span>Try Live Workbench</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* Hero section */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-16 sm:pt-20 sm:pb-24 grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-10 lg:gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-6"
          >
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider px-3 py-1 rounded-full bg-orange-500/10 text-[#F97316] border border-orange-500/25">
              <Sparkles className="w-3.5 h-3.5" />
              Citation-Verified Pharmacovigilance
            </div>

            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.08] text-[#FAFAFA]">
              A second reading for every open case,{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#F97316] to-amber-300">
                with the evidence attached.
              </span>
            </h1>

            <p className="text-[15px] sm:text-[16px] leading-relaxed text-[#A1A1AA] max-w-xl">
              VeriCase AI runs deterministic S1–S10 cross-checks across structured ICSR fields and versioned source documents — dropping every uncited finding before a human reviewer ever sees it.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <Link
                to={isAuthenticated ? '/workbench' : '/login'}
                className="h-11 px-6 inline-flex items-center justify-center gap-2 rounded-lg text-[13.5px] font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] shadow-glow-orange transition"
              >
                <span>Try Live Workbench</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/login"
                className="h-11 px-6 inline-flex items-center justify-center gap-2 rounded-lg text-[13.5px] font-medium text-[#FAFAFA] bg-[#18181B] hover:bg-[#222227] border border-white/10 transition"
              >
                Sign In as Reviewer
              </Link>
            </div>

            <div className="pt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px] text-[#71717A]">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#10B981]" />
                Zero write-back to source records
              </span>
              <span className="font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                100% verbatim-quote gating
              </span>
              <span className="font-mono text-[11px] tabular-nums text-[#A1A1AA]">
                SHA-256 audit chain
              </span>
            </div>
          </motion.div>

          {/* 3D Interactive Evidence Orb centerpiece */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
            className="rounded-2xl bg-[#111114]/90 border border-white/10 p-5 sm:p-6 shadow-2xl relative overflow-hidden"
          >
            <div className="flex items-center justify-between mb-2 text-[11px]">
              <span className="font-mono text-[#F97316] uppercase tracking-wider">
                Live Verification Core
              </span>
              <span className="font-mono text-[#71717A]">Drag to rotate</span>
            </div>

            <div className="h-[260px] sm:h-[300px] w-full">
              <VerificationCore3D
                caseItem={HERO_DEMO_CASE}
                activeFindingId="HERO-F1"
                expanded
                className="w-full h-full"
              />
            </div>

            <div className="mt-3 pt-3 border-t border-white/10 grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="font-mono text-[15px] font-semibold text-[#FAFAFA] tabular-nums">
                  S1–S10
                </div>
                <div className="text-[10.5px] text-[#71717A]">Deterministic Rules</div>
              </div>
              <div>
                <div className="font-mono text-[15px] font-semibold text-[#10B981] tabular-nums">
                  100%
                </div>
                <div className="text-[10.5px] text-[#71717A]">Verbatim Grounded</div>
              </div>
              <div>
                <div className="font-mono text-[15px] font-semibold text-[#F97316] tabular-nums">
                  0
                </div>
                <div className="text-[10.5px] text-[#71717A]">Auto-Overwrites</div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* Why Standard Checks Miss 90% of Errors */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 border-t border-white/10">
          <div className="max-w-2xl mb-8">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#F97316]">
              The Problem
            </div>
            <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-[#FAFAFA]">
              Why Standard Checks Miss 90% of Errors
            </h2>
            <p className="mt-2 text-[14px] text-[#A1A1AA]">
              Conventional validation rules check syntax on a single screen. Pharmacovigilance contradictions hide across documents, versions, and label dates.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {BLIND_SPOTS.map((item) => {
              const Icon = item.icon;
              return (
                <TiltCard
                  key={item.title}
                  maxTilt={2.5}
                  className="rounded-xl bg-[#111114] border border-white/10 p-5"
                >
                  <div className="w-9 h-9 rounded-lg bg-orange-500/10 border border-orange-500/25 flex items-center justify-center mb-3.5">
                    <Icon className="w-4 h-4 text-[#F97316]" />
                  </div>
                  <h3 className="text-[15px] font-semibold text-[#FAFAFA]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-[#A1A1AA]">
                    {item.body}
                  </p>
                </TiltCard>
              );
            })}
          </div>
        </section>

        {/* S1–S10 Scenario Grid */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 border-t border-white/10">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#F97316]">
                Full PS-01 Coverage
              </div>
              <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-[#FAFAFA]">
                10 Deterministic Scenarios (S1–S10)
              </h2>
            </div>
            <Link
              to={isAuthenticated ? '/workbench' : '/login'}
              className="text-[12.5px] font-semibold text-[#F97316] hover:text-orange-300 inline-flex items-center gap-1 transition"
            >
              Inspect live demo cases <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {SCENARIOS.map((s) => (
              <div
                key={s.id}
                className="rounded-xl bg-[#111114] border border-white/10 hover:border-white/20 p-4 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-[#FAFAFA] bg-white/[0.06] border border-white/10 rounded px-1.5 py-0.5">
                    {s.id}
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full ${
                      s.sev === 'HIGH' ? 'bg-[#F43F5E]' : 'bg-[#F59E0B]'
                    }`}
                    title={s.sev}
                  />
                </div>
                <h3 className="mt-2.5 text-[13px] font-semibold text-[#FAFAFA] leading-snug">
                  {s.name}
                </h3>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#71717A]">
                  {s.desc}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#111114]/50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[12px] text-[#71717A]">
          <div>
            VeriCase AI · Team Apex Squad · Novartis NEST 3.0 PS-01 · Synthetic demonstration data
          </div>
          <Link
            to={isAuthenticated ? '/workbench' : '/login'}
            className="text-[#FAFAFA] hover:text-[#F97316] font-medium transition"
          >
            Launch Workbench →
          </Link>
        </div>
      </footer>
    </div>
  );
}
