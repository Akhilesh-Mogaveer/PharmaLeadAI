import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, Copy, ExternalLink, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { CopilotResponsePayload, runGroundedCopilotQuery } from '@/services/copilotService';
import { StreamingText, TypingDots } from '@/components/copilot/StreamingText';
import { cn } from '@/utils/formatters';

type SuggestionKey = 'brief' | 'hot' | 'stalled' | 'score' | 'reps' | 'followups';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  response?: CopilotResponsePayload;
  /** Only the newest assistant answer streams; older ones render instantly. */
  streamed?: boolean;
}

const STORAGE_KEY = 'pl_ask_ai_chat_v1';

/** Page-aware starter questions (reusing the Copilot's translated suggested prompts). */
const suggestionsForPath = (path: string): SuggestionKey[] => {
  if (path.startsWith('/leads') || path.startsWith('/capture') || path.startsWith('/duplicates')) return ['hot', 'score', 'brief'];
  if (path.startsWith('/opportunities') || path.startsWith('/intent-radar')) return ['stalled', 'brief', 'followups'];
  if (path.startsWith('/tasks')) return ['followups', 'stalled', 'brief'];
  if (path.startsWith('/assignment') || path.startsWith('/territories')) return ['reps', 'hot', 'followups'];
  return ['brief', 'stalled', 'followups'];
};

/** Follow-up questions offered after an answer, based on which workflow answered it. */
export const followUpsFor = (workflowLabel: string): SuggestionKey[] => {
  if (/Score/i.test(workflowLabel)) return ['brief', 'followups'];
  if (/Follow-Up/i.test(workflowLabel)) return ['stalled', 'reps'];
  if (/Representative/i.test(workflowLabel)) return ['followups', 'hot'];
  if (/Search/i.test(workflowLabel)) return ['score', 'brief'];
  if (/Brief|Meeting/i.test(workflowLabel)) return ['score', 'followups'];
  return ['followups', 'score'];
};

const readStored = (): ChatMessage[] => {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ChatMessage[]).map((m) => ({ ...m, streamed: false })) : [];
  } catch {
    return [];
  }
};

/**
 * Floating "Ask with AI" assistant (bottom-right on workspace pages).
 * Answers come from the same record-grounded Copilot engine as the AI Sales Copilot page,
 * so it never invents facts; it adds a conversational, streaming chat experience on top.
 */
export const AskAIWidget: React.FC<{ personaName: string }> = ({ personaName }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const { leads, opportunities, representatives, tasks, pushToast } = usePharmaLead();

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>(readStored);
  const [thinking, setThinking] = useState(false);
  const [typing, setTyping] = useState(false);
  const [skip, setSkip] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<number>();

  // Lead in context when the user is looking at a lead record.
  const contextLead = useMemo(() => {
    const m = location.pathname.match(/^\/leads\/([^/]+)/);
    return m ? leads.find((l) => l.id === m[1]) : undefined;
  }, [location.pathname, leads]);

  const recordCount = leads.length + opportunities.length + tasks.length + representatives.length;
  const starters = suggestionsForPath(location.pathname);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-20)));
    } catch {
      /* storage unavailable: chat still works for this page view */
    }
  }, [messages]);

  useEffect(() => {
    if (open) window.setTimeout(() => inputRef.current?.focus(), 150);
  }, [open]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: reduceMotion ? 'auto' : 'smooth' });
  }, [messages, thinking, open, reduceMotion]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const ask = (question: string) => {
    const q = question.trim();
    if (!q || thinking || typing) return;
    setInput('');
    setSkip(false);
    setMessages((prev) => [...prev.map((m) => ({ ...m, streamed: false })), { id: `u-${Date.now()}`, role: 'user', text: q }]);
    setThinking(true);
    // Short "thinking" pause so the answer feels considered rather than instant.
    timerRef.current = window.setTimeout(() => {
      const response = runGroundedCopilotQuery(q, contextLead, leads, opportunities, representatives, tasks);
      setThinking(false);
      setTyping(true);
      setMessages((prev) => [...prev, { id: `a-${response.id}`, role: 'assistant', text: response.narrative, response, streamed: true }]);
    }, reduceMotion ? 150 : 700 + Math.min(600, q.length * 8));
  };

  const copy = (text: string) => {
    navigator.clipboard?.writeText(text);
    pushToast(t('ai.copied'), text.slice(0, 80));
  };

  const openRecord = (refId: string) => {
    if (refId.startsWith('LEAD-')) navigate(`/leads/${refId}`);
    else if (refId.startsWith('OPP-')) navigate('/opportunities');
    else navigate('/territories');
  };

  const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');

  // The full Copilot page has its own composer, so the floating button is not shown there.
  if (location.pathname.startsWith('/copilot')) return null;

  return (
    <>
      {/* Floating launcher */}
      <AnimatePresence>
        {!open && (
          <motion.button
            key="launcher"
            type="button"
            onClick={() => setOpen(true)}
            initial={reduceMotion ? false : { opacity: 0, scale: 0.8, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 8 }}
            transition={{ type: 'spring', stiffness: 320, damping: 22, delay: reduceMotion ? 0 : 0.6 }}
            className="group fixed z-40 bottom-4 right-4 sm:bottom-6 sm:right-6 flex items-center gap-2 h-12 pl-1.5 pr-4 rounded-full bg-gradient-to-r from-brand-900 to-brand-700 text-white border border-brand-cyan/50 shadow-[0_10px_30px_-8px_rgba(3,42,48,0.9),0_0_24px_-4px_rgba(32,214,208,0.6)] anim-glow-pulse hover:from-brand-800 hover:to-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan focus-visible:ring-offset-2"
            aria-label={t('ai.ask')}
            aria-haspopup="dialog"
          >
            <span className="relative w-9 h-9 rounded-full bg-brand-cyan/20 border border-brand-cyan/50 flex items-center justify-center">
              <span className="absolute inset-0 rounded-full bg-brand-cyan/30 motion-safe:animate-ping" aria-hidden />
              <Sparkles className="relative w-[18px] h-[18px] text-brand-cyan transition-transform motion-safe:group-hover:rotate-12" aria-hidden />
            </span>
            <span className="text-[13.5px] font-semibold whitespace-nowrap">{t('ai.ask')}</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Chat panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            key="panel"
            role="dialog"
            aria-modal="false"
            aria-label={t('ai.title')}
            initial={reduceMotion ? false : { opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: 'bottom right' }}
            className="fixed z-50 inset-x-2 bottom-2 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[380px] h-[min(600px,calc(100svh-1rem))] sm:h-[min(600px,calc(100vh-7rem))] flex flex-col rounded-2xl overflow-hidden bg-surface border border-line shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)]"
          >
            {/* Header */}
            <div className="relative px-4 py-3 bg-gradient-to-r from-brand-950 via-brand-900 to-brand-800 text-white flex items-center gap-3">
              <span className="relative w-9 h-9 rounded-xl bg-brand-cyan/15 border border-brand-cyan/40 flex items-center justify-center shrink-0">
                <Sparkles className="w-[18px] h-[18px] text-brand-cyan" aria-hidden />
                <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-brand-900" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-semibold leading-tight truncate">{t('ai.title')}</p>
                <p className="text-[11.5px] text-teal-100/75 truncate">{t('ai.subtitle')}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  window.clearTimeout(timerRef.current);
                  setThinking(false);
                  setTyping(false);
                  setMessages([]);
                }}
                className="p-1.5 rounded-md text-teal-50/80 hover:text-white hover:bg-white/10"
                title={t('ai.clear')}
                aria-label={t('ai.clear')}
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => setOpen(false)} className="p-1.5 rounded-md text-teal-50/80 hover:text-white hover:bg-white/10" aria-label={t('ai.close')}>
                <X className="w-4 h-4" />
              </button>
            </div>

            {contextLead && (
              <p className="px-4 py-1.5 text-[11.5px] bg-intel-50 text-intel-600 border-b border-line truncate">
                {t('ai.contextLead', { name: contextLead.organizationName })}
              </p>
            )}

            {/* Conversation */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-3 bg-surface-muted/60">
              {messages.length === 0 && (
                <div className="space-y-2.5">
                  <div className="flex gap-2">
                    <AssistantAvatar />
                    <div className="rounded-2xl rounded-tl-sm bg-surface border border-line px-3 py-2.5 text-[13px] text-ink">
                      <p className="font-medium">{t('ai.greeting', { name: personaName.split(' ')[0] })}</p>
                      <p className="mt-1 text-ink-secondary text-[12.5px]">{t('ai.greetingHint')}</p>
                    </div>
                  </div>
                  <div className="pl-9 flex flex-col items-start gap-1.5">
                    {starters.map((k) => (
                      <SuggestionChip key={k} label={t(`copilot.suggested.${k}`)} onClick={() => ask(t(`copilot.suggested.${k}`))} />
                    ))}
                  </div>
                </div>
              )}

              {messages.map((m) =>
                m.role === 'user' ? (
                  <motion.div
                    key={m.id}
                    initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex justify-end"
                  >
                    <p className="max-w-[85%] rounded-2xl rounded-tr-sm bg-brand-800 text-white px-3 py-2 text-[13px] whitespace-pre-wrap">{m.text}</p>
                  </motion.div>
                ) : (
                  <motion.div key={m.id} initial={reduceMotion ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2">
                    <AssistantAvatar />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="rounded-2xl rounded-tl-sm bg-surface border border-line px-3 py-2.5">
                        {m.response && (
                          <span className="badge-ai mb-1.5">{t(`copilot.workflow.${m.response.workflowLabel}`, { defaultValue: m.response.workflowLabel })}</span>
                        )}
                        <p className="text-[13px] leading-relaxed text-ink">
                          <StreamingText
                            lang="en"
                            text={m.text}
                            stream={!!m.streamed}
                            skip={skip}
                            onDone={() => m.streamed && setTyping(false)}
                          />
                        </p>

                        {/* Key facts and sources appear once the answer has finished typing */}
                        {(!m.streamed || !typing) && m.response && (
                          <motion.div initial={reduceMotion ? false : { opacity: 0 }} animate={{ opacity: 1 }} className="mt-2.5 space-y-2">
                            {m.response.cards[0] && m.response.cards[0].items.length > 0 && (
                              <div className="rounded-lg bg-surface-muted border border-line px-2.5 py-2">
                                <p className="eyebrow mb-1">{t('ai.keyFacts')}</p>
                                <dl className="space-y-1">
                                  {m.response.cards[0].items.slice(0, 3).map((it, i) => (
                                    <div key={i} className="flex justify-between gap-3 text-[11.5px]">
                                      <dt className="text-ink-secondary shrink-0">{t(`copilot.field.${it.label}`, { defaultValue: it.label })}</dt>
                                      <dd lang="en" className="text-ink font-medium text-right line-clamp-2">{it.value}</dd>
                                    </div>
                                  ))}
                                </dl>
                              </div>
                            )}
                            {m.response.referencedIds.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1">
                                <span className="text-[11px] text-ink-tertiary mr-0.5">{t('copilot.sources')}:</span>
                                {m.response.referencedIds.slice(0, 4).map((id) => (
                                  <button
                                    key={id}
                                    type="button"
                                    onClick={() => openRecord(id)}
                                    className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-intel-50 text-intel-600 hover:underline inline-flex items-center gap-0.5"
                                  >
                                    {id} <ExternalLink className="w-2.5 h-2.5" aria-hidden />
                                  </button>
                                ))}
                              </div>
                            )}
                            <div className="flex items-center gap-1 pt-0.5">
                              <button type="button" onClick={() => copy(m.text)} className="inline-flex items-center gap-1 text-[11px] text-ink-secondary hover:text-ink px-1.5 py-0.5 rounded hover:bg-surface-subtle">
                                <Copy className="w-3 h-3" aria-hidden /> {t('ai.copy')}
                              </button>
                              <button
                                type="button"
                                onClick={() => navigate(`/copilot?q=${encodeURIComponent(m.response?.prompt ?? '')}${contextLead ? `&leadId=${contextLead.id}` : ''}`)}
                                className="inline-flex items-center gap-1 text-[11px] text-ink-secondary hover:text-ink px-1.5 py-0.5 rounded hover:bg-surface-subtle"
                              >
                                <ArrowUpRight className="w-3 h-3" aria-hidden /> {t('ai.openFull')}
                              </button>
                            </div>
                          </motion.div>
                        )}
                      </div>

                      {m === lastAssistant && !typing && !thinking && m.response && (
                        <div className="space-y-1">
                          <p className="text-[11px] text-ink-tertiary">{t('ai.followUps')}</p>
                          <div className="flex flex-col items-start gap-1.5">
                            {followUpsFor(m.response.workflowLabel).map((k) => (
                              <SuggestionChip key={k} label={t(`copilot.suggested.${k}`)} onClick={() => ask(t(`copilot.suggested.${k}`))} />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )
              )}

              {thinking && (
                <div className="flex gap-2 items-center">
                  <AssistantAvatar />
                  <div className="rounded-2xl rounded-tl-sm bg-surface border border-line px-3 py-2 flex items-center gap-2 text-[12px] text-ink-secondary">
                    <TypingDots className="text-intel-500" />
                    {t('ai.thinking', { count: recordCount })}
                  </div>
                </div>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                ask(input);
              }}
              className="border-t border-line bg-surface px-3 pt-2.5 pb-2"
            >
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t('ai.placeholder')}
                  aria-label={t('ai.placeholder')}
                  className="input-field flex-1 h-10 rounded-full px-4 text-[13px]"
                  disabled={thinking}
                />
                {typing ? (
                  <button type="button" onClick={() => setSkip(true)} className="h-10 px-3 rounded-full border border-line text-[12px] text-ink-secondary hover:text-ink shrink-0">
                    {t('ai.stop')}
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!input.trim() || thinking}
                    className="w-10 h-10 rounded-full bg-brand-800 text-white flex items-center justify-center shrink-0 disabled:opacity-40 hover:bg-brand-700 transition-colors"
                    aria-label={t('ai.send')}
                  >
                    <Send className="w-4 h-4" />
                  </button>
                )}
              </div>
              <p className="mt-1.5 text-[10.5px] text-ink-tertiary text-center">{t('ai.disclaimer')}</p>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

const AssistantAvatar: React.FC = () => (
  <span className="w-7 h-7 rounded-full bg-gradient-to-b from-brand-800 to-brand-950 flex items-center justify-center shrink-0 mt-0.5" aria-hidden>
    <Sparkles className="w-3.5 h-3.5 text-brand-cyan" />
  </span>
);

const SuggestionChip: React.FC<{ label: string; onClick: () => void }> = ({ label, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={cn(
      'text-left text-[12px] px-3 py-1.5 rounded-full border border-intel-500/30 bg-surface text-intel-600',
      'hover:bg-intel-50 hover:border-intel-500/60 transition-colors'
    )}
  >
    {label}
  </button>
);
