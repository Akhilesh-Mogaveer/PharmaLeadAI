import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Network,
  Radio,
  Users,
  ShieldCheck,
  ArrowRight,
  TrendingUp,
  Building2,
  CheckCircle2,
  ExternalLink,
  Kanban,
  BarChart3,
  Clock,
  Sparkles,
} from 'lucide-react';
import { formatINR } from '@/utils/formatters';

export const ProductPreviewSection: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'evidence' | 'intent' | 'committee' | 'compliance'>('dashboard');

  return (
    <section id="product-preview" className="py-20 md:py-28 bg-slate-50/70 dark:bg-navy-950 border-b border-slate-200/80 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-300 text-xs font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
              <span>Live Application Showcase</span>
            </div>

            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              A Platform Engineered for Regulated Life Sciences.
            </h2>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
              Inspect actual application modules below. Built with clean, accessible React components, real-time Recharts visualizations, and rigorous data partitioning.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <span className="font-mono text-[11px] px-3 py-1 rounded-md bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-semibold">
              Demonstration Scenario • Grounded Data
            </span>
            <button
              onClick={() => navigate('/overview')}
              className="btn-primary text-xs py-2 px-4 font-bold flex items-center gap-1.5 shadow-sm"
            >
              <span>Launch Live Workspace</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Tab Selector Strip */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold">
          {[
            { id: 'dashboard', label: '1. Executive Overview & Funnel', icon: LayoutDashboard },
            { id: 'evidence', label: '2. Evidence Provenance Graph', icon: Network },
            { id: 'intent', label: '3. Buying Intent Radar', icon: Radio },
            { id: 'committee', label: '4. Buying Committee Matrix', icon: Users },
            { id: 'compliance', label: '5. Communication Review Studio', icon: ShieldCheck },
          ].map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as any)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all shrink-0 ${
                  isActive
                    ? 'bg-navy-900 text-white dark:bg-teal-600 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Preview Frame Box */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-elevated p-6 lg:p-8 overflow-hidden animate-in fade-in duration-200">
          {/* TAB 1: EXECUTIVE DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* KPI Strip */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-1">
                  <span className="text-[11px] text-slate-500 font-semibold uppercase">Open Pipeline Value</span>
                  <span className="text-xl sm:text-2xl font-bold font-mono text-slate-900 dark:text-white block">
                    ₹5.18 Cr
                  </span>
                  <span className="text-[10px] text-teal-600 font-semibold">Across 10 tracked deals</span>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-1">
                  <span className="text-[11px] text-slate-500 font-semibold uppercase">Lead-to-Opp Conversion</span>
                  <span className="text-xl sm:text-2xl font-bold font-mono text-teal-600 block">
                    83.3%
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">10 of 12 leads active</span>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-1">
                  <span className="text-[11px] text-slate-500 font-semibold uppercase">Won Contract Value</span>
                  <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 block">
                    ₹46.0 L
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">1 executed agreement</span>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-1">
                  <span className="text-[11px] text-slate-500 font-semibold uppercase">Territory Capacity</span>
                  <span className="text-xl sm:text-2xl font-bold font-mono text-indigo-600 block">
                    78%
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">5 specialists deployed</span>
                </div>
              </div>

              {/* Conversion Funnel Preview */}
              <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    B2B Commercial Conversion Funnel
                  </h4>
                  <span className="text-[11px] text-slate-400">Total Inbound: 12 Institutional Accounts</span>
                </div>
                <div className="grid grid-cols-5 gap-2 text-center text-xs">
                  <div className="p-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-400 block text-[10px]">Captured</span>
                    <span className="font-mono font-bold text-base block mt-0.5">12</span>
                    <span className="text-[10px] text-slate-400">100%</span>
                  </div>
                  <div className="p-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-400 block text-[10px]">Qualified</span>
                    <span className="font-mono font-bold text-base block mt-0.5 text-teal-600">11</span>
                    <span className="text-[10px] text-slate-400">91.7%</span>
                  </div>
                  <div className="p-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-400 block text-[10px]">Assigned</span>
                    <span className="font-mono font-bold text-base block mt-0.5 text-indigo-600">10</span>
                    <span className="text-[10px] text-slate-400">83.3%</span>
                  </div>
                  <div className="p-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-400 block text-[10px]">Meeting Held</span>
                    <span className="font-mono font-bold text-base block mt-0.5 text-purple-600">6</span>
                    <span className="text-[10px] text-slate-400">50.0%</span>
                  </div>
                  <div className="p-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-400 block text-[10px]">Won / Closed</span>
                    <span className="font-mono font-bold text-base block mt-0.5 text-emerald-600">1</span>
                    <span className="text-[10px] text-slate-400">8.3%</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: EVIDENCE GRAPH PREVIEW */}
          {activeTab === 'evidence' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                    Interactive Multi-Signal Entity Graph
                  </h4>
                  <p className="text-xs text-slate-500">
                    Connected nodes: Hospital Organization, Oncologist Contact, NABH Registry, and Diagnostic License.
                  </p>
                </div>
                <button
                  onClick={() => navigate('/leads/LEAD-1001/evidence')}
                  className="btn-secondary text-xs py-1 px-3"
                >
                  Open Full Canvas
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl border border-teal-200 dark:border-teal-900 bg-teal-50/40 dark:bg-teal-950/20 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase text-teal-800 dark:text-teal-300">
                    Verified Target Entity
                  </span>
                  <p className="font-bold text-slate-900 dark:text-white">ABC Multispecialty Hospital</p>
                  <p className="text-slate-500 text-[11px]">750 Beds • State Gazette Confirmed</p>
                  <span className="text-[10px] font-mono font-semibold text-emerald-600">✓ 100% Provenance Match</span>
                </div>

                <div className="p-3 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase text-indigo-800 dark:text-indigo-300">
                    Practitioner Registry
                  </span>
                  <p className="font-bold text-slate-900 dark:text-white">Dr. Arvind Deshmukh</p>
                  <p className="text-slate-500 text-[11px]">NMC #KMC-48291 • Medical Oncology</p>
                  <span className="text-[10px] font-mono font-semibold text-indigo-600">Internal Champion</span>
                </div>

                <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase text-emerald-800 dark:text-emerald-300">
                    Quality Directorate
                  </span>
                  <p className="font-bold text-slate-900 dark:text-white">NABH National Portal</p>
                  <p className="text-slate-500 text-[11px]">Accreditation #NABH-H-2024-0812</p>
                  <span className="text-[10px] font-mono font-semibold text-emerald-600">Active Status</span>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: INTENT RADAR PREVIEW */}
          {activeTab === 'intent' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                    Surveillance Feed: 6 Active Procurement Signals
                  </h4>
                  <p className="text-xs text-slate-500">
                    Identified across Hospital Expansions, Diagnostic Labs, and Public Rate Tenders.
                  </p>
                </div>
                <button
                  onClick={() => navigate('/intent-radar')}
                  className="btn-secondary text-xs py-1 px-3"
                >
                  View Full Radar Feed
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950">
                      PUBLIC TENDER
                    </span>
                    <p className="font-bold text-slate-900 dark:text-white text-xs mt-1">
                      KDLWS Central Medical Procurement Tender (Ref #KDLWS/2026/08)
                    </p>
                    <p className="text-[11px] text-slate-500">Karnataka State • Annual Rate Contract for 500+ Gene NGS Panels</p>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-sm text-indigo-600 dark:text-indigo-400 block">
                      ₹3.20 Cr
                    </span>
                    <span className="text-[10px] text-teal-600 font-bold">Intent Score: 94</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 dark:bg-teal-950">
                      DIAGNOSTIC EXPANSION
                    </span>
                    <p className="font-bold text-slate-900 dark:text-white text-xs mt-1">
                      Anand Diagnostic Labs Molecular Expansion Wing
                    </p>
                    <p className="text-[11px] text-slate-500">Shivajinagar, Bengaluru • High-Throughput Automated Microbial System</p>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-sm text-indigo-600 dark:text-indigo-400 block">
                      ₹65.0 L
                    </span>
                    <span className="text-[10px] text-teal-600 font-bold">Intent Score: 88</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: BUYING COMMITTEE PREVIEW */}
          {activeTab === 'committee' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                    Buying Committee Role Coverage Matrix (OPP-301)
                  </h4>
                  <p className="text-xs text-slate-500">
                    71% Role Coverage • 5 of 7 Roles Mapped • 1 High-Risk Role Gap
                  </p>
                </div>
                <button
                  onClick={() => navigate('/opportunities?oppId=OPP-301&tab=committee')}
                  className="btn-secondary text-xs py-1 px-3"
                >
                  Open Committee Canvas
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1">
                  <span className="font-semibold text-slate-400 text-[10px]">DECISION MAKER</span>
                  <p className="font-bold text-slate-900 dark:text-white">Dr. G. K. Murthy</p>
                  <p className="text-[11px] text-slate-500">VP Medical Operations • Power Score: 95/100</p>
                </div>

                <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1">
                  <span className="font-semibold text-rose-500 text-[10px]">INTERNAL CHAMPION</span>
                  <p className="font-bold text-slate-900 dark:text-white">Dr. Arvind Deshmukh</p>
                  <p className="text-[11px] text-slate-500">Head of Medical Oncology • Passionate Advocate</p>
                </div>

                <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1">
                  <span className="font-semibold text-blue-500 text-[10px]">PROCUREMENT EVALUATOR</span>
                  <p className="font-bold text-slate-900 dark:text-white">Mr. Sanjeev Hegde</p>
                  <p className="text-[11px] text-slate-500">Central Stores Lead • Price Sensitivity Skeptic</p>
                </div>

                <div className="p-3 rounded-lg border border-rose-300 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/20 space-y-1">
                  <span className="font-semibold text-rose-600 text-[10px]">MISSING ROLE (HIGH RISK)</span>
                  <p className="font-bold text-rose-900 dark:text-rose-200">Finance Controller / CFO</p>
                  <p className="text-[11px] text-rose-700 dark:text-rose-300">Mandatory signoff required for &gt;₹50L equipment lease</p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: COMPLIANCE STUDIO PREVIEW */}
          {activeTab === 'compliance' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                    Communication Review Studio (UCPMP 2024 & CDSCO Gate)
                  </h4>
                  <p className="text-xs text-slate-500">
                    Real-time phrase highlighting with 1-click regulatory corrections.
                  </p>
                </div>
                <button
                  onClick={() => navigate('/compliance?tab=studio')}
                  className="btn-secondary text-xs py-1 px-3"
                >
                  Open Full Studio
                </button>
              </div>

              <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/30 dark:bg-rose-950/20 text-xs space-y-2">
                <span className="font-bold text-rose-800 dark:text-rose-300 flex items-center gap-1.5 text-xs">
                  <ShieldCheck className="w-4 h-4 text-rose-600" />
                  Statutory Policy Violation Detected (UCPMP §4.2)
                </span>
                <p className="text-slate-700 dark:text-slate-300 text-[11px] font-mono bg-white dark:bg-slate-900 p-2.5 rounded border border-rose-100 dark:border-rose-950">
                  "We are pleased to offer an <span className="bg-rose-200 dark:bg-rose-900 text-rose-950 dark:text-rose-100 font-bold px-1 rounded">exclusive 20% off-invoice rebate</span> for your molecular oncology team."
                </p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[10px] text-slate-500">
                    UCPMP 2024 §4.2 prohibits rebates, discounts, or hospitality gifts to healthcare practitioners.
                  </span>
                  <span className="text-[11px] font-bold text-teal-600">✓ 1-Click Fix Ready</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
