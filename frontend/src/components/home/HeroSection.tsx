import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ChevronRight, FlaskConical, ShieldCheck } from 'lucide-react';
import { cn } from '@/utils/formatters';

interface HeroSectionProps {
  onOpenLogin: () => void;
}

type PreviewTab = 'evidence' | 'intent' | 'committee';

/**
 * Landing hero. The product preview shows clearly labelled sample data drawn from the
 * demo workspace (LEAD-1001 / OPP-301); it is not real customer or registry data.
 */
export const HeroSection: React.FC<HeroSectionProps> = ({ onOpenLogin }) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [tab, setTab] = useState<PreviewTab>('evidence');

  const tabs: { id: PreviewTab; label: string }[] = [
    { id: 'evidence', label: t('home.hero.tabEvidence') },
    { id: 'intent', label: t('home.hero.tabIntent') },
    { id: 'committee', label: t('home.hero.tabCommittee') },
  ];

  return (
    <section className="relative pt-28 pb-20 md:pt-36 md:pb-28 bg-canvas border-b border-line">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* Copy */}
          <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-ink leading-[1.15]">
              {t('home.hero.title1')} <span className="text-intel-600 dark:text-intel-400">{t('home.hero.title2')}</span>
            </h1>
            <p className="text-base sm:text-lg text-ink-secondary leading-relaxed max-w-2xl mx-auto lg:mx-0">
              {t('home.hero.desc')}
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/overview')}
                className="btn-primary w-full sm:w-auto h-11 px-6 text-sm"
              >
                {t('home.hero.launch')}
                <ArrowRight className="w-4 h-4" aria-hidden />
              </button>
              <button type="button" onClick={onOpenLogin} className="btn-secondary w-full sm:w-auto h-11 px-6 text-sm">
                {t('home.hero.persona')}
                <ChevronRight className="w-4 h-4 text-ink-tertiary" aria-hidden />
              </button>
            </div>
          </div>

          {/* Product preview (sample data) */}
          <div className="lg:col-span-6">
            <div className="enterprise-card shadow-elevated overflow-hidden">
              <div className="px-4 pt-3 border-b border-line flex items-end justify-between gap-3">
                <div role="tablist" aria-label={t('home.hero.sample')} className="flex items-center gap-4 overflow-x-auto scrollbar-none">
                  {tabs.map((x) => (
                    <button
                      key={x.id}
                      type="button"
                      role="tab"
                      aria-selected={tab === x.id}
                      data-active={tab === x.id}
                      onClick={() => setTab(x.id)}
                      className="tab-item"
                    >
                      {x.label}
                    </button>
                  ))}
                </div>
                <span className="badge-neutral mb-2 shrink-0">
                  <FlaskConical className="w-3 h-3" aria-hidden /> {t('home.hero.sample')}
                </span>
              </div>

              <div className="p-5 space-y-3 text-left" role="tabpanel">
                {tab === 'evidence' && (
                  <>
                    <div className="flex items-start justify-between gap-3 p-3 rounded-md bg-surface-muted border border-line">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 h-10 rounded-md bg-intel-500 text-white text-xs font-semibold flex items-center justify-center shrink-0">ABC</span>
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-ink truncate">ABC Multispecialty Hospital</p>
                          <p className="text-meta text-ink-secondary">{t('home.hero.orgMeta')}</p>
                        </div>
                      </div>
                      <span className="badge-teal shrink-0">{t('home.hero.score', { score: 92 })}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                    </div>
                    <p className="flex items-center gap-1.5 p-2.5 rounded-md bg-success-soft border border-emerald-200/70 dark:bg-emerald-950/30 dark:border-emerald-900 text-label text-emerald-800 dark:text-emerald-200">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden />
                      {t('home.hero.complianceGate')}
                    </p>
                  </>
                )}

                {tab === 'intent' && (
                  <>
                    <div className="p-3 rounded-md bg-surface-muted border border-line">
                      <p className="text-[14px] font-semibold text-ink">{t('home.hero.signalTitle')}</p>
                      <p className="text-meta text-ink-secondary mt-0.5">{t('home.hero.signalDesc')}</p>
                    </div>
                    <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {[
                        [t('home.hero.signalType'), t('home.hero.signalTypeValue')],
                        [t('home.hero.intentScore'), '94/100'],
                        [t('home.hero.status'), t('home.hero.statusValue')],
                      ].map(([k, v]) => (
                        <div key={k} className="p-2.5 rounded-md border border-line">
                          <dt className="text-meta text-ink-tertiary">{k}</dt>
                          <dd className="text-[13px] font-medium text-ink mt-0.5">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </>
                )}

                {tab === 'committee' && (
                  <>
                    <div className="flex items-center justify-between gap-3 p-3 rounded-md bg-surface-muted border border-line">
                      <div>
                        <p className="text-meta text-ink-tertiary">{t('home.hero.coverage')}</p>
                        <p className="text-[14px] font-semibold text-ink mt-0.5">{t('home.hero.coverageValue')}</p>
                      </div>
                      <span className="badge-warning shrink-0">{t('home.hero.missing')}</span>
                    </div>
                    <ul className="divide-y divide-line border border-line rounded-md">
                      {[
                        [t('home.hero.stakeholder1'), t('home.hero.champion')],
                        [t('home.hero.stakeholder2'), t('home.hero.decisionMaker')],
                      ].map(([who, role]) => (
                        <li key={who} className="flex items-center justify-between gap-3 px-3 py-2">
                          <span className="text-[13px] font-medium text-ink">{who}</span>
                          <span className="badge-neutral shrink-0">{role}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}

                <div className={cn('pt-3 border-t border-line flex justify-end')}>
                  <button type="button" onClick={() => navigate('/overview')} className="link-action">
                    {t('home.hero.openWorkspace')} <ArrowRight className="w-3 h-3" aria-hidden />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
