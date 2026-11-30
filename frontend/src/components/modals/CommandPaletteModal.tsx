import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Building2, FileText, Kanban, Search, UserCheck, X } from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
}

/** Pages reuse the navigation labels, so the palette follows the selected language. */
const PAGES: { key: string; path: string }[] = [
  { key: 'nav.overview', path: '/overview' },
  { key: 'nav.leads', path: '/leads' },
  { key: 'nav.intent', path: '/intent-radar' },
  { key: 'nav.capture', path: '/capture' },
  { key: 'nav.duplicates', path: '/duplicates' },
  { key: 'nav.assignment', path: '/assignment' },
  { key: 'nav.territories', path: '/territories' },
  { key: 'nav.pipeline', path: '/opportunities' },
  { key: 'nav.copilot', path: '/copilot' },
  { key: 'nav.tasks', path: '/tasks' },
  { key: 'nav.analytics', path: '/analytics' },
  { key: 'nav.compliance', path: '/compliance' },
  { key: 'nav.administration', path: '/administration' },
  { key: 'shell.publicWebsite', path: '/' },
];

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({ open, onClose }) => {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const ts = (group: string, v: string) => t(`status.${group}.${v}`, { defaultValue: v });
  const enT = i18n.getFixedT('en');
  const { leads, opportunities, representatives } = usePharmaLead();

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const q = query.trim().toLowerCase();
  const results = useMemo(() => {
    const has = (...vals: string[]) => vals.some((v) => v.toLowerCase().includes(q));
    return {
      leads: q
        ? leads.filter((l) => has(l.organizationName, l.id, l.city, l.therapeuticArea, l.contactName, ts('area', l.therapeuticArea))).slice(0, 5)
        : leads.slice(0, 3),
      opps: q ? opportunities.filter((o) => has(o.organizationName, o.id, o.productInterest)).slice(0, 3) : [],
      reps: q ? representatives.filter((r) => has(r.name, r.city, r.primarySpecialty)).slice(0, 3) : [],
      pages: q ? PAGES.filter((p) => has(t(p.key), enT(p.key))) : PAGES.slice(0, 6),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, leads, opportunities, representatives, i18n.language]);

  if (!open) return null;

  const go = (path: string) => {
    navigate(path);
    onClose();
  };
  const firstPath = results.leads[0]
    ? `/leads/${results.leads[0].id}`
    : results.opps[0]
    ? `/opportunities?oppId=${results.opps[0].id}`
    : results.pages[0]?.path;
  const total = results.leads.length + results.opps.length + results.reps.length + results.pages.length;

  const row = 'w-full flex items-center justify-between gap-3 px-3 py-2 rounded-md hover:bg-surface-subtle focus-visible:bg-surface-subtle text-left';
  const Group: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <div>
      <p className="eyebrow px-3 pb-1">{title}</p>
      <div className="space-y-0.5">{children}</div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4">
      <div className="absolute inset-0 bg-navy-950/50" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label={t('palette.title')} className="relative w-full max-w-xl popover overflow-hidden">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (firstPath) go(firstPath);
          }}
          className="flex items-center gap-2.5 px-4 h-12 border-b border-line"
        >
          <Search className="w-4 h-4 text-ink-tertiary shrink-0" aria-hidden />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('palette.placeholder')}
            aria-label={t('palette.placeholder')}
            className="flex-1 min-w-0 bg-transparent text-[14px] text-ink placeholder:text-ink-tertiary focus:outline-none"
          />
          <button type="button" onClick={onClose} className="icon-btn -mr-2" aria-label={t('common.close')}>
            <X className="w-4 h-4" />
          </button>
        </form>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          {total === 0 && <p className="px-3 py-8 text-center text-[13px] text-ink-secondary">{t('palette.empty')}</p>}

          {results.leads.length > 0 && (
            <Group title={t('palette.leads')}>
              {results.leads.map((l) => (
                <button key={l.id} type="button" onClick={() => go(`/leads/${l.id}`)} className={row}>
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Building2 className="w-4 h-4 text-ink-tertiary shrink-0" aria-hidden />
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium text-ink truncate">
                        {l.organizationName} <span className="font-mono text-meta text-ink-tertiary">{l.id}</span>
                      </span>
                      <span className="block text-meta text-ink-secondary truncate">
                        {l.city} · {ts('area', l.therapeuticArea)} · {l.contactName}
                      </span>
                    </span>
                  </span>
                  <span className="text-meta font-medium text-intel-600 dark:text-intel-400 shrink-0">{t('palette.score', { score: l.qualificationScore })}</span>
                </button>
              ))}
            </Group>
          )}

          {results.opps.length > 0 && (
            <Group title={t('palette.opportunities')}>
              {results.opps.map((o) => (
                <button key={o.id} type="button" onClick={() => go(`/opportunities?oppId=${o.id}`)} className={row}>
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Kanban className="w-4 h-4 text-ink-tertiary shrink-0" aria-hidden />
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium text-ink truncate">{o.organizationName}</span>
                      <span className="block text-meta text-ink-secondary truncate">
                        {o.id} · {ts('stage', o.stage)} · {o.productInterest}
                      </span>
                    </span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-ink-tertiary shrink-0" aria-hidden />
                </button>
              ))}
            </Group>
          )}

          {results.reps.length > 0 && (
            <Group title={t('palette.reps')}>
              {results.reps.map((r) => (
                <button key={r.id} type="button" onClick={() => go('/territories')} className={row}>
                  <span className="flex items-center gap-2.5 min-w-0">
                    <UserCheck className="w-4 h-4 text-ink-tertiary shrink-0" aria-hidden />
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium text-ink truncate">{r.name}</span>
                      <span className="block text-meta text-ink-secondary truncate">
                        {ts('area', r.primarySpecialty)} · {r.city} · {t('palette.load', { active: r.activeLeads, max: r.maxCapacity })}
                      </span>
                    </span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-ink-tertiary shrink-0" aria-hidden />
                </button>
              ))}
            </Group>
          )}

          {results.pages.length > 0 && (
            <Group title={t('palette.pages')}>
              {results.pages.map((p) => (
                <button key={p.path} type="button" onClick={() => go(p.path)} className={row}>
                  <span className="flex items-center gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-ink-tertiary shrink-0" aria-hidden />
                    <span className="text-[13px] font-medium text-ink truncate">{t(p.key)}</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-ink-tertiary shrink-0" aria-hidden />
                </button>
              ))}
            </Group>
          )}
        </div>

        <div className="px-4 h-9 flex items-center border-t border-line bg-surface-muted text-meta text-ink-secondary">
          {t('palette.hint')}
        </div>
      </div>
    </div>
  );
};
