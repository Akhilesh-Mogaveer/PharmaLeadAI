import React from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Database,
  EyeOff,
  ShieldAlert,
  TrendingDown,
} from 'lucide-react';
import { SpotlightCard } from '@/components/ui/reactbits/SpotlightCard';

export const IndustryChallengesSection: React.FC = () => {
  const challenges = [
    {
      id: 'fragmented-leads',
      icon: Database,
      badge: 'Data Fragmentation',
      title: 'Scattered Lead Records',
      description:
        'Commercial teams lose hours piecing together hospital expansions, state tender portals, and distributor spreadsheets.',
      impact: 'Manual dossier compilation slows territory response.',
      accent: 'rgba(239, 68, 68, 0.12)',
      tagColor: 'text-red-700 dark:text-red-400 bg-red-100 dark:bg-red-950/60 border-red-200 dark:border-red-800/60',
    },
    {
      id: 'hidden-intent',
      icon: EyeOff,
      badge: 'Procurement Blindness',
      title: 'Late Buying Signals',
      description:
        'Hospital expansions, diagnostic accreditations, and GeM tenders surface only after specifications are already locked.',
      impact: 'Delayed entry into high-value institutional RFPs.',
      accent: 'rgba(217, 119, 6, 0.12)',
      tagColor: 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/40 border-amber-300 dark:border-amber-700/60',
    },
    {
      id: 'compliance-risks',
      icon: ShieldAlert,
      badge: 'Regulatory Exposure',
      title: 'Unchecked Promotional Claims',
      description:
        'Outbound emails with unapproved comparisons or missing IVD disclaimers create UCPMP and CDSCO audit exposure.',
      impact: 'Requires pre-flight human compliance verification.',
      accent: 'rgba(239, 68, 68, 0.14)',
      tagColor: 'text-rose-700 dark:text-rose-400 bg-rose-100 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/60',
    },
  ];

  return (
    <section id="challenges" className="py-20 bg-slate-50 dark:bg-navy-950/70 relative border-b border-slate-200 dark:border-navy-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-red-100/80 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/50 mb-4">
            <AlertTriangle className="w-3.5 h-3.5" />
            Industry Realities
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Core Hurdles in Life Sciences Commercialization
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {challenges.map((challenge, idx) => {
            const Icon = challenge.icon;
            return (
              <motion.div
                key={challenge.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.4, delay: idx * 0.1 }}
              >
                <SpotlightCard
                  spotlightColor={challenge.accent}
                  spotlightSize={320}
                  className="h-full p-6 sm:p-7 flex flex-col justify-between hover:shadow-lg dark:hover:shadow-navy-900/50 transition-shadow"
                >
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-navy-800 border border-slate-200 dark:border-navy-700 flex items-center justify-center text-slate-700 dark:text-slate-200 shadow-sm">
                        <Icon className="w-6 h-6" />
                      </div>
                      <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${challenge.tagColor}`}>
                        {challenge.badge}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2.5">
                      {challenge.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400 mb-6">
                      {challenge.description}
                    </p>
                  </div>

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
        </div>
      </div>
    </section>
  );
};
