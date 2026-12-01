import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FileDown, 
  GitMerge, 
  Sparkles, 
  CheckCircle2, 
  Target, 
  UserCheck, 
  Briefcase, 
  ArrowRight,
  ShieldCheck,
  Check,
  Zap,
  Info
} from 'lucide-react';
import { SpotlightCard } from '@/components/ui/reactbits/SpotlightCard';

export const AnimatedLifecycleSection: React.FC = () => {
  const [selectedStage, setSelectedStage] = useState<number>(0);

  const stages = [
    {
      step: 1,
      name: 'Lead Capture',
      icon: FileDown,
      summary: 'Automated multi-channel ingestion across registries & portals',
      inputs: 'State gazette tenders, CDSCO device filings, clinical trial registries, hospital accreditation records',
      process: 'Raw document ingestion, OCR parsing, text extraction, and timestamped registry indexing.',
      outputs: 'Unstructured entity candidate records with immutable cryptographic source receipts.',
      safeguard: 'Zero synthetic scraping; strictly adheres to DPDP and public source licensing.',
    },
    {
      step: 2,
      name: 'Normalization',
      icon: GitMerge,
      summary: 'Entity deduplication, canonical ID resolution & schema mapping',
      inputs: 'Raw candidate records from diverse government and industry registries',
      process: 'Fuzzy entity matching, hospital parent-child network linkage, address standardisation, and master entity deduplication.',
      outputs: 'Canonical entity record with unique National Health & Commercial Registry UID.',
      safeguard: 'Eliminates duplicate accounts and fragments across hospital branches.',
    },
    {
      step: 3,
      name: 'Enrichment',
      icon: Sparkles,
      summary: 'Clinical specialties, bed counts, equipment baseline & financials',
      inputs: 'Canonical entity UID and linked public filings',
      process: 'Correlating sanctioned bed capacity, NABH/NABL accreditations, installed imaging systems, and operating budgets.',
      outputs: 'Multi-dimensional institutional dossier ready for clinical commercial scoring.',
      safeguard: 'All enriched fields require at least two cross-referenced regulatory citations.',
    },
    {
      step: 4,
      name: 'Validation',
      icon: CheckCircle2,
      summary: 'Deterministic evidence graph verification & conflict flagging',
      inputs: 'Enriched institutional dossier with multi-source citations',
      process: 'Automated graph node verification, contradictory claim detection, and confidence scoring.',
      outputs: 'Verified Evidence Graph node cluster with transparent conflict resolution logs.',
      safeguard: 'Flags discrepancies (e.g. bed count variance between state gazette and annual report).',
    },
    {
      step: 5,
      name: 'Qualification',
      icon: Target,
      summary: 'Intent scoring, procurement timeline & commercial viability fit',
      inputs: 'Verified lead graph and curated buying signals (tenders, expansions)',
      process: 'Evaluating buying urgency, budget authorization windows, clinical fit, and ICP compliance.',
      outputs: 'Dynamic Intent Score (0–100) and qualification tier (High / Medium / Monitoring).',
      safeguard: 'Clearly separates observed procurement notices from inferred sales interest.',
    },
    {
      step: 6,
      name: 'Assignment',
      icon: UserCheck,
      summary: 'Buying committee mapping & specialized sales rep routing',
      inputs: 'Qualified commercial lead with identified institutional stakeholders',
      process: 'Mapping the 6 key committee personas and routing to regional therapeutic sales specialists.',
      outputs: 'Pre-populated account plan with assigned account executive and committee coverage checklist.',
      safeguard: 'Ensures equitable territory distribution and therapeutic expertise alignment.',
    },
    {
      step: 7,
      name: 'Opportunity Management',
      icon: Briefcase,
      summary: 'Full-cycle deal execution & pre-dispatch compliance review',
      inputs: 'Assigned account with active stakeholder engagement',
      process: 'Pipeline stage progression, meeting intelligence, and automated sales email compliance audits.',
      outputs: 'Closed-won enterprise contract with full regulatory and commercial audit trail.',
      safeguard: 'Communication Compliance Guard blocks unapproved claims prior to customer dispatch.',
    },
  ];

  const current = stages[selectedStage];

  return (
    <section id="lifecycle" className="py-24 bg-white dark:bg-navy-900 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800/60 mb-4">
            <Zap className="w-3.5 h-3.5" />
            End-to-End Governance
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            The 7-Stage Life Sciences Lead Lifecycle
          </h2>
          <p className="mt-4 text-lg text-slate-600 dark:text-slate-400">
            How raw healthcare records evolve into audit-grade commercial opportunities through deterministic verification and compliance controls.
          </p>
        </div>

        {/* Horizontal Pipeline Steps */}
        <div className="mb-12 overflow-x-auto pb-4 scrollbar-thin">
          <div className="flex items-center justify-between min-w-[760px] relative px-4">
            {/* Background connecting line */}
            <div className="absolute top-1/2 left-8 right-8 -translate-y-1/2 h-1 bg-slate-200 dark:bg-navy-800 z-0" />
            
            {/* Animated progress fill */}
            <motion.div
              className="absolute top-1/2 left-8 -translate-y-1/2 h-1 bg-gradient-to-r from-teal-500 to-indigo-500 z-0"
              style={{
                width: `${(selectedStage / (stages.length - 1)) * 90}%`,
              }}
              transition={{ duration: 0.3 }}
            />

            {stages.map((stage, idx) => {
              const Icon = stage.icon;
              const isSelected = selectedStage === idx;
              const isCompleted = idx < selectedStage;

              return (
                <button
                  key={stage.step}
                  onClick={() => setSelectedStage(idx)}
                  className="relative z-10 flex flex-col items-center group cursor-pointer focus:outline-none"
                >
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-sm transition-all duration-200 shadow-sm ${
                      isSelected
                        ? 'bg-teal-600 text-white ring-4 ring-teal-500/20 scale-110 shadow-lg shadow-teal-600/30'
                        : isCompleted
                        ? 'bg-teal-500 text-white'
                        : 'bg-white dark:bg-navy-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-navy-700 hover:border-teal-500'
                    }`}
                  >
                    {isCompleted ? <Check className="w-5 h-5 stroke-[2.5]" /> : <Icon className="w-5 h-5" />}
                  </div>
                  <span
                    className={`mt-2.5 text-xs font-semibold text-center whitespace-nowrap transition-colors ${
                      isSelected
                        ? 'text-teal-600 dark:text-teal-400 font-bold'
                        : 'text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-slate-200'
                    }`}
                  >
                    {stage.name}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">Stage 0{stage.step}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Stage Detail Showcase */}
        <AnimatePresence mode="wait">
          <motion.div
            key={current.step}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.25 }}
          >
            <SpotlightCard
              spotlightColor="rgba(13, 148, 136, 0.15)"
              spotlightSize={400}
              className="p-8 sm:p-10 border border-slate-200 dark:border-navy-800 shadow-sm"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                {/* Stage Headline & Summary */}
                <div className="lg:col-span-5">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="px-2.5 py-1 rounded text-xs font-mono font-bold bg-teal-100 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                      STAGE 0{current.step} OF 07
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                      Automated Pipeline Step
                    </span>
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mb-3">
                    {current.name}
                  </h3>
                  <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
                    {current.summary}
                  </p>

                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-navy-950/60 border border-slate-200 dark:border-navy-800">
                    <div className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                      <ShieldCheck className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white">Deterministic Safeguard: </span>
                        <span>{current.safeguard}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Technical Inputs / Process / Outputs Card */}
                <div className="lg:col-span-7 grid grid-cols-1 gap-4">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400 mb-1 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                      Input Data Sources
                    </div>
                    <div className="text-sm text-slate-800 dark:text-slate-200">{current.inputs}</div>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                      Processing Engine & Rules
                    </div>
                    <div className="text-sm text-slate-800 dark:text-slate-200">{current.process}</div>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Deterministic Commercial Output
                    </div>
                    <div className="text-sm text-slate-800 dark:text-slate-200 font-medium">
                      {current.outputs}
                    </div>
                  </div>
                </div>
              </div>

              {/* Prev / Next Controls */}
              <div className="mt-8 pt-6 border-t border-slate-200 dark:border-navy-800 flex items-center justify-between">
                <button
                  disabled={selectedStage === 0}
                  onClick={() => setSelectedStage((prev) => Math.max(0, prev - 1))}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-navy-800 disabled:opacity-40 transition-colors"
                >
                  ← Previous Stage
                </button>
                <div className="flex gap-1.5">
                  {stages.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setSelectedStage(i)}
                      className={`w-2.5 h-2.5 rounded-full transition-all ${
                        selectedStage === i
                          ? 'bg-teal-500 w-6'
                          : 'bg-slate-300 dark:bg-navy-700 hover:bg-slate-400'
                      }`}
                    />
                  ))}
                </div>
                <button
                  disabled={selectedStage === stages.length - 1}
                  onClick={() => setSelectedStage((prev) => Math.min(stages.length - 1, prev + 1))}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-teal-600 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/50 disabled:opacity-40 transition-colors inline-flex items-center gap-1"
                >
                  Next Stage →
                </button>
              </div>
            </SpotlightCard>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
};
