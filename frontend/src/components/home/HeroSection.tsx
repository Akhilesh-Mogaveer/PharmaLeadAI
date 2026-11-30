import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  Sparkles,
  Radio,
  Network,
  Users,
  CheckCircle2,
  TrendingUp,
  Building2,
  Lock,
  ChevronRight,
  FlaskConical,
  Award,
} from 'lucide-react';
import { AuroraBackground } from '@/components/ui/reactbits/AuroraBackground';
import { TiltedCard } from '@/components/ui/reactbits/TiltedCard';
import { GradientText } from '@/components/ui/reactbits/GradientText';
import { StarBorder } from '@/components/ui/reactbits/StarBorder';
import { CountUp } from '@/components/ui/reactbits/CountUp';
import { PharmaLeadLogo } from '@/components/brand/PharmaLeadLogo';

interface HeroSectionProps {
  onOpenLogin: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ onOpenLogin }) => {
  const navigate = useNavigate();
  const [activeInteractiveTab, setActiveInteractiveTab] = useState<'evidence' | 'intent' | 'committee'>('evidence');

  return (
    <AuroraBackground className="relative pt-28 pb-20 md:pt-36 md:pb-28 bg-gradient-to-b from-slate-50 via-white to-slate-50/50 dark:from-navy-950 dark:via-navy-900 dark:to-navy-950 border-b border-slate-200/70 dark:border-slate-800 overflow-hidden">
      {/* Subtle Background Molecular Grid */}
      <div className="absolute inset-0 opacity-[0.03] dark:opacity-[0.04] pointer-events-none bg-[radial-gradient(#0D9488_1px,transparent_1px)] [background-size:24px_24px]" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Left Column: Authoritative Enterprise Copy & CTAs */}
          <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
            {/* Complete Official PharmaLead AI Orbit Logo with Tagline */}
            <div className="flex justify-center lg:justify-start">
              <PharmaLeadLogo
                variant="full"
                className="h-12 sm:h-14 w-auto"
                alt="PharmaLead AI — Pharmaceutical Sales Intelligence"
              />
            </div>

            {/* Enterprise Trust Badge with StarBorder */}
            <div className="inline-block">
              <StarBorder color="#14b8a6" speed="5s">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-50/90 dark:bg-teal-950/80 border border-teal-200/70 dark:border-teal-800/80 text-teal-800 dark:text-teal-300 text-xs font-semibold shadow-2xs backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
                  <span>Enterprise Life Sciences Commercial Cloud</span>
                  <span className="text-teal-400">•</span>
                  <span className="font-mono text-[11px]">UCPMP 2024 & CDSCO Compliant</span>
                </div>
              </StarBorder>
            </div>

            {/* Headline with GradientText */}
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.15] font-sans">
              Transform Pharmaceutical Leads Into{' '}
              <GradientText
                colors={['#0d9488', '#06b6d4', '#6366f1', '#0d9488']}
                animationSpeed={7}
                className="font-extrabold"
              >
                Intelligent Business Opportunities.
              </GradientText>
            </h1>

            {/* Supporting Description */}
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed font-normal max-w-2xl mx-auto lg:mx-0">
              An intelligent pharmaceutical commercial platform that captures, verifies, enriches, and prioritizes healthcare business opportunities through evidence-driven intelligence.
            </p>

            {/* CTA Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5 pt-2">
              <button
                onClick={() => navigate('/overview')}
                className="w-full sm:w-auto btn-primary py-3 px-6 text-sm font-bold flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all cursor-pointer"
                title="Launch PharmaLead AI"
              >
                <span>Launch PharmaLead AI</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                onClick={onOpenLogin}
                className="w-full sm:w-auto btn-secondary py-3 px-6 text-sm font-semibold flex items-center justify-center gap-2 shadow-2xs cursor-pointer"
              >
                <span>Launch Persona SSO</span>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            {/* Enterprise Trust Indicators with CountUp */}
            <div className="pt-6 border-t border-slate-200/80 dark:border-slate-800/80 grid grid-cols-3 gap-4 text-center lg:text-left">
              <div>
                <span className="text-xl sm:text-2xl font-bold font-mono text-slate-900 dark:text-white block">
                  ₹<CountUp to={42.8} decimals={1} duration={2} /> Cr
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  Verified Pipeline
                </span>
              </div>
              <div>
                <span className="text-xl sm:text-2xl font-bold font-mono text-teal-600 dark:text-teal-400 block">
                  <CountUp to={98.4} decimals={1} suffix="%" duration={2.2} />
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  Regulatory Clean Rate
                </span>
              </div>
              <div>
                <span className="text-xl sm:text-2xl font-bold font-mono text-indigo-600 dark:text-indigo-400 block">
                  <CountUp to={100} suffix="%" duration={1.8} />
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  Evidence-Grounded (0 Hallucinations)
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Multi-Layered Interactive Intelligence Preview with TiltedCard */}
          <div className="lg:col-span-6 relative">
            <TiltedCard maxTilt={5} perspective={1200} className="w-full">
              <div className="relative rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-navy-900 shadow-2xl overflow-hidden">
                {/* Window Header Bar */}
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-navy-850 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-rose-500/80" />
                    <span className="w-3 h-3 rounded-full bg-amber-500/80" />
                    <span className="w-3 h-3 rounded-full bg-emerald-500/80" />
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400 ml-2 font-semibold">
                      pharmalead.ai / commercial-console
                    </span>
                  </div>

                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>NMC & NABH Synced</span>
                </div>
              </div>

              {/* Console Quick Tab Selector */}
              <div className="px-4 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs">
                <button
                  onClick={() => setActiveInteractiveTab('evidence')}
                  className={`px-3 py-1 rounded-md font-semibold transition-all ${
                    activeInteractiveTab === 'evidence'
                      ? 'bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border border-teal-200 dark:border-teal-800 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
                  }`}
                >
                  Evidence Graph
                </button>
                <button
                  onClick={() => setActiveInteractiveTab('intent')}
                  className={`px-3 py-1 rounded-md font-semibold transition-all ${
                    activeInteractiveTab === 'intent'
                      ? 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
                  }`}
                >
                  Buying Intent Radar
                </button>
                <button
                  onClick={() => setActiveInteractiveTab('committee')}
                  className={`px-3 py-1 rounded-md font-semibold transition-all ${
                    activeInteractiveTab === 'committee'
                      ? 'bg-purple-50 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border border-purple-200 dark:border-purple-800 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-300'
                  }`}
                >
                  Buying Committee
                </button>
              </div>

              {/* Console Body Preview Area */}
              <div className="p-5 space-y-4 text-xs">
                {activeInteractiveTab === 'evidence' && (
                  <div className="space-y-3 animate-in fade-in duration-150">
                    {/* Organization Provenance Banner */}
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-teal-600 text-white font-bold flex items-center justify-center font-mono">
                          ABC
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                              ABC Multispecialty Hospital
                            </h4>
                            <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 font-bold">
                              Score 92/100
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            Bengaluru • 750 Beds • Comprehensive Cancer Institute
                          </p>
                        </div>
                      </div>

                      <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        Registry Verified
                      </span>
                    </div>

                    {/* Triangulated Signal Chips */}
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1">
                        <span className="text-slate-400 block text-[10px]">Citation 1: Facility Accreditation</span>
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          NABH Entry #NABH-H-2024-0812
                        </p>
                        <p className="text-[10px] text-emerald-600 font-mono">Verified Active • Valid to 2028</p>
                      </div>

                      <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1">
                        <span className="text-slate-400 block text-[10px]">Citation 2: Oncology Key Contact</span>
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          Dr. Arvind Deshmukh (NMC #48291)
                        </p>
                        <p className="text-[10px] text-emerald-600 font-mono">Faculty Directory Match</p>
                      </div>
                    </div>

                    {/* Pre-Flight Compliance Gate Preview */}
                    <div className="p-2.5 rounded-lg bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                        Communication Compliance Gate: 0 Policy Blockers Detected
                      </span>
                      <span className="font-mono text-emerald-700 dark:text-emerald-400 font-bold">
                        UCPMP §4.2 Pass
                      </span>
                    </div>
                  </div>
                )}

                {activeInteractiveTab === 'intent' && (
                  <div className="space-y-3 animate-in fade-in duration-150">
                    <div className="p-3 rounded-xl bg-indigo-50/40 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/60 flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                          <span className="text-[10px] uppercase font-bold tracking-wider text-rose-600">
                            High-Urgency Tender Observed
                          </span>
                        </div>
                        <h4 className="font-bold text-slate-900 dark:text-white text-xs mt-1">
                          Karnataka State Central Medical Services (KDLWS-2026/08)
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          Annual Rate Contract for 500+ Gene Oncology Comprehensive Assays
                        </p>
                      </div>
                      <span className="font-mono font-bold text-sm text-indigo-600 dark:text-indigo-400">
                        ₹3.20 Cr
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                      <div className="p-2 rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        <span className="text-slate-400 block text-[10px]">Signal Type</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">Public Tender</span>
                      </div>
                      <div className="p-2 rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        <span className="text-slate-400 block text-[10px]">Intent Score</span>
                        <span className="font-mono font-bold text-teal-600">94/100</span>
                      </div>
                      <div className="p-2 rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                        <span className="text-slate-400 block text-[10px]">Submission Deadline</span>
                        <span className="font-semibold text-rose-600">12 Days</span>
                      </div>
                    </div>
                  </div>
                )}

                {activeInteractiveTab === 'committee' && (
                  <div className="space-y-3 animate-in fade-in duration-150">
                    <div className="p-3 rounded-xl bg-purple-50/40 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900/60 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-purple-700 dark:text-purple-300">
                          Committee Coverage: 71%
                        </span>
                        <h4 className="font-bold text-slate-900 dark:text-white text-xs mt-0.5">
                          5 of 7 Key Stakeholder Roles Mapped
                        </h4>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300">
                        Missing: Finance / CFO
                      </span>
                    </div>

                    <div className="space-y-1.5 text-[11px]">
                      <div className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                        <span className="font-semibold">Dr. Arvind Deshmukh (Head Oncology)</span>
                        <span className="text-rose-600 font-bold">🔥 Internal Champion</span>
                      </div>
                      <div className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                        <span className="font-semibold">Dr. G. K. Murthy (VP Operations)</span>
                        <span className="text-purple-600 font-bold">👑 Decision Maker</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Footer Link to live workspace */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">
                    Click below to launch active interactive platform
                  </span>
                  <button
                    onClick={() => navigate('/overview')}
                    className="text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    Launch Interactive Workspace →
                  </button>
                </div>
              </div>
            </div>
          </TiltedCard>
        </div>
      </div>
    </div>
  </AuroraBackground>
  );
};
