import React from 'react';
import { motion } from 'framer-motion';
import { 
  FileCheck2, 
  TrendingUp, 
  Users2, 
  ShieldAlert, 
  Award, 
  CheckCircle,
  BarChart3,
  Clock,
  Sparkles
} from 'lucide-react';
import { SpotlightCard } from '@/components/ui/reactbits/SpotlightCard';
import { CountUp } from '@/components/ui/reactbits/CountUp';

export const BusinessBenefitsSection: React.FC = () => {
  const metrics = [
    {
      value: 100,
      suffix: '%',
      label: 'Traceable Evidence',
      sublabel: 'Every entity, contact, and signal backed by regulatory citations',
      icon: FileCheck2,
      color: 'teal',
    },
    {
      value: 3.4,
      suffix: 'x',
      decimals: 1,
      label: 'Faster Opportunity Discovery',
      sublabel: 'Detect hospital tenders and expansions before competitor awareness',
      icon: TrendingUp,
      color: 'cyan',
    },
    {
      value: 68,
      suffix: '%',
      label: 'Higher Committee Coverage',
      sublabel: 'Identify all 6 institutional buyer roles on high-value accounts',
      icon: Users2,
      color: 'indigo',
    },
    {
      value: 0,
      suffix: '',
      label: 'Compliance Violations',
      sublabel: 'Pre-dispatch automated audits eliminate unapproved marketing claims',
      icon: ShieldAlert,
      color: 'emerald',
    },
  ];

  const stories = [
    {
      title: 'Evidence Traceability Eliminates Wasted Cycles',
      description:
        'Traditional B2B lists waste rep capacity with disconnected and outdated phone numbers. PharmaLead AI connects every hospital to its actual CDSCO license, bed capacity filing, and active clinical trials.',
      comparison: {
        before: 'Static list with 28% obsolete emails and fabricated bed counts',
        after: 'Deterministic graph connecting canonical entities to state licensing',
      },
      icon: CheckCircle,
    },
    {
      title: 'Precision Timing via Real-Time Intent Signals',
      description:
        'Instead of cold outreach, sales reps receive instant alerts when a target hospital files for an oncology radiation bunker permit or publishes a diagnostic reagent procurement tender.',
      comparison: {
        before: 'Reaching out months after hospital procurement RFP has locked specs',
        after: 'Engaging within 48 hours of initial expansion notice and tender publication',
      },
      icon: Clock,
    },
    {
      title: 'Navigating the Entire Hospital Buying Committee',
      description:
        'High-value pharmaceutical and medical equipment sales fail when only one clinician is engaged. PharmaLead AI maps the complete matrix of Clinical, Technical, Procurement, and Financial stakeholders.',
      comparison: {
        before: 'Single-threaded conversations stalling at procurement review',
        after: 'Full multi-stakeholder consensus tracking and coverage health scoring',
      },
      icon: BarChart3,
    },
  ];

  return (
    <section id="benefits" className="py-24 bg-white dark:bg-navy-900 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800/60 mb-4">
            <Award className="w-3.5 h-3.5" />
            Quantifiable ROI
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Transforming Life Sciences Commercial Operations
          </h2>
          <p className="mt-4 text-lg text-slate-600 dark:text-slate-400">
            Delivering measurable improvements across deal velocity, pipeline precision, and regulatory risk reduction.
          </p>
        </div>

        {/* 4 Animated Metric Counters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
          {metrics.map((m, idx) => {
            const Icon = m.icon;
            return (
              <motion.div
                key={m.label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.4, delay: idx * 0.1 }}
              >
                <SpotlightCard
                  spotlightColor="rgba(13, 148, 136, 0.15)"
                  spotlightSize={300}
                  className="p-6 text-center h-full flex flex-col justify-between border-slate-200 dark:border-navy-800"
                >
                  <div>
                    <div className="w-12 h-12 rounded-xl bg-teal-50 dark:bg-navy-800 border border-teal-100 dark:border-navy-700 mx-auto flex items-center justify-center text-teal-600 dark:text-teal-400 mb-4 shadow-sm">
                      <Icon className="w-6 h-6" />
                    </div>
                    <div className="text-4xl sm:text-5xl font-black text-slate-900 dark:text-white mb-2 tracking-tight">
                      <CountUp
                        to={m.value}
                        decimals={m.decimals || 0}
                        suffix={m.suffix}
                        duration={2.2}
                      />
                    </div>
                    <div className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-1">
                      {m.label}
                    </div>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                    {m.sublabel}
                  </div>
                </SpotlightCard>
              </motion.div>
            );
          })}
        </div>

        {/* Visual Storytelling: Before vs After Comparisons */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {stories.map((story, idx) => {
            const Icon = story.icon;
            return (
              <motion.div
                key={story.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.4, delay: idx * 0.15 }}
                className="bg-slate-50 dark:bg-navy-950/60 rounded-2xl p-6 sm:p-7 border border-slate-200 dark:border-navy-800 flex flex-col justify-between"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-750 flex items-center justify-center text-teal-600 dark:text-teal-400 mb-4 shadow-sm">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2.5">
                    {story.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
                    {story.description}
                  </p>
                </div>

                <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-navy-800 text-xs">
                  <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-red-800 dark:text-red-300">
                    <span className="font-bold">Traditional Approach: </span>
                    {story.comparison.before}
                  </div>
                  <div className="p-2.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-900/50 text-teal-900 dark:text-teal-300">
                    <span className="font-bold">With PharmaLead AI: </span>
                    {story.comparison.after}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
