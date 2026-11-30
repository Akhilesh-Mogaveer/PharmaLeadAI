import React from 'react';
import { motion } from 'framer-motion';
import { 
  Network, 
  Radar, 
  Users2, 
  ShieldCheck, 
  CheckCircle2, 
  Layers, 
  ArrowRight,
  DatabaseZap,
  Lock,
  Workflow
} from 'lucide-react';
import { SpotlightCard } from '@/components/ui/reactbits/SpotlightCard';

export const OurSolutionSection: React.FC = () => {
  const pillars = [
    {
      icon: Network,
      title: 'Unified Evidence Graph Architecture',
      subtitle: 'Audit-Grade Lead Verification',
      description:
        'Connects healthcare entities, hospital licenses, verified clinicians, and registry filings into a deterministic relational graph. Conflicting records are flagged with side-by-side evidence comparison.',
      features: [
        'Deterministic node-edge evidence mapping',
        'Multi-source provenance auditing (CDSCO, State Gazettes)',
        'Conflict resolution console with source citation',
        'Canonical entity deduplication & licensing link',
      ],
      color: 'teal',
      badge: 'Core Foundation',
    },
    {
      icon: Radar,
      title: 'Multi-Signal Buying Intent Radar',
      subtitle: 'Early Procurement Detection',
      description:
        'Continuously listens for high-impact capital expenditure signals across hospital tenders, oncology wing construction permits, NABL lab accreditations, and bulk pharmaceutical RFPs.',
      features: [
        'Observed vs. inferred signal distinction',
        'Procurement timeline & urgency scoring',
        'Direct link to opportunity creation workflow',
        'State-by-state geographic radar heatmap',
      ],
      color: 'cyan',
      badge: 'Revenue Acceleration',
    },
    {
      icon: Users2,
      title: 'Buying Committee Intelligence',
      subtitle: 'Complete Decision-Maker Visibility',
      description:
        'Surfaces the entire healthcare procurement committee across 6 distinct institutional roles—from Chief Medical Officers to Biomedical Heads and Finance Directors—preventing single-threaded deal failure.',
      features: [
        'Institutional role hierarchy mapping',
        'Coverage gap analysis (identified vs. missing roles)',
        'Interaction logging across committee stakeholders',
        'Recommended next-step engagement playbooks',
      ],
      color: 'indigo',
      badge: 'Deal Velocity',
    },
    {
      icon: ShieldCheck,
      title: 'Communication Compliance Guard',
      subtitle: 'Automated Regulatory Safeguards',
      description:
        'Audits every promotional email, product spec sheet, and outreach draft against approved pharmaceutical dossiers before dispatch, highlighting unapproved claims or missing mandatory disclaimers.',
      features: [
        'Real-time regulatory claim verification',
        'Inline severity highlighting (Critical, Warning, Advisory)',
        'Suggested compliant phrasing corrections',
        'Full compliance audit trail for medical affairs sign-off',
      ],
      color: 'emerald',
      badge: 'Zero Risk',
    },
  ];

  return (
    <section id="solution" className="py-24 bg-white dark:bg-navy-900 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-20">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800/60 mb-4">
            <Workflow className="w-3.5 h-3.5" />
            Our Solution
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            An Integrated Commercial Intelligence Platform Built for Life Sciences
          </h2>
          <p className="mt-4 text-lg text-slate-600 dark:text-slate-400">
            PharmaLead AI unifies lead discovery, market intent, stakeholder alignment, and regulatory compliance into one coherent, enterprise-grade operating system.
          </p>
        </div>

        {/* 4 Pillars Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-16">
          {pillars.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <motion.div
                key={pillar.title}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.45, delay: idx * 0.1 }}
              >
                <SpotlightCard
                  spotlightColor={
                    pillar.color === 'teal'
                      ? 'rgba(13, 148, 136, 0.16)'
                      : pillar.color === 'cyan'
                      ? 'rgba(6, 182, 212, 0.16)'
                      : pillar.color === 'indigo'
                      ? 'rgba(99, 102, 241, 0.16)'
                      : 'rgba(16, 185, 129, 0.16)'
                  }
                  className="p-8 h-full flex flex-col justify-between border-slate-200/90 dark:border-navy-800 hover:border-teal-500/40 dark:hover:border-teal-500/40"
                >
                  <div>
                    {/* Top Bar */}
                    <div className="flex items-center justify-between mb-6">
                      <div className="w-14 h-14 rounded-2xl bg-teal-50 dark:bg-navy-800 border border-teal-100 dark:border-navy-700 flex items-center justify-center text-teal-600 dark:text-teal-400 shadow-sm">
                        <Icon className="w-7 h-7" />
                      </div>
                      <span className="text-xs font-semibold px-3 py-1 rounded-full bg-slate-100 dark:bg-navy-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-navy-700">
                        {pillar.badge}
                      </span>
                    </div>

                    <div className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400 mb-1">
                      {pillar.subtitle}
                    </div>
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-3">
                      {pillar.title}
                    </h3>
                    <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed mb-6">
                      {pillar.description}
                    </p>

                    {/* Key Capabilities */}
                    <div className="space-y-2.5 mb-8">
                      {pillar.features.map((feat) => (
                        <div key={feat} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                          <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 dark:border-navy-800/80 flex items-center justify-between">
                    <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-teal-500" />
                      Deterministic Verification
                    </span>
                    <a
                      href="#platform-explorer"
                      className="text-xs font-semibold text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300 inline-flex items-center gap-1 group"
                    >
                      Explore live console
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                    </a>
                  </div>
                </SpotlightCard>
              </motion.div>
            );
          })}
        </div>

        {/* Integration Banner */}
        <div className="rounded-2xl border border-slate-200 dark:border-navy-800 bg-slate-50 dark:bg-navy-950/60 p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-md">
              <DatabaseZap className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-base font-bold text-slate-900 dark:text-white">
                Seamless Enterprise Stack Integration
              </h4>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                PharmaLead AI integrates with Veeva CRM, Salesforce Health Cloud, SAP, and custom data lakes via bidirectional REST & GraphQL APIs.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <a
              href="#resources"
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-navy-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-800 transition-colors"
            >
              View API Contracts
            </a>
            <a
              href="#demo"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-teal-600 hover:bg-teal-500 text-white transition-colors shadow-sm"
            >
              Request Architecture Brief
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
