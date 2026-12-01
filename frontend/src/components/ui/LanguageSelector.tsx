import React, { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Languages } from 'lucide-react';
import { SUPPORTED_LANGUAGES, changeLanguage } from '@/i18n';
import { cn } from '@/utils/formatters';

/**
 * Reusable language selector. Switching language re-renders the UI in place
 * (no reload) and the choice persists across sessions.
 */
export const LanguageSelector: React.FC<{ variant?: 'light' | 'compact'; className?: string; triggerClassName?: string }> = ({
  variant = 'light',
  className,
  triggerClassName,
}) => {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const current = SUPPORTED_LANGUAGES.find((l) => l.code === i18n.resolvedLanguage) || SUPPORTED_LANGUAGES[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const choose = (code: string) => {
    void changeLanguage(code);
    setOpen(false);
  };

  return (
    <div className={cn('relative', className)} ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`${t('language.change')} (${current.native})`}
        title={t('language.change')}
        className={
          triggerClassName ??
          cn(
            'inline-flex items-center gap-1.5 h-8 rounded-md text-ink-secondary hover:text-ink hover:bg-surface-subtle transition-colors',
            variant === 'compact' ? 'w-8 justify-center' : 'px-2'
          )
        }
      >
        <Languages className={triggerClassName ? 'w-[18px] h-[18px] shrink-0' : 'w-4 h-4 shrink-0'} aria-hidden />
        {variant !== 'compact' && <span className="text-[12px] font-medium max-w-[6rem] truncate">{current.native}</span>}
      </button>
      {open && (
        <ul
          id={menuId}
          role="listbox"
          aria-label={t('language.label')}
          className="absolute right-0 mt-2 w-56 max-w-[calc(100vw-2rem)] popover p-1.5 z-50"
        >
          {SUPPORTED_LANGUAGES.map((l) => {
            const active = l.code === current.code;
            return (
              <li key={l.code} role="option" aria-selected={active} lang={l.code}>
                <button type="button" onClick={() => choose(l.code)} className={cn('menu-item h-auto py-1.5', active && 'text-ink')}>
                  <span className="flex-1 min-w-0">
                    <span className="block truncate">{l.native}</span>
                    {l.code !== 'en' && <span className="block text-meta text-ink-tertiary" lang="en">{l.english}</span>}
                  </span>
                  {active && <Check className="w-3.5 h-3.5 text-intel-500 shrink-0" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
