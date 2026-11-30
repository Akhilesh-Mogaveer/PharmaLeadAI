import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  Download,
  Plus,
  SlidersHorizontal,
  ArrowUpDown,
  UserCheck,
  Columns,
  Bookmark,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { LeadStatusBadge, PriorityBadge, ScorePill } from '@/components/status/Badges';
import { downloadCSV, formatINR } from '@/utils/formatters';

type SortKey = 'qualificationScore' | 'organizationName' | 'estimatedPotentialINR' | 'createdAt';

const SAVED_VIEWS = [
  { id: 'all', label: 'All Leads' },
  { id: 'hot-unassigned', label: 'Hot Unassigned (≥80)' },
  { id: 'blr-oncology', label: 'Bengaluru Oncology' },
  { id: 'distributors', label: 'Institutional Distributors' },
  { id: 'my-leads', label: 'Assigned to Ananya Rao' },
];

export const LeadIntelligencePage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { leads, opportunities, representatives, bulkAssignLeads } = usePharmaLead();

  // Search & 8 Required Filters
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

  // Sorting, Pagination, Selection & Column Visibility
  const [sortKey, setSortKey] = useState<SortKey>('qualificationScore');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkRepId, setBulkRepId] = useState('REP-01');
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const [visibleCols, setVisibleCols] = useState({
    contact: true,
    entityType: true,
    therapeuticArea: true,
    location: true,
    source: true,
    score: true,
    priority: true,
    rep: true,
    status: true,
    activity: true,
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
      setAssignmentFilter('REP-01');
    }
    setPage(1);
  };

  const oppByLeadId = useMemo(() => {
    const map: Record<string, string> = {};
    opportunities.forEach((o) => {
      map[o.leadId] = o.stage;
    });
    return map;
  }, [opportunities]);

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads
      .filter((l) => {
        if (q) {
          const hit =
            l.organizationName.toLowerCase().includes(q) ||
            l.id.toLowerCase().includes(q) ||
            l.contactName.toLowerCase().includes(q) ||
            l.city.toLowerCase().includes(q) ||
            l.productInterest.toLowerCase().includes(q);
          if (!hit) return false;
        }
        if (entityFilter !== 'All' && l.entityType !== entityFilter) return false;
        if (areaFilter !== 'All' && l.therapeuticArea !== areaFilter) return false;
        if (territoryFilter !== 'All' && l.territory !== territoryFilter) return false;
        if (cityFilter !== 'All' && l.city !== cityFilter) return false;
        if (l.qualificationScore < minScore) return false;
        if (priorityFilter !== 'All' && l.priority !== priorityFilter) return false;
        if (sourceFilter !== 'All' && l.leadSource !== sourceFilter) return false;
        if (assignmentFilter === 'Assigned' && !l.assignedRepId) return false;
        if (assignmentFilter === 'Unassigned' && l.assignedRepId) return false;
        if (assignmentFilter.startsWith('REP-') && l.assignedRepId !== assignmentFilter) return false;
        if (oppStageFilter !== 'All') {
          const st = oppByLeadId[l.id] || 'No Opportunity';
          if (st !== oppStageFilter) return false;
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortKey === 'qualificationScore') cmp = a.qualificationScore - b.qualificationScore;
        else if (sortKey === 'estimatedPotentialINR') cmp = a.estimatedPotentialINR - b.estimatedPotentialINR;
        else if (sortKey === 'organizationName') cmp = a.organizationName.localeCompare(b.organizationName);
        else cmp = a.createdAt.localeCompare(b.createdAt);
        return sortAsc ? cmp : -cmp;
      });
  }, [
    leads,
    search,
    entityFilter,
    areaFilter,
    territoryFilter,
    cityFilter,
    minScore,
    priorityFilter,
    sourceFilter,
    assignmentFilter,
    oppStageFilter,
    oppByLeadId,
    sortKey,
    sortAsc,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredLeads.length / pageSize));
  const paginated = filteredLeads.slice((page - 1) * pageSize, page * pageSize);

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

  const clearAllFilters = () => {
    applySavedView('all');
    setSearch('');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Lead Intelligence Workspace
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Enriched institutional HCP/HCO, hospital, diagnostic lab, and distributor records with explainable scoring.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={handleExportCSV} className="btn-secondary text-xs">
            <Download className="w-3.5 h-3.5" />
            Export CSV ({filteredLeads.length})
          </button>
          <button onClick={() => navigate('/capture')} className="btn-teal text-xs">
            <Plus className="w-3.5 h-3.5" />
            Capture / Import Leads
          </button>
        </div>
      </div>

      {/* Saved Filter Presets */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 shrink-0 mr-1">
          <Bookmark className="w-3.5 h-3.5 text-teal-600" />
          Saved Views:
        </span>
        {SAVED_VIEWS.map((view) => (
          <button
            key={view.id}
            onClick={() => applySavedView(view.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors shrink-0 ${
              activeSavedView === view.id
                ? 'bg-navy-900 text-white border-navy-900'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
            }`}
          >
            {view.label}
          </button>
        ))}
      </div>

      {/* Comprehensive Filter Bar */}
      <div className="enterprise-card p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by hospital/org name, Lead ID (e.g., LEAD-1001), contact, product, or city..."
              className="input-field pl-9 text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            {/* Column Visibility Menu */}
            <div className="relative">
              <button
                onClick={() => setColMenuOpen((o) => !o)}
                className="btn-secondary text-xs py-2"
              >
                <Columns className="w-3.5 h-3.5" />
                Columns
              </button>
              {colMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-52 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-elevated p-3 z-30 space-y-1.5 text-xs">
                  <p className="font-semibold text-slate-900 dark:text-white pb-1 border-b border-slate-100 dark:border-slate-800">
                    Visible Columns
                  </p>
                  {Object.entries(visibleCols).map(([k, val]) => (
                    <label key={k} className="flex items-center gap-2 cursor-pointer py-0.5 capitalize">
                      <input
                        type="checkbox"
                        checked={val}
                        onChange={() =>
                          setVisibleCols((prev) => ({ ...prev, [k]: !prev[k as keyof typeof prev] }))
                        }
                        className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                      />
                      <span>{k.replace(/([A-Z])/g, ' $1')}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <button onClick={clearAllFilters} className="btn-secondary text-xs py-2">
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          </div>
        </div>

        {/* 8 Domain Filters Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5 pt-1">
          <select
            value={entityFilter}
            onChange={(e) => {
              setEntityFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by Entity Type"
            className="input-field text-xs py-1.5"
          >
            <option value="All">Entity: All</option>
            <option value="Multispecialty Hospital">Multispecialty Hospital</option>
            <option value="Diagnostic Laboratory">Diagnostic Laboratory</option>
            <option value="Specialty Clinic">Specialty Clinic</option>
            <option value="Distributor">Distributor</option>
            <option value="Research Institution">Research Institution</option>
            <option value="Pharmacy">Pharmacy</option>
          </select>

          <select
            value={areaFilter}
            onChange={(e) => {
              setAreaFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by Therapeutic Area"
            className="input-field text-xs py-1.5"
          >
            <option value="All">Therapy: All</option>
            <option value="Oncology">Oncology</option>
            <option value="Diagnostics">Diagnostics</option>
            <option value="Cardiology">Cardiology</option>
            <option value="Vaccines">Vaccines</option>
            <option value="Neurology">Neurology</option>
          </select>

          <select
            value={territoryFilter}
            onChange={(e) => {
              setTerritoryFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by Territory"
            className="input-field text-xs py-1.5"
          >
            <option value="All">Territory: All</option>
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
            aria-label="Minimum Qualification Score"
            className="input-field text-xs py-1.5"
          >
            <option value={0}>Score: Any (0–100)</option>
            <option value={80}>Score ≥ 80 (Hot Tier)</option>
            <option value={65}>Score ≥ 65 (Qualified)</option>
            <option value={50}>Score ≥ 50</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by Priority"
            className="input-field text-xs py-1.5"
          >
            <option value="All">Priority: All</option>
            <option value="Hot">Hot</option>
            <option value="Warm">Warm</option>
            <option value="Cold">Cold</option>
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by Lead Source"
            className="input-field text-xs py-1.5"
          >
            <option value="All">Source: All</option>
            <option value="Product Demo Request">Product Demo Request</option>
            <option value="Medical Congress (APICON / ASCO India)">Medical Congress</option>
            <option value="Institutional Tender Portal">Tender Portal</option>
            <option value="Distributor Referral">Distributor Referral</option>
            <option value="Website Technical Inquiry">Web Technical Inquiry</option>
            <option value="Field Rep Capture">Field Rep Capture</option>
            <option value="CSV Bulk Import">CSV Bulk Import</option>
          </select>

          <select
            value={assignmentFilter}
            onChange={(e) => {
              setAssignmentFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by Assignment Status"
            className="input-field text-xs py-1.5"
          >
            <option value="All">Assignment: All</option>
            <option value="Unassigned">Unassigned Only</option>
            <option value="Assigned">Assigned Only</option>
            {representatives.map((r) => (
              <option key={r.id} value={r.id}>
                Rep: {r.name}
              </option>
            ))}
          </select>

          <select
            value={oppStageFilter}
            onChange={(e) => {
              setOppStageFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by Opportunity Stage"
            className="input-field text-xs py-1.5"
          >
            <option value="All">Pipeline Stage: All</option>
            <option value="No Opportunity">No Opportunity Yet</option>
            <option value="Qualified">Qualified</option>
            <option value="Assigned">Assigned</option>
            <option value="Contacted">Contacted</option>
            <option value="Meeting Scheduled">Meeting Scheduled</option>
            <option value="Negotiation">Negotiation</option>
            <option value="Won">Won</option>
          </select>
        </div>
      </div>

      {/* Bulk Assignment Action Bar when rows selected */}
      {selectedIds.length > 0 && (
        <div className="bg-navy-900 text-white px-4 py-3 rounded-lg shadow-card flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono bg-teal-500/20 text-teal-300 border border-teal-500/30 px-2 py-0.5 rounded font-semibold">
              {selectedIds.length} selected
            </span>
            <span>Simulate bulk representative assignment for selected leads:</span>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={bulkRepId}
              onChange={(e) => setBulkRepId(e.target.value)}
              className="bg-navy-800 border border-slate-700 text-white text-xs rounded px-2.5 py-1.5"
            >
              {representatives.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} — {r.primarySpecialty} ({r.city})
                </option>
              ))}
            </select>
            <button
              onClick={() => {
                bulkAssignLeads(selectedIds, bulkRepId);
                setSelectedIds([]);
              }}
              className="btn-teal text-xs py-1.5"
            >
              <UserCheck className="w-3.5 h-3.5" />
              Apply Assignment
            </button>
            <button
              onClick={() => setSelectedIds([])}
              className="text-xs text-slate-300 hover:text-white px-2 py-1"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Professional Enterprise Table */}
      <div className="enterprise-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-3 pl-4 pr-2 w-8">
                  <input
                    type="checkbox"
                    checked={paginated.length > 0 && paginated.every((l) => selectedIds.includes(l.id))}
                    onChange={toggleSelectAllOnPage}
                    aria-label="Select all rows on page"
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                </th>
                <th className="py-3 px-3">Lead ID</th>
                <th className="py-3 px-3">
                  <button
                    onClick={() => toggleSort('organizationName')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-white"
                  >
                    Organization <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                {visibleCols.contact && <th className="py-3 px-3">Contact</th>}
                {visibleCols.entityType && <th className="py-3 px-3">Entity Type</th>}
                {visibleCols.therapeuticArea && <th className="py-3 px-3">Therapeutic Area</th>}
                {visibleCols.location && <th className="py-3 px-3">Location</th>}
                {visibleCols.source && <th className="py-3 px-3">Lead Source</th>}
                {visibleCols.score && (
                  <th className="py-3 px-3">
                    <button
                      onClick={() => toggleSort('qualificationScore')}
                      className="inline-flex items-center gap-1 hover:text-slate-800 dark:hover:text-white"
                    >
                      Score <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                )}
                {visibleCols.priority && <th className="py-3 px-3">Priority</th>}
                {visibleCols.rep && <th className="py-3 px-3">Assigned Rep</th>}
                {visibleCols.status && <th className="py-3 px-3">Lead Status</th>}
                {visibleCols.activity && <th className="py-3 px-3">Last Activity</th>}
                <th className="py-3 pr-4 pl-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={14} className="py-12 text-center text-slate-500">
                    <SlidersHorizontal className="w-6 h-6 mx-auto text-slate-400 mb-2" />
                    <p className="font-medium text-slate-700 dark:text-slate-200">
                      No institutional leads match the active filter criteria
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Adjust filters or reset to inspect all {leads.length} demonstration records.
                    </p>
                    <button onClick={clearAllFilters} className="btn-secondary text-xs mt-3">
                      Reset All Filters
                    </button>
                  </td>
                </tr>
              ) : (
                paginated.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => navigate(`/leads/${lead.id}`)}
                    className={`hover:bg-slate-50/90 dark:hover:bg-slate-800/50 cursor-pointer transition-colors ${
                      lead.id === 'LEAD-1001' ? 'bg-teal-50/25 dark:bg-teal-950/10' : ''
                    }`}
                  >
                    <td className="py-3 pl-4 pr-2" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(lead.id)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(lead.id) ? prev.filter((i) => i !== lead.id) : [...prev, lead.id]
                          )
                        }
                        aria-label={`Select ${lead.organizationName}`}
                        className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                      />
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {lead.id}
                    </td>
                    <td className="py-3 px-3 min-w-[200px]">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {lead.organizationName}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[230px]">
                        {lead.productInterest} • {formatINR(lead.estimatedPotentialINR)}
                      </div>
                    </td>
                    {visibleCols.contact && (
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-medium text-slate-800 dark:text-slate-200">{lead.contactName}</div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[160px]">{lead.contactTitle}</div>
                      </td>
                    )}
                    {visibleCols.entityType && (
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {lead.entityType}
                      </td>
                    )}
                    {visibleCols.therapeuticArea && (
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                          {lead.therapeuticArea}
                        </span>
                      </td>
                    )}
                    {visibleCols.location && (
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-medium text-slate-800 dark:text-slate-200">{lead.city}</div>
                        <div className="text-[10px] text-slate-400">{lead.state}</div>
                      </td>
                    )}
                    {visibleCols.source && (
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-400 max-w-[150px] truncate">
                        {lead.leadSource}
                      </td>
                    )}
                    {visibleCols.score && (
                      <td className="py-3 px-3 whitespace-nowrap">
                        <ScorePill score={lead.qualificationScore} />
                      </td>
                    )}
                    {visibleCols.priority && (
                      <td className="py-3 px-3 whitespace-nowrap">
                        <PriorityBadge priority={lead.priority} />
                      </td>
                    )}
                    {visibleCols.rep && (
                      <td className="py-3 px-3 whitespace-nowrap">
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
                            + Smart Assign
                          </button>
                        )}
                      </td>
                    )}
                    {visibleCols.status && (
                      <td className="py-3 px-3 whitespace-nowrap">
                        <LeadStatusBadge status={lead.status} />
                      </td>
                    )}
                    {visibleCols.activity && (
                      <td className="py-3 px-3 text-slate-500 whitespace-nowrap">{lead.lastActivity}</td>
                    )}
                    <td className="py-3 pr-4 pl-2 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => navigate(`/leads/${lead.id}`)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/50"
                      >
                        Inspect <ExternalLink className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3 bg-slate-50/70 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Showing <strong>{filteredLeads.length === 0 ? 0 : (page - 1) * pageSize + 1}</strong>–
            <strong>{Math.min(page * pageSize, filteredLeads.length)}</strong> of{' '}
            <strong>{filteredLeads.length}</strong> filtered leads ({leads.length} total in state)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-secondary text-xs py-1 px-2.5"
            >
              Previous
            </button>
            <span className="font-mono px-2">
              Page {page} / {totalPages}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="btn-secondary text-xs py-1 px-2.5"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
