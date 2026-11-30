import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { 
  BookOpen, 
  FileText, 
  Code2, 
  Download, 
  ArrowRight, 
  ExternalLink,
  Shield,
  Layers,
  CheckCircle,
  FileCode
} from 'lucide-react';
import { SpotlightCard } from '@/components/ui/reactbits/SpotlightCard';

export const ResourceCenterSection: React.FC = () => {
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  const resources = [
    {
      id: 'res-whitepaper-1',
      title: 'Eliminating Hallucinations in Pharmaceutical Lead Intelligence',
      category: 'Technical Whitepaper',
      type: 'PDF • 24 Pages',
      description:
        'A comprehensive architectural review of deterministic graph verification vs. generative LLM extraction in high-stakes life sciences commercial workflows.',
      badge: 'Core Architecture',
      icon: FileText,
      accent: 'rgba(13, 148, 136, 0.12)',
    },
    {
      id: 'res-regulatory-1',
      title: 'CDSCO & DPDP Compliance Guide for Commercial Data Systems',
      category: 'Regulatory Brief',
      type: 'PDF • 18 Pages',
      description:
        'Framework for handling public healthcare registry filings, hospital licensing verification, and field representative communication audit trails under Indian regulatory statutes.',
      badge: 'Compliance Blueprint',
      icon: Shield,
      accent: 'rgba(99, 102, 241, 0.12)',
    },
    {
      id: 'res-api-1',
      title: 'PharmaLead AI Enterprise API Contracts & Schema Specification',
      category: 'Developer Reference',
      type: 'OpenAPI 3.1 • JSON/YAML',
      description:
        'Technical specifications for integrating PharmaLead AI Evidence Graph and Buying Intent Radar endpoints into Veeva CRM, Salesforce Health Cloud, and custom data lakes.',
      badge: 'API & Integrations',
      icon: FileCode,
      accent: 'rgba(6, 182, 212, 0.12)',
    },
    {
      id: 'res-playbook-1',
      title: 'The Hospital Buying Committee Engagement Playbook',
      category: 'Commercial Strategy',
      type: 'PDF • 32 Pages',
      description:
        'Actionable strategies for aligning Clinical, Biomedical, Finance, and Procurement stakeholders on capital equipment and high-value oncology therapeutics.',
      badge: 'Commercial Best Practices',
      icon: BookOpen,
      accent: 'rgba(16, 185, 129, 0.12)',
    },
  ];

  const handleDownload = (resTitle: string) => {
    setDownloadNotice(resTitle);
    setTimeout(() => {
      setDownloadNotice(null);
    }, 4000);
  };

  return (
    <section id="resources" className="py-24 bg-white dark:bg-navy-900 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800/60 mb-4">
            <BookOpen className="w-3.5 h-3.5" />
            Knowledge & Governance
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Enterprise Resource Center & Technical Specifications
          </h2>
          <p className="mt-4 text-lg text-slate-600 dark:text-slate-400">
            Access architectural whitepapers, regulatory compliance blueprints, and production API integration contracts.
          </p>
        </div>

        {/* Download notification pill */}
        {downloadNotice && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 p-3.5 rounded-xl bg-teal-50 dark:bg-teal-950/80 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200 text-xs sm:text-sm flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>
                Demonstration Download Initiated: <strong>{downloadNotice}</strong> (Architecture Specification Dossier)
              </span>
            </div>
            <span className="text-[11px] text-teal-600 dark:text-teal-400 font-mono">
              Enterprise Verified
            </span>
          </motion.div>
        )}

        {/* 4 Resource Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
          {resources.map((res, idx) => {
            const Icon = res.icon;
            return (
              <motion.div
                key={res.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.4, delay: idx * 0.1 }}
              >
                <SpotlightCard
                  spotlightColor={res.accent}
                  spotlightSize={350}
                  className="p-7 sm:p-8 h-full flex flex-col justify-between border-slate-200 dark:border-navy-800 shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-navy-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-navy-700">
                        {res.badge}
                      </span>
                      <span className="text-xs font-mono text-slate-400">
                        {res.type}
                      </span>
                    </div>

                    <div className="flex items-start gap-4 mb-3">
                      <div className="w-12 h-12 rounded-xl bg-teal-50 dark:bg-navy-800 border border-teal-100 dark:border-navy-700 flex items-center justify-center text-teal-600 dark:text-teal-400 shrink-0">
                        <Icon className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                          {res.category}
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                          {res.title}
                        </h3>
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400 mb-6">
                      {res.description}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-100 dark:border-navy-800 flex items-center justify-between">
                    <span className="text-xs text-slate-400">
                      Free Enterprise Access
                    </span>
                    <button
                      onClick={() => handleDownload(res.title)}
                      className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-navy-800 hover:bg-teal-600 hover:text-white dark:hover:bg-teal-600 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Dossier</span>
                    </button>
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
