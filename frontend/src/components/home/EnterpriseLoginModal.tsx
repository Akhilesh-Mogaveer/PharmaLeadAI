import React from 'react';
import { useNavigate } from 'react-router-dom';
import { usePharmaLead } from '@/context/PharmaLeadContext';
import { UserRole } from '@/types';
import { PharmaLeadLogo } from '@/components/brand/PharmaLeadLogo';
import {
  X,
  ShieldCheck,
  Building2,
  UserCheck,
  UserCog,
  Briefcase,
  ArrowRight,
  Lock,
} from 'lucide-react';

interface EnterpriseLoginModalProps {
  open: boolean;
  onClose: () => void;
}

const PERSONAS: Array<{
  role: UserRole;
  name: string;
  title: string;
  department: string;
  icon: React.ElementType;
  badgeColor: string;
  description: string;
}> = [
  {
    role: 'Administrator',
    name: 'Rohan Deshpande',
    title: 'Enterprise Platform Administrator',
    department: 'Global Commercial Operations & Compliance',
    icon: UserCog,
    badgeColor: 'bg-slate-900 text-white dark:bg-slate-700',
    description: 'Full administrative governance, system configuration, audit logs, and compliance policy rule sets.',
  },
  {
    role: 'Sales Manager',
    name: 'Meenakshi Iyer',
    title: 'Regional Commercial Director',
    department: 'Hospital & Key Accounts — South & West',
    icon: Briefcase,
    badgeColor: 'bg-teal-700 text-white dark:bg-teal-600',
    description: 'Territory workload management, smart lead assignments, pipeline forecasts, and UCPMP review sign-offs.',
  },
  {
    role: 'Sales Representative',
    name: 'Ananya Rao',
    title: 'Key Account Specialist — Oncology',
    department: 'Bengaluru Tertiary Cancer Centers',
    icon: UserCheck,
    badgeColor: 'bg-indigo-700 text-white dark:bg-indigo-600',
    description: 'Grounded lead qualification, pre-call meeting briefs, buying committee mapping, and compliant draft composition.',
  },
  {
    role: 'Business Development Manager',
    name: 'Vikram Malhotra',
    title: 'Director of Strategic Partnerships',
    department: 'Diagnostic Laboratory & Tenders',
    icon: Building2,
    badgeColor: 'bg-amber-700 text-white dark:bg-amber-600',
    description: 'Procurement signal surveillance, high-volume tender evaluations, and institutional rate contract negotiations.',
  },
];

export const EnterpriseLoginModal: React.FC<EnterpriseLoginModalProps> = ({ open, onClose }) => {
  const navigate = useNavigate();
  const { setCurrentRole } = usePharmaLead();

  if (!open) return null;

  const handleSelectPersona = (role: UserRole) => {
    setCurrentRole(role);
    onClose();
    navigate('/overview');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6 animate-in zoom-in-95 duration-150 my-8"
      >
        <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <div className="space-y-1">
            <PharmaLeadLogo variant="horizontal" className="h-7 w-auto mb-2.5" />
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-500 animate-pulse" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                Enterprise SSO & Persona Gateway
              </span>
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">
              Access PharmaLead AI Workspace
            </h3>
            <p className="text-xs text-slate-500">
              Select an enterprise life sciences role persona to launch the commercial workspace.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Persona Selection Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {PERSONAS.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.role}
                onClick={() => handleSelectPersona(p.role)}
                className="group p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-teal-500 dark:hover:border-teal-500 bg-slate-50/50 dark:bg-slate-850 hover:bg-white dark:hover:bg-slate-800 transition-all cursor-pointer shadow-2xs hover:shadow-md space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${p.badgeColor}`}>
                      {p.role}
                    </span>
                    <Icon className="w-4 h-4 text-slate-400 group-hover:text-teal-600 transition-colors" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors">
                    {p.name}
                  </h4>
                  <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    {p.title}
                  </p>
                  <p className="text-[10px] text-slate-400 line-clamp-1">
                    {p.department}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 leading-relaxed">
                    {p.description}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-200/60 dark:border-slate-750 flex items-center justify-between text-xs font-semibold text-teal-700 dark:text-teal-400 group-hover:translate-x-0.5 transition-transform">
                  <span>Launch Workspace</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <span className="flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-slate-400" />
            DPDP & SOC-2 Type II Certified Gateway
          </span>
          <button
            onClick={() => handleSelectPersona('Administrator')}
            className="text-indigo-600 dark:text-indigo-400 hover:underline font-semibold"
          >
            Quick Launch as Admin →
          </button>
        </div>
      </div>
    </div>
  );
};
