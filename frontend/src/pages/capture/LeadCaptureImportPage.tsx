import React, { useMemo, useState } from 'react';
import { tx } from '@/i18n';
import { useTranslation } from 'react-i18next';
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
  ScanText,
  ShieldCheck,
} from 'lucide-react';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import {
  ConsentStatus,
  EntityType,
  FieldProvenanceEntry,
  Lead,
  LeadSource,
  TherapeuticArea,
} from '@/types';
import {
  calculateExplainableLeadScore,
  checkLeadDuplicatesApi,
  ExtractedSubmissionDraft,
  extractLeadFieldsWithProvenance,
  normalizeLeadFieldsApi,
  processDocumentFileApi,
  uploadDocumentFileApi,
} from '@/services/leadService';
import { extractApiErrorMessage } from '@/services/apiClient';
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
];

const SAMPLE_CARD_TEXT = `SYNTHETIC CONFERENCE BADGE / INQUIRY DOCUMENT
Organization: ABC Multispecialty Hospital — Oncology Annex
Registration: KA-BLR-HOSP-88412
Contact: Dr. Arvind Deshmukh
Title: Head of Molecular Oncology
Department: Molecular Oncology & Pathology
Email: oncology.desk@abcmultispecialty-demo.in
Phone: +91 80 4129 8800
Location: Indiranagar, Bengaluru, Karnataka
Product Interest: OncoTrack Comprehensive NGS Assay Suite
Notes: Evaluating solid-tumour NGS reagent-rental setup; indicative budget ~ Rs. 78 Lakhs. Consent: Pending Verification.`;

export const LeadCaptureImportPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    leads,
    scoringWeights,
    createLead,
    bulkImportLeads,
    importHistory,
    uploadedDocuments,
    submissions,
    refreshWorkspaceData,
    pushToast,
  } = usePharmaLead();
  const [mode, setMode] = useState<'manual' | 'extract' | 'bulk'>('manual');
  const [submittingLead, setSubmittingLead] = useState(false);
  const [normalizing, setNormalizing] = useState(false);
  const [docUploadStatus, setDocUploadStatus] = useState<string | null>(null);
  const [docUploadError, setDocUploadError] = useState<string | null>(null);

  const [form, setForm] = useState({
    organizationName: '',
    registrationId: '',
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
    if (form.organizationName.trim().length < 4 && form.contactEmail.trim().length < 5) return null;
    return checkPotentialDuplicateOnCapture(
      form.organizationName,
      form.contactEmail,
      form.contactPhone,
      leads,
      { registrationId: form.registrationId, city: form.city, contactName: form.contactName }
    );
  }, [form.organizationName, form.contactEmail, form.contactPhone, form.registrationId, form.city, form.contactName, leads]);

  // Document / Card Extraction State (Phase 4)
  const [rawDocText, setRawDocText] = useState(SAMPLE_CARD_TEXT);
  const [docSourceLabel, setDocSourceLabel] = useState('ASCO India Conference Badge / Inquiry Scan');
  const [extracting, setExtracting] = useState(false);
  const [extractedDraft, setExtractedDraft] = useState<ExtractedSubmissionDraft | null>(null);
  const [provenanceRows, setProvenanceRows] = useState<FieldProvenanceEntry[]>([]);

  const runCardExtraction = async () => {
    if (!rawDocText.trim()) return;
    setExtracting(true);
    const res = await extractLeadFieldsWithProvenance(rawDocText, docSourceLabel);
    setExtractedDraft(res);
    setProvenanceRows(res.provenance);
    setExtracting(false);
  };

  const handleDocFileRead = async (file: File | undefined) => {
    if (!file) return;
    setDocSourceLabel(`Uploaded Document: ${file.name}`);
    setDocUploadError(null);
    setDocUploadStatus(`Uploading ${file.name} to FastAPI storage...`);
    setExtracting(true);

    try {
      const uploaded = await uploadDocumentFileApi(file);
      setDocUploadStatus(`Processing ${uploaded.original_filename} via Document Intelligence Pipeline...`);
      const processed = await processDocumentFileApi(uploaded.id, true);
      if (processed?.extracted_fields) {
        const entries: FieldProvenanceEntry[] = Object.entries(processed.extracted_fields)
          .filter(([, val]: [string, any]) => val && val.raw_value != null)
          .map(([key, val]: [string, any]) => ({
            fieldName: key,
            extractedValue: String(val.raw_value),
            originalSource: uploaded.original_filename,
            extractionMethod: val.extraction_method || 'document_intelligence',
            confidence: Number(val.confidence ?? 0.85),
            verificationStatus: Number(val.confidence ?? 0.85) >= 0.85 ? 'Pending Verification' : 'Needs Human Review',
            reviewTimestamp: null,
          }));
        const ef = processed.extracted_fields;
        setExtractedDraft({
          extractionEngine: `Document Intelligence Pipeline (${uploaded.extension})`,
          sourceChannel: uploaded.extension,
          fields: {
            organizationName: String(ef.organization_name?.raw_value || ef.organizationName?.raw_value || 'Healthcare Organization'),
            registrationId: String(ef.registration_number?.raw_value || ''),
            contactName: String(ef.contact_name?.raw_value || 'Institutional Contact'),
            contactTitle: String(ef.contact_title?.raw_value || 'Procurement Lead'),
            contactEmail: String(ef.email?.raw_value || ''),
            contactPhone: String(ef.phone?.raw_value || ''),
            department: String(ef.department?.raw_value || 'Clinical & Biomedical'),
            entityType: (ef.entity_type?.raw_value as EntityType) || 'Multispecialty Hospital',
            therapeuticArea: (ef.therapeutic_area?.raw_value as TherapeuticArea) || 'Oncology',
            productInterest: String(ef.product_interest?.raw_value || 'OncoTrack Comprehensive NGS Assay Suite'),
            city: String(ef.city?.raw_value || 'Bengaluru'),
            estimatedPotentialINR: Number(ef.estimated_potential_lakhs?.raw_value || 45),
            consentStatus: 'Pending Verification',
          },
          provenance: entries,
          uncertainFields: entries.filter((e) => e.verificationStatus === 'Needs Human Review').map((e) => e.fieldName),
          notice: `Processed ${uploaded.original_filename} (SHA-256 ${uploaded.sha256_hash.slice(0, 12)}…). Uncertain fields remain highlighted for mandatory human review.`,
        });
        setProvenanceRows(entries);
      }
      setDocUploadStatus(`Processed ${uploaded.original_filename} & saved review submission.`);
      await refreshWorkspaceData();
    } catch (err) {
      setDocUploadError(extractApiErrorMessage(err, 'Document upload or processing failed.'));
      // If plain text, still populate textarea for manual extraction retry
      if (/\.(txt|csv|eml|md)$/i.test(file.name)) {
        const reader = new FileReader();
        reader.onload = (e) => {
          const txt = String(e.target?.result || '').trim();
          if (txt) setRawDocText(txt);
        };
        reader.readAsText(file);
      }
    } finally {
      setExtracting(false);
    }
  };

  const toggleVerifyProvenanceRow = (idx: number) => {
    const ts = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setProvenanceRows((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              verificationStatus:
                row.verificationStatus === 'Verified' ? 'Needs Human Review' : 'Verified',
              reviewTimestamp: row.verificationStatus === 'Verified' ? null : ts,
            }
          : row
      )
    );
  };

  const updateProvenanceValue = (idx: number, val: string) => {
    const ts = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setProvenanceRows((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              extractedValue: val,
              verificationStatus: 'Verified',
              reviewTimestamp: ts,
            }
          : row
      )
    );
    if (extractedDraft) {
      const fieldKey = provenanceRows[idx]?.fieldName;
      if (fieldKey && fieldKey in extractedDraft.fields) {
        setExtractedDraft({
          ...extractedDraft,
          fields: {
            ...extractedDraft.fields,
            [fieldKey]: fieldKey === 'estimatedPotentialINR' ? Number(val.replace(/[^\d.]/g, '')) || 60 : val,
          },
        });
      }
    }
  };

  const unverifiedCount = provenanceRows.filter(
    (p) => p.verificationStatus === 'Needs Human Review'
  ).length;

  const approveExtractedLead = async () => {
    if (!extractedDraft) return;
    const f = extractedDraft.fields;
    const ts = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const finalizedProv = provenanceRows.map((p) => ({
      ...p,
      verificationStatus: 'Verified' as const,
      reviewTimestamp: p.reviewTimestamp || ts,
    }));
    setSubmittingLead(true);
    try {
      const created = await createLead({
        organizationName: f.organizationName,
        registrationId: f.registrationId || undefined,
        contactName: f.contactName,
        contactTitle: f.contactTitle,
        contactEmail: f.contactEmail || 'intake@hospital-verified.in',
        contactPhone: f.contactPhone || '+91 80 4129 8800',
        department: f.department,
        entityType: f.entityType,
        therapeuticArea: f.therapeuticArea,
        productInterest: f.productInterest,
        city: f.city,
        leadSource: 'Field Rep Capture',
        purchaseIntent: 'High - Immediate Evaluation',
        estimatedPotentialINR: f.estimatedPotentialINR,
        consentStatus: f.consentStatus,
        notes: `Extracted & human-verified from ${docSourceLabel}.`,
        provenance: finalizedProv,
      });
      if (created) navigate(`/leads/${created.id}`);
    } catch (err) {
      setDocUploadError(extractApiErrorMessage(err));
    } finally {
      setSubmittingLead(false);
    }
  };

  // Bulk Import State
  const [fileName, setFileName] = useState<string | null>(null);
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
  const [progress, setProgress] = useState(0);
  const [summary, setSummary] = useState<{ imported: number; duplicates: number; errors: number } | null>(null);
  const [mappingCol, setMappingCol] = useState('Organization Name');

  const handleNormalizeWithAi = async () => {
    if (!form.organizationName.trim()) return;
    setNormalizing(true);
    try {
      const res = await normalizeLeadFieldsApi({
        organization_name: form.organizationName,
        contact_name: form.contactName || undefined,
        email: form.contactEmail || undefined,
        phone: form.contactPhone || undefined,
        city: form.city || undefined,
      });
      setForm((prev) => ({
        ...prev,
        organizationName: res.organization?.canonical_name || prev.organizationName,
        contactPhone: res.phone?.e164_format || prev.contactPhone,
        city: res.location?.city || prev.city,
      }));
      await checkLeadDuplicatesApi({
        organization_name: form.organizationName,
        registration_number: form.registrationId || undefined,
        contact_email: form.contactEmail || undefined,
        contact_phone: form.contactPhone || undefined,
        city: form.city,
      });
      pushToast('AI Normalization Complete', `Source: ${res.source_service}`);
    } catch (err) {
      pushToast('Normalization Failed', extractApiErrorMessage(err), 'error');
    } finally {
      setNormalizing(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.organizationName.trim() || !form.contactName.trim() || !form.contactEmail.includes('@')) {
      setFormError('Organization name, contact person, and valid institutional email are required.');
      return;
    }
    setFormError('');
    setSubmittingLead(true);
    try {
      const created = await createLead(form);
      if (created) navigate(`/leads/${created.id}`);
    } catch (err) {
      setFormError(extractApiErrorMessage(err, 'Failed to create lead on backend.'));
    } finally {
      setSubmittingLead(false);
    }
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    setFileName(`${file.name} (${(file.size / 1024).toFixed(1)} KB)`);
    setSummary(null);
    setProgress(0);
    const reader = new FileReader();
    reader.onload = (evt) => {
      const lines = String(evt.target?.result || '')
        .split(/\r?\n/)
        .filter((l) => l.trim());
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
    }, 300);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1.5">{t('nav.groups.intelligence')}</p>
          <h1 className="page-title">{t('pages.capture.title')}</h1>
          <p className="page-subtitle">{t('pages.capture.subtitle')}</p>
        </div>
        <div className="inline-flex flex-wrap rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
          <button
            onClick={() => setMode('manual')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              mode === 'manual'
                ? 'bg-navy-900 text-white dark:bg-teal-600'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <PlusCircle className="w-3.5 h-3.5" /> {tx('auto.1rorzzr')}
          </button>
          <button
            onClick={() => setMode('extract')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              mode === 'extract'
                ? 'bg-navy-900 text-white dark:bg-teal-600'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <ScanText className="w-3.5 h-3.5" /> {tx('auto.lxe6d4')}
          </button>
          <button
            onClick={() => setMode('bulk')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              mode === 'bulk'
                ? 'bg-navy-900 text-white dark:bg-teal-600'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <FileUp className="w-3.5 h-3.5" /> {tx('auto.wm2cvu')}
          </button>
        </div>
      </div>

      {mode === 'manual' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form onSubmit={handleManualSubmit} className="enterprise-card p-5 lg:col-span-8 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3.5">
              <div>
                <h2 className="section-title">{tx('auto.e3va0s')}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {tx('auto.an77gb')}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={normalizing || !form.organizationName.trim()}
                  onClick={() => void handleNormalizeWithAi()}
                  className="btn-secondary text-xs py-1.5"
                >
                  {normalizing ? 'Normalizing...' : 'Normalize & Dup Check'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      organizationName: 'ABC Multispecialty Hospital — Oncology Unit',
                      registrationId: 'KA-BLR-HOSP-88412',
                      contactName: 'Dr. Arvind Deshmukh',
                      contactEmail: 'a.deshmukh@abcmultispecialty-demo.in',
                      contactPhone: '+91 80 4129 8800',
                      entityType: 'Multispecialty Hospital',
                      department: 'Molecular Oncology & Pathology',
                      therapeuticArea: 'Oncology',
                      productInterest: 'OncoTrack Comprehensive NGS Assay Suite',
                      city: 'Bengaluru',
                      leadSource: 'Product Demo Request',
                      purchaseIntent: 'High - Immediate Evaluation',
                      estimatedPotentialINR: 85,
                      consentStatus: 'Granted',
                      notes: 'Synthetic Demo Case: Requested solid-tumour NGS assay demonstration and reagent-rental proposal.',
                    })
                  }
                  className="btn-secondary text-xs py-1.5"
                >
                  {tx('auto.gheyn6')}
                </button>
              </div>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {formError}
              </div>
            )}

            {liveDup && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-amber-900 dark:text-amber-200">
                    {tx('auto.1h11rcb', { v0: liveDup.classification, v1: liveDup.similarityPct })}
                  </p>
                  <p className="text-amber-800 dark:text-amber-300">{liveDup.reason}</p>
                  <p className="text-[11px] font-medium text-amber-900 dark:text-amber-200">
                    {tx('auto.b4in80', { v0: liveDup.recommendedResolution })}
                  </p>
                </div>
              </div>
            )}

            {/* Section 1: Organization Details */}
            <section className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {tx('auto.4o9hs7')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {tx('auto.1p7ukwn')}
                  </label>
                  <input
                    required
                    value={form.organizationName}
                    onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
                    className="input-field text-xs"
                    placeholder={tx('auto.1gffvt')}
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {tx('auto.mln6e7')}
                  </label>
                  <input
                    value={form.registrationId}
                    onChange={(e) => setForm({ ...form, registrationId: e.target.value })}
                    className="input-field text-xs font-mono"
                    placeholder={tx('auto.c74bg5')}
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {tx('auto.89xju6')}
                  </label>
                  <select
                    value={form.entityType}
                    onChange={(e) => setForm({ ...form, entityType: e.target.value as EntityType })}
                    className="input-field text-xs"
                  >
                    <option value="Multispecialty Hospital">{tx('auto.abqm9o')}</option>
                    <option value="Diagnostic Laboratory">{tx('auto.7kvktb')}</option>
                    <option value="Specialty Clinic">{tx('auto.1bbb1b1')}</option>
                    <option value="Distributor">{tx('auto.esycpi')}</option>
                    <option value="Research Institution">{tx('auto.5mjoie')}</option>
                    <option value="Pharmacy">{tx('auto.1nrg4fw')}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {tx('auto.t78nbx')}
                  </label>
                  <select
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="input-field text-xs"
                  >
                    {['Bengaluru', 'Mangaluru', 'Mumbai', 'Pune', 'Hyderabad', 'Chennai', 'Delhi'].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* Section 2: Contact Details */}
            <section className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {tx('auto.11tsea3')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {tx('auto.15bvuui')}
                  </label>
                  <input
                    required
                    value={form.contactName}
                    onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                    className="input-field text-xs"
                    placeholder={tx('auto.1v017r6')}
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {tx('auto.1430r53')}
                  </label>
                  <input
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="input-field text-xs"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {tx('auto.rfj8vq')}
                  </label>
                  <input
                    type="email"
                    required
                    value={form.contactEmail}
                    onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                    className="input-field text-xs"
                    placeholder={tx('auto.1e1lc8t')}
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {tx('auto.kb2lhr')}
                  </label>
                  <input
                    value={form.contactPhone}
                    onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                    className="input-field text-xs"
                    placeholder="+91 80 4120 9000"
                  />
                </div>
              </div>
            </section>

            {/* Section 3: Commercial & Consent */}
            <section className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {tx('auto.r8wbrp')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {tx('auto.1dvb4ms')}
                  </label>
                  <select
                    value={form.therapeuticArea}
                    onChange={(e) => setForm({ ...form, therapeuticArea: e.target.value as TherapeuticArea })}
                    className="input-field text-xs"
                  >
                    <option value="Oncology">{tx('auto.1o73443')}</option>
                    <option value="Cardiology">{tx('auto.1p7jdsa')}</option>
                    <option value="Diagnostics">{tx('auto.1stxhg7')}</option>
                    <option value="Vaccines">{tx('auto.isrd5h')}</option>
                    <option value="Neurology">{tx('auto.13ke485')}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {tx('auto.w5o4nq')}
                  </label>
                  <input
                    value={form.productInterest}
                    onChange={(e) => setForm({ ...form, productInterest: e.target.value })}
                    className="input-field text-xs"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {tx('auto.1pp13g4')}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.estimatedPotentialINR}
                    onChange={(e) => setForm({ ...form, estimatedPotentialINR: Number(e.target.value) })}
                    className="input-field text-xs"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {tx('auto.iox7j8')}
                  </label>
                  <select
                    value={form.purchaseIntent}
                    onChange={(e) => setForm({ ...form, purchaseIntent: e.target.value as Lead['purchaseIntent'] })}
                    className="input-field text-xs"
                  >
                    <option value="High - Immediate Evaluation">{tx('auto.sk27n7')}</option>
                    <option value="Medium - Quarterly Cycle">{tx('auto.w2woo4')}</option>
                    <option value="Exploratory">{tx('auto.89wvqw')}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {tx('auto.14mpvuo')}
                  </label>
                  <select
                    value={form.leadSource}
                    onChange={(e) => setForm({ ...form, leadSource: e.target.value as LeadSource })}
                    className="input-field text-xs"
                  >
                    <option value="Product Demo Request">{tx('auto.1blxudy')}</option>
                    <option value="Medical Congress (APICON / ASCO India)">{tx('auto.543uwf')}</option>
                    <option value="Institutional Tender Portal">{tx('auto.1325k3w')}</option>
                    <option value="Distributor Referral">{tx('auto.h98c5f')}</option>
                    <option value="Website Technical Inquiry">{tx('auto.103zrdk')}</option>
                    <option value="Field Rep Capture">{tx('auto.rd95oi')}</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {tx('auto.czqyp7')}
                  </label>
                  <select
                    value={form.consentStatus}
                    onChange={(e) => setForm({ ...form, consentStatus: e.target.value as ConsentStatus })}
                    className="input-field text-xs"
                  >
                    <option value="Granted">{tx('auto.6vq1fj')}</option>
                    <option value="Pending Verification">{tx('auto.7ony7z')}</option>
                    <option value="Restricted">{tx('auto.13x2z8p')}</option>
                  </select>
                </div>
              </div>
              <div className="text-xs">
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {tx('auto.xaji63')}
                </label>
                <input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="input-field text-xs"
                  placeholder={tx('auto.1bathyj')}
                />
              </div>
            </section>

            <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="submit" className="btn-teal text-xs">
                {tx('auto.127u02x')} <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>

          {/* Sticky Live Qualification Preview */}
          <div className="lg:col-span-4 lg:sticky lg:top-20 enterprise-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="card-title flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-teal-600" />
                {tx('auto.o8t418')}
              </span>
              <PriorityBadge priority={liveScore.priority} />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                <span className="text-[11px] text-slate-500 block">{tx('auto.1s1h2bg')}</span>
                <div className="mt-1">
                  <ScorePill score={liveScore.score} />
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                <span className="text-[11px] text-slate-500 block">{tx('auto.1q9iicb')}</span>
                <p className="mt-1 font-mono text-sm font-semibold text-slate-900 dark:text-white">
                  {liveScore.details.dataCompleteness}%
                </p>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              {liveScore.details.factors.map((f) => (
                <div key={f.category} className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">{tx(`status.factor.${f.category}`, { defaultValue: f.category })}</span>
                    <span className="font-mono font-medium text-slate-900 dark:text-white">
                      {f.score}/{f.maxScore}
                    </span>
                  </div>
                  <div className="h-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-teal-600 rounded-full transition-all"
                      style={{ width: `${Math.round((f.score / Math.max(1, f.maxScore)) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed border-t border-slate-100 dark:border-slate-800 pt-3">
              {liveScore.details.summaryExplanation}
            </p>
          </div>
        </div>
      )}

      {/* Phase 4: Business Card / Document Extraction & Provenance Verification */}
      {mode === 'extract' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="enterprise-card p-5 lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h2 className="section-title">{tx('auto.blmppr')}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {tx('auto.1vzan8i')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRawDocText(SAMPLE_CARD_TEXT)}
                className="btn-secondary text-xs py-1"
              >
                {tx('auto.1vfdrdu')}
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {tx('auto.os84dh')}
                </label>
                <input
                  value={docSourceLabel}
                  onChange={(e) => setDocSourceLabel(e.target.value)}
                  className="input-field text-xs"
                />
              </div>

              <label className="flex items-center justify-center gap-2 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg p-3 cursor-pointer hover:border-teal-600 bg-slate-50/50 dark:bg-slate-800/30">
                <UploadCloud className="w-4 h-4 text-teal-600" />
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {tx('auto.1i92pb8')} (.pdf, .png, .jpg, .csv, .xlsx, .txt)
                </span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.csv,.xlsx,.txt,.eml,.md"
                  onChange={(e) => void handleDocFileRead(e.target.files?.[0])}
                  className="hidden"
                />
              </label>

              {docUploadStatus && (
                <div className="p-2.5 rounded-md bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-[11px] text-teal-800 dark:text-teal-200">
                  {docUploadStatus}
                </div>
              )}
              {docUploadError && (
                <div role="alert" className="p-2.5 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-[11px] text-rose-800 dark:text-rose-200">
                  {docUploadError}
                </div>
              )}
              {(uploadedDocuments.length > 0 || submissions.length > 0) && (
                <div className="p-3 rounded-md bg-surface-subtle border border-line text-[11px] space-y-1">
                  <p className="font-semibold text-ink">
                    Backend Document Store ({uploadedDocuments.length} file(s), {submissions.length} review submission(s))
                  </p>
                  {uploadedDocuments.slice(0, 3).map((d) => (
                    <p key={d.id} className="font-mono text-ink-secondary truncate">
                      • {d.original_filename} ({(d.size_bytes / 1024).toFixed(1)} KB)
                    </p>
                  ))}
                </div>
              )}

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {tx('auto.44ms1y')}
                </label>
                <textarea
                  rows={8}
                  value={rawDocText}
                  onChange={(e) => setRawDocText(e.target.value)}
                  className="input-field text-xs font-mono leading-relaxed"
                />
              </div>

              <button
                type="button"
                onClick={runCardExtraction}
                disabled={extracting}
                className="w-full btn-teal text-xs justify-center py-2"
              >
                <ScanText className="w-3.5 h-3.5" />
                {extracting ? tx('auto.k1jfui') : tx('auto.4jdkp4')}
              </button>
            </div>
          </div>

          <div className="enterprise-card p-5 lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h2 className="section-title">{tx('auto.fo47c3')}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {tx('auto.3qgoy0')}
                </p>
              </div>
              {extractedDraft && (
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  {extractedDraft.extractionEngine}
                </span>
              )}
            </div>

            {!extractedDraft ? (
              <div className="py-12 text-center space-y-2 text-xs text-slate-500">
                <ScanText className="w-7 h-7 text-slate-300 mx-auto" />
                <p>{tx('auto.m8sun')} <strong>{tx('auto.4jdkp4')}</strong> {tx('auto.e6uc9l')}</p>
              </div>
            ) : (
              <>
                {unverifiedCount > 0 && (
                  <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-amber-900 dark:text-amber-200">
                        {tx('auto.m5z7rx', { v0: unverifiedCount })}
                      </p>
                      <p className="text-amber-800 dark:text-amber-300 mt-0.5">
                        {extractedDraft.notice}
                      </p>
                    </div>
                  </div>
                )}

                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] uppercase tracking-wider text-slate-500 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-2 px-3">{tx('auto.4d0paf')}</th>
                        <th className="py-2 px-3">{tx('auto.1y7dhc9')}</th>
                        <th className="py-2 px-3">{tx('auto.wrk4dq')}</th>
                        <th className="py-2 px-3">{tx('auto.3pd73')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {provenanceRows.map((row, idx) => {
                        const needsReview = row.verificationStatus === 'Needs Human Review';
                        return (
                          <tr
                            key={row.fieldName}
                            className={needsReview ? 'bg-amber-50/40 dark:bg-amber-950/20' : ''}
                          >
                            <td className="py-2 px-3 font-mono text-[11px] font-medium text-slate-700 dark:text-slate-300">
                              {row.fieldName}
                            </td>
                            <td className="py-2 px-3">
                              <input
                                value={row.extractedValue}
                                onChange={(e) => updateProvenanceValue(idx, e.target.value)}
                                className="input-field py-1 px-2 text-xs"
                              />
                            </td>
                            <td className="py-2 px-3 text-[11px] text-slate-500">
                              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                                {Math.round(row.confidence * 100)}%
                              </span>{' '}
                              · {row.extractionMethod}
                            </td>
                            <td className="py-2 px-3">
                              <button
                                type="button"
                                onClick={() => toggleVerifyProvenanceRow(idx)}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                  row.verificationStatus === 'Verified'
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                    : needsReview
                                    ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300'
                                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                <ShieldCheck className="w-3 h-3" />
                                {row.verificationStatus === 'Verified'
                                  ? 'Verified'
                                  : needsReview
                                  ? tx('auto.zor5ro')
                                  : tx('auto.e8nfto')}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <span className="text-[11px] text-slate-500">
                    {tx('auto.1ofcj1i')} <strong>{docSourceLabel}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={approveExtractedLead}
                    className="btn-teal text-xs"
                  >
                    {tx('auto.tpgh0z')} <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {mode === 'bulk' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="enterprise-card p-5 lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="section-title">{tx('auto.oslk2y')}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {tx('auto.e8l3uv')}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    downloadCSV(
                      'PharmaLead_Sample_Import.csv',
                      [
                        'organization_name',
                        'contact_person',
                        'contact_email',
                        'phone',
                        'entity_type',
                        'therapeutic_area',
                        'city',
                        'product_interest',
                        'est_potential_lakhs',
                        'consent_status',
                      ],
                      SAMPLE_ROWS.map((r) => [
                        r.organizationName,
                        r.contactName,
                        r.contactEmail,
                        r.contactPhone,
                        r.entityType,
                        r.therapeuticArea,
                        r.city,
                        r.productInterest,
                        r.estimatedPotentialINR,
                        r.consentStatus,
                      ])
                    )
                  }
                  className="btn-secondary text-xs py-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> {tx('auto.t1c8nz')}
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
                  <FileSpreadsheet className="w-3.5 h-3.5" /> {tx('auto.1txtgtd')}
                </button>
              </div>
            </div>

            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFileUpload(e.dataTransfer.files?.[0]);
              }}
              className="flex flex-col items-center justify-center border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-teal-500 rounded-xl p-6 text-center cursor-pointer bg-slate-50/50 dark:bg-slate-800/30 transition-colors"
            >
              <UploadCloud className="w-6 h-6 text-teal-600 mb-2" />
              <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {tx('auto.448wy7')}
              </p>
              <input
                type="file"
                accept=".csv"
                onChange={(e) => handleFileUpload(e.target.files?.[0])}
                className="hidden"
              />
            </label>

            {fileName && (
              <div className="space-y-4">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-900 dark:text-white">{fileName}</span>
                  <div className="flex gap-3">
                    <span className="text-teal-700 dark:text-teal-400 font-medium">
                      {previewRows.filter((r) => !r.validationError).length} valid
                    </span>
                    <span className="text-amber-700 dark:text-amber-400 font-medium">
                      {previewRows.filter((r) => r.duplicateWarning).length} duplicates
                    </span>
                    <span className="text-rose-700 dark:text-rose-400 font-medium">
                      {previewRows.filter((r) => r.validationError).length} errors
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div className="p-2 border border-slate-200 dark:border-slate-700 rounded-lg flex justify-between items-center">
                    <span className="font-mono text-[11px] text-slate-500">organization_name</span>
                    <select
                      value={mappingCol}
                      onChange={(e) => setMappingCol(e.target.value)}
                      className="text-[11px] font-medium text-teal-700 dark:text-teal-400 bg-transparent"
                    >
                      <option>{tx('auto.yed199')}</option>
                      <option>{tx('auto.1wmsqsw')}</option>
                    </select>
                  </div>
                  <div className="p-2 border border-slate-200 dark:border-slate-700 rounded-lg flex justify-between items-center">
                    <span className="font-mono text-[11px] text-slate-500">contact_email</span>
                    <span className="text-[11px] font-medium text-teal-700 dark:text-teal-400">{tx('auto.1x3xnez')}</span>
                  </div>
                  <div className="p-2 border border-slate-200 dark:border-slate-700 rounded-lg flex justify-between items-center">
                    <span className="font-mono text-[11px] text-slate-500">therapeutic_area</span>
                    <span className="text-[11px] font-medium text-teal-700 dark:text-teal-400">{tx('auto.1dvb4ms')}</span>
                  </div>
                </div>

                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800 text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="py-2 px-3">#</th>
                        <th className="py-2 px-3">{tx('auto.725tl6')}</th>
                        <th className="py-2 px-3">{tx('auto.w3fq2r')}</th>
                        <th className="py-2 px-3">{tx('auto.65fqr3')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {previewRows.map((r) => (
                        <tr key={r.rowNum}>
                          <td className="py-2 px-3 font-mono text-slate-400">{r.rowNum}</td>
                          <td className="py-2 px-3 font-medium text-slate-900 dark:text-white">
                            {r.organizationName} <span className="text-slate-400 font-normal">({r.city})</span>
                          </td>
                          <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{r.contactEmail}</td>
                          <td className="py-2 px-3">
                            {r.validationError ? (
                              <span className="text-rose-600 font-medium">{r.validationError}</span>
                            ) : r.duplicateWarning ? (
                              <span className="text-amber-700 dark:text-amber-400 font-medium">
                                {tx('auto.1htunf2')}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                                <CheckCircle2 className="w-3 h-3" /> {tx('auto.39rjx0')}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {progress > 0 && (
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-teal-600 transition-all" style={{ width: `${progress}%` }} />
                  </div>
                )}

                {summary && (
                  <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs flex items-center justify-between">
                    <span className="text-emerald-900 dark:text-emerald-200 font-medium">
                      {tx('auto.1qnrpue', { v0: summary.imported, v1: summary.duplicates })}
                    </span>
                    <button onClick={() => navigate('/leads')} className="btn-teal text-xs py-1">
                      {tx('auto.fa18qa')}
                    </button>
                  </div>
                )}

                <div className="flex justify-end">
                  <button onClick={runImport} className="btn-teal text-xs">
                    {tx('auto.vetn02')}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="enterprise-card p-5 lg:col-span-4 space-y-3">
            <h3 className="card-title flex items-center gap-1.5">
              <History className="w-4 h-4 text-slate-400" />
              {tx('auto.pozi6j')}
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {importHistory.slice(0, 3).map((b) => (
                <div key={b.id} className="py-2.5 space-y-0.5">
                  <div className="flex items-center justify-between font-medium text-slate-900 dark:text-white">
                    <span className="truncate">{b.fileName}</span>
                    <span className="font-mono text-[11px] text-teal-700 dark:text-teal-400">
                      +{b.importedCount}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {tx('auto.jhogjv', { v0: b.importedAt, v1: b.duplicateWarnings })}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
