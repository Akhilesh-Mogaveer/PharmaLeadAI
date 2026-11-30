import React from 'react';
import {
  Network,
  Radio,
  Users,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  TrendingUp,
  FileCheck2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const PlatformOverviewSection: React.FC = () => {
  const navigate = useNavigate();

  const PILLARS = [
    {
      id: 'evidence',
      icon: Network,
      title: 'Evidence-Grounded Intelligence',
      subtitle: 'Multi-Signal Registry Provenance',
      description:
        'Triangulate hospital registrations, doctor credentials, and bed capacities across authoritative Indian healthcare directories (NMC, NABH, State Health Gazettes). Every data point links directly to its verified origin with zero generative hallucinations.',
      badge: 'Zero Hallucinations',
      badgeColor: 'bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border-teal-200 dark:border-teal-800',
      actionLink: '/leads/LEAD-1001/evidence',
      actionLabel: 'Inspect Evidence Graph',
    },
    {
      id: 'intent',
      icon: Radio,
      title: 'Pharmaceutical Buying Intent Radar',
      subtitle: 'Real-Time Procurement & Tender Signals',
      description:
        'Continuous surveillance of public tender bulletins, private hospital bed additions, oncology center expansions, and automated lab procurement notices. Strictly separates verified observed facts from heuristic commercial intent scores.',
      badge: 'Real-Time Surveillance',
      badgeColor: 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
      actionLink: '/intent-radar',
      actionLabel: 'Explore Intent Radar',
    },
    {
      id: 'committee',
      icon: Users,
      title: 'Buying Committee Intelligence',
      subtitle: 'Stakeholder Influence & Role Coverage',
      description:
        'Map complex multi-disciplinary hospital buying committees across 7 standardized roles: Clinical Evaluators, Internal Champions, Medical Directors, Finance Controllers, and Procurement. Immediately identify critical coverage gaps before negotiations stall.',
      badge: '7 Specialized Roles',
      badgeColor: 'bg-purple-50 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border-purple-200 dark:border-purple-800',
      actionLink: '/opportunities?oppId=OPP-301&tab=committee',
      actionLabel: 'View Committee Matrix',
    },
    {
      id: 'compliance',
      icon: ShieldCheck,
      title: 'Communication Compliance Guard',
      subtitle: 'Pre-Flight UCPMP & CDSCO Verification',
      description:
        'Pre-flight review studio for outbound commercial emails and clinical meeting materials. Scans against 6 statutory violation categories including unapproved promotional inducements (UCPMP §4.2), unsupported clinical claims, and missing IVD disclaimers.',
      badge: 'Statutory Protection',
      badgeColor: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
      actionLink: '/compliance?tab=studio',
      actionLabel: 'Open Review Studio',
    },
  ];

  return (
    <section className="py-20 md:py-28 bg-white dark:bg-navy-950 border-b border-slate-200/80 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold uppercase tracking-wider">
            <span>Unified Commercial Architecture</span>
          </div>

          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            One Platform. Smarter Commercial Intelligence.
          </h2>

          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
            Move beyond static CRM records to a dynamic intelligence engine built specifically for the complexities of regulated healthcare, institutional hospitals, and pharmaceutical formulary procurement.
          </p>
        </div>

        {/* 4 Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
          {PILLARS.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.id}
                className="group p-6 sm:p-8 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/60 hover:bg-white dark:hover:bg-slate-900 transition-all duration-200 shadow-2xs hover:shadow-xl hover:border-teal-500/80 dark:hover:border-teal-500/80 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-teal-600 dark:text-teal-400 group-hover:bg-teal-600 group-hover:text-white transition-colors shadow-2xs">
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${p.badgeColor}`}>
                      {p.badge}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors">
                      {p.title}
                    </h3>
                    <p className="text-xs font-semibold text-teal-700 dark:text-teal-400 mt-0.5">
                      {p.subtitle}
                    </p>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {p.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between">
                  <button
                    onClick={() => navigate(p.actionLink)}
                    className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-teal-600 dark:group-hover:text-teal-400 flex items-center gap-1.5 transition-colors"
                  >
                    <span>{p.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </button>
                  <span className="text-[10px] text-slate-400 font-mono">Enterprise Grade</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
