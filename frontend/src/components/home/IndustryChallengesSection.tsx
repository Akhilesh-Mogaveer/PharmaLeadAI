import React from 'react';
import { motion } from 'framer-motion';
import { 
  AlertTriangle, 
  Database, 
  FileSpreadsheet, 
  EyeOff, 
  Users, 
  ShieldAlert, 
  ArrowRight,
  TrendingDown,
  Layers
} from 'lucide-react';
import { SpotlightCard } from '@/components/ui/reactbits/SpotlightCard';

export const IndustryChallengesSection: React.FC = () => {
  const challenges = [
    {
      id: 'fragmented-leads',
      icon: Database,
      badge: 'Data Fragmentation',
      title: 'Scattered & Inconsistent Lead Records',
      description:
        'Commercial teams waste up to 40% of their prospecting hours piecing together hospital expansions, state tender portals, clinical trial registries, and disparate distributor Excel spreadsheets.',
      impact: 'Average 32 hours lost per sales rep monthly on manual dossier compilation.',
      accent: 'rgba(239, 68, 68, 0.12)',
      tagColor: 'text-red-700 dark:text-red-400 bg-red-100 dark:bg-red-950/60 border-red-200 dark:border-red-800/60',
    },
    {
      id: 'unverified-data',
      icon: FileSpreadsheet,
      badge: 'Provenance Deficit',
      title: 'Unverified Data & Hallucination Risks',
      description:
        'Standard B2B databases frequently contain phantom bed counts, obsolete department heads, and unverified procurement contacts, leading to high bounce rates and wasted sales calls.',
      impact: 'Over 28% of legacy CRM contacts in life sciences are obsolete or inaccurate.',
      accent: 'rgba(245, 158, 11, 0.12)',
      tagColor: 'text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/60',
    },
    {
      id: 'hidden-intent',
      icon: EyeOff,
      badge: 'Procurement Blindness',
      title: 'Late Awareness of Buying Signals',
      description:
        'Hospital expansions, diagnostic lab certifications, and public tenders often surface only after tenders close or competitors have already shaped the technical specifications.',
      impact: 'Commercial teams enter 65% of large hospital RFPs too late to influence RFP criteria.',
      accent: 'rgba(217, 119, 6, 0.12)',
      tagColor: 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/40 border-amber-300 dark:border-amber-700/60',
    },
    {
      id: 'committee-opacity',
      icon: Users,
      badge: 'Stakeholder Gridlock',
      title: 'Complex & Opaque Buying Committees',
      description:
        'Hospital and pharma purchasing involves 6–10 stakeholders: Medical Directors, Procurement, Biomedical Engineers, and Finance. Engaging only one contact stalls deals in review committees.',
      impact: 'Deals drag out 4–6 months longer when technical and clinical evaluators remain unaddressed.',
      accent: 'rgba(99, 102, 241, 0.12)',
      tagColor: 'text-indigo-700 dark:text-indigo-400 bg-indigo-100 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800/60',
    },
    {
      id: 'compliance-risks',
      icon: ShieldAlert,
      badge: 'Regulatory Jeopardy',
      title: 'Promotional Claims & Compliance Exposure',
      description:
        'Unchecked sales emails containing unapproved therapeutic comparisons, missing CDSCO disclaimers, or unverified efficacy claims expose organizations to severe regulatory audit penalties.',
      impact: 'Significant financial penalties and reputational risk under strict pharmaceutical marketing codes.',
      accent: 'rgba(239, 68, 68, 0.14)',
      tagColor: 'text-rose-700 dark:text-rose-400 bg-rose-100 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/60',
    },
  ];

  return (
    <section id="challenges" className="py-24 bg-slate-50 dark:bg-navy-950/70 relative border-b border-slate-200 dark:border-navy-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-red-100/80 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/50 mb-4">
            <AlertTriangle className="w-3.5 h-3.5" />
            Industry Realities
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            The Critical Hurdles in Modern Pharmaceutical Commercialization
          </h2>
          <p className="mt-4 text-lg text-slate-600 dark:text-slate-400">
            Life sciences commercial teams navigate high-stakes procurement cycles where guesswork, unverified lead data, and regulatory missteps carry massive costs.
          </p>
        </div>

        {/* 5 Challenges Grid with React Bits Spotlight Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {challenges.map((challenge, idx) => {
            const Icon = challenge.icon;
            return (
              <motion.div
                key={challenge.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.4, delay: idx * 0.1 }}
                className={idx === 4 ? 'md:col-span-2 lg:col-span-1' : ''}
              >
                <SpotlightCard
                  spotlightColor={challenge.accent}
                  spotlightSize={320}
                  className="h-full p-6 sm:p-7 flex flex-col justify-between hover:shadow-lg dark:hover:shadow-navy-900/50 transition-shadow"
                >
                  <div>
                    {/* Top Tag and Icon */}
                    <div className="flex items-center justify-between mb-5">
                      <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-navy-800 border border-slate-200 dark:border-navy-700 flex items-center justify-center text-slate-700 dark:text-slate-200 shadow-sm">
                        <Icon className="w-6 h-6" />
                      </div>
                      <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${challenge.tagColor}`}>
                        {challenge.badge}
                      </span>
                    </div>

                    {/* Title & Description */}
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2.5">
                      {challenge.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400 mb-6">
                      {challenge.description}
                    </p>
                  </div>

                  {/* Impact Metric Bar */}
                  <div className="pt-4 border-t border-slate-100 dark:border-navy-800/80 bg-slate-50/50 dark:bg-navy-950/40 -mx-6 -mb-6 p-4 px-6 rounded-b-2xl">
                    <div className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                      <TrendingDown className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                      <span className="font-medium">{challenge.impact}</span>
                    </div>
                  </div>
                </SpotlightCard>
              </motion.div>
            );
          })}

          {/* Solution Teaser Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.4, delay: 0.5 }}
            className="md:col-span-2 lg:col-span-2 bg-gradient-to-br from-teal-900/90 via-navy-900 to-indigo-950 rounded-2xl p-7 text-white border border-teal-500/30 flex flex-col justify-between relative overflow-hidden"
          >
            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-teal-500/20 text-teal-300 border border-teal-500/40 mb-3">
                <Layers className="w-3.5 h-3.5" />
                The PharmaLead AI Paradigm
              </div>
              <h3 className="text-2xl font-bold tracking-tight text-white mb-3">
                Replacing Guesswork with Deterministic Evidence & Live Verification
              </h3>
              <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-2xl mb-6">
                PharmaLead AI resolves these industry bottlenecks by anchoring every hospital lead, stakeholder role, buying signal, and communication claim to audit-grade source documents.
              </p>
            </div>

            <div className="relative z-10 flex flex-wrap items-center gap-4 pt-4 border-t border-white/10">
              <a
                href="#solution"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-navy-950 font-semibold text-sm transition-colors shadow-sm"
              >
                Explore The Solution Architecture
                <ArrowRight className="w-4 h-4" />
              </a>
              <span className="text-xs text-teal-200/80">
                Grounded Knowledge Graph • Multi-Signal Intent • CDSCO Compliance Guard
              </span>
            </div>

            {/* Background ambient glow */}
            <div className="absolute -right-16 -bottom-16 w-64 h-64 bg-teal-500/20 rounded-full blur-3xl pointer-events-none" />
          </motion.div>
        </div>
      </div>
    </section>
  );
};
