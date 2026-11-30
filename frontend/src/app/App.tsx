import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PharmaLeadProvider } from '@/context/PharmaLeadContext';
import { AppShell } from '@/components/layout/AppShell';
import { HomePage } from '@/pages/home/HomePage';
import { ExecutiveOverviewPage } from '@/pages/overview/ExecutiveOverviewPage';
import { LeadIntelligencePage } from '@/pages/leads/LeadIntelligencePage';
import { LeadDetailPage } from '@/pages/leads/LeadDetailPage';
import { LeadEvidenceGraphPage } from '@/pages/leads/LeadEvidenceGraphPage';
import { BuyingIntentRadarPage } from '@/pages/intent/BuyingIntentRadarPage';
import { LeadCaptureImportPage } from '@/pages/capture/LeadCaptureImportPage';
import { DuplicateResolutionPage } from '@/pages/duplicates/DuplicateResolutionPage';
import { AssignmentCenterPage } from '@/pages/assignment/AssignmentCenterPage';
import { TerritoryManagementPage } from '@/pages/territories/TerritoryManagementPage';
import { OpportunityPipelinePage } from '@/pages/opportunities/OpportunityPipelinePage';
import { SalesCopilotPage } from '@/pages/copilot/SalesCopilotPage';
import { TasksFollowUpsPage } from '@/pages/tasks/TasksFollowUpsPage';
import { AnalyticsPredictionsPage } from '@/pages/analytics/AnalyticsPredictionsPage';
import { ComplianceCenterPage } from '@/pages/compliance/ComplianceCenterPage';
import { AdministrationPage } from '@/pages/administration/AdministrationPage';

export const App: React.FC = () => {
  return (
    <PharmaLeadProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Enterprise SaaS Website */}
          <Route path="/" element={<HomePage />} />

          {/* Authenticated Life Sciences Commercial Workspace */}
          <Route element={<AppShell />}>
            <Route path="/overview" element={<ExecutiveOverviewPage />} />
            <Route path="/app" element={<Navigate to="/overview" replace />} />
            <Route path="/leads" element={<LeadIntelligencePage />} />
            <Route path="/leads/:id" element={<LeadDetailPage />} />
            <Route path="/leads/:id/evidence" element={<LeadEvidenceGraphPage />} />
            <Route path="/intent-radar" element={<BuyingIntentRadarPage />} />
            <Route path="/capture" element={<LeadCaptureImportPage />} />
            <Route path="/duplicates" element={<DuplicateResolutionPage />} />
            <Route path="/assignment" element={<AssignmentCenterPage />} />
            <Route path="/territories" element={<TerritoryManagementPage />} />
            <Route path="/opportunities" element={<OpportunityPipelinePage />} />
            <Route path="/copilot" element={<SalesCopilotPage />} />
            <Route path="/tasks" element={<TasksFollowUpsPage />} />
            <Route path="/analytics" element={<AnalyticsPredictionsPage />} />
            <Route path="/compliance" element={<ComplianceCenterPage />} />
            <Route path="/administration" element={<AdministrationPage />} />
            <Route path="*" element={<Navigate to="/overview" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </PharmaLeadProvider>
  );
};

export default App;
