import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { PharmaLeadProvider, usePharmaLead } from '@/context/PharmaLeadContext';
import { AppShell } from '@/components/layout/AppShell';
import { PageSkeleton } from '@/components/ui/primitives';
import { UserRole } from '@/types';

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

const ProtectedRoute: React.FC = () => {
  const { isAuthenticated, authLoading } = usePharmaLead();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-canvas p-8 max-w-6xl mx-auto">
        <PageSkeleton />
      </div>
    );
  }

  if (!isAuthenticated) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/?login=1&redirect=${redirect}`} replace />;
  }

  return <Outlet />;
};

const RoleRoute: React.FC<{ allowedRoles: UserRole[]; children: React.ReactNode }> = ({
  allowedRoles,
  children,
}) => {
  const { currentRole } = usePharmaLead();
  const navigate = useNavigate();

  if (!allowedRoles.includes(currentRole)) {
    return (
      <div className="enterprise-card p-8 max-w-lg mx-auto my-12 text-center space-y-3">
        <ShieldAlert className="w-8 h-8 text-amber-500 mx-auto" />
        <h2 className="section-title">Role Authorization Required</h2>
        <p className="text-body text-ink-secondary">
          Signed-in role <strong>{currentRole}</strong> is not authorized to access this administrative module.
        </p>
        <button type="button" onClick={() => navigate('/overview')} className="btn-teal text-xs mx-auto">
          Return to Executive Overview
        </button>
      </div>
    );
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <PharmaLeadProvider key="pharmalead-v5">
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

          {/* Protected Commercial Workspace */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/overview" element={page(<ExecutiveOverviewPage />)} />
              <Route path="/app" element={<Navigate to="/overview" replace />} />
              <Route path="/leads" element={page(<LeadIntelligencePage />)} />
              <Route path="/leads/:id" element={page(<LeadDetailPage />)} />
              <Route path="/leads/:id/evidence" element={page(<LeadEvidenceGraphPage />)} />
              <Route path="/intent-radar" element={page(<BuyingIntentRadarPage />)} />
              <Route path="/capture" element={page(<LeadCaptureImportPage />)} />
              <Route
                path="/duplicates"
                element={page(
                  <RoleRoute allowedRoles={['Administrator', 'Sales Manager', 'Business Development Manager']}>
                    <DuplicateResolutionPage />
                  </RoleRoute>
                )}
              />
              <Route
                path="/assignment"
                element={page(
                  <RoleRoute allowedRoles={['Administrator', 'Sales Manager', 'Business Development Manager']}>
                    <AssignmentCenterPage />
                  </RoleRoute>
                )}
              />
              <Route path="/territories" element={page(<TerritoryManagementPage />)} />
              <Route path="/opportunities" element={page(<OpportunityPipelinePage />)} />
              <Route path="/copilot" element={page(<SalesCopilotPage />)} />
              <Route path="/tasks" element={page(<TasksFollowUpsPage />)} />
              <Route path="/analytics" element={page(<AnalyticsPredictionsPage />)} />
              <Route path="/compliance" element={page(<ComplianceCenterPage />)} />
              <Route
                path="/administration"
                element={page(
                  <RoleRoute allowedRoles={['Administrator', 'Sales Manager']}>
                    <AdministrationPage />
                  </RoleRoute>
                )}
              />
              <Route path="*" element={<Navigate to="/overview" replace />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </PharmaLeadProvider>
  );
};

export default App;
