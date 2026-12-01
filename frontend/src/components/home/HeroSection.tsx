import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ChevronRight, FlaskConical, ShieldCheck } from 'lucide-react';
import { AnimatePresence, animate, motion, useReducedMotion, type Variants } from 'framer-motion';
import { ParticleField } from '@/components/effects/ParticleField';

interface HeroSectionProps {
  onOpenLogin: () => void;
}

type PreviewTab = 'evidence' | 'intent' | 'committee';
const TAB_ORDER: PreviewTab[] = ['evidence', 'intent', 'committee'];
const EASE = [0.22, 1, 0.36, 1] as const;

const copyContainer: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.12, delayChildren: 0.05 } } };
const fadeUp: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};
const panelList: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.15 } },
};
const panelItem: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } },
};

/** Counts up from 0 to `to` once when it appears (static when motion is reduced). */
const CountUp: React.FC<{ to: number; disabled?: boolean; duration?: number }> = ({ to, disabled, duration = 1.1 }) => {
  const [value, setValue] = useState(disabled ? to : 0);
  useEffect(() => {
    if (disabled) {
      setValue(to);
      return;
    }
    const controls = animate(0, to, { duration, delay: 0.25, ease: EASE, onUpdate: (v) => setValue(Math.round(v)) });
    return () => controls.stop();
  }, [to, disabled, duration]);
  return <>{value}</>;
};

/**
 * Landing hero. The product preview shows clearly labelled sample data drawn from the
 * demo workspace (LEAD-1001 / OPP-301); it is not real customer or registry data.
 * Motion: staggered entrance, drifting background glow, floating preview card and
 * auto-cycling sample tabs (stops once the visitor picks a tab). All motion is
 * switched off when the visitor prefers reduced motion.
 */
export const HeroSection: React.FC<HeroSectionProps> = ({ onOpenLogin }) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const [tab, setTab] = useState<PreviewTab>('evidence');
  const [autoplay, setAutoplay] = useState(true);

  useEffect(() => {
    if (!autoplay || reduceMotion) return;
    const id = window.setInterval(() => setTab((cur) => TAB_ORDER[(TAB_ORDER.indexOf(cur) + 1) % TAB_ORDER.length]), 6000);
    return () => window.clearInterval(id);
  }, [autoplay, reduceMotion]);

  const tabs: { id: PreviewTab; label: string }[] = [
    { id: 'evidence', label: t('home.hero.tabEvidence') },
    { id: 'intent', label: t('home.hero.tabIntent') },
    { id: 'committee', label: t('home.hero.tabCommittee') },
  ];

  const start = reduceMotion ? false : 'hidden';

  return (
    <section className="relative overflow-hidden min-h-[100svh] flex items-center pt-24 pb-12 md:pt-28 md:pb-16 bg-canvas">
      {/* Soft drifting glow behind the hero */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="hero-grid absolute inset-0" />
        <ParticleField rgb="13, 148, 136" density={0.45} linkDistance={140} opacity={0.5} />
        <motion.div
          className="absolute -top-24 -left-24 w-[28rem] h-[28rem] rounded-full bg-intel-500/15 blur-3xl"
          animate={reduceMotion ? undefined : { x: [0, 40, 0], y: [0, 30, 0] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.div
          className="absolute top-1/3 -right-32 w-[32rem] h-[32rem] rounded-full bg-brand-cyan/10 blur-3xl"
          animate={reduceMotion ? undefined : { x: [0, -50, 0], y: [0, -25, 0] }}
          transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        />
      </div>

      <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Copy */}
          <motion.div variants={copyContainer} initial={start} animate="show" className="lg:col-span-6 space-y-6 text-center lg:text-left">
            <motion.h1 variants={fadeUp} className="text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-ink leading-[1.15]">
              {t('home.hero.title1')} <span className="hero-shimmer text-intel-600 dark:text-intel-400">{t('home.hero.title2')}</span>
            </motion.h1>
            <motion.p variants={fadeUp} className="text-base sm:text-lg text-ink-secondary leading-relaxed max-w-2xl mx-auto lg:mx-0">
              {t('home.hero.desc')}
            </motion.p>
            <motion.div variants={fadeUp} className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/overview')}
                className="group btn-primary w-full sm:w-auto h-11 px-6 text-sm transition-transform motion-safe:hover:-translate-y-0.5"
              >
                {t('home.hero.launch')}
                <ArrowRight className="w-4 h-4 transition-transform motion-safe:group-hover:translate-x-1" aria-hidden />
              </button>
              <button
                type="button"
                onClick={onOpenLogin}
                className="group btn-secondary w-full sm:w-auto h-11 px-6 text-sm transition-transform motion-safe:hover:-translate-y-0.5"
              >
                {t('home.hero.persona')}
                <ChevronRight className="w-4 h-4 text-ink-tertiary transition-transform motion-safe:group-hover:translate-x-1" aria-hidden />
              </button>
            </motion.div>
          </motion.div>

          {/* Product preview (sample data) */}
          <motion.div
            className="lg:col-span-6"
            initial={reduceMotion ? false : { opacity: 0, x: 32, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.25, ease: EASE }}
          >
            <motion.div
              className="enterprise-card shadow-elevated overflow-hidden"
              animate={reduceMotion ? undefined : { y: [0, -6, 0] }}
              transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut', delay: 1.2 }}
            >
              <div className="px-4 pt-3 border-b border-line flex items-end justify-between gap-3">
                <div role="tablist" aria-label={t('home.hero.sample')} className="flex items-center gap-4 overflow-x-auto scrollbar-none">
                  {tabs.map((x) => (
                    <button
                      key={x.id}
                      type="button"
                      role="tab"
                      aria-selected={tab === x.id}
                      data-active={tab === x.id}
                      onClick={() => {
                        setAutoplay(false);
                        setTab(x.id);
                      }}
                      className="tab-item !border-transparent"
                    >
                      {x.label}
                      {tab === x.id && (
                        <motion.span
                          layoutId="hero-tab-underline"
                          className="absolute left-0 right-0 bottom-0 h-0.5 bg-intel-500"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        />
                      )}
                    </button>
                  ))}
                </div>
                <span className="badge-neutral mb-2 shrink-0">
                  <FlaskConical className="w-3 h-3" aria-hidden /> {t('home.hero.sample')}
                </span>
              </div>

              <div className="p-5 text-left" role="tabpanel">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={tab}
                    variants={panelList}
                    initial={reduceMotion ? false : 'hidden'}
                    animate="show"
                    exit="exit"
                    className="space-y-3 min-h-[14rem]"
                  >
                    {tab === 'evidence' && (
                      <>
                        <motion.div variants={panelItem} className="flex items-start justify-between gap-3 p-3 rounded-md bg-surface-muted border border-line">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-10 h-10 rounded-md bg-intel-500 text-white text-xs font-semibold flex items-center justify-center shrink-0">ABC</span>
                            <div className="min-w-0">
                              <p className="text-[14px] font-semibold text-ink truncate">ABC Multispecialty Hospital</p>
                              <p className="text-meta text-ink-secondary">{t('home.hero.orgMeta')}</p>
                            </div>
                          </div>
                          <span className="badge-teal shrink-0">{t('home.hero.score', { score: 92 })}</span>
                        </motion.div>
                        <motion.div variants={panelItem} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div className="p-3 rounded-md border border-line">
                            <p className="text-meta text-ink-tertiary">{t('home.hero.sourceAccreditation')}</p>
                            <p className="text-[13px] font-medium text-ink mt-0.5">{t('home.hero.sourceAccreditationValue')}</p>
                            <p className="text-meta text-emerald-700 dark:text-emerald-400 mt-0.5">{t('home.hero.verified')}</p>
                          </div>
                          <div className="p-3 rounded-md border border-line">
                            <p className="text-meta text-ink-tertiary">{t('home.hero.sourceContact')}</p>
                            <p className="text-[13px] font-medium text-ink mt-0.5">{t('home.hero.sourceContactValue')}</p>
                            <p className="text-meta text-emerald-700 dark:text-emerald-400 mt-0.5">{t('home.hero.verified')}</p>
                          </div>
                        </motion.div>
                        <motion.p
                          variants={panelItem}
                          className="flex items-center gap-1.5 p-2.5 rounded-md bg-success-soft border border-emerald-200/70 dark:bg-emerald-950/30 dark:border-emerald-900 text-label text-emerald-800 dark:text-emerald-200"
                        >
                          <span className="relative flex shrink-0">
                            <span className="absolute inset-0 rounded-full bg-emerald-400/40 motion-safe:animate-ping" aria-hidden />
                            <ShieldCheck className="relative w-3.5 h-3.5" aria-hidden />
                          </span>
                          {t('home.hero.complianceGate')}
                        </motion.p>
                      </>
                    )}

                    {tab === 'intent' && (
                      <>
                        <motion.div variants={panelItem} className="flex items-center justify-between gap-3 p-3 rounded-md bg-surface-muted border border-line">
                          <div className="min-w-0">
                            <p className="text-[14px] font-semibold text-ink">{t('home.hero.signalTitle')}</p>
                            <p className="text-meta text-ink-secondary mt-0.5">{t('home.hero.signalDesc')}</p>
                          </div>
                          {/* Mini radar: rotating sweep with a detected-signal blip */}
                          <span className="relative w-10 h-10 shrink-0 rounded-full border border-intel-500/30 bg-intel-500/5 overflow-hidden" aria-hidden>
                            <span className="absolute inset-[30%] rounded-full border border-intel-500/25" />
                            <motion.span
                              className="absolute inset-0 rounded-full"
                              style={{ background: 'conic-gradient(from 0deg, rgba(20,184,166,0.45), rgba(20,184,166,0) 28%)' }}
                              animate={reduceMotion ? undefined : { rotate: 360 }}
                              transition={{ duration: 2.4, repeat: Infinity, ease: 'linear' }}
                            />
                            <span className="absolute top-[22%] right-[24%] w-1.5 h-1.5 rounded-full bg-intel-500">
                              <span className="absolute inset-0 rounded-full bg-intel-500 motion-safe:animate-ping" />
                            </span>
                          </span>
                        </motion.div>
                        <motion.dl variants={panelItem} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {[
                            { k: t('home.hero.signalType'), v: <>{t('home.hero.signalTypeValue')}</> },
                            { k: t('home.hero.intentScore'), v: <><CountUp to={94} disabled={!!reduceMotion} />/100</> },
                            {
                              k: t('home.hero.status'),
                              v: (
                                <span className="inline-flex items-center gap-1.5">
                                  <span className="relative flex w-1.5 h-1.5 shrink-0" aria-hidden>
                                    <span className="absolute inset-0 rounded-full bg-amber-400 motion-safe:animate-ping" />
                                    <span className="relative w-1.5 h-1.5 rounded-full bg-amber-500" />
                                  </span>
                                  {t('home.hero.statusValue')}
                                </span>
                              ),
                            },
                          ].map(({ k, v }, i) => (
                            <motion.div
                              key={k}
                              className="p-2.5 rounded-md border border-line transition-colors hover:border-intel-500/40"
                              initial={reduceMotion ? false : { opacity: 0, scale: 0.94 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ duration: 0.35, delay: 0.15 + i * 0.08, ease: EASE }}
                            >
                              <dt className="text-meta text-ink-tertiary">{k}</dt>
                              <dd className="text-[13px] font-medium text-ink mt-0.5 tabular-nums">{v}</dd>
                            </motion.div>
                          ))}
                        </motion.dl>
                        <motion.div variants={panelItem} className="p-3 rounded-md border border-line">
                          <div className="flex items-center justify-between text-meta text-ink-tertiary">
                            <span>{t('home.hero.intentScore')}</span>
                            <span className="tabular-nums text-ink">
                              <CountUp to={94} disabled={!!reduceMotion} />/100
                            </span>
                          </div>
                          <div className="mt-1.5 h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                            <motion.div
                              className="relative h-full rounded-full bg-gradient-to-r from-intel-500 to-brand-cyan overflow-hidden"
                              initial={reduceMotion ? false : { width: 0 }}
                              animate={{ width: '94%' }}
                              transition={{ duration: 1.1, delay: 0.25, ease: EASE }}
                            >
                              {/* Light glint travelling along the filled bar */}
                              {!reduceMotion && (
                                <motion.span
                                  className="absolute inset-y-0 w-1/4 bg-gradient-to-r from-transparent via-white/60 to-transparent"
                                  initial={{ x: '-120%' }}
                                  animate={{ x: '420%' }}
                                  transition={{ duration: 1.6, delay: 1.4, repeat: Infinity, repeatDelay: 1.8, ease: 'easeInOut' }}
                                />
                              )}
                            </motion.div>
                          </div>
                        </motion.div>
                      </>
                    )}

                    {tab === 'committee' && (
                      <>
                        <motion.div variants={panelItem} className="flex items-center justify-between gap-3 p-3 rounded-md bg-surface-muted border border-line">
                          <div>
                            <p className="text-meta text-ink-tertiary">{t('home.hero.coverage')}</p>
                            <p className="text-[14px] font-semibold text-ink mt-0.5">{t('home.hero.coverageValue')}</p>
                          </div>
                          <span className="badge-warning shrink-0">{t('home.hero.missing')}</span>
                        </motion.div>
                        <motion.ul variants={panelItem} className="divide-y divide-line border border-line rounded-md">
                          {[
                            [t('home.hero.stakeholder1'), t('home.hero.champion')],
                            [t('home.hero.stakeholder2'), t('home.hero.decisionMaker')],
                          ].map(([who, role]) => (
                            <li key={who} className="flex items-center justify-between gap-3 px-3 py-2">
                              <span className="text-[13px] font-medium text-ink">{who}</span>
                              <span className="badge-neutral shrink-0">{role}</span>
                            </li>
                          ))}
                        </motion.ul>
                      </>
                    )}
                  </motion.div>
                </AnimatePresence>

                <div className="mt-3 pt-3 border-t border-line flex items-center justify-between gap-3">
                  {/* Progress dots for the auto-cycling sample tabs */}
                  <span className="flex items-center gap-1.5" aria-hidden>
                    {TAB_ORDER.map((id) => (
                      <span
                        key={id}
                        className={`h-1.5 rounded-full transition-all duration-500 ${tab === id ? 'w-5 bg-intel-500' : 'w-1.5 bg-line'}`}
                      />
                    ))}
                  </span>
                  <button type="button" onClick={() => navigate('/overview')} className="group link-action">
                    {t('home.hero.openWorkspace')} <ArrowRight className="w-3 h-3 transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden />
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};
