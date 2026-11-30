import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Building2, 
  Pill, 
  FlaskConical, 
  Truck, 
  CheckCircle2, 
  ArrowRight,
  TrendingUp,
  Shield,
  Layers,
  Sparkles
} from 'lucide-react';
import { SpotlightCard } from '@/components/ui/reactbits/SpotlightCard';

export const IndustrySolutionsSection: React.FC = () => {
  const [activeSector, setActiveSector] = useState<number>(0);

  const sectors = [
    {
      id: 'pharma',
      icon: Pill,
      name: 'Pharmaceutical Manufacturers',
      role: 'Brand Teams, Market Access & Institutional Sales',
      headline: 'Accelerate Formulary Inclusion & Clinical Uptake with Grounded Evidence',
      description:
        'Help institutional sales forces navigate hospital formulary committees, anticipate therapeutic switch tenders, and equip field representatives with 100% compliant, pre-verified scientific dossiers.',
      benefits: [
        'Identify hospital therapeutic formulary review windows 60–90 days in advance',
        'Map clinical Key Opinion Leaders (KOLs) and departmental heads within target hospitals',
        'Enforce CDSCO promotional compliance guardrails on every field representative message',
        'Direct CRM synchronization with Veeva CRM and Salesforce Health Cloud',
      ],
      kpi: '3.4x Faster Formulary Review Initiation',
      tagColor: 'text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800/60',
    },
    {
      id: 'hospitals',
      icon: Building2,
      name: 'Hospital Networks & Health Systems',
      role: 'Procurement Heads, Biomedical Directors & C-Suite',
      headline: 'Streamline Capital Equipment Procurement & Supplier Verification',
      description:
        'Empower hospital buying groups to verify medical device vendors, compare competing technical specifications against regulatory approvals, and ensure transparent institutional purchasing.',
      benefits: [
        'Complete supplier evidence dossiers verifying CDSCO licenses & ISO certifications',
        'Centralized buying committee coordination across clinical, engineering, and finance roles',
        'Historical tender benchmarking for MRI, CT scanners, and catheterization labs',
        'Elimination of unverified vendor claims and conflicting device specs',
      ],
      kpi: '42% Reduction in Vendor Due Diligence Overhead',
      tagColor: 'text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800/60',
    },
    {
      id: 'diagnostics',
      icon: FlaskConical,
      name: 'Diagnostic Laboratories',
      role: 'Laboratory Directors, Operations & Commercial Pathology',
      headline: 'Capture High-Volume Reagent Contracts & New Center Openings',
      description:
        'Track molecular diagnostics center expansions, NABL accreditations, and high-throughput automated analyzer tenders across pathology networks and regional hospital chains.',
      benefits: [
        'Real-time alerts on laboratory expansion notices and accreditation filings',
        'Test volume forecasting correlated with regional disease burden data',
        'Targeted procurement matching for automated immunoassay and NGS sequencers',
        'Verified stakeholder profiles for Chief Pathologists and Lab Administrators',
      ],
      kpi: '68% Increase in Lead-to-Meeting Conversion',
      tagColor: 'text-cyan-700 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/60 border-cyan-200 dark:border-cyan-800/60',
    },
    {
      id: 'distributors',
      icon: Truck,
      name: 'Distributors & Channel Partners',
      role: 'Commercial Directors, Tender Managers & Channel Heads',
      headline: 'Maximize Regional Tender Win Rates & Channel Coverage',
      description:
        'Enable medical distributors to detect public procurement tenders days before competitors, align bidding documentation with tender criteria, and coordinate seamlessly with pharmaceutical principals.',
      benefits: [
        'State-by-state tender aggregation and predictive bidding viability scoring',
        'Pre-populated technical bid compliance checklists and mandatory regulatory attachments',
        'Hospital branch mapping to prevent territory overlap across authorized sub-dealers',
        'Instant pipeline updates and opportunity stage tracking for principal reporting',
      ],
      kpi: '2.8x Expansion in Regional Tender Participation',
      tagColor: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800/60',
    },
  ];

  const current = sectors[activeSector];

  return (
    <section id="solutions" className="py-24 bg-slate-50 dark:bg-navy-950/70 relative border-b border-slate-200 dark:border-navy-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800/60 mb-4">
            <Layers className="w-3.5 h-3.5" />
            Tailored Industry Solutions
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Engineered for the Full Life Sciences Ecosystem
          </h2>
          <p className="mt-4 text-lg text-slate-600 dark:text-slate-400">
            Whether you are a global pharmaceutical enterprise or an authorized regional medical distributor, PharmaLead AI powers verified commercial growth.
          </p>
        </div>

        {/* Sector Tabs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-12">
          {sectors.map((sec, idx) => {
            const Icon = sec.icon;
            const isSelected = activeSector === idx;
            return (
              <button
                key={sec.id}
                onClick={() => setActiveSector(idx)}
                className={`p-4 sm:p-5 rounded-2xl text-left transition-all duration-200 border cursor-pointer ${
                  isSelected
                    ? 'bg-white dark:bg-navy-900 border-teal-500 shadow-md ring-2 ring-teal-500/20'
                    : 'bg-white/60 dark:bg-navy-900/40 border-slate-200 dark:border-navy-800 hover:bg-white dark:hover:bg-navy-900'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${
                    isSelected
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 dark:bg-navy-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white mb-1">
                  {sec.name}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                  {sec.role}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Sector Showcase */}
        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.3 }}
          >
            <SpotlightCard
              spotlightColor="rgba(13, 148, 136, 0.14)"
              spotlightSize={450}
              className="p-8 sm:p-12 border border-slate-200 dark:border-navy-800 shadow-sm"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-7">
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`text-xs font-semibold px-3 py-1 rounded-full border ${current.tagColor}`}>
                      {current.role}
                    </span>
                  </div>
                  <h3 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mb-4 leading-tight">
                    {current.headline}
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400 text-base leading-relaxed mb-6">
                    {current.description}
                  </p>

                  <div className="space-y-3 mb-8">
                    {current.benefits.map((b) => (
                      <div key={b} className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
                        <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <a
                      href="#demo"
                      className="px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-sm transition-colors shadow-sm inline-flex items-center gap-2"
                    >
                      <span>Request Solution Brief for {current.name}</span>
                      <ArrowRight className="w-4 h-4" />
                    </a>
                  </div>
                </div>

                <div className="lg:col-span-5 flex flex-col justify-center">
                  <div className="bg-gradient-to-br from-navy-900 to-indigo-950 p-8 rounded-2xl text-white border border-teal-500/30 relative overflow-hidden shadow-xl">
                    <div className="relative z-10">
                      <div className="text-xs uppercase tracking-wider font-semibold text-teal-300 mb-2">
                        Demonstrated Commercial Impact
                      </div>
                      <div className="text-3xl sm:text-4xl font-extrabold text-white mb-3">
                        {current.kpi}
                      </div>
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        Measured across benchmark pilot deployments comparing manual prospecting vs. PharmaLead AI evidence-linked opportunity management.
                      </p>
                    </div>

                    <div className="mt-8 pt-6 border-t border-white/10 relative z-10 flex items-center justify-between text-xs text-teal-200/90">
                      <span className="flex items-center gap-1.5">
                        <Shield className="w-4 h-4 text-teal-400" />
                        CDSCO & DPDP Compliant
                      </span>
                      <span>Prototype Evidence</span>
                    </div>

                    {/* Subtle decorative glow */}
                    <div className="absolute -right-12 -top-12 w-48 h-48 bg-teal-500/20 rounded-full blur-2xl pointer-events-none" />
                  </div>
                </div>
              </div>
            </SpotlightCard>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
};
