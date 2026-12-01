import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  Download,
  Plus,
  SlidersHorizontal,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  UserCheck,
  Columns,
  ExternalLink,
  RotateCcw,
  X,
  Building2,
  MapPin,
  Network,
  Sparkles,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import {
  ConsentBadge,
  LeadStatusBadge,
  PriorityBadge,
  ScorePill,
} from '@/components/status/Badges';
import { Lead } from '@/types';
import { downloadCSV, formatINR } from '@/utils/formatters';
import { DataSourceNote, Drawer, EmptyState, PageHeader } from '@/components/ui/primitives';
import { fetchPaginatedLeads } from '@/services/leadService';
import { extractApiErrorMessage } from '@/services/apiClient';

type SortKey = 'qualificationScore' | 'organizationName' | 'estimatedPotentialINR' | 'createdAt';

const SAVED_VIEWS = ['all', 'hot-unassigned', 'distributors'] as const;

export const LeadIntelligencePage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const ts = (group: string, v: string) => t(`status.${group}.${v}`, { defaultValue: v });
  const [searchParams, setSearchParams] = useSearchParams();
  const { authUser, currentRole, leads, opportunities, representatives, bulkAssignLeads, loadingLive } = usePharmaLead();

  // Primary & Advanced Filters
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('All');
  const [areaFilter, setAreaFilter] = useState(searchParams.get('area') || 'All');
  const [territoryFilter, setTerritoryFilter] = useState('All');
  const [cityFilter, setCityFilter] = useState(searchParams.get('city') || 'All');
  const [minScore, setMinScore] = useState<number>(0);
  const [priorityFilter, setPriorityFilter] = useState(searchParams.get('priority') || 'All');
  const [sourceFilter, setSourceFilter] = useState(searchParams.get('source') || 'All');
  const [assignmentFilter, setAssignmentFilter] = useState(
    searchParams.get('status') === 'Qualified' ? 'Unassigned' : 'All'
  );
  const [oppStageFilter, setOppStageFilter] = useState('All');
  const [activeSavedView, setActiveSavedView] = useState('all');
  const [advancedOpen, setAdvancedOpen] = useState(false);

  // Sorting, Server Pagination, Selection, Column Visibility & Quick Preview Drawer
  const [sortKey, setSortKey] = useState<SortKey>('qualificationScore');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [serverLeads, setServerLeads] = useState<Lead[]>([]);
  const [serverTotal, setServerTotal] = useState<number>(0);
  const [serverLoading, setServerLoading] = useState<boolean>(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkRepId, setBulkRepId] = useState(representatives[0]?.id || '');
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const [previewLead, setPreviewLead] = useState<Lead | null>(null);

  useEffect(() => {
    if (!bulkRepId && representatives.length > 0) {
      setBulkRepId(representatives[0].id);
    }
  }, [bulkRepId, representatives]);

  // Prioritized default columns so the table fits cleanly without horizontal clipping on laptop/desktop
  const [visibleCols, setVisibleCols] = useState({
    contact: true,
    therapeuticArea: true,
    location: true,
    score: true,
    priority: true,
    rep: true,
    status: true,
    entityType: false,
    source: false,
    activity: false,
  });

  useEffect(() => {
    const p = searchParams.get('priority');
    const a = searchParams.get('area');
    const c = searchParams.get('city');
    const s = searchParams.get('source');
    if (p) setPriorityFilter(p);
    if (a) setAreaFilter(a);
    if (c) setCityFilter(c);
    if (s) setSourceFilter(s);
  }, [searchParams]);

  const activeAdvancedCount = [
    entityFilter !== 'All',
    territoryFilter !== 'All',
    cityFilter !== 'All',
    minScore > 0,
    sourceFilter !== 'All',
    oppStageFilter !== 'All',
  ].filter(Boolean).length;

  const applySavedView = (viewId: string) => {
    setActiveSavedView(viewId);
    setSearchParams({});
    setEntityFilter('All');
    setAreaFilter('All');
    setTerritoryFilter('All');
    setCityFilter('All');
    setMinScore(0);
    setPriorityFilter('All');
    setSourceFilter('All');
    setAssignmentFilter('All');
    setOppStageFilter('All');

    if (viewId === 'hot-unassigned') {
      setPriorityFilter('Hot');
      setAssignmentFilter('Unassigned');
    } else if (viewId === 'blr-oncology') {
      setCityFilter('Bengaluru');
      setAreaFilter('Oncology');
    } else if (viewId === 'distributors') {
      setEntityFilter('Distributor');
    } else if (viewId === 'my-leads') {
      setAssignmentFilter(authUser?.representative_id || 'Assigned');
    }
    setPage(1);
  };

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setServerLoading(true);
      setServerError(null);
      const sortCol =
        sortKey === 'qualificationScore'
          ? 'qualification_score'
          : sortKey === 'organizationName'
          ? 'city'
          : 'created_at';
      fetchPaginatedLeads({
        search: search.trim() || undefined,
        entity_type: entityFilter !== 'All' ? entityFilter : undefined,
        therapeutic_area: areaFilter !== 'All' ? areaFilter : undefined,
        priority: priorityFilter !== 'All' ? priorityFilter : undefined,
        min_score: minScore > 0 ? minScore : undefined,
        lead_source: sourceFilter !== 'All' ? sourceFilter : undefined,
        assignment_status:
          assignmentFilter === 'Assigned'
            ? 'assigned'
            : assignmentFilter === 'Unassigned'
            ? 'unassigned'
            : undefined,
        representative_id:
          assignmentFilter !== 'All' &&
          assignmentFilter !== 'Assigned' &&
          assignmentFilter !== 'Unassigned'
            ? assignmentFilter
            : undefined,
        sort_by: sortCol,
        sort_dir: sortAsc ? 'asc' : 'desc',
        page,
        page_size: pageSize,
      })
        .then((res) => {
          if (!active) return;
          setServerLeads(res.items);
          setServerTotal(Number(res.meta?.total ?? res.items.length));
        })
        .catch((err) => {
          if (!active) return;
          setServerError(extractApiErrorMessage(err, 'Failed to query backend leads endpoint.'));
        })
        .finally(() => {
          if (active) setServerLoading(false);
        });
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    leads.length,
    search,
    entityFilter,
    areaFilter,
    priorityFilter,
    minScore,
    sourceFilter,
    assignmentFilter,
    sortKey,
    sortAsc,
    page,
    refreshTick,
  ]);

  const oppByLeadId = useMemo(() => {
    const map: Record<string, string> = {};
    opportunities.forEach((o) => {
      map[o.leadId] = o.stage;
    });
    return map;
  }, [opportunities]);

  const filteredLeads = useMemo(() => {
    const sourceList = serverLeads;
    return sourceList.filter((l) => {
      if (territoryFilter !== 'All' && l.territory !== territoryFilter) return false;
      if (cityFilter !== 'All' && l.city !== cityFilter) return false;
      if (oppStageFilter !== 'All') {
        const st = oppByLeadId[l.id] || 'No Opportunity';
        if (st !== oppStageFilter) return false;
      }
      return true;
    });
  }, [serverLeads, territoryFilter, cityFilter, oppStageFilter, oppByLeadId]);

  const canManageAssignments = currentRole !== 'Sales Representative';
  const totalPages = Math.max(1, Math.ceil(serverTotal / pageSize));
  const paginated = filteredLeads;

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((v) => !v);
    else {
      setSortKey(key);
      setSortAsc(false);
    }
  };

  const toggleSelectAllOnPage = () => {
    const pageIds = paginated.map((l) => l.id);
    const allSelected = pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleExportCSV = () => {
    downloadCSV(
      `PharmaLead_Intelligence_${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Lead ID',
        'Organization',
        'Contact',
        'Email',
        'Entity Type',
        'Therapeutic Area',
        'City',
        'Territory',
        'Lead Source',
        'Score',
        'Priority',
        'Assigned Representative',
        'Status',
        'Illustrative Value (INR Lakhs)',
      ],
      filteredLeads.map((l) => [
        l.id,
        l.organizationName,
        l.contactName,
        l.contactEmail,
        l.entityType,
        l.therapeuticArea,
        l.city,
        l.territory,
        l.leadSource,
        l.qualificationScore,
        l.priority,
        l.assignedRepName || 'Unassigned',
        l.status,
        l.estimatedPotentialINR,
      ])
    );
  };

  const ariaSort = (k: SortKey): 'ascending' | 'descending' | 'none' =>
    sortKey === k ? (sortAsc ? 'ascending' : 'descending') : 'none';
  const SortIcon = ({ k }: { k: SortKey }) =>
    sortKey !== k ? (
      <ArrowUpDown className="w-3 h-3 opacity-50" aria-hidden />
    ) : sortAsc ? (
      <ArrowUp className="w-3 h-3 text-intel-600" aria-hidden />
    ) : (
      <ArrowDown className="w-3 h-3 text-intel-600" aria-hidden />
    );

  const clearAllFilters = () => {
    applySavedView('all');
    setSearch('');
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={t('leads.eyebrow')}
        title={t('leads.title')}
        meta={<span className="badge-neutral tabular-nums">{t('common.records', { count: leads.length })}</span>}
        subtitle={
          <>
            {t('leads.subtitle')} <DataSourceNote className="align-middle" />
          </>
        }
        actions={
          <>
            <button onClick={handleExportCSV} className="btn-secondary">
              <Download className="w-3.5 h-3.5" />
              {t('common.exportCsv')} <span className="text-ink-tertiary tabular-nums">({filteredLeads.length})</span>
            </button>
            <button onClick={() => navigate('/capture')} className="btn-teal">
              <Plus className="w-3.5 h-3.5" />
              {t('leads.capture')}
            </button>
          </>
        }
      />

      {/* Compact Saved Views Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5" role="group" aria-label={t('common.views')}>
        <span className="eyebrow mr-1.5 shrink-0">{t('common.views')}</span>
        {SAVED_VIEWS.map((view) => (
          <button
            key={view}
            onClick={() => applySavedView(view)}
            data-active={activeSavedView === view}
            aria-pressed={activeSavedView === view}
            className="chip shrink-0"
          >
            {t(`leads.views.${view}`)}
          </button>
        ))}
      </div>

      {/* Single Unified Search + Key Filters Toolbar */}
      <div className="enterprise-card p-3 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={t('leads.searchPlaceholder')}
              aria-label={t('common.search')} className="input-field pl-8"
            />
          </div>

          <select
            value={areaFilter}
            onChange={(e) => {
              setAreaFilter(e.target.value);
              setPage(1);
            }}
            aria-label={t('leads.filter.areaAria')}
            className="input-field w-auto"
          >
            <option value="All">{t('leads.filter.therapy')}</option>
            {['Oncology', 'Diagnostics', 'Cardiology', 'Vaccines', 'Neurology'].map((a) => (
              <option key={a} value={a}>{ts('area', a)}</option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            aria-label={t('leads.filter.priorityAria')}
            className="input-field w-auto"
          >
            <option value="All">{t('leads.filter.priority')}</option>
            {['Hot', 'Warm', 'Cold'].map((p) => (
              <option key={p} value={p}>{ts('priority', p)}</option>
            ))}
          </select>

          <select
            value={assignmentFilter}
            onChange={(e) => {
              setAssignmentFilter(e.target.value);
              setPage(1);
            }}
            aria-label={t('leads.filter.assignmentAria')}
            className="input-field w-auto"
          >
            <option value="All">{t('leads.filter.assignment')}</option>
            <option value="Unassigned">{t('common.unassigned')}</option>
            <option value="Assigned">{t('common.assigned')}</option>
            {representatives.map((r) => (
              <option key={r.id} value={r.id}>
                {t('leads.filter.rep', { name: r.name })}
              </option>
            ))}
          </select>

          <button
            onClick={() => setAdvancedOpen((o) => !o)}
            className={`btn-secondary ${
              advancedOpen || activeAdvancedCount > 0
                ? 'border-intel-500 text-intel-700 dark:text-teal-300'
                : ''
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {t('common.filters')}
            {activeAdvancedCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-teal-600 text-white text-[10px]">
                {activeAdvancedCount}
              </span>
            )}
          </button>

          {/* Column Visibility */}
          <div className="relative">
            <button
              onClick={() => setColMenuOpen((o) => !o)}
              className="btn-secondary"
              title={t('leads.toggleColumns')}
              aria-expanded={colMenuOpen}
            >
              <Columns className="w-3.5 h-3.5" />
              {t('common.columns')}
            </button>
            {colMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-52 popover p-1.5 z-30 space-y-0.5 text-[13px]">
                <p className="eyebrow px-2 pt-1 pb-1.5">{t('common.visibleColumns')}</p>
                {Object.entries(visibleCols).map(([k, val]) => (
                  <label key={k} className="menu-item cursor-pointer">
                    <input
                      type="checkbox"
                      checked={val}
                      onChange={() =>
                        setVisibleCols((prev) => ({ ...prev, [k]: !prev[k as keyof typeof prev] }))
                      }
                      className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                    />
                    <span>{t(`leads.col.${k}`)}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {(search ||
            areaFilter !== 'All' ||
            priorityFilter !== 'All' ||
            assignmentFilter !== 'All' ||
            activeAdvancedCount > 0) && (
            <button onClick={clearAllFilters} className="btn-ghost">
              <RotateCcw className="w-3.5 h-3.5" />
              {t('common.reset')}
            </button>
          )}
        </div>

        {/* Collapsible Advanced Filters */}
        {advancedOpen && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <select
              value={entityFilter}
              onChange={(e) => {
                setEntityFilter(e.target.value);
                setPage(1);
              }}
              aria-label={t('leads.filter.entityAria')}
              className="input-field"
            >
              <option value="All">{t('leads.filter.entity')}</option>
              {['Multispecialty Hospital', 'Diagnostic Laboratory', 'Specialty Clinic', 'Distributor', 'Research Institution', 'Pharmacy'].map((e) => (
                <option key={e} value={e}>{ts('entity', e)}</option>
              ))}
            </select>

            <select
              value={territoryFilter}
              onChange={(e) => {
                setTerritoryFilter(e.target.value);
                setPage(1);
              }}
              aria-label={t('leads.filter.territoryAria')}
              className="input-field"
            >
              <option value="All">{t('leads.filter.territory')}</option>
              <option value="Karnataka Metro (Bengaluru)">Karnataka Metro (BLR)</option>
              <option value="Coastal & Malnad Karnataka">Coastal & Malnad KA</option>
              <option value="Southern Karnataka (Mysuru)">Southern KA (Mysuru)</option>
              <option value="Western Metro (Mumbai)">Western Metro (Mumbai)</option>
              <option value="Deccan Cluster (Hyderabad)">Deccan (Hyderabad)</option>
              <option value="Tamil Nadu Metro (Chennai)">TN Metro (Chennai)</option>
              <option value="NCR Institutional (Delhi)">NCR Institutional (Delhi)</option>
            </select>

            <select
              value={minScore}
              onChange={(e) => {
                setMinScore(Number(e.target.value));
                setPage(1);
              }}
              aria-label={t('leads.filter.scoreAria')}
              className="input-field"
            >
              <option value={0}>{t('leads.filter.score')}</option>
              <option value={80}>{t('leads.filter.scoreHot')}</option>
              <option value={65}>{t('leads.filter.scoreQualified')}</option>
              <option value={50}>{t('leads.filter.score50')}</option>
            </select>

            <select
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                setPage(1);
              }}
              aria-label={t('leads.filter.sourceAria')}
              className="input-field"
            >
              <option value="All">{t('leads.filter.source')}</option>
              {['Product Demo Request', 'Medical Congress (APICON / ASCO India)', 'Institutional Tender Portal', 'Distributor Referral', 'Website Technical Inquiry', 'Field Rep Capture', 'CSV Bulk Import'].map((src) => (
                <option key={src} value={src}>{ts('source', src)}</option>
              ))}
            </select>

            <select
              value={oppStageFilter}
              onChange={(e) => {
                setOppStageFilter(e.target.value);
                setPage(1);
              }}
              aria-label={t('leads.filter.stageAria')}
              className="input-field"
            >
              <option value="All">{t('leads.filter.stage')}</option>
              <option value="No Opportunity">{t('leads.filter.noOpportunity')}</option>
              {['Qualified', 'Assigned', 'Contacted', 'Meeting Scheduled', 'Negotiation', 'Won'].map((st) => (
                <option key={st} value={st}>{ts('stage', st)}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Bulk Assignment Bar (Management Roles Only) */}
      {canManageAssignments && selectedIds.length > 0 && (
        <div className="bg-navy-900 text-white px-4 py-2.5 rounded-card shadow-elevated flex flex-wrap items-center justify-between gap-3 animate-fade-up" role="region" aria-label={t('leads.bulkAria')}>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono bg-teal-500/20 text-teal-300 px-2 py-0.5 rounded font-semibold">
              {t('common.selected', { count: selectedIds.length })}
            </span>
            <span className="text-slate-300">{t('leads.bulkAssign')}</span>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={bulkRepId}
              onChange={(e) => setBulkRepId(e.target.value)}
              aria-label={t('leads.bulkAssign')} className="bg-navy-800 border border-white/15 text-white text-xs rounded-md px-2.5 py-1.5 max-w-[60vw]"
            >
              {representatives.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} — {ts('area', r.primarySpecialty)} ({r.city})
                </option>
              ))}
            </select>
            <button
              onClick={() => {
                void bulkAssignLeads(selectedIds, bulkRepId).then(() => {
                  setSelectedIds([]);
                  setRefreshTick((n) => n + 1);
                });
              }}
              className="btn-teal text-xs py-1.5"
            >
              <UserCheck className="w-3.5 h-3.5" />
              {t('common.apply')}
            </button>
            <button
              onClick={() => setSelectedIds([])}
              className="text-xs text-slate-300 hover:text-white px-2 py-1"
            >
              {t('common.clear')}
            </button>
          </div>
        </div>
      )}

      {/* Clean Data Table */}
      {serverError && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          {serverError}
        </div>
      )}
      <div className="enterprise-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th className="pl-4 pr-2 w-8">
                  <input
                    type="checkbox"
                    checked={paginated.length > 0 && paginated.every((l) => selectedIds.includes(l.id))}
                    onChange={toggleSelectAllOnPage}
                    aria-label={t('leads.selectAll')}
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                </th>
                <th aria-sort={ariaSort('organizationName')}>
                  <button
                    onClick={() => toggleSort('organizationName')}
                    className="inline-flex items-center gap-1 uppercase hover:text-ink"
                  >
                    {t('leads.col.organization')} <SortIcon k="organizationName" />
                  </button>
                </th>
                {visibleCols.contact && <th>{t('leads.col.contact')}</th>}
                {visibleCols.entityType && <th>{t('leads.col.entityType')}</th>}
                {visibleCols.therapeuticArea && <th>{t('leads.col.therapeuticArea')}</th>}
                {visibleCols.location && <th>{t('leads.col.location')}</th>}
                {visibleCols.source && <th>{t('leads.col.source')}</th>}
                {visibleCols.score && (
                  <th aria-sort={ariaSort('qualificationScore')}>
                    <button
                      onClick={() => toggleSort('qualificationScore')}
                      className="inline-flex items-center gap-1 uppercase hover:text-ink"
                    >
                      {t('leads.col.score')} <SortIcon k="qualificationScore" />
                    </button>
                  </th>
                )}
                {visibleCols.priority && <th>{t('leads.col.priority')}</th>}
                {visibleCols.rep && <th>{t('leads.col.rep')}</th>}
                {visibleCols.status && <th>{t('leads.col.status')}</th>}
                {visibleCols.activity && <th>{t('leads.col.activity')}</th>}
                <th className="relative pr-4 pl-2 text-right"><span className="sr-only">{t('leads.col.openLead')}</span></th>
              </tr>
            </thead>
            <tbody>
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-12 text-center text-slate-500">
                    <EmptyState
                      title={t('leads.empty')}
                      description={t('leads.emptyDesc')}
                      action={
                        <button onClick={clearAllFilters} className="btn-secondary">
                          <RotateCcw className="w-3.5 h-3.5" /> {t('common.resetFilters')}
                        </button>
                      }
                    />
                  </td>
                </tr>
              ) : (
                paginated.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => setPreviewLead(lead)}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setPreviewLead(lead);
                      }
                    }}
                    tabIndex={0}
                    aria-label={t('leads.preview', { name: lead.organizationName })}
                    className={`cursor-pointer focus-visible:outline-none focus-visible:bg-intel-50/60 ${
                      selectedIds.includes(lead.id) || previewLead?.id === lead.id ? 'bg-intel-50/50 dark:bg-teal-950/20' : ''
                    }`}
                  >
                    <td className="pl-4 pr-2" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(lead.id)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(lead.id) ? prev.filter((i) => i !== lead.id) : [...prev, lead.id]
                          )
                        }
                        aria-label={t('leads.selectRow', { name: lead.organizationName })}
                        className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                      />
                    </td>
                    <td className="min-w-[200px]">
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium text-ink truncate max-w-[220px]">
                          {lead.organizationName}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400 shrink-0">{lead.id}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[230px]">
                        {lead.productInterest} · {formatINR(lead.estimatedPotentialINR)}
                      </div>
                    </td>
                    {visibleCols.contact && (
                      <td className="whitespace-nowrap">
                        <div className="font-medium text-slate-800 dark:text-slate-200">{lead.contactName}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[145px]">{lead.contactTitle}</div>
                      </td>
                    )}
                    {visibleCols.entityType && (
                      <td className="text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {ts('entity', lead.entityType)}
                      </td>
                    )}
                    {visibleCols.therapeuticArea && (
                      <td className="whitespace-nowrap">
                        <span className="badge-neutral">{ts('area', lead.therapeuticArea)}</span>
                      </td>
                    )}
                    {visibleCols.location && (
                      <td className="whitespace-nowrap">
                        <div className="font-medium text-slate-800 dark:text-slate-200">{lead.city}</div>
                        <div className="text-[10px] text-slate-400">{lead.state}</div>
                      </td>
                    )}
                    {visibleCols.source && (
                      <td className="text-slate-500 max-w-[140px] truncate">{ts('source', lead.leadSource)}</td>
                    )}
                    {visibleCols.score && (
                      <td className="whitespace-nowrap">
                        <ScorePill score={lead.qualificationScore} />
                      </td>
                    )}
                    {visibleCols.priority && (
                      <td className="whitespace-nowrap">
                        <PriorityBadge priority={lead.priority} />
                      </td>
                    )}
                    {visibleCols.rep && (
                      <td className="whitespace-nowrap">
                        {lead.assignedRepName ? (
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {lead.assignedRepName}
                          </span>
                        ) : (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/assignment?leadId=${lead.id}`);
                            }}
                            className="text-teal-700 dark:text-teal-400 font-medium hover:underline"
                          >
                            {t('common.assign')}
                          </button>
                        )}
                      </td>
                    )}
                    {visibleCols.status && (
                      <td className="whitespace-nowrap">
                        <LeadStatusBadge status={lead.status} />
                      </td>
                    )}
                    {visibleCols.activity && (
                      <td className="text-slate-500 whitespace-nowrap">{lead.lastActivity}</td>
                    )}
                    <td className="pr-4 pl-2 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => navigate(`/leads/${lead.id}`)}
                        aria-label={t('leads.openWorkspace', { name: lead.organizationName })} className="btn-ghost btn-sm text-intel-600 dark:text-intel-400"
                      >
                        {t('common.open')} <ExternalLink className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <nav aria-label={t('common.pagination')} className="px-4 py-2.5 bg-surface-muted flex flex-col sm:flex-row items-center justify-between gap-2 text-label font-normal text-ink-secondary">
          <span>
            {serverLoading || loadingLive
              ? 'Loading live leads from backend...'
              : t('leads.showing', {
                  from: serverTotal === 0 ? 0 : (page - 1) * pageSize + 1,
                  to: Math.min(page * pageSize, serverTotal),
                  total: serverTotal,
                })}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-secondary btn-sm"
            >
              {t('common.previous')}
            </button>
            <span className="font-mono px-2">
              {page} / {totalPages}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="btn-secondary btn-sm"
            >
              {t('common.next')}
            </button>
          </div>
        </nav>
      </div>

      {/* Lead quick view */}
      <Drawer
        open={!!previewLead}
        onClose={() => setPreviewLead(null)}
        width="max-w-md"
        title={previewLead?.organizationName ?? ''}
        subtitle={
          previewLead ? (
            <span className="inline-flex flex-wrap items-center gap-2">
              <span className="font-mono">{previewLead.id}</span>
              <span>{ts('entity', previewLead.entityType)} · {ts('area', previewLead.therapeuticArea)}</span>
            </span>
          ) : null
        }
        footer={
          previewLead ? (
            <div className="flex flex-col gap-2">
              <button onClick={() => navigate(`/leads/${previewLead.id}`)} className="btn-teal w-full">
                {t('leads.drawer.openFull')}
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => navigate(`/leads/${previewLead.id}/evidence`)} className="btn-secondary">
                  <Network className="w-3.5 h-3.5" />
                  {t('leads.drawer.evidence')}
                </button>
                <button onClick={() => navigate(`/copilot?leadId=${previewLead.id}`)} className="btn-secondary">
                  <Sparkles className="w-3.5 h-3.5 text-ai-500" />
                  {t('leads.drawer.copilot')}
                </button>
              </div>
            </div>
          ) : null
        }
      >
        {previewLead && (
          <div className="p-5 space-y-5">
            <div className="flex items-center gap-2">
              <PriorityBadge priority={previewLead.priority} />
              <ScorePill score={previewLead.qualificationScore} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-md bg-surface-muted border border-line">
                <p className="text-meta text-ink-secondary">{t('leads.drawer.primaryContact')}</p>
                <p className="text-[13px] font-medium text-ink mt-0.5">{previewLead.contactName}</p>
                <p className="text-meta text-ink-secondary truncate">{previewLead.contactTitle}</p>
              </div>
              <div className="p-3 rounded-md bg-surface-muted border border-line">
                <p className="text-meta text-ink-secondary">{t('leads.drawer.potential')}</p>
                <p className="text-[13px] font-medium text-ink mt-0.5 tabular-nums">{formatINR(previewLead.estimatedPotentialINR)}</p>
                <p className="text-meta text-ink-secondary truncate">{previewLead.purchaseIntent}</p>
              </div>
            </div>
            <dl className="divide-y divide-line text-[13px]">
              {[
                { icon: MapPin, label: t('leads.drawer.location'), value: `${previewLead.city}, ${previewLead.state}` },
                { icon: Building2, label: t('leads.drawer.productInterest'), value: previewLead.productInterest },
                { label: t('leads.drawer.assignedRep'), value: previewLead.assignedRepName || t('common.unassigned') },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-4 py-2">
                  <dt className="text-ink-secondary flex items-center gap-1.5 shrink-0">
                    {row.icon && <row.icon className="w-3.5 h-3.5" aria-hidden />}
                    {row.label}
                  </dt>
                  <dd className="font-medium text-ink text-right truncate">{row.value}</dd>
                </div>
              ))}
              <div className="flex items-center justify-between gap-4 py-2">
                <dt className="text-ink-secondary">{t('leads.drawer.consent')}</dt>
                <dd><ConsentBadge status={previewLead.consentStatus} /></dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2">
                <dt className="text-ink-secondary">{t('leads.drawer.status')}</dt>
                <dd><LeadStatusBadge status={previewLead.status} /></dd>
              </div>
            </dl>
            {previewLead.notes && (
              <div>
                <p className="eyebrow mb-1.5">{t('leads.drawer.notes')}</p>
                <p className="text-[13px] text-ink-secondary leading-relaxed">{previewLead.notes}</p>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
};
