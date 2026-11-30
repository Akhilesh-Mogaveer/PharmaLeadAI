import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Sparkles, Lock, ExternalLink } from 'lucide-react';

interface FinalCtaSectionProps {
  onOpenLogin: () => void;
}

export const FinalCtaSection: React.FC<FinalCtaSectionProps> = ({ onOpenLogin }) => {
  const navigate = useNavigate();

  return (
    <section className="py-20 md:py-28 bg-gradient-to-b from-navy-950 via-navy-900 to-navy-950 text-white relative overflow-hidden">
      {/* Subtle Ambient Radial Highlight */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-teal-500/10 blur-[120px] rounded-full pointer-events-none" />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10 space-y-8">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-950/80 border border-teal-500/40 text-teal-300 text-xs font-semibold">
          <Sparkles className="w-3.5 h-3.5 text-teal-400" />
          <span>Transform Commercial Life Sciences Operations</span>
        </div>

        <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight leading-tight">
          Make Every Pharmaceutical Opportunity{' '}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-indigo-300">
            More Intelligent.
          </span>
        </h2>

        <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed font-normal">
          Standardize institutional lead qualification, buying committee discovery, and regulatory promotional governance on one enterprise cloud.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
          <button
            onClick={() => navigate('/overview')}
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl font-bold text-sm bg-teal-500 hover:bg-teal-400 text-navy-950 flex items-center justify-center gap-2 shadow-lg shadow-teal-500/20 transition-all hover:scale-[1.02] cursor-pointer"
            title="Launch PharmaLead AI"
          >
            <span>Launch PharmaLead AI</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            onClick={onOpenLogin}
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl font-semibold text-sm bg-slate-800/80 hover:bg-slate-700/80 text-white border border-slate-700 flex items-center justify-center gap-2 transition-all"
          >
            <span>Launch Persona SSO</span>
            <ExternalLink className="w-4 h-4 text-slate-400" />
          </button>
        </div>

        <div className="pt-8 border-t border-slate-800/80 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-400">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-teal-400" />
            UCPMP 2024 & CDSCO Aligned
          </span>
          <span className="flex items-center gap-1.5">
            <Lock className="w-4 h-4 text-teal-400" />
            DPDP 2023 Enterprise Data Sovereignty
          </span>
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-indigo-400" />
            Zero-Hallucination Evidence Architecture
          </span>
        </div>
      </div>
    </section>
  );
};
