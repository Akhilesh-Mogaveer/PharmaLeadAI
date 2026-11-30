import React from 'react';
import {
  CheckCircle2,
  ShieldCheck,
  Award,
  Zap,
  Lock,
  Database,
  BarChart2,
  Users2,
  FileCheck,
} from 'lucide-react';

export const WhyPharmaLeadSection: React.FC = () => {
  const ADVANTAGES = [
    {
      icon: Database,
      title: 'Evidence-Driven Over Generative Guessing',
      description:
        'Generic AI platforms invent contacts and inflate lead scores with hallucinations. PharmaLead AI strictly grounds every data point in verifiable NMC registries, NABH accreditations, and state tender bulletins.',
    },
    {
      icon: BarChart2,
      title: 'Calibrated Healthcare Lead Prioritization',
      description:
        'Our 0-100 scoring engine is purpose-built for life sciences commercial cycles—factoring in bed volume, ICU capacity, NABL status, and therapeutic focus rather than generic web clicks.',
    },
    {
      icon: Users2,
      title: 'Complete Buying Committee Visibility',
      description:
        'Eliminate blind spots by mapping champions, clinical specialists, medical directors, and procurement controllers. Know who signs, who evaluates, and who can block the sale.',
    },
    {
      icon: ShieldCheck,
      title: 'Responsible Promotional Communication Governance',
      description:
        'Built-in pre-flight compliance guard ensures all outbound representative emails comply with UCPMP 2024 §4.2 and CDSCO labeling norms before external transmission.',
    },
    {
      icon: Lock,
      title: 'Enterprise-Grade Healthcare Data Governance',
      description:
        'Complete DPDP 2023 compliance with immutable access audit trails, role-based access control, cryptographic reviewer signatures, and zero automated email dispatch.',
    },
  ];

  return (
    <section id="why-pharmalead" className="py-20 md:py-28 bg-white dark:bg-navy-950 border-b border-slate-200/80 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold uppercase tracking-wider">
            <span>The Enterprise Advantage</span>
          </div>

          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Why Leading Life Sciences Commercial Teams Choose PharmaLead AI
          </h2>

          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
            Commercializing therapies, diagnostics, and medical devices in regulated healthcare markets requires evidence, governance, and multi-stakeholder coordination.
          </p>
        </div>

        {/* 5 Advantages Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {ADVANTAGES.map((adv, idx) => {
            const Icon = adv.icon;
            return (
              <div
                key={idx}
                className="p-6 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/60 space-y-3 shadow-2xs hover:shadow-md transition-shadow"
              >
                <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 flex items-center justify-center text-teal-600 dark:text-teal-400">
                  <Icon className="w-5 h-5" />
                </div>

                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {adv.title}
                </h3>

                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {adv.description}
                </p>
              </div>
            );
          })}

          {/* Compliance & Security Card */}
          <div className="p-6 rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-gradient-to-br from-indigo-50/50 to-teal-50/50 dark:from-indigo-950/40 dark:to-teal-950/40 space-y-3 shadow-2xs">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>

            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              CDSCO, UCPMP & DPDP Aligned
            </h3>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Designed from the ground up to support Indian pharmaceutical marketing compliance regulations, hospital data sovereignty, and ethical commercial engagement standards.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
