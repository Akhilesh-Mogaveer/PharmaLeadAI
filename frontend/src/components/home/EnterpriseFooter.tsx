import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Lock, ExternalLink, Mail, Phone, MapPin } from 'lucide-react';
import { PharmaLeadLogo } from '@/components/brand/PharmaLeadLogo';

export const EnterpriseFooter: React.FC = () => {
  const navigate = useNavigate();

  return (
    <footer className="bg-navy-950 text-slate-400 border-t border-slate-800 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-12">
        {/* Main Footer Links Columns */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-8">
          {/* Brand Col */}
          <div className="col-span-2 space-y-4">
            <div className="flex items-center">
              <PharmaLeadLogo
                variant="full"
                theme="dark"
                className="h-11 sm:h-13 w-auto"
                alt="PharmaLead AI — Pharmaceutical Sales Intelligence"
              />
            </div>

            <p className="text-xs text-slate-400 leading-relaxed max-w-sm">
              The intelligent pharmaceutical commercial cloud for evidence-driven lead qualification, buying committee discovery, and regulatory promotional governance.
            </p>

            <div className="space-y-1.5 text-[11px] text-slate-400">
              <p className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                <span>Life Sciences Technology Corridor, Bengaluru, Karnataka</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-teal-500 shrink-0" />
                <span>enterprise.operations@pharmalead.ai</span>
              </p>
            </div>
          </div>

          {/* Col 2: Platform Modules */}
          <div className="space-y-3">
            <h4 className="font-bold uppercase tracking-wider text-white text-[11px]">
              Platform Modules
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link to="/leads/LEAD-1001/evidence" className="hover:text-teal-400 transition-colors">
                  Evidence Graph
                </Link>
              </li>
              <li>
                <Link to="/intent-radar" className="hover:text-teal-400 transition-colors">
                  Buying Intent Radar
                </Link>
              </li>
              <li>
                <Link to="/opportunities?oppId=OPP-301&tab=committee" className="hover:text-teal-400 transition-colors">
                  Buying Committee
                </Link>
              </li>
              <li>
                <Link to="/compliance?tab=studio" className="hover:text-teal-400 transition-colors">
                  Compliance Guard
                </Link>
              </li>
              <li>
                <Link to="/copilot" className="hover:text-teal-400 transition-colors">
                  AI Sales Copilot
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Commercial Solutions */}
          <div className="space-y-3">
            <h4 className="font-bold uppercase tracking-wider text-white text-[11px]">
              Solutions
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <span onClick={() => navigate('/overview')} className="hover:text-teal-400 transition-colors cursor-pointer">
                  Pharma Manufacturers
                </span>
              </li>
              <li>
                <span onClick={() => navigate('/intent-radar')} className="hover:text-teal-400 transition-colors cursor-pointer">
                  IVD & Diagnostics
                </span>
              </li>
              <li>
                <span onClick={() => navigate('/territories')} className="hover:text-teal-400 transition-colors cursor-pointer">
                  Hospital Chains (HCOs)
                </span>
              </li>
              <li>
                <span onClick={() => navigate('/assignment')} className="hover:text-teal-400 transition-colors cursor-pointer">
                  Territory Optimization
                </span>
              </li>
            </ul>
          </div>

          {/* Col 4: Regulatory Governance */}
          <div className="space-y-3">
            <h4 className="font-bold uppercase tracking-wider text-white text-[11px]">
              Governance & Legal
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <span className="text-slate-300 font-semibold block">UCPMP 2024 Compliance</span>
                <span className="text-[10px] text-slate-500">§4.2 Inducements Ban Gate</span>
              </li>
              <li>
                <span className="text-slate-300 font-semibold block">CDSCO MDR 2017</span>
                <span className="text-[10px] text-slate-500">Labeling & Claims Verification</span>
              </li>
              <li>
                <span className="text-slate-300 font-semibold block">DPDP Act 2023</span>
                <span className="text-[10px] text-slate-500">HCP Consent Management</span>
              </li>
              <li>
                <Link to="/compliance" className="hover:text-teal-400 transition-colors">
                  Audit Events Trail
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Regulatory Safeguard Notice */}
        <div className="p-4 rounded-xl bg-navy-900 border border-slate-800 text-[11px] text-slate-400 space-y-1 leading-relaxed">
          <p className="font-semibold text-slate-300">
            Enterprise Life Sciences Regulatory Notice:
          </p>
          <p>
            PharmaLead AI is a specialized enterprise commercial intelligence and workflow governance software suite. It provides evidence verification, committee analytics, and promotional review assistance. Statutory certifications and commercial dispatch require qualified human review. Commercial users remain responsible for ensuring institutional compliance with applicable central and state pharmaceutical laws.
          </p>
        </div>

        {/* Copyright Bar */}
        <div className="pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500">
          <p>© 2026 PharmaLead AI Inc. All rights reserved. Life Sciences Commercial Cloud.</p>
          <div className="flex items-center gap-6">
            <span className="hover:text-slate-300 cursor-pointer">Privacy Policy</span>
            <span className="hover:text-slate-300 cursor-pointer">Terms of Service</span>
            <span className="hover:text-slate-300 cursor-pointer">Security & DPDP</span>
            <span className="hover:text-slate-300 cursor-pointer">System Status</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
