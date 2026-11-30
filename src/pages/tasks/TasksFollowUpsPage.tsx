import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckSquare,
  Plus,
  Calendar,
  List,
  Clock,
  CheckCircle2,
  Edit3,
  X,
  Building2,
} from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { FollowUpTask, PriorityLevel, TaskStatus, TaskType } from '@/types';
import { PriorityBadge } from '@/components/status/Badges';

export const TasksFollowUpsPage: React.FC = () => {
  const navigate = useNavigate();
  const { tasks, leads, representatives, activities, createTask, updateTask, toggleTaskComplete } =
    usePharmaLead();

  const [tab, setTab] = useState<'all' | 'my' | 'Upcoming' | 'Overdue' | 'Completed'>('all');
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');

  // Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<FollowUpTask | null>(null);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<TaskType>('Follow-up Call');
  const [leadId, setLeadId] = useState('LEAD-1001');
  const [repId, setRepId] = useState('REP-01');
  const [priority, setPriority] = useState<PriorityLevel>('Hot');
  const [dueDate, setDueDate] = useState('2026-12-03');
  const [notes, setNotes] = useState('');

  const openCreate = () => {
    setEditingTask(null);
    setTitle('');
    setType('Follow-up Call');
    setLeadId('LEAD-1001');
    setRepId('REP-01');
    setPriority('Hot');
    setDueDate('2026-12-03');
    setNotes('');
    setModalOpen(true);
  };

  const openEdit = (t: FollowUpTask) => {
    setEditingTask(t);
    setTitle(t.title);
    setType(t.type);
    setLeadId(t.leadId);
    setRepId(t.assignedRepId);
    setPriority(t.priority);
    setDueDate(t.dueDate);
    setNotes(t.notes);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const org = leads.find((l) => l.id === leadId)?.organizationName || 'ABC Multispecialty Hospital';
    const rep = representatives.find((r) => r.id === repId)?.name || 'Ananya Rao';
    const computedStatus: TaskStatus =
      editingTask?.status === 'Completed'
        ? 'Completed'
        : dueDate < '2026-11-30'
        ? 'Overdue'
        : 'Upcoming';

    if (editingTask) {
      updateTask(editingTask.id, {
        title,
        type,
        leadId,
        organizationName: org,
        assignedRepId: repId,
        assignedRepName: rep,
        priority,
        dueDate,
        status: computedStatus,
        notes,
      });
    } else {
      createTask({
        title,
        type,
        leadId,
        organizationName: org,
        assignedRepId: repId,
        assignedRepName: rep,
        priority,
        dueDate,
        status: computedStatus,
        notes,
      });
    }
    setModalOpen(false);
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (tab === 'my') return t.assignedRepId === 'REP-01';
      if (tab === 'Upcoming' || tab === 'Overdue' || tab === 'Completed') return t.status === tab;
      return true;
    });
  }, [tasks, tab]);

  const groupedByDate = useMemo(() => {
    const groups: Record<string, FollowUpTask[]> = {};
    filteredTasks.forEach((t) => {
      if (!groups[t.dueDate]) groups[t.dueDate] = [];
      groups[t.dueDate].push(t);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [filteredTasks]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Tasks & Commercial Follow-ups
          </h1>
          <p className="text-sm text-slate-500">
            Track product demonstrations, formulary submissions, overdue SLA escalations, and consent verifications.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
            <button
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded ${
                viewMode === 'list' ? 'bg-navy-900 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <List className="w-3.5 h-3.5" /> List
            </button>
            <button
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded ${
                viewMode === 'calendar' ? 'bg-navy-900 text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" /> Schedule
            </button>
          </div>

          <button onClick={openCreate} className="btn-teal text-xs">
            <Plus className="w-3.5 h-3.5" /> Create Task
          </button>
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'all', label: `All Tasks (${tasks.length})` },
            { id: 'my', label: `My Tasks — Ananya Rao (${tasks.filter((t) => t.assignedRepId === 'REP-01').length})` },
            { id: 'Upcoming', label: `Upcoming (${tasks.filter((t) => t.status === 'Upcoming').length})` },
            { id: 'Overdue', label: `Overdue (${tasks.filter((t) => t.status === 'Overdue').length})` },
            { id: 'Completed', label: `Completed (${tasks.filter((t) => t.status === 'Completed').length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold border shrink-0 transition-colors ${
              tab === item.id
                ? 'bg-navy-900 text-white border-navy-900'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Main Task List or Calendar Schedule */}
        <div className="lg:col-span-8 space-y-3">
          {viewMode === 'list' ? (
            <div className="enterprise-card divide-y divide-slate-100 dark:divide-slate-800">
              {filteredTasks.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No tasks in this view.
                </div>
              ) : (
                filteredTasks.map((t) => (
                  <div
                    key={t.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        onClick={() => toggleTaskComplete(t.id)}
                        aria-label={`Mark ${t.title} complete`}
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          t.status === 'Completed'
                            ? 'bg-teal-600 border-teal-600 text-white'
                            : 'border-slate-300 hover:border-teal-500'
                        }`}
                      >
                        {t.status === 'Completed' && <CheckCircle2 className="w-3 h-3" />}
                      </button>

                      <div className="min-w-0 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-semibold text-sm ${
                              t.status === 'Completed'
                                ? 'line-through text-slate-400'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {t.title}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-medium">
                            {t.type}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-slate-500 mt-1">
                          <button
                            onClick={() => navigate(`/leads/${t.leadId}`)}
                            className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400 font-medium hover:underline"
                          >
                            <Building2 className="w-3 h-3" /> {t.organizationName}
                          </button>
                          <span>• Rep: {t.assignedRepName}</span>
                        </div>
                        <p className="text-slate-500 mt-1">{t.notes}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <PriorityBadge priority={t.priority} />
                      <span
                        className={`font-mono text-[11px] px-2 py-0.5 rounded border font-semibold ${
                          t.status === 'Overdue'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : t.status === 'Completed'
                            ? 'bg-teal-50 text-teal-700 border-teal-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {t.dueDate}
                      </span>
                      <button
                        onClick={() => openEdit(t)}
                        className="p-1.5 text-slate-400 hover:text-slate-800 rounded"
                        title="Edit or reschedule task"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {groupedByDate.map(([date, dayTasks]) => (
                <div key={date} className="enterprise-card p-4 space-y-2.5">
                  <div className="flex items-center justify-between border-b pb-2">
                    <span className="font-mono text-xs font-bold text-teal-700 dark:text-teal-400 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" /> {date}
                    </span>
                    <span className="text-xs text-slate-400">{dayTasks.length} scheduled item(s)</span>
                  </div>
                  {dayTasks.map((t) => (
                    <div key={t.id} className="flex items-center justify-between text-xs py-1">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">{t.title}</p>
                        <p className="text-slate-500">
                          {t.organizationName} • {t.assignedRepName}
                        </p>
                      </div>
                      <button onClick={() => openEdit(t)} className="btn-secondary text-xs py-1 px-2">
                        Reschedule
                      </button>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Activity Timeline */}
        <div className="lg:col-span-4 enterprise-card p-5 space-y-4 h-fit">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-teal-600" /> Commercial Activity Feed
          </h2>
          <div className="space-y-3.5 border-l-2 border-slate-200 dark:border-slate-800 ml-2 pl-3.5 text-xs">
            {activities.slice(0, 6).map((a) => (
              <div key={a.id} className="relative">
                <span className="w-2 h-2 rounded-full bg-teal-600 absolute -left-[19px] top-1.5" />
                <p className="font-semibold text-slate-900 dark:text-white">{a.title}</p>
                <p className="text-slate-500 mt-0.5">{a.organizationName}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">{a.timestamp}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Create / Reschedule Task Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-navy-950/60 flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSave}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl max-w-md w-full p-5 shadow-elevated space-y-3.5 text-xs"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-teal-600" />
                {editingTask ? 'Edit / Reschedule Task' : 'Schedule Follow-Up Task'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block font-medium mb-1">Task Title *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Share OncoTrack Validation Pack with Lab Head"
                className="input-field text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Activity Type</label>
                <select value={type} onChange={(e) => setType(e.target.value as TaskType)} className="input-field text-xs">
                  <option value="Follow-up Call">Follow-up Call</option>
                  <option value="Product Demo">Product Demo</option>
                  <option value="Formulary Submission">Formulary Submission</option>
                  <option value="Contract Review">Contract Review</option>
                  <option value="Distributor Check-in">Distributor Check-in</option>
                  <option value="Compliance Verification">Compliance Verification</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Due Date</label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="input-field text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Related Organization</label>
                <select value={leadId} onChange={(e) => setLeadId(e.target.value)} className="input-field text-xs">
                  {leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.organizationName} ({l.city})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Assigned Representative</label>
                <select value={repId} onChange={(e) => setRepId(e.target.value)} className="input-field text-xs">
                  {representatives.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-medium mb-1">Priority</label>
              <select value={priority} onChange={(e) => setPriority(e.target.value as PriorityLevel)} className="input-field text-xs">
                <option value="Hot">Hot</option>
                <option value="Warm">Warm</option>
                <option value="Cold">Cold</option>
              </select>
            </div>

            <div>
              <label className="block font-medium mb-1">Notes</label>
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className="input-field text-xs" />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary text-xs">
                Cancel
              </button>
              <button type="submit" className="btn-teal text-xs">
                {editingTask ? 'Save Updates' : 'Create Task'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
