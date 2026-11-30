import React, { useState, useEffect } from 'react';
import {
  Stakeholder,
  StakeholderRole,
  StakeholderVerificationStatus,
  StakeholderStance,
  StakeholderInfluence,
  AddStakeholderPayload,
  EditStakeholderPayload,
} from '@/types/buyingCommittee';
import { X, ShieldCheck, UserCheck, AlertCircle } from 'lucide-react';

interface AddEditStakeholderModalProps {
  open: boolean;
  stakeholderToEdit?: Stakeholder | null;
  defaultRole?: StakeholderRole;
  organizationName: string;
  onClose: () => void;
  onSubmitAdd: (payload: AddStakeholderPayload) => Promise<void>;
  onSubmitEdit: (stakeholderId: string, payload: EditStakeholderPayload) => Promise<void>;
}

const ALL_ROLES: StakeholderRole[] = [
  'Decision maker',
  'Procurement',
  'Technical evaluator',
  'Finance',
  'Clinical/lab evaluator',
  'Internal champion',
  'Other',
];

const ALL_STANCES: StakeholderStance[] = [
  'Internal Champion',
  'Supporter',
  'Neutral',
  'Skeptic',
  'Blocker',
];

export const AddEditStakeholderModal: React.FC<AddEditStakeholderModalProps> = ({
  open,
  stakeholderToEdit,
  defaultRole,
  organizationName,
  onClose,
  onSubmitAdd,
  onSubmitEdit,
}) => {
  const isEditing = Boolean(stakeholderToEdit);

  const [role, setRole] = useState<StakeholderRole>('Clinical/lab evaluator');
  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('');
  const [department, setDepartment] = useState('');
  const [organization, setOrganization] = useState(organizationName);
  const [officialEmail, setOfficialEmail] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [sourceRegistry, setSourceRegistry] = useState('');
  const [verificationStatus, setVerificationStatus] =
    useState<StakeholderVerificationStatus>('Pending Verification');
  const [influenceLevel, setInfluenceLevel] = useState<StakeholderInfluence>('Medium');
  const [predictedStance, setPredictedStance] = useState<StakeholderStance>('Neutral');
  const [stanceRationale, setStanceRationale] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (stakeholderToEdit) {
      setRole(stakeholderToEdit.role);
      setName(stakeholderToEdit.confirmed.name);
      setDesignation(stakeholderToEdit.confirmed.designation);
      setDepartment(stakeholderToEdit.confirmed.department);
      setOrganization(stakeholderToEdit.confirmed.organization);
      setOfficialEmail(stakeholderToEdit.confirmed.officialEmail || '');
      setContactNumber(stakeholderToEdit.confirmed.contactNumber || '');
      setSourceRegistry(stakeholderToEdit.confirmed.sourceRegistry);
      setVerificationStatus(stakeholderToEdit.verificationStatus);
      setInfluenceLevel(stakeholderToEdit.inferred.influenceLevel);
      setPredictedStance(stakeholderToEdit.inferred.predictedStance);
      setStanceRationale(stakeholderToEdit.inferred.stanceRationale);
    } else {
      setRole(defaultRole || 'Clinical/lab evaluator');
      setName('');
      setDesignation('');
      setDepartment('');
      setOrganization(organizationName);
      setOfficialEmail('');
      setContactNumber('');
      setSourceRegistry('Direct Commercial Interaction / Hospital Directory');
      setVerificationStatus('Pending Verification');
      setInfluenceLevel('Medium');
      setPredictedStance('Neutral');
      setStanceRationale('');
    }
    setError(null);
  }, [stakeholderToEdit, defaultRole, organizationName, open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please provide the stakeholder name.');
      return;
    }
    if (!designation.trim()) {
      setError('Please provide the stakeholder designation.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      if (isEditing && stakeholderToEdit) {
        await onSubmitEdit(stakeholderToEdit.id, {
          role,
          name: name.trim(),
          designation: designation.trim(),
          department: department.trim(),
          officialEmail: officialEmail.trim() || undefined,
          contactNumber: contactNumber.trim() || undefined,
          verificationStatus,
          influenceLevel,
          predictedStance,
          stanceRationale: stanceRationale.trim() || undefined,
        });
      } else {
        await onSubmitAdd({
          role,
          name: name.trim(),
          designation: designation.trim(),
          department: department.trim() || 'General Medical Administration',
          organization: organization.trim() || organizationName,
          officialEmail: officialEmail.trim() || undefined,
          contactNumber: contactNumber.trim() || undefined,
          sourceRegistry: sourceRegistry.trim() || 'Direct Account Team Entry',
          verificationStatus,
          influenceLevel,
          predictedStance,
          stanceRationale:
            stanceRationale.trim() ||
            `Identified as ${role} for ${organizationName}. Initial stance evaluated as ${predictedStance}.`,
        });
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save stakeholder profile');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-navy-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-elevated border border-slate-200 dark:border-slate-800 p-6 space-y-5 animate-in fade-in zoom-in-95 duration-150 my-8"
      >
        <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              {isEditing ? 'Update Committee Member' : 'Map New Buying Committee Stakeholder'}
            </span>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              {isEditing ? `Edit ${stakeholderToEdit?.confirmed.name}` : 'Add Stakeholder Profile'}
            </h3>
            <p className="text-xs text-slate-500">
              Assign roles, record verified registry facts, and track commercial evaluation dynamics.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-rose-50 text-rose-700 text-xs flex items-center gap-2 border border-rose-200">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Section 1: Role & Core Persona */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3">
            <span className="font-bold text-slate-900 dark:text-white block text-xs">
              1. Stakeholder Role & Institutional Position
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold block mb-1">
                  Buying Committee Role <span className="text-rose-500">*</span>
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as StakeholderRole)}
                  className="input-field"
                  required
                >
                  {ALL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold block mb-1">
                  Full Name (with Prefix) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Dr. Rajeshwari Sengupta"
                  className="input-field"
                  required
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">
                  Designation / Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="e.g. Chief of Molecular Diagnostics"
                  className="input-field"
                  required
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Department</label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g. Department of Oncology"
                  className="input-field"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Contact Details & Registry Verification */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3">
            <span className="font-bold text-slate-900 dark:text-white block text-xs">
              2. Verified Contact & Citation Source
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold block mb-1">Official Email</label>
                <input
                  type="email"
                  value={officialEmail}
                  onChange={(e) => setOfficialEmail(e.target.value)}
                  placeholder="name@hospital.org"
                  className="input-field font-mono"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Contact Phone</label>
                <input
                  type="tel"
                  value={contactNumber}
                  onChange={(e) => setContactNumber(e.target.value)}
                  placeholder="+91 98450 XXXXX"
                  className="input-field font-mono"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="font-semibold block mb-1">Primary Source Registry Citation</label>
                <input
                  type="text"
                  value={sourceRegistry}
                  onChange={(e) => setSourceRegistry(e.target.value)}
                  placeholder="e.g. NMC Medical Council Registry #10294 or Hospital Web Directory"
                  className="input-field font-mono"
                />
              </div>

              <div>
                <label className="font-semibold block mb-1">Verification Status</label>
                <select
                  value={verificationStatus}
                  onChange={(e) =>
                    setVerificationStatus(e.target.value as StakeholderVerificationStatus)
                  }
                  className="input-field"
                >
                  <option value="Pending Verification">Pending Verification</option>
                  <option value="Verified">Verified Official Record</option>
                  <option value="Disputed">Disputed / In Review</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 3: Inferred Stance & Decision Influence */}
          <div className="p-3.5 rounded-xl bg-indigo-50/40 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/50 space-y-3">
            <span className="font-bold text-indigo-950 dark:text-indigo-300 block text-xs">
              3. Commercial Stance & Influence Assessment
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold block mb-1">Predicted Stance / Sentiment</label>
                <select
                  value={predictedStance}
                  onChange={(e) => setPredictedStance(e.target.value as StakeholderStance)}
                  className="input-field"
                >
                  {ALL_STANCES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold block mb-1">Influence Level</label>
                <select
                  value={influenceLevel}
                  onChange={(e) => setInfluenceLevel(e.target.value as StakeholderInfluence)}
                  className="input-field"
                >
                  <option value="High">High (Direct signing or veto power)</option>
                  <option value="Medium">Medium (Key advisory / evaluation input)</option>
                  <option value="Low">Low (Peripheral / informational recipient)</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="font-semibold block mb-1">
                  Stance Rationale & Commercial Focus
                </label>
                <textarea
                  value={stanceRationale}
                  onChange={(e) => setStanceRationale(e.target.value)}
                  placeholder="Describe key evaluation criteria, concerns, or advocacy reasons..."
                  rows={2}
                  className="input-field"
                />
              </div>
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary">
              {submitting
                ? 'Saving...'
                : isEditing
                ? 'Update Stakeholder'
                : 'Save Stakeholder to Committee'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
