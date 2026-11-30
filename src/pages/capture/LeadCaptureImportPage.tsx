import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileUp,
  PlusCircle,
  Download,
  AlertTriangle,
  CheckCircle2,
  UploadCloud,
  FileSpreadsheet,
  ArrowRight,
  History,
  Sparkles,
} from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { ConsentStatus, EntityType, Lead, LeadSource, TherapeuticArea } from '@/types';
import { calculateExplainableLeadScore } from '@/services/leadService';
import { checkPotentialDuplicateOnCapture } from '@/services/duplicateService';
import { downloadCSV } from '@/utils/formatters';
import { PriorityBadge, ScorePill } from '@/components/status/Badges';

interface PreviewRow {
  rowNum: number;
  organizationName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  entityType: EntityType;
  therapeuticArea: TherapeuticArea;
  city: string;
  productInterest: string;
  estimatedPotentialINR: number;
  consentStatus: ConsentStatus;
  validationError?: string;
  duplicateWarning?: string;
}

const SAMPLE_ROWS: PreviewRow[] = [
  {
    rowNum: 1,
    organizationName: 'Kempegowda Institute of Oncology & Diagnostics',
    contactName: 'Dr. Raghavendra Rao',
    contactEmail: 'r.rao@kiod-blr-demo.in',
    contactPhone: '+91 80 2667 4410',
    entityType: 'Multispecialty Hospital',
    therapeuticArea: 'Oncology',
    city: 'Bengaluru',
    productInterest: 'OncoTrack Comprehensive NGS Assay Suite',
    estimatedPotentialINR: 68,
    consentStatus: 'Granted',
  },
  {
    rowNum: 2,
    organizationName: 'ABC Multispecialty Hospital — North Wing',
    contactName: 'Purchase Coordinator',
    contactEmail: 'purchase@abcmultispecialty-demo.in',
    contactPhone: '+91 80 4129 8800',
    entityType: 'Multispecialty Hospital',
    therapeuticArea: 'Oncology',
    city: 'Bengaluru',
    productInterest: 'OncoTrack Liquid Biopsy ctDNA Kit',
    estimatedPotentialINR: 52,
    consentStatus: 'Granted',
    duplicateWarning: 'Matches switchboard & domain of LEAD-1001 (ABC Multispecialty Hospital)',
  },
  {
    rowNum: 3,
    organizationName: 'Netravathi Coastal Reference Labs',
    contactName: 'Dr. Shwetha Kamath',
    contactEmail: 'skamath@netravathilabs-demo.in',
    contactPhone: '+91 824 249 1120',
    entityType: 'Diagnostic Laboratory',
    therapeuticArea: 'Diagnostics',
    city: 'Mangaluru',
    productInterest: 'PathoRapid Multiplex PCR System',
    estimatedPotentialINR: 39,
    consentStatus: 'Granted',
  },
  {
    rowNum: 4,
    organizationName: 'Nizam Heart & Vascular Care',
    contactName: 'Dr. Vikramaditya Rao',
    contactEmail: 'invalid-email-syntax',
    contactPhone: '+91 40 2331 0900',
    entityType: 'Specialty Clinic',
    therapeuticArea: 'Cardiology',
    city: 'Hyderabad',
    productInterest: 'CardioGuard Troponin Suite',
    estimatedPotentialINR: 31,
    consentStatus: 'Pending Verification',
    validationError: 'Malformed email address (row skipped)',
  },
];

export const LeadCaptureImportPage: React.FC = () => {
  const navigate = useNavigate();
  const { leads, scoringWeights, createLead, bulkImportLeads, importHistory } = usePharmaLead();
  const [mode, setMode] = useState<'manual' | 'bulk'>('manual');

  const [form, setForm] = useState({
    organizationName: '',
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    entityType: 'Multispecialty Hospital' as EntityType,
    department: 'Molecular Oncology & Pathology',
    therapeuticArea: 'Oncology' as TherapeuticArea,
    productInterest: 'OncoTrack Comprehensive NGS Assay Suite',
    city: 'Bengaluru',
    leadSource: 'Product Demo Request' as LeadSource,
    purchaseIntent: 'High - Immediate Evaluation' as Lead['purchaseIntent'],
    estimatedPotentialINR: 60,
    consentStatus: 'Granted' as ConsentStatus,
    notes: '',
  });
  const [formError, setFormError] = useState('');

  const liveScore = useMemo(
    () => calculateExplainableLeadScore(form, scoringWeights),
    [form, scoringWeights]
  );

  const liveDup = useMemo(() => {
    if (form.organizationName.trim().length < 5 && form.contactEmail.trim().length < 5) return null;
    return checkPotentialDuplicateOnCapture(form.organizationName, form.contactEmail, form.contactPhone, leads);
  }, [form.organizationName, form.contactEmail, form.contactPhone, leads]);

  // Bulk Import State
  const [fileName, setFileName] = useState<string | null>(null);
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
  const [progress, setProgress] = useState(0);
  const [summary, setSummary] = useState<{ imported: number; duplicates: number; errors: number } | null>(null);
  const [mappingCol, setMappingCol] = useState('Organization Name (Required)');

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.organizationName.trim() || !form.contactName.trim() || !form.contactEmail.includes('@')) {
      setFormError('Organization name, contact person, and valid institutional email are required.');
      return;
    }
    setFormError('');
    const created = createLead(form);
    navigate(`/leads/${created.id}`);
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    setFileName(`${file.name} (${(file.size / 1024).toFixed(1)} KB)`);
    setSummary(null);
    setProgress(0);
    const reader = new FileReader();
    reader.onload = (evt) => {
      const lines = String(evt.target?.result || '').split(/\r?\n/).filter((l) => l.trim());
      if (lines.length <= 1) {
        setPreviewRows(SAMPLE_ROWS);
        return;
      }
      const parsed: PreviewRow[] = lines.slice(1, 12).map((line, i) => {
        const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        const org = cols[0] || `Imported Institution ${i + 1}`;
        const email = cols[2] || `contact${i + 1}@hospital-demo.in`;
        const phone = cols[3] || '+91 80 4100 2000';
        const dup = checkPotentialDuplicateOnCapture(org, email, phone, leads);
        return {
          rowNum: i + 1,
          organizationName: org,
          contactName: cols[1] || 'Procurement Lead',
          contactEmail: email,
          contactPhone: phone,
          entityType: (cols[4] as EntityType) || 'Multispecialty Hospital',
          therapeuticArea: (cols[5] as TherapeuticArea) || 'Diagnostics',
          city: cols[6] || 'Bengaluru',
          productInterest: cols[7] || 'OncoTrack Comprehensive NGS Assay Suite',
          estimatedPotentialINR: Number(cols[8]) || 45,
          consentStatus: (cols[9] as ConsentStatus) || 'Granted',
          validationError: !email.includes('@') ? 'Invalid email syntax' : undefined,
          duplicateWarning: dup ? dup.reason : undefined,
        };
      });
      setPreviewRows(parsed);
    };
    reader.readAsText(file);
  };

  const runImport = () => {
    setProgress(45);
    setTimeout(() => {
      const valid = previewRows.filter((r) => !r.validationError);
      const dups = previewRows.filter((r) => Boolean(r.duplicateWarning)).length;
      const errs = previewRows.filter((r) => Boolean(r.validationError)).length;
      bulkImportLeads(fileName?.split(' (')[0] || 'Batch_Import.csv', valid, dups, errs);
      setProgress(100);
      setSummary({ imported: valid.length, duplicates: dups, errors: errs });
    }, 350);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Lead Capture & Institutional Import
          </h1>
          <p className="text-sm text-slate-500">
            Ingest B2B healthcare leads with real-time duplicate screening, consent tagging, and explainable scoring.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
          <button
            onClick={() => setMode('manual')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold ${
              mode === 'manual' ? 'bg-navy-900 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <PlusCircle className="w-3.5 h-3.5" /> A. Manual Lead Entry
          </button>
          <button
            onClick={() => setMode('bulk')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold ${
              mode === 'bulk' ? 'bg-navy-900 text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <FileUp className="w-3.5 h-3.5" /> B. Bulk CSV / Excel Import
          </button>
        </div>
      </div>

      {mode === 'manual' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleManualSubmit} className="enterprise-card p-5 lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">New Institutional Lead Intake</h2>
                <p className="text-xs text-slate-500">Contract: POST /api/leads</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    organizationName: 'Manipal Coastal Oncology & Diagnostics',
                    contactName: 'Dr. Girish Pai',
                    contactEmail: 'g.pai@manipalcoastal-demo.in',
                    contactPhone: '+91 824 220 4455',
                    entityType: 'Multispecialty Hospital',
                    department: 'Molecular Oncology Lab',
                    therapeuticArea: 'Oncology',
                    productInterest: 'OncoTrack Comprehensive NGS Assay Suite',
                    city: 'Mangaluru',
                    leadSource: 'Product Demo Request',
                    purchaseIntent: 'High - Immediate Evaluation',
                    estimatedPotentialINR: 74,
                    consentStatus: 'Granted',
                    notes: 'Requested solid-tumour NGS assay demonstration and reagent-rental proposal.',
                  })
                }
                className="btn-secondary text-xs py-1.5"
              >
                Autofill Sample Hospital
              </button>
            </div>

            {formError && <div className="p-3 rounded bg-rose-50 border border-rose-200 text-xs text-rose-700">{formError}</div>}
            {liveDup && (
              <div className="p-3 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-amber-900 dark:text-amber-200">
                    Duplicate Warning ({liveDup.similarityPct}% similarity)
                  </p>
                  <p className="text-amber-800 dark:text-amber-300">{liveDup.reason}</p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div>
                <label className="block font-medium mb-1">Organization Name *</label>
                <input required value={form.organizationName} onChange={(e) => setForm({ ...form, organizationName: e.target.value })} className="input-field text-xs" placeholder="Hospital / Lab / Distributor Name" />
              </div>
              <div>
                <label className="block font-medium mb-1">Contact Person *</label>
                <input required value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} className="input-field text-xs" placeholder="Dr. / Procurement Head" />
              </div>
              <div>
                <label className="block font-medium mb-1">Contact Email *</label>
                <input type="email" required value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="input-field text-xs" placeholder="name@institution.in" />
              </div>
              <div>
                <label className="block font-medium mb-1">Phone</label>
                <input value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="input-field text-xs" placeholder="+91 80 4120 9000" />
              </div>
              <div>
                <label className="block font-medium mb-1">Entity Type</label>
                <select value={form.entityType} onChange={(e) => setForm({ ...form, entityType: e.target.value as EntityType })} className="input-field text-xs">
                  <option value="Multispecialty Hospital">Multispecialty Hospital</option>
                  <option value="Diagnostic Laboratory">Diagnostic Laboratory</option>
                  <option value="Specialty Clinic">Specialty Clinic</option>
                  <option value="Distributor">Distributor</option>
                  <option value="Research Institution">Research Institution</option>
                  <option value="Pharmacy">Pharmacy</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Department</label>
                <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="input-field text-xs" />
              </div>
              <div>
                <label className="block font-medium mb-1">Therapeutic Area</label>
                <select value={form.therapeuticArea} onChange={(e) => setForm({ ...form, therapeuticArea: e.target.value as TherapeuticArea })} className="input-field text-xs">
                  <option value="Oncology">Oncology</option>
                  <option value="Cardiology">Cardiology</option>
                  <option value="Diagnostics">Diagnostics</option>
                  <option value="Vaccines">Vaccines</option>
                  <option value="Neurology">Neurology</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Product Interest</label>
                <input value={form.productInterest} onChange={(e) => setForm({ ...form, productInterest: e.target.value })} className="input-field text-xs" />
              </div>
              <div>
                <label className="block font-medium mb-1">Geographic Location (City)</label>
                <select value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="input-field text-xs">
                  {['Bengaluru', 'Mangaluru', 'Mysuru', 'Shivamogga', 'Mumbai', 'Hyderabad', 'Chennai', 'Delhi'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Lead Source</label>
                <select value={form.leadSource} onChange={(e) => setForm({ ...form, leadSource: e.target.value as LeadSource })} className="input-field text-xs">
                  <option value="Product Demo Request">Product Demo Request</option>
                  <option value="Medical Congress (APICON / ASCO India)">Medical Congress (APICON / ASCO India)</option>
                  <option value="Institutional Tender Portal">Institutional Tender Portal</option>
                  <option value="Distributor Referral">Distributor Referral</option>
                  <option value="Website Technical Inquiry">Website Technical Inquiry</option>
                  <option value="Field Rep Capture">Field Rep Capture</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Purchase Intent</label>
                <select value={form.purchaseIntent} onChange={(e) => setForm({ ...form, purchaseIntent: e.target.value as Lead['purchaseIntent'] })} className="input-field text-xs">
                  <option value="High - Immediate Evaluation">High - Immediate Evaluation</option>
                  <option value="Medium - Quarterly Cycle">Medium - Quarterly Cycle</option>
                  <option value="Exploratory">Exploratory</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Estimated Business Potential (INR Lakhs)</label>
                <input type="number" min={1} value={form.estimatedPotentialINR} onChange={(e) => setForm({ ...form, estimatedPotentialINR: Number(e.target.value) })} className="input-field text-xs" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">Consent Status</label>
                <select value={form.consentStatus} onChange={(e) => setForm({ ...form, consentStatus: e.target.value as ConsentStatus })} className="input-field text-xs">
                  <option value="Granted">Granted — Explicit Scientific & Commercial Opt-In</option>
                  <option value="Pending Verification">Pending Verification — Double Opt-In Sent</option>
                  <option value="Restricted">Restricted — Inbound Technical Response Only</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">Notes</label>
                <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input-field text-xs" placeholder="Clinical scale, lab analyzer details, or tender dates..." />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="submit" className="btn-teal text-xs">
                Capture, Score & Open Workspace <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>

          <div className="lg:col-span-4 enterprise-card p-5 space-y-4 h-fit border-t-2 border-t-teal-600">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-teal-600" /> Live Qualification Preview
              </span>
              <PriorityBadge priority={liveScore.priority} />
            </div>
            <div className="flex items-center justify-between p-3 rounded bg-slate-50 dark:bg-slate-800">
              <span className="text-xs text-slate-500">Projected Score</span>
              <ScorePill score={liveScore.score} />
            </div>
            <div className="space-y-2 text-xs">
              {liveScore.details.factors.map((f) => (
                <div key={f.category} className="flex justify-between">
                  <span className="text-slate-500">{f.category}</span>
                  <span className="font-mono font-semibold">{f.score}/{f.maxScore}</span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 border-t border-slate-100 dark:border-slate-800 pt-2">
              {liveScore.details.summaryExplanation}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="enterprise-card p-5 lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold">Batch CSV / Excel Lead Ingestion</h2>
                <p className="text-xs text-slate-500">Contract: POST /api/leads/import</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    downloadCSV(
                      'PharmaLead_Sample_Import.csv',
                      ['organization_name', 'contact_person', 'contact_email', 'phone', 'entity_type', 'therapeutic_area', 'city', 'product_interest', 'est_potential_lakhs', 'consent_status'],
                      SAMPLE_ROWS.map((r) => [r.organizationName, r.contactName, r.contactEmail, r.contactPhone, r.entityType, r.therapeuticArea, r.city, r.productInterest, r.estimatedPotentialINR, r.consentStatus])
                    )
                  }
                  className="btn-secondary text-xs py-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Sample CSV
                </button>
                <button
                  onClick={() => {
                    setFileName('PharmaLead_Sample_Import.csv (3.8 KB)');
                    setPreviewRows(SAMPLE_ROWS);
                    setSummary(null);
                    setProgress(0);
                  }}
                  className="btn-teal text-xs py-1.5"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Load Sample Preview
                </button>
              </div>
            </div>

            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileUpload(e.dataTransfer.files?.[0]);
              }}
              className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 rounded-xl p-6 text-center cursor-pointer bg-slate-50/50 dark:bg-slate-800/30"
            >
              <UploadCloud className="w-7 h-7 text-teal-600 mb-2" />
              <p className="text-xs font-semibold">Drag & drop CSV or Excel file here, or click to select</p>
              <input type="file" accept=".csv,.xlsx" onChange={(e) => handleFileUpload(e.target.files?.[0])} className="hidden" />
            </label>

            {fileName && (
              <div className="space-y-4">
                <div className="p-3 rounded bg-slate-100 dark:bg-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold">{fileName}</span>
                  <div className="flex gap-3">
                    <span className="text-teal-700 font-semibold">{previewRows.filter((r) => !r.validationError).length} valid</span>
                    <span className="text-amber-700 font-semibold">{previewRows.filter((r) => r.duplicateWarning).length} dup warnings</span>
                    <span className="text-rose-700 font-semibold">{previewRows.filter((r) => r.validationError).length} errors</span>
                  </div>
                </div>

                {/* Field Mapping Bar */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div className="p-2 border rounded flex justify-between items-center">
                    <span className="font-mono text-[11px] text-slate-500">organization_name</span>
                    <select value={mappingCol} onChange={(e) => setMappingCol(e.target.value)} className="text-[11px] font-semibold text-teal-700 bg-transparent">
                      <option>Organization Name (Required)</option>
                      <option>Account Alias</option>
                    </select>
                  </div>
                  <div className="p-2 border rounded flex justify-between items-center">
                    <span className="font-mono text-[11px] text-slate-500">contact_email</span>
                    <span className="text-[11px] font-semibold text-teal-700">Contact Email</span>
                  </div>
                  <div className="p-2 border rounded flex justify-between items-center">
                    <span className="font-mono text-[11px] text-slate-500">therapeutic_area</span>
                    <span className="text-[11px] font-semibold text-teal-700">Therapeutic Area</span>
                  </div>
                </div>

                <div className="overflow-x-auto border rounded-lg">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="py-2 px-3">#</th>
                        <th className="py-2 px-3">Organization</th>
                        <th className="py-2 px-3">Contact</th>
                        <th className="py-2 px-3">Screening Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {previewRows.map((r) => (
                        <tr key={r.rowNum}>
                          <td className="py-2 px-3 font-mono">{r.rowNum}</td>
                          <td className="py-2 px-3 font-medium">{r.organizationName} ({r.city})</td>
                          <td className="py-2 px-3">{r.contactName} • {r.contactEmail}</td>
                          <td className="py-2 px-3">
                            {r.validationError ? (
                              <span className="text-rose-700 font-medium">{r.validationError}</span>
                            ) : r.duplicateWarning ? (
                              <span className="text-amber-700 font-medium">{r.duplicateWarning}</span>
                            ) : (
                              <span className="text-teal-700 font-medium inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" /> Validated
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {progress > 0 && (
                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div className="h-full bg-teal-600 transition-all" style={{ width: `${progress}%` }} />
                  </div>
                )}

                {summary ? (
                  <div className="p-3.5 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-between text-xs">
                    <span className="text-teal-900 font-medium">
                      Imported {summary.imported} records ({summary.duplicates} duplicate warnings, {summary.errors} skipped).
                    </span>
                    <button onClick={() => navigate('/leads')} className="btn-teal text-xs py-1.5">
                      Open Lead Intelligence
                    </button>
                  </div>
                ) : (
                  <div className="flex justify-end">
                    <button onClick={runImport} className="btn-teal text-xs">
                      Execute Validated Import
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="enterprise-card p-5 lg:col-span-4 space-y-3 h-fit">
            <h3 className="text-sm font-semibold flex items-center gap-2">
              <History className="w-4 h-4 text-teal-600" /> Import History
            </h3>
            {importHistory.map((b) => (
              <div key={b.id} className="p-3 rounded border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="font-mono text-slate-500">{b.id}</span>
                  <span className="text-teal-700 font-semibold">{b.importedCount}/{b.totalRows} rows</span>
                </div>
                <p className="font-semibold truncate">{b.fileName}</p>
                <p className="text-[11px] text-slate-400">{b.importedAt} • {b.duplicateWarnings} warnings</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
