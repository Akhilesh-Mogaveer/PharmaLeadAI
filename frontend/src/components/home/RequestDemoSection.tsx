import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { 
  Send, 
  CheckCircle2, 
  Building2, 
  Mail, 
  User, 
  Users, 
  HelpCircle,
  AlertCircle,
  Lock,
  Sparkles
} from 'lucide-react';
import { SpotlightCard } from '@/components/ui/reactbits/SpotlightCard';

export const RequestDemoSection: React.FC = () => {
  const [formData, setFormData] = useState({
    fullName: '',
    workEmail: '',
    company: '',
    sector: 'pharma',
    teamSize: '10-50',
    notes: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!formData.fullName.trim()) errs.fullName = 'Full name is required';
    if (!formData.workEmail.trim()) {
      errs.workEmail = 'Work email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.workEmail)) {
      errs.workEmail = 'Please enter a valid email address';
    } else if (/@(gmail|yahoo|hotmail|outlook)\.com$/i.test(formData.workEmail)) {
      errs.workEmail = 'Please provide an enterprise work email (e.g. name@company.com)';
    }

    if (!formData.company.trim()) errs.company = 'Company or institution name is required';
    return errs;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    setErrors({});
    setIsSubmitting(true);

    setTimeout(() => {
      setIsSubmitting(false);
      setIsSubmitted(true);
    }, 1200);
  };

  return (
    <section id="demo" className="py-24 bg-slate-50 dark:bg-navy-950/80 relative border-t border-slate-200 dark:border-navy-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Column: Value Proposition & Security Notice */}
          <div className="lg:col-span-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider bg-teal-100 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800/60 mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              Enterprise Consultation
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
              Schedule a Tailored Commercial Intelligence Walkthrough
            </h2>
            <p className="mt-4 text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed mb-8">
              See how PharmaLead AI maps target hospital buying committees, extracts verified tender signals, and guarantees CDSCO compliance for your commercial portfolio.
            </p>

            <div className="space-y-4 mb-8">
              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-teal-100 dark:bg-teal-900/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 mt-0.5">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">Custom Territory Sample Graph</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">We will pre-load 10 verified hospital accounts from your target therapeutic category.</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-teal-100 dark:bg-teal-900/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 mt-0.5">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">Buying Intent Radar Simulation</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Live preview of tender notifications, NABL lab expansions, and equipment RFPs.</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-teal-100 dark:bg-teal-900/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 mt-0.5">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">Veeva CRM & Salesforce Integration Review</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Technical review of bi-directional API synchronization with your enterprise CRM.</p>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-navy-900 border border-slate-200 dark:border-navy-800 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
              <span>
                Enterprise Non-Disclosure Agreement (NDA) supported upon request. Data residency options across India & global VPCs.
              </span>
            </div>
          </div>

          {/* Right Column: Demo Form */}
          <div className="lg:col-span-7">
            <SpotlightCard
              spotlightColor="rgba(13, 148, 136, 0.15)"
              spotlightSize={450}
              className="p-8 sm:p-10 border border-slate-200 dark:border-navy-800 shadow-xl"
            >
              {isSubmitted ? (
                <div className="text-center py-10">
                  <div className="w-16 h-16 rounded-2xl bg-teal-100 dark:bg-teal-950/80 text-teal-600 dark:text-teal-400 border border-teal-200 dark:border-teal-800 mx-auto flex items-center justify-center mb-5">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>
                  <h3 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
                    Request Received Successfully
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto mb-6">
                    Thank you, <strong>{formData.fullName}</strong>. A PharmaLead AI life sciences commercial architect will reach out to <strong>{formData.workEmail}</strong> to schedule your demonstration.
                  </p>

                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-navy-950 border border-slate-200 dark:border-navy-800 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mb-6">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">Demonstration Prototype Notice: </span>
                    In this interactive demo build, submissions are logged locally in state. You can also explore the live application immediately using the Persona SSO selector in the top navbar.
                  </div>

                  <button
                    onClick={() => {
                      setIsSubmitted(false);
                      setFormData({
                        fullName: '',
                        workEmail: '',
                        company: '',
                        sector: 'pharma',
                        teamSize: '10-50',
                        notes: '',
                      });
                    }}
                    className="px-6 py-2.5 rounded-xl border border-slate-300 dark:border-navy-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-800 transition-colors"
                  >
                    Submit Another Request
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="border-b border-slate-200 dark:border-navy-800 pb-4 mb-2">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      Request Enterprise Access & Demo
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Fill out the form below to receive a personalized demonstration with your therapeutic data.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Full Name */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Full Name *
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={formData.fullName}
                          onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                          placeholder="e.g. Dr. Rajesh Verma"
                          className={`w-full pl-9 pr-3 py-2.5 rounded-lg text-xs bg-slate-50 dark:bg-navy-950 border ${
                            errors.fullName ? 'border-red-500' : 'border-slate-300 dark:border-navy-750'
                          } text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500`}
                        />
                      </div>
                      {errors.fullName && <p className="text-[11px] text-red-500 mt-1">{errors.fullName}</p>}
                    </div>

                    {/* Work Email */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Corporate Work Email *
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="email"
                          value={formData.workEmail}
                          onChange={(e) => setFormData({ ...formData, workEmail: e.target.value })}
                          placeholder="r.verma@sunpharma.com"
                          className={`w-full pl-9 pr-3 py-2.5 rounded-lg text-xs bg-slate-50 dark:bg-navy-950 border ${
                            errors.workEmail ? 'border-red-500' : 'border-slate-300 dark:border-navy-750'
                          } text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500`}
                        />
                      </div>
                      {errors.workEmail && <p className="text-[11px] text-red-500 mt-1">{errors.workEmail}</p>}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Company Name */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Organization / Enterprise *
                      </label>
                      <div className="relative">
                        <Building2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={formData.company}
                          onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                          placeholder="Sun Pharma / Apollo Hospitals"
                          className={`w-full pl-9 pr-3 py-2.5 rounded-lg text-xs bg-slate-50 dark:bg-navy-950 border ${
                            errors.company ? 'border-red-500' : 'border-slate-300 dark:border-navy-750'
                          } text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500`}
                        />
                      </div>
                      {errors.company && <p className="text-[11px] text-red-500 mt-1">{errors.company}</p>}
                    </div>

                    {/* Sector */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Industry Sector
                      </label>
                      <select
                        value={formData.sector}
                        onChange={(e) => setFormData({ ...formData, sector: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-lg text-xs bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-750 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
                      >
                        <option value="pharma">Pharmaceutical Manufacturer</option>
                        <option value="hospital">Hospital Network / Health System</option>
                        <option value="diagnostics">Diagnostic Laboratory Chain</option>
                        <option value="medtech">Medical Devices & Equipment</option>
                        <option value="distributor">Authorized Distributor / Channel Partner</option>
                      </select>
                    </div>
                  </div>

                  {/* Team Size */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Commercial Field Sales Team Size
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {['1-10', '10-50', '50-200', '200+'].map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setFormData({ ...formData, teamSize: sz })}
                          className={`py-2 text-xs rounded-lg font-medium border text-center transition-colors cursor-pointer ${
                            formData.teamSize === sz
                              ? 'bg-teal-600 text-white border-teal-600'
                              : 'bg-slate-50 dark:bg-navy-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-navy-750 hover:bg-slate-100 dark:hover:bg-navy-900'
                          }`}
                        >
                          {sz} reps
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Notes / Specific Interest */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Specific Requirements / Therapeutic Focus (Optional)
                    </label>
                    <textarea
                      rows={3}
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="e.g. Oncology hospital expansion tracking across North India, Veeva CRM integration..."
                      className="w-full p-3 rounded-lg text-xs bg-slate-50 dark:bg-navy-950 border border-slate-300 dark:border-navy-750 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-semibold text-sm transition-all duration-200 shadow-md shadow-teal-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <span className="flex items-center gap-2">
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Validating Enterprise Request...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <Send className="w-4 h-4" />
                        Request Private Platform Demonstration
                      </span>
                    )}
                  </button>

                  <div className="text-center pt-2">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      No credit card required. Prototype environment provisions instantly.
                    </span>
                  </div>
                </form>
              )}
            </SpotlightCard>
          </div>
        </div>
      </div>
    </section>
  );
};
