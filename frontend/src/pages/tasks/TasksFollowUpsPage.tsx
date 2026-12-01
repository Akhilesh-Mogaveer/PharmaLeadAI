import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Building2, Calendar, Check, Edit3, List, Plus, X } from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { FollowUpTask, PriorityLevel, TaskStatus, TaskType } from '@/types';
import { PriorityBadge } from '@/components/status/Badges';
import { EmptyState, PageHeader, SegmentedControl } from '@/components/ui/primitives';
import { intlLocale } from '@/i18n';
import { cn } from '@/utils/formatters';

const TASK_TYPES: TaskType[] = [
  'Follow-up Call',
  'Product Demo',
  'Formulary Submission',
  'Contract Review',
  'Distributor Check-in',
  'Compliance Verification',
];
const PRIORITIES: PriorityLevel[] = ['Hot', 'Warm', 'Cold'];
type Tab = 'all' | 'my' | 'Overdue' | 'Upcoming' | 'Completed';

const todayISO = () => new Date().toISOString().slice(0, 10);
const statusRank: Record<TaskStatus, number> = { Overdue: 0, Upcoming: 1, Completed: 2 };

export const TasksFollowUpsPage: React.FC = () => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const ts = (group: string, v: string) => t(`status.${group}.${v}`, { defaultValue: v });
  const { authUser, tasks, leads, representatives, createTask, updateTask, toggleTaskComplete } = usePharmaLead();
  const MY_REP_ID = authUser?.representative_id || representatives[0]?.id || '';

  const [tab, setTab] = useState<Tab>('all');
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<FollowUpTask | null>(null);
  const [form, setForm] = useState({
    title: '',
    type: 'Follow-up Call' as TaskType,
    leadId: leads[0]?.id ?? '',
    repId: representatives[0]?.id ?? '',
    priority: 'Warm' as PriorityLevel,
    dueDate: todayISO(),
    notes: '',
  });
  const [titleError, setTitleError] = useState(false);

  const fmtDate = (iso: string) => {
    const d = new Date(iso + 'T00:00:00');
    return isNaN(d.getTime())
      ? iso
      : d.toLocaleDateString(intlLocale(i18n.language), { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const openCreate = () => {
    setEditingTask(null);
    setForm({
      title: '',
      type: 'Follow-up Call',
      leadId: leads[0]?.id ?? '',
      repId: representatives[0]?.id ?? '',
      priority: 'Warm',
      dueDate: todayISO(),
      notes: '',
    });
    setTitleError(false);
    setModalOpen(true);
  };

  const openEdit = (task: FollowUpTask) => {
    setEditingTask(task);
    setForm({
      title: task.title,
      type: task.type,
      leadId: task.leadId,
      repId: task.assignedRepId,
      priority: task.priority,
      dueDate: task.dueDate,
      notes: task.notes,
    });
    setTitleError(false);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setTitleError(true);
      return;
    }
    const lead = leads.find((l) => l.id === form.leadId);
    const rep = representatives.find((r) => r.id === form.repId);
    if (!lead || !rep) return;
    const status: TaskStatus =
      editingTask?.status === 'Completed' ? 'Completed' : form.dueDate < todayISO() ? 'Overdue' : 'Upcoming';
    const payload = {
      title: form.title.trim(),
      type: form.type,
      leadId: lead.id,
      organizationName: lead.organizationName,
      assignedRepId: rep.id,
      assignedRepName: rep.name,
      priority: form.priority,
      dueDate: form.dueDate,
      status,
      notes: form.notes,
    };
    if (editingTask) updateTask(editingTask.id, payload);
    else createTask(payload);
    setModalOpen(false);
  };

  const counts = useMemo(
    () => ({
      all: tasks.length,
      my: tasks.filter((x) => x.assignedRepId === MY_REP_ID).length,
      Overdue: tasks.filter((x) => x.status === 'Overdue').length,
      Upcoming: tasks.filter((x) => x.status === 'Upcoming').length,
      Completed: tasks.filter((x) => x.status === 'Completed').length,
    }),
    [tasks]
  );

  const visible = useMemo(
    () =>
      tasks
        .filter((x) => {
          if (tab === 'my') return x.assignedRepId === MY_REP_ID;
          if (tab === 'all') return true;
          return x.status === tab;
        })
        .sort((a, b) => statusRank[a.status] - statusRank[b.status] || a.dueDate.localeCompare(b.dueDate)),
    [tasks, tab]
  );

  const byDate = useMemo(() => {
    const groups: Record<string, FollowUpTask[]> = {};
    visible.forEach((x) => (groups[x.dueDate] = [...(groups[x.dueDate] || []), x]));
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [visible]);

  const tabs: Tab[] = ['all', 'Overdue', 'Upcoming', 'Completed', 'my'];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={t('nav.groups.intelligence')}
        title={t('tasks.title')}
        subtitle={t('tasks.subtitle')}
        actions={
          <>
            <SegmentedControl
              ariaLabel={t('tasks.title')}
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: 'list', label: <span className="inline-flex items-center gap-1"><List className="w-3.5 h-3.5" />{t('tasks.list')}</span> },
                { value: 'calendar', label: <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />{t('tasks.schedule')}</span> },
              ]}
            />
            <button type="button" onClick={openCreate} className="btn-teal">
              <Plus className="w-3.5 h-3.5" /> {t('tasks.create')}
            </button>
          </>
        }
      />

      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5" role="group" aria-label={t('common.filters')}>
        {tabs.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            data-active={tab === id}
            aria-pressed={tab === id}
            className="chip shrink-0"
          >
            {t(`tasks.tabs.${id}`)}
            <span className={cn('tabular-nums', tab === id ? 'opacity-80' : 'text-ink-tertiary', id === 'Overdue' && counts.Overdue > 0 && tab !== id && 'text-danger-ink')}>
              {counts[id]}
            </span>
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="enterprise-card">
          <EmptyState
            title={t('tasks.empty')}
            description={t('tasks.emptyDesc')}
            action={
              <button type="button" onClick={openCreate} className="btn-secondary">
                <Plus className="w-3.5 h-3.5" /> {t('tasks.create')}
              </button>
            }
          />
        </div>
      ) : viewMode === 'list' ? (
        <ul className="enterprise-card divide-y divide-line">
          {visible.map((task) => {
            const done = task.status === 'Completed';
            return (
              <li key={task.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3 hover:bg-surface-muted transition-colors">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => toggleTaskComplete(task.id)}
                    aria-pressed={done}
                    aria-label={done ? t('tasks.markIncomplete', { title: task.title }) : t('tasks.markComplete', { title: task.title })}
                    className={cn(
                      'mt-0.5 w-[18px] h-[18px] rounded border flex items-center justify-center shrink-0 transition-colors',
                      done ? 'bg-intel-500 border-intel-500 text-white' : 'border-line-strong hover:border-intel-500 bg-surface'
                    )}
                  >
                    {done && <Check className="w-3 h-3" aria-hidden />}
                  </button>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={cn('text-[13px] font-medium', done ? 'line-through text-ink-tertiary' : 'text-ink')}>{task.title}</span>
                      <span className="badge-neutral">{ts('taskType', task.type)}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-meta text-ink-secondary">
                      <button
                        type="button"
                        onClick={() => navigate(`/leads/${task.leadId}`)}
                        className="inline-flex items-center gap-1 text-intel-600 dark:text-intel-400 hover:underline"
                      >
                        <Building2 className="w-3 h-3" aria-hidden /> {task.organizationName}
                      </button>
                      <span>{t('tasks.rep')}: {task.assignedRepName}</span>
                    </div>
                    {task.notes && <p className="text-meta text-ink-secondary mt-1 line-clamp-2">{task.notes}</p>}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <PriorityBadge priority={task.priority} />
                  <span className={task.status === 'Overdue' ? 'badge-danger' : done ? 'badge-success' : 'badge-neutral'}>
                    {task.status === 'Overdue' && `${ts('task', 'Overdue')} · `}
                    {fmtDate(task.dueDate)}
                  </span>
                  <button type="button" onClick={() => openEdit(task)} className="icon-btn" aria-label={`${t('tasks.editTask')}: ${task.title}`} title={t('tasks.editTask')}>
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="space-y-3">
          {byDate.map(([date, dayTasks]) => (
            <section key={date} className="enterprise-card">
              <header className="flex items-center justify-between px-4 py-2.5 border-b border-line">
                <h2 className="card-title flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-ink-tertiary" aria-hidden /> {fmtDate(date)}
                </h2>
                <span className="text-meta text-ink-secondary">{t('tasks.scheduled', { count: dayTasks.length })}</span>
              </header>
              <ul className="divide-y divide-line">
                {dayTasks.map((task) => (
                  <li key={task.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-ink truncate">{task.title}</p>
                      <p className="text-meta text-ink-secondary truncate">
                        {task.organizationName} · {task.assignedRepName} · {ts('task', task.status)}
                      </p>
                    </div>
                    <button type="button" onClick={() => openEdit(task)} className="btn-secondary btn-sm shrink-0">
                      {t('tasks.reschedule')}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {modalOpen && (
        <TaskDialog
          title={editingTask ? t('tasks.modalEdit') : t('tasks.modalCreate')}
          onClose={() => setModalOpen(false)}
        >
          <form onSubmit={handleSave} noValidate className="space-y-3.5">
            <div>
              <label htmlFor="task-title" className="field-label">{t('tasks.fieldTitle')}</label>
              <input
                id="task-title"
                value={form.title}
                onChange={(e) => {
                  setForm({ ...form, title: e.target.value });
                  if (e.target.value.trim()) setTitleError(false);
                }}
                placeholder={t('tasks.fieldTitlePlaceholder')}
                aria-invalid={titleError}
                aria-describedby={titleError ? 'task-title-error' : undefined}
                className={cn('input-field', titleError && 'border-danger focus:border-danger')}
                autoFocus
              />
              {titleError && (
                <p id="task-title-error" role="alert" className="mt-1 text-meta text-danger-ink">{t('tasks.required')}</p>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="task-type" className="field-label">{t('tasks.fieldType')}</label>
                <select id="task-type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as TaskType })} className="input-field">
                  {TASK_TYPES.map((x) => (
                    <option key={x} value={x}>{ts('taskType', x)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="task-due" className="field-label">{t('tasks.fieldDue')}</label>
                <input id="task-due" type="date" required value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} className="input-field" />
              </div>
              <div>
                <label htmlFor="task-org" className="field-label">{t('tasks.fieldOrg')}</label>
                <select id="task-org" value={form.leadId} onChange={(e) => setForm({ ...form, leadId: e.target.value })} className="input-field">
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>{l.organizationName} ({l.city})</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="task-rep" className="field-label">{t('tasks.fieldRep')}</label>
                <select id="task-rep" value={form.repId} onChange={(e) => setForm({ ...form, repId: e.target.value })} className="input-field">
                  {representatives.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="task-priority" className="field-label">{t('tasks.fieldPriority')}</label>
              <select id="task-priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as PriorityLevel })} className="input-field">
                {PRIORITIES.map((x) => (
                  <option key={x} value={x}>{ts('priority', x)}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="task-notes" className="field-label">{t('tasks.fieldNotes')}</label>
              <textarea id="task-notes" rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input-field" />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">{t('common.cancel')}</button>
              <button type="submit" className="btn-teal">{editingTask ? t('tasks.saveUpdates') : t('tasks.createTask')}</button>
            </div>
          </form>
        </TaskDialog>
      )}
    </div>
  );
};

/** Small accessible modal: labelled dialog, Esc closes, focus returns to the trigger. */
const TaskDialog: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({ title, onClose, children }) => {
  const { t } = useTranslation();
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-navy-950/50" onClick={onClose} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} className="relative w-full max-w-lg popover p-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 id={titleId} className="section-title">{title}</h2>
          <button type="button" onClick={onClose} className="icon-btn -mr-1.5" aria-label={t('common.close')}>
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};
