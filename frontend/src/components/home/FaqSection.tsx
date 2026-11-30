import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  HelpCircle, 
  Search, 
  ChevronDown, 
  X, 
  ShieldCheck, 
  Network, 
  Radar, 
  Lock,
  ArrowRight
} from 'lucide-react';

interface FaqItem {
  id: string;
  category: 'evidence' | 'intent' | 'compliance' | 'integration' | 'general';
  question: string;
  answer: string;
}

export const FaqSection: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({
    'faq-1': true, // open first by default
  });

  const faqs: FaqItem[] = [
    {
      id: 'faq-1',
      category: 'evidence',
      question: 'How does PharmaLead AI prevent hallucinations in healthcare lead intelligence?',
      answer:
        'Unlike general LLM scrapers that guess contact information or facility metrics, PharmaLead AI uses a deterministic Evidence Graph. Every hospital entity, bed count, and specialty accreditation is anchored to verifiable public filings—such as CDSCO registrations, state government gazette tender records, NABH/NABL registries, and corporate filings. If multiple sources conflict (e.g. bed count disparities), the platform does not invent an average; it presents conflicting source citations side-by-side for human verification.',
    },
    {
      id: 'faq-2',
      category: 'intent',
      question: 'What is the strict distinction between observed signals and inferred buying intent?',
      answer:
        'We enforce a hard boundary between observed facts and statistical inferences. An "Observed Signal" is an objective, timestamped event (such as a published public hospital tender for a 128-slice CT scanner or a NABL molecular lab accreditation notice). An "Inferred Intent" is an algorithmic confidence score that estimates procurement timing based on historical replacement cycles and capex trends. In the UI, these are visually distinct with explicit badges so commercial reps never mistake an inference for a confirmed tender.',
    },
    {
      id: 'faq-3',
      category: 'compliance',
      question: 'How does Communication Compliance Guard audit sales pitches and emails?',
      answer:
        'The Communication Review Studio checks outbound outreach drafts against approved pharmaceutical product dossiers and regional regulatory guidelines (CDSCO, UCPMP). It identifies unapproved comparative efficacy claims, missing mandatory contraindication disclaimers, or off-label promotional phrasing. Flagged items receive Critical, Warning, or Advisory severity ratings along with one-click compliant phrasing corrections before dispatch.',
    },
    {
      id: 'faq-4',
      category: 'integration',
      question: 'Can PharmaLead AI synchronize bidirectionally with Veeva CRM and Salesforce Health Cloud?',
      answer:
        'Yes. PharmaLead AI is built with an API-first headless architecture. Our verified lead records, buying signals, and committee relationship structures sync via pre-built connectors into Veeva CRM, Salesforce Health Cloud, and Microsoft Dynamics 365. Enriched stakeholder profiles and compliance audit records are pushed directly to your account objects.',
    },
    {
      id: 'faq-5',
      category: 'compliance',
      question: 'Is PharmaLead AI compliant with India’s DPDP Act 2023, HIPAA, and life sciences data standards?',
      answer:
        'PharmaLead AI processes strictly public, business, and regulatory data records (e.g., licensed institutional contacts and official tender notices). It does not scrape or store Personal Health Information (PHI) or private consumer data. All data transit is encrypted with TLS 1.3, at-rest storage uses AES-256 encryption, and our architecture adheres to India DPDP Act 2023 principles and global life-sciences data governance standards.',
    },
    {
      id: 'faq-6',
      category: 'general',
      question: 'How does Buying Committee Intelligence determine stakeholder coverage health?',
      answer:
        'Healthcare purchasing decisions typically require 6 institutional roles: Decision Maker, Procurement Head, Technical Evaluator, Finance Controller, Clinical/Lab Evaluator, and Internal Champion. PharmaLead AI tracks which of these roles have been confirmed on an account versus which roles remain unverified or unassigned. Deals with under 50% coverage are flagged as high risk for deal slippage.',
    },
    {
      id: 'faq-7',
      category: 'integration',
      question: 'Can PharmaLead AI be deployed in dedicated private VPCs or on-premise environments?',
      answer:
        'Yes. For large enterprise pharmaceutical manufacturers and healthcare conglomerates with strict internal data residency mandates, PharmaLead AI offers dedicated single-tenant VPC deployments across AWS (Mumbai/Hyderabad), Azure, or Google Cloud Platform, including support for isolated air-gapped indexing pipelines.',
    },
  ];

  const categories = [
    { id: 'all', label: 'All Questions' },
    { id: 'evidence', label: 'Evidence & Provenance' },
    { id: 'intent', label: 'Buying Intent' },
    { id: 'compliance', label: 'Compliance & Regulatory' },
    { id: 'integration', label: 'CRM & Enterprise Integration' },
  ];

  const filteredFaqs = useMemo(() => {
    return faqs.filter((faq) => {
      const matchesCategory = activeCategory === 'all' || faq.category === activeCategory;
      const matchesSearch =
        faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
        faq.answer.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [faqs, activeCategory, searchQuery]);

  const toggleFaq = (id: string) => {
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <section id="faq" className="py-24 bg-slate-50 dark:bg-navy-950/70 relative border-b border-slate-200 dark:border-navy-800">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800/60 mb-4">
            <HelpCircle className="w-3.5 h-3.5" />
            Frequently Asked Questions
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Answers for Life Sciences Leaders
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-400">
            Everything you need to know about deterministic evidence, compliance safeguards, and enterprise deployment.
          </p>
        </div>

        {/* Search Bar */}
        <div className="relative mb-8">
          <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search questions (e.g. hallucinations, CDSCO, Veeva CRM, intent score)..."
            className="w-full pl-12 pr-10 py-3.5 rounded-xl bg-white dark:bg-navy-900 border border-slate-300 dark:border-navy-750 text-slate-900 dark:text-white placeholder-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 shadow-sm"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-10">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeCategory === cat.id
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'bg-white dark:bg-navy-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-navy-800 hover:bg-slate-100 dark:hover:bg-navy-800'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* FAQ Accordion List */}
        <div className="space-y-4">
          {filteredFaqs.length === 0 ? (
            <div className="text-center py-12 bg-white dark:bg-navy-900 rounded-2xl border border-slate-200 dark:border-navy-800">
              <HelpCircle className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="text-slate-600 dark:text-slate-400 text-sm">
                No questions found matching "{searchQuery}".
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setActiveCategory('all');
                }}
                className="mt-3 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline"
              >
                Reset filters
              </button>
            </div>
          ) : (
            filteredFaqs.map((faq) => {
              const isOpen = !!openIds[faq.id];
              return (
                <div
                  key={faq.id}
                  className="rounded-2xl border border-slate-200 dark:border-navy-800 bg-white dark:bg-navy-900 overflow-hidden transition-all duration-200 shadow-sm"
                >
                  <button
                    onClick={() => toggleFaq(faq.id)}
                    className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 cursor-pointer focus:outline-none"
                  >
                    <span className="text-base font-bold text-slate-900 dark:text-white">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-teal-600 dark:text-teal-400' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25, ease: 'easeInOut' }}
                      >
                        <div className="px-6 pb-6 pt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-navy-800/80">
                          {faq.answer}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })
          )}
        </div>

        {/* Have more questions footer */}
        <div className="mt-12 text-center p-6 rounded-2xl bg-slate-100/70 dark:bg-navy-900/40 border border-slate-200 dark:border-navy-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-left">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Have specific regulatory or compliance requirements?
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Our clinical solutions engineering team can review your custom data architecture.
            </p>
          </div>
          <a
            href="#demo"
            className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-semibold text-xs transition-colors shrink-0 inline-flex items-center gap-1.5"
          >
            <span>Speak with Solutions Architect</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </section>
  );
};
