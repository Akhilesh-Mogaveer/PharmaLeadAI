import React from 'react';
import {
  FileUp,
  Cpu,
  BarChart3,
  Kanban,
  TrendingUp,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const WorkflowProcessSection: React.FC = () => {
  const navigate = useNavigate();

  const STEPS = [
    {
      step: '01',
      title: 'Lead Capture',
      badge: 'Multi-Channel Ingestion',
      icon: FileUp,
      color: 'text-teal-600 dark:text-teal-400',
      bgColor: 'bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800',
      description:
        'Capture leads via digital hospital inquiries, uploaded business cards, tender gazettes, and bulk enterprise CSV spreadsheets.',
      actionLink: '/capture',
    },
    {
      step: '02',
      title: 'Data Intelligence',
      badge: 'Registry Triangulation',
      icon: Cpu,
      color: 'text-indigo-600 dark:text-indigo-400',
      bgColor: 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800',
      description:
        'Enrich hospital entities against authoritative Indian medical registries (NABH, NMC, CDSCO). Build an evidence provenance graph.',
      actionLink: '/leads/LEAD-1001/evidence',
    },
    {
      step: '03',
      title: 'Lead Qualification',
      badge: 'Explainable 0-100 Scoring',
      icon: BarChart3,
      color: 'text-blue-600 dark:text-blue-400',
      bgColor: 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800',
      description:
        'Score accounts by bed capacity, therapeutic focus, and readiness. Review automated evidence gaps before committing commercial time.',
      actionLink: '/leads',
    },
    {
      step: '04',
      title: 'Opportunity Management',
      badge: 'Buying Committee Mapping',
      icon: Kanban,
      color: 'text-purple-600 dark:text-purple-400',
      bgColor: 'bg-purple-50 dark:bg-purple-950/60 border-purple-200 dark:border-purple-800',
      description:
        'Track deal stages through an 8-milestone B2B Kanban. Map decision-makers, champions, and procurement stakeholders to prevent stalls.',
      actionLink: '/opportunities',
    },
    {
      step: '05',
      title: 'Business Growth',
      badge: 'Compliant Execution',
      icon: TrendingUp,
      color: 'text-emerald-600 dark:text-emerald-400',
      bgColor: 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800',
      description:
        'Generate compliant pre-call dossiers, review promotional claims against UCPMP standards, and execute predictable rate agreements.',
      actionLink: '/overview',
    },
  ];

  return (
    <section id="how-it-works" className="py-20 md:py-28 bg-white dark:bg-navy-950 border-b border-slate-200/80 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold uppercase tracking-wider">
            <span>End-to-End Execution Flow</span>
          </div>

          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            How PharmaLead AI Works
          </h2>

          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
            A seamless five-stage pipeline designed to transform raw institutional healthcare inquiries into verified, compliant, high-revenue commercial contracts.
          </p>
        </div>

        {/* 5-Step Pipeline Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 relative">
          {STEPS.map((s, idx) => {
            const Icon = s.icon;
            return (
              <div
                key={s.step}
                onClick={() => navigate(s.actionLink)}
                className="group p-5 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/60 hover:bg-white dark:hover:bg-slate-900 hover:border-teal-500 transition-all duration-200 shadow-2xs hover:shadow-lg cursor-pointer flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-slate-400 group-hover:text-teal-600 transition-colors">
                      STAGE {s.step}
                    </span>
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center border ${s.bgColor} ${s.color}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>

                  <div>
                    <h4 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors">
                      {s.title}
                    </h4>
                    <span className="text-[10px] font-mono text-slate-500 font-semibold block mt-0.5">
                      {s.badge}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {s.description}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300 group-hover:text-teal-600 transition-colors">
                  <span>Explore Stage</span>
                  <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
