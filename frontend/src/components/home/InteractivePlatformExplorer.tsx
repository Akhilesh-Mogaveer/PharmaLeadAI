import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import { 
  Network, 
  Radar, 
  Users2, 
  ShieldCheck, 
  CheckCircle2, 
  ExternalLink, 
  Building2, 
  FileText, 
  ArrowUpRight,
  TrendingUp,
  AlertCircle,
  FileCheck,
  Search,
  Sparkles,
  ChevronRight
} from 'lucide-react';
import { SpotlightCard } from '@/components/ui/reactbits/SpotlightCard';

export const InteractivePlatformExplorer: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'evidence' | 'intent' | 'committee' | 'compliance'>('evidence');

  const modules = [
    {
      id: 'evidence' as const,
      label: 'Evidence Graph',
      fullName: 'Lead Intelligence & Evidence Graph',
      icon: Network,
      color: 'teal',
      tagline: 'Multi-Source Provenance & Conflict Resolution',
      description:
        'Traverse interconnected healthcare entities, clinical accreditations, hospital parent networks, and source documents in an interactive relational graph. Every node links to verifiable public or regulatory registries.',
      capabilities: [
        'Interactive Cytoscape / Vis relational node-link graph with pan & zoom',
        'Side-by-side conflicting evidence detector with source provenance',
        'Direct link to CDSCO licensing, state gazette filings, and MCA records',
        'Deterministic verification workflows with strict audit logging',
      ],
      route: '/leads/lead-001/evidence',
      ctaText: 'Open Live Evidence Graph',
      badge: 'Zero Hallucination Guarantee',
      preview: {
        headline: 'Apollo Hospitals Bangalore — Enterprise Evidence Graph',
        meta: 'Entity ID: ORG-BLR-0042 • 750 Beds • 14 Connected Sources',
        stats: [
          { label: 'Connected Entities', value: '18 Nodes' },
          { label: 'Verified Sources', value: '98.5%' },
          { label: 'Conflict Status', value: '1 Resolved' },
        ],
      },
    },
    {
      id: 'intent' as const,
      label: 'Buying Intent Radar',
      fullName: 'Pharmaceutical Buying Intent Radar',
      icon: Radar,
      color: 'cyan',
      tagline: 'Early Detection of Capital Expenditure & Tenders',
      description:
        'Continuous surveillance of public healthcare tenders, oncology wing expansion filings, diagnostic laboratory NABL certifications, and equipment replacement cycles categorized by procurement urgency.',
      capabilities: [
        'Categorized signal feed: Hospital Expansion, Tenders, Lab Accreditations',
        'Strict separation between observed facts vs. inferred buying intent',
        'Automated lead linking and one-click opportunity conversion',
        'State-by-state geographic distribution and timeline trend analytics',
      ],
      route: '/intent-radar',
      ctaText: 'Open Live Intent Radar',
      badge: 'Real-Time Procurement Signals',
      preview: {
        headline: 'Active Regional Procurement Radar',
        meta: 'Tracking 42 Live Indian Tenders & Expansion Filings',
        stats: [
          { label: 'Active Signals', value: '28 Live' },
          { label: 'High Urgency', value: '11 Hot' },
          { label: 'Est. Deal Value', value: '₹14.2 Cr' },
        ],
      },
    },
    {
      id: 'committee' as const,
      label: 'Committee Intelligence',
      fullName: 'Buying Committee Intelligence',
      icon: Users2,
      color: 'indigo',
      tagline: 'Institutional Role Mapping & Consensus Tracking',
      description:
        'Multi-stakeholder visibility across the 6 crucial healthcare decision-making roles: Decision Maker, Procurement Head, Technical Evaluator, Finance Controller, Clinical Chief, and Internal Champion.',
      capabilities: [
        'Stakeholder relationship and reporting hierarchy graph',
        'Coverage health score (Identified vs. Missing institutional roles)',
        'Multi-stakeholder interaction tracking and meeting logs',
        'AI-guided stakeholder alignment recommendations',
      ],
      route: '/opportunities',
      ctaText: 'Open Committee Workspace',
      badge: 'Multi-Stakeholder Governance',
      preview: {
        headline: 'Fortis Healthcare — Oncology Suite Procurement Committee',
        meta: '6 Stakeholders Identified • 83% Coverage • High Consensus',
        stats: [
          { label: 'Identified Roles', value: '5 of 6' },
          { label: 'Verified Personas', value: '100%' },
          { label: 'Committee Health', value: 'Optimal' },
        ],
      },
    },
    {
      id: 'compliance' as const,
      label: 'Compliance Guard',
      fullName: 'Communication Compliance Guard',
      icon: ShieldCheck,
      color: 'emerald',
      tagline: 'Pre-Dispatch Regulatory Audit & Claim Verification',
      description:
        'Embedded review studio ensuring every sales pitch, technical specification document, and promotional message adheres to pharmaceutical marketing regulations and approved product dossiers.',
      capabilities: [
        'Deterministic scanning for unsupported claims and unapproved wording',
        'Inline severity highlighting: Critical, Warning, and Advisory findings',
        'Automated compliant phrasing suggestions with one-click corrections',
        'Complete audit-ready review history and regulatory approval status',
      ],
      route: '/compliance',
      ctaText: 'Open Review Studio',
      badge: 'Pre-Dispatch Audit Shield',
      preview: {
        headline: 'Promotional Email Review — OncoThera-X Launch',
        meta: 'Target: Dr. Suresh Mehta • Product: OncoThera-X 100mg',
        stats: [
          { label: 'Claim Audit', value: '3 Flagged' },
          { label: 'Critical Errors', value: '0' },
          { label: 'Audit Status', value: 'Passed' },
        ],
      },
    },
  ];

  const currentModule = modules.find((m) => m.id === activeTab)!;

  return (
    <section id="platform-explorer" className="py-24 bg-slate-50 dark:bg-navy-950/80 relative border-y border-slate-200 dark:border-navy-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800/60 mb-4">
            <Sparkles className="w-3.5 h-3.5" />
            Interactive Platform Explorer
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Experience the Four Pillars of PharmaLead AI
          </h2>
          <p className="mt-4 text-lg text-slate-600 dark:text-slate-400">
            Select any capability below to explore its live visual console, deterministic data model, and direct commercial workflows.
          </p>
        </div>

        {/* Tab Navigation Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 mb-12">
          {modules.map((mod) => {
            const Icon = mod.icon;
            const isActive = activeTab === mod.id;
            return (
              <button
                key={mod.id}
                onClick={() => setActiveTab(mod.id)}
                className={`relative flex items-center gap-2.5 px-4 sm:px-6 py-3 rounded-xl font-semibold text-xs sm:text-sm transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-teal-600 text-white shadow-md shadow-teal-600/20'
                    : 'bg-white dark:bg-navy-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-800 border border-slate-200 dark:border-navy-750'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-teal-600 dark:text-teal-400'}`} />
                <span>{mod.label}</span>
                {isActive && (
                  <motion.div
                    layoutId="activePlatformTabIndicator"
                    className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-4 h-1 bg-teal-400 rounded-full"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Active Module Showcase Card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentModule.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.3 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch"
          >
            {/* Left Column: Deep Dive & Capabilities */}
            <div className="lg:col-span-5 flex flex-col justify-between bg-white dark:bg-navy-900 rounded-2xl p-7 sm:p-9 border border-slate-200 dark:border-navy-800 shadow-sm">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-semibold px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 border border-teal-200 dark:border-teal-800/60">
                    {currentModule.badge}
                  </span>
                  <span className="text-xs text-slate-400">Enterprise Module</span>
                </div>

                <div className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400 mb-1">
                  {currentModule.tagline}
                </div>
                <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-4">
                  {currentModule.fullName}
                </h3>
                <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400 mb-6">
                  {currentModule.description}
                </p>

                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 mb-3">
                  Verified Engine Capabilities:
                </h4>
                <div className="space-y-3 mb-8">
                  {currentModule.capabilities.map((cap) => (
                    <div key={cap} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                      <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                      <span>{cap}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-6 border-t border-slate-100 dark:border-navy-800">
                <Link
                  to={currentModule.route}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-sm transition-all shadow-md shadow-teal-600/20 group"
                >
                  <span>{currentModule.ctaText}</span>
                  <ExternalLink className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </Link>
                <div className="text-center mt-2.5">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Requires authenticated session or Persona SSO selector
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: Interactive Realistic Console Simulation */}
            <div className="lg:col-span-7 flex flex-col">
              <SpotlightCard
                spotlightColor="rgba(13, 148, 136, 0.12)"
                spotlightSize={400}
                className="h-full bg-slate-900 text-slate-100 border-navy-750 p-6 sm:p-8 flex flex-col justify-between rounded-2xl shadow-xl"
              >
                <div>
                  {/* Window Title Bar */}
                  <div className="flex items-center justify-between pb-4 border-b border-navy-800 mb-6">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-red-500/80" />
                      <div className="w-3 h-3 rounded-full bg-amber-500/80" />
                      <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
                      <span className="text-xs text-slate-400 font-mono ml-2">
                        pharmalead.ai / {currentModule.id} / preview
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-teal-400 bg-teal-950/80 px-2 py-0.5 rounded border border-teal-800/60">
                      LIVE ENGINE
                    </span>
                  </div>

                  {/* Module Simulation Header */}
                  <div className="mb-6">
                    <h4 className="text-lg font-bold text-white mb-1">
                      {currentModule.preview.headline}
                    </h4>
                    <p className="text-xs text-slate-400 font-mono">
                      {currentModule.preview.meta}
                    </p>
                  </div>

                  {/* Metric Chips */}
                  <div className="grid grid-cols-3 gap-3 mb-6">
                    {currentModule.preview.stats.map((st) => (
                      <div key={st.label} className="bg-navy-950/70 p-3 rounded-xl border border-navy-800">
                        <div className="text-[11px] text-slate-400">{st.label}</div>
                        <div className="text-base font-bold text-teal-300 mt-0.5">{st.value}</div>
                      </div>
                    ))}
                  </div>

                  {/* Module Specific Visual Component */}
                  {currentModule.id === 'evidence' && (
                    <div className="space-y-3 bg-navy-950/60 p-4 rounded-xl border border-navy-800">
                      <div className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                        <span>Interactive Node Graph Mockup</span>
                        <span className="text-[10px] text-teal-400">Click node to inspect</span>
                      </div>
                      <div className="h-44 rounded-lg bg-navy-900 border border-navy-750 relative overflow-hidden flex items-center justify-center p-4">
                        {/* Simulation of Graph Nodes */}
                        <div className="absolute top-4 left-6 flex items-center gap-2 bg-teal-950/80 text-teal-300 text-xs px-2.5 py-1.5 rounded-lg border border-teal-700/60 shadow">
                          <Building2 className="w-3.5 h-3.5" />
                          <span>Apollo Hospital</span>
                        </div>
                        <div className="absolute bottom-5 left-10 flex items-center gap-2 bg-indigo-950/80 text-indigo-300 text-xs px-2.5 py-1.5 rounded-lg border border-indigo-700/60 shadow">
                          <FileText className="w-3.5 h-3.5" />
                          <span>CDSCO License #4920</span>
                        </div>
                        <div className="absolute top-7 right-6 flex items-center gap-2 bg-cyan-950/80 text-cyan-300 text-xs px-2.5 py-1.5 rounded-lg border border-cyan-700/60 shadow">
                          <Users2 className="w-3.5 h-3.5" />
                          <span>Dr. V. Prasad (Oncology)</span>
                        </div>
                        {/* Connecting line SVGs */}
                        <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-40">
                          <line x1="80" y1="40" x2="260" y2="40" stroke="#14b8a6" strokeWidth="1.5" strokeDasharray="3 3" />
                          <line x1="80" y1="40" x2="100" y2="130" stroke="#6366f1" strokeWidth="1.5" />
                          <line x1="260" y1="40" x2="200" y2="120" stroke="#06b6d4" strokeWidth="1.5" />
                        </svg>
                        <div className="z-10 bg-navy-950/90 text-center px-4 py-2 rounded-xl border border-navy-700 shadow-xl">
                          <span className="text-xs text-slate-300 font-medium">Relational Confidence: 99.4%</span>
                          <div className="text-[10px] text-teal-400 mt-0.5">Zero unverified associations</div>
                        </div>
                      </div>
                    </div>
                  )}

                  {currentModule.id === 'intent' && (
                    <div className="space-y-3 bg-navy-950/60 p-4 rounded-xl border border-navy-800">
                      <div className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                        <span>Latest Observed Buying Signals</span>
                        <span className="text-[10px] text-amber-400 font-mono">2 NEW DETECTED</span>
                      </div>
                      <div className="space-y-2">
                        <div className="p-3 bg-navy-900 rounded-lg border border-navy-800 flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
                            <div>
                              <div className="text-xs font-semibold text-white">Manipal Health — Linear Accelerator RFP</div>
                              <div className="text-[11px] text-slate-400">Public Tender Gazette #T-8821 • Closes in 18 days</div>
                            </div>
                          </div>
                          <span className="text-xs font-mono font-bold text-red-400 bg-red-950/60 px-2 py-0.5 rounded border border-red-900">
                            94 Score
                          </span>
                        </div>
                        <div className="p-3 bg-navy-900 rounded-lg border border-navy-800 flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className="w-2 h-2 rounded-full bg-teal-400" />
                            <div>
                              <div className="text-xs font-semibold text-white">Metropolis Lab — NABL Molecular Diagnostics Expansion</div>
                              <div className="text-[11px] text-slate-400">Facility Accreditation Filing • Mumbai Hub</div>
                            </div>
                          </div>
                          <span className="text-xs font-mono font-bold text-teal-400 bg-teal-950/60 px-2 py-0.5 rounded border border-teal-900">
                            88 Score
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {currentModule.id === 'committee' && (
                    <div className="space-y-3 bg-navy-950/60 p-4 rounded-xl border border-navy-800">
                      <div className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                        <span>Hospital Buying Committee Breakdown</span>
                        <span className="text-[10px] text-indigo-400">83% Coverage</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="p-2.5 rounded-lg bg-navy-900 border border-navy-800 flex items-center justify-between">
                          <span className="text-slate-300">Decision Maker</span>
                          <span className="text-teal-400 font-semibold">Identified (Dr. Rao)</span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-navy-900 border border-navy-800 flex items-center justify-between">
                          <span className="text-slate-300">Procurement Head</span>
                          <span className="text-teal-400 font-semibold">Identified (S. Kumar)</span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-navy-900 border border-navy-800 flex items-center justify-between">
                          <span className="text-slate-300">Technical Evaluator</span>
                          <span className="text-teal-400 font-semibold">Identified (P. Iyer)</span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-navy-900 border border-amber-900/60 flex items-center justify-between">
                          <span className="text-slate-300">Finance Controller</span>
                          <span className="text-amber-400 font-semibold">Pending Verification</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {currentModule.id === 'compliance' && (
                    <div className="space-y-3 bg-navy-950/60 p-4 rounded-xl border border-navy-800">
                      <div className="text-xs font-semibold text-slate-300 flex items-center justify-between">
                        <span>Pre-Dispatch Claim Review Console</span>
                        <span className="text-[10px] text-emerald-400">Pre-Dispatch Audit Shield</span>
                      </div>
                      <div className="p-3 bg-navy-900 rounded-lg border border-navy-800 text-xs space-y-2">
                        <div className="text-slate-400">Analyzed Segment:</div>
                        <div className="p-2 rounded bg-navy-950 border border-navy-750 text-slate-300 font-mono text-[11px]">
                          "...provides <span className="bg-amber-950/90 text-amber-300 px-1 rounded border border-amber-800">100% cure rate with zero side effects</span> in 3rd stage trials..."
                        </div>
                        <div className="flex items-start gap-2 text-amber-400 text-[11px] pt-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>Flagged: Absolute curative claim without registered trial citation. Recommendation applied.</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer bar */}
                <div className="pt-4 border-t border-navy-800 mt-6 flex items-center justify-between text-xs text-slate-400">
                  <span>Audit Provenance: CDSCO / DPDP Verified</span>
                  <Link
                    to={currentModule.route}
                    className="text-teal-400 hover:text-teal-300 font-semibold inline-flex items-center gap-1"
                  >
                    Launch Interactive Tool
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </SpotlightCard>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
};
