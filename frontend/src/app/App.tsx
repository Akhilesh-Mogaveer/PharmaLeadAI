import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PharmaLeadProvider } from '@/context/PharmaLeadContext';
import { AppShell } from '@/components/layout/AppShell';
import { PageSkeleton } from '@/components/ui/primitives';

/**
 * Routes are code-split per module so the workspace shell loads fast and each
 * module downloads only when visited. Paths are unchanged from the original app.
 */
const named = <T extends string>(loader: () => Promise<Record<T, React.ComponentType>>, name: T) =>
  lazy(() => loader().then((m) => ({ default: m[name] })));

const HomePage = named(() => import('@/pages/home/HomePage'), 'HomePage');
const ExecutiveOverviewPage = named(() => import('@/pages/overview/ExecutiveOverviewPage'), 'ExecutiveOverviewPage');
const LeadIntelligencePage = named(() => import('@/pages/leads/LeadIntelligencePage'), 'LeadIntelligencePage');
const LeadDetailPage = named(() => import('@/pages/leads/LeadDetailPage'), 'LeadDetailPage');
const LeadEvidenceGraphPage = named(() => import('@/pages/leads/LeadEvidenceGraphPage'), 'LeadEvidenceGraphPage');
const BuyingIntentRadarPage = named(() => import('@/pages/intent/BuyingIntentRadarPage'), 'BuyingIntentRadarPage');
const LeadCaptureImportPage = named(() => import('@/pages/capture/LeadCaptureImportPage'), 'LeadCaptureImportPage');
const DuplicateResolutionPage = named(() => import('@/pages/duplicates/DuplicateResolutionPage'), 'DuplicateResolutionPage');
const AssignmentCenterPage = named(() => import('@/pages/assignment/AssignmentCenterPage'), 'AssignmentCenterPage');
const TerritoryManagementPage = named(() => import('@/pages/territories/TerritoryManagementPage'), 'TerritoryManagementPage');
const OpportunityPipelinePage = named(() => import('@/pages/opportunities/OpportunityPipelinePage'), 'OpportunityPipelinePage');
const SalesCopilotPage = named(() => import('@/pages/copilot/SalesCopilotPage'), 'SalesCopilotPage');
const TasksFollowUpsPage = named(() => import('@/pages/tasks/TasksFollowUpsPage'), 'TasksFollowUpsPage');
const AnalyticsPredictionsPage = named(() => import('@/pages/analytics/AnalyticsPredictionsPage'), 'AnalyticsPredictionsPage');
const ComplianceCenterPage = named(() => import('@/pages/compliance/ComplianceCenterPage'), 'ComplianceCenterPage');
const AdministrationPage = named(() => import('@/pages/administration/AdministrationPage'), 'AdministrationPage');

const page = (el: React.ReactNode) => <Suspense fallback={<PageSkeleton />}>{el}</Suspense>;

export const App: React.FC = () => {
  return (
    <PharmaLeadProvider key="pharmalead-v4">
      <BrowserRouter>
        <Routes>
          {/* Public website */}
          <Route
            path="/"
            element={
              <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
                <HomePage />
              </Suspense>
            }
          />

          {/* Commercial workspace */}
          <Route element={<AppShell />}>
            <Route path="/overview" element={page(<ExecutiveOverviewPage />)} />
            <Route path="/app" element={<Navigate to="/overview" replace />} />
            <Route path="/leads" element={page(<LeadIntelligencePage />)} />
            <Route path="/leads/:id" element={page(<LeadDetailPage />)} />
            <Route path="/leads/:id/evidence" element={page(<LeadEvidenceGraphPage />)} />
            <Route path="/intent-radar" element={page(<BuyingIntentRadarPage />)} />
            <Route path="/capture" element={page(<LeadCaptureImportPage />)} />
            <Route path="/duplicates" element={page(<DuplicateResolutionPage />)} />
            <Route path="/assignment" element={page(<AssignmentCenterPage />)} />
            <Route path="/territories" element={page(<TerritoryManagementPage />)} />
            <Route path="/opportunities" element={page(<OpportunityPipelinePage />)} />
            <Route path="/copilot" element={page(<SalesCopilotPage />)} />
            <Route path="/tasks" element={page(<TasksFollowUpsPage />)} />
            <Route path="/analytics" element={page(<AnalyticsPredictionsPage />)} />
            <Route path="/compliance" element={page(<ComplianceCenterPage />)} />
            <Route path="/administration" element={page(<AdministrationPage />)} />
            <Route path="*" element={<Navigate to="/overview" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </PharmaLeadProvider>
  );
};

export default App;
