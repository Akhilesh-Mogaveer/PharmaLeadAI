import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Network,
  Radio,
  Users,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Building2,
  FileText,
  Clock,
  AlertTriangle,
  FileCheck2,
  Lock,
  Layers,
  Search,
} from 'lucide-react';

export const IntelligenceModulesSection: React.FC = () => {
  const navigate = useNavigate();

  return (
    <section className="py-20 md:py-28 bg-slate-50/60 dark:bg-navy-900 border-b border-slate-200/80 dark:border-slate-800 space-y-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-24">
        {/* MODULE 1: Lead Intelligence & Evidence Graph */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300 text-xs font-bold uppercase tracking-wider">
              <Network className="w-3.5 h-3.5 text-teal-600" />
              Module 01: Lead Intelligence & Evidence Graph
            </div>

            <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Connect Organizations, Contacts and Registry Citations in an Interactive Graph.
            </h3>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Pharmaceutical sales teams waste hundreds of hours manually verifying hospital credentials and doctor designations. PharmaLead AI organizes institutional records into an interactive multi-source graph that links medical licenses, state gazette tenders, and verified clinical practitioners.
            </p>

            <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-200">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                <span>Multi-source provenance triangulation across NMC, NABH, and State Health Portals.</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                <span>Interactive pan, zoom, fit, and node selection canvas with deep metadata inspector.</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                <span>Conflicting evidence reconciliation to detect duplicate bed records or unverified claims.</span>
              </li>
            </ul>

            <div className="pt-2">
              <button
                onClick={() => navigate('/leads/LEAD-1001/evidence')}
                className="btn-primary text-xs py-2 px-4 font-bold flex items-center gap-2"
              >
                <span>Launch Interactive Evidence Graph</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Module 1 Visual Card */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-5 shadow-elevated space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-teal-500" />
                  <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                    EVIDENCE CLUSTER: ABC-HOSP-BLR
                  </span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold">
                  All Citations Verified
                </span>
              </div>

              {/* Node Relationships Visual Stack */}
              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-teal-600 font-mono font-bold block">TARGET ENTITY</span>
                    <span className="font-bold text-slate-900 dark:text-white">ABC Multispecialty Hospital</span>
                    <span className="text-[11px] text-slate-500 block">750 Beds • Tertiary Care Oncology</span>
                  </div>
                  <span className="font-mono text-xs font-bold text-teal-600">NABH Verified</span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-1">
                    <span className="text-slate-400 block text-[10px]">CONNECTED CONTACT</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">Dr. Arvind Deshmukh</span>
                    <p className="text-[10px] text-slate-500">NMC Reg #48291 • Medical Oncology</p>
                  </div>
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-1">
                    <span className="text-slate-400 block text-[10px]">REGULATORY REGISTRY</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">NABH Certification Portal</span>
                    <p className="text-[10px] text-emerald-600 font-mono">Registry Match: 100%</p>
                  </div>
                </div>

                <div className="p-2.5 rounded-lg bg-teal-50/60 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/80 text-[11px] text-teal-900 dark:text-teal-200 flex items-center justify-between">
                  <span>Confidence Level: <strong>94% High Confidence</strong></span>
                  <span className="font-mono font-bold text-teal-700 dark:text-teal-400">Provenance #EXP-821</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* MODULE 2: Pharmaceutical Buying Intent Radar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Module 2 Visual Card (Left) */}
          <div className="lg:col-span-6 order-2 lg:order-1">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-5 shadow-elevated space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-ping" />
                  <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                    INTENT FEED: 6 ACTIVE SIGNALS OBSERVED
                  </span>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                  Surging Demand
                </span>
              </div>

              {/* Feed Preview Item */}
              <div className="p-3.5 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/30 dark:bg-indigo-950/20 space-y-2 text-xs">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 font-mono">
                      HOSPITAL EXPANSION
                    </span>
                    <h4 className="font-bold text-slate-900 dark:text-white mt-1">
                      Manipal Hospitals Whitefield Wing Phase-2
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Observed: Karnataka Gazette #KG-2026-Nov • 250 Additional Beds
                    </p>
                  </div>
                  <span className="font-mono font-bold text-sm text-indigo-600 dark:text-indigo-400">
                    ₹1.80 Cr Est.
                  </span>
                </div>

                <div className="pt-2 border-t border-indigo-100 dark:border-indigo-900/60 flex items-center justify-between text-[11px]">
                  <span className="text-slate-600 dark:text-slate-400">
                    Target Products: <strong>NGS Assays & Infusion Catheters</strong>
                  </span>
                  <span className="font-mono font-bold text-teal-600">Urgency: High</span>
                </div>
              </div>

              {/* Geographical concentration breakdown strip */}
              <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
                <div className="p-2 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-400 block">Bengaluru</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200">3 High-priority Signals</span>
                </div>
                <div className="p-2 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-400 block">Hyderabad</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200">2 High-priority Signals</span>
                </div>
                <div className="p-2 rounded bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  <span className="text-slate-400 block">Mumbai</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200">1 High-priority Signal</span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5 order-1 lg:order-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-300 text-xs font-bold uppercase tracking-wider">
              <Radio className="w-3.5 h-3.5 text-indigo-600" />
              Module 02: Pharmaceutical Buying Intent Radar
            </div>

            <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Identify Commercial Procurement Signals Across 6 Life-Sciences Categories.
            </h3>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Track business signals before competitors learn about RFP releases. The Intent Radar scans gazette publications, clinical lab accreditations, and hospital tender notices, categorizing commercial signals and isolating verified observed facts from heuristic intent.
            </p>

            <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-200">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>6 core categories: Hospital expansion, lab diagnostics, tenders, and rate contracts.</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>Strict partitioning of observed facts (tender bulletins) vs inferred commercial intent.</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>1-click conversion to CRM leads and pipeline opportunities with revenue estimates.</span>
              </li>
            </ul>

            <div className="pt-2">
              <button
                onClick={() => navigate('/intent-radar')}
                className="btn-primary text-xs py-2 px-4 font-bold flex items-center gap-2"
              >
                <span>Explore Intent Signals</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* MODULE 3: Buying Committee Intelligence */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 dark:bg-purple-950/60 border border-purple-200 dark:border-purple-800 text-purple-800 dark:text-purple-300 text-xs font-bold uppercase tracking-wider">
              <Users className="w-3.5 h-3.5 text-purple-600" />
              Module 03: Buying Committee Intelligence
            </div>

            <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Understand Stakeholders, Decision Hierarchy and Role Coverage.
            </h3>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Hospital deals rarely fail due to clinical efficacy—they stall because critical decision makers in Finance or Procurement were never engaged. PharmaLead AI maps the complete buying committee across 7 standardized roles to eliminate blind spots.
            </p>

            <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-200">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-purple-600 shrink-0" />
                <span>7 specialized roles: Decision Maker, Procurement, Technical, Finance, Clinical, Champion.</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-purple-600 shrink-0" />
                <span>Interactive relationship graph showing reporting lines and influence counterweights.</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-purple-600 shrink-0" />
                <span>Prescriptive gap alerts when vital stakeholders (e.g. CFO) have not been identified.</span>
              </li>
            </ul>

            <div className="pt-2">
              <button
                onClick={() => navigate('/opportunities?oppId=OPP-301&tab=committee')}
                className="btn-primary text-xs py-2 px-4 font-bold flex items-center gap-2"
              >
                <span>Inspect Committee Intelligence</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Module 3 Visual Card */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-5 shadow-elevated space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                    COMMITTEE MATRIX: OPP-301
                  </span>
                  <p className="text-[10px] text-slate-400">ABC Multispecialty Hospital</p>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  Coverage: 71% (5/7)
                </span>
              </div>

              {/* Stakeholders Hierarchy Strip */}
              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-lg border border-purple-200 dark:border-purple-900 bg-purple-50/40 dark:bg-purple-950/20 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white">Dr. G. K. Murthy</span>
                    <span className="text-[11px] text-slate-500 block">VP Medical Operations • Hospital Superintendent</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-100 text-purple-800 dark:bg-purple-950 font-mono">
                    👑 Decision Maker
                  </span>
                </div>

                <div className="p-3 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white">Dr. Arvind Deshmukh</span>
                    <span className="text-[11px] text-slate-500 block">Head of Medical Oncology • Senior Clinician</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 font-mono">
                    🔥 Internal Champion
                  </span>
                </div>

                {/* Gap Warning Banner */}
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-[11px] text-rose-800 dark:text-rose-200 flex items-center justify-between">
                  <span className="font-semibold">⚠️ Critical Gap: Finance / Accounts Controller Not Mapped</span>
                  <span className="font-bold underline cursor-pointer">+ Add Role</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* MODULE 4: Communication Compliance Guard */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Module 4 Visual Card (Left) */}
          <div className="lg:col-span-6 order-2 lg:order-1">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-5 shadow-elevated space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                    REVIEW STUDIO: DRAFT-201
                  </span>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-200">
                  Blocked — Violations Detected
                </span>
              </div>

              {/* Highlighted text preview */}
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 space-y-2 text-xs">
                <span className="text-[10px] text-slate-400 font-semibold uppercase">Draft Body with Highlights</span>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed font-sans text-[11px]">
                  "We are pleased to offer an{' '}
                  <mark className="bg-rose-200 dark:bg-rose-900 text-rose-950 dark:text-rose-100 px-1 rounded font-bold">
                    exclusive 20% off-invoice rebate and complimentary hotel for ESMO Paris
                  </mark>{' '}
                  for your oncology team."
                </p>
              </div>

              {/* Finding Card with 1-Click Fix */}
              <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-teal-900 dark:text-teal-200 text-[11px]">
                    Violation: UCPMP §4.2 (Gifts & Hospitality Ban)
                  </span>
                  <span className="text-[10px] font-mono font-bold text-emerald-600">1-Click Fix Available</span>
                </div>
                <p className="font-mono text-[11px] text-teal-950 dark:text-teal-300 bg-white dark:bg-slate-900 p-2 rounded border border-teal-100 dark:border-teal-900">
                  "institutional volume pricing schedule under registered rate contract terms"
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5 order-1 lg:order-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Module 04: Communication Compliance Guard
            </div>

            <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Pre-Flight Review Studio Aligned to UCPMP 2024 & CDSCO MDR.
            </h3>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Outbound commercial communications to doctors and hospital administrators carry strict legal scrutiny. The Compliance Guard reviews emails before dispatch, highlighting prohibited promotional inducements, unsupported claims, and missing IVD disclaimers.
            </p>

            <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-200">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Scans across 6 statutory categories including UCPMP rebate and travel sponsorship bans.</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Interactive text editor with highlighted problematic text and 1-click regulatory fixes.</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Zero automated transmissions—human reviewer cryptographic sign-off required.</span>
              </li>
            </ul>

            <div className="pt-2">
              <button
                onClick={() => navigate('/compliance?tab=studio')}
                className="btn-primary text-xs py-2 px-4 font-bold flex items-center gap-2"
              >
                <span>Launch Compliance Review Studio</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
