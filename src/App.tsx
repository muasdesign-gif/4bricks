import { lazy, Suspense, useState } from 'react';
import LoginPage from '@/pages/LoginPage';
import SidebarLayout from '@/components/SidebarLayout';
import AdminPage from '@/pages/AdminPage';
import CommissionCalculatorPage from '@/pages/CommissionCalculatorPage';
import { PayrollWorkspacePage } from '@/pages/PayrollWorkspacePage';
import { useAuth } from '@/lib/auth';
import type { Page } from '@/types';

const workspacePages = () => import('@/pages/WorkspacePages');
const WorkspaceDashboard = lazy(() => workspacePages().then(({ WorkspaceDashboard }) => ({ default: WorkspaceDashboard })));
const WorkspaceLeads = lazy(() => workspacePages().then(({ WorkspaceLeads }) => ({ default: WorkspaceLeads })));
const FollowUpsPage = lazy(() => workspacePages().then(({ FollowUpsPage }) => ({ default: FollowUpsPage })));
const PipelinePage = lazy(() => workspacePages().then(({ PipelinePage }) => ({ default: PipelinePage })));
const SiteVisitsPage = lazy(() => workspacePages().then(({ SiteVisitsPage }) => ({ default: SiteVisitsPage })));
const MessagesPage = lazy(() => workspacePages().then(({ MessagesPage }) => ({ default: MessagesPage })));
const TeamPage = lazy(() => workspacePages().then(({ TeamPage }) => ({ default: TeamPage })));
const ReportsPage = lazy(() => workspacePages().then(({ ReportsPage }) => ({ default: ReportsPage })));
const AccountPage = lazy(() => workspacePages().then(({ AccountPage }) => ({ default: AccountPage })));
const SettingsWorkspacePage = lazy(() => workspacePages().then(({ SettingsWorkspacePage }) => ({ default: SettingsWorkspacePage })));
const PropertiesWorkspacePage = lazy(() => workspacePages().then(({ PropertiesWorkspacePage }) => ({ default: PropertiesWorkspacePage })));
const AttendancePage = lazy(() => workspacePages().then(({ AttendancePage }) => ({ default: AttendancePage })));
const ContactsPage = lazy(() => workspacePages().then(({ ContactsPage }) => ({ default: ContactsPage })));

function App() {
  const { user, loading, signOut } = useAuth();
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-10 h-10 border-4 border-slate-300 border-t-slate-800 rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <SidebarLayout
      currentPage={currentPage}
      onNavigate={setCurrentPage}
      onLogout={signOut}
      user={user}
    >
      <Suspense fallback={<div className="p-8 text-center text-sm text-slate-400">Loading page...</div>}>
        {currentPage === 'dashboard' && <WorkspaceDashboard onNavigate={setCurrentPage} />}
        {currentPage === 'leads' && <WorkspaceLeads />}
        {currentPage === 'followups' && <FollowUpsPage />}
        {currentPage === 'pipeline' && <PipelinePage />}
        {currentPage === 'visits' && <SiteVisitsPage />}
        {currentPage === 'messages' && <MessagesPage onNavigate={setCurrentPage} />}
        {currentPage === 'team' && <TeamPage isOwner={user.isOwner} />}
        {currentPage === 'reports' && <ReportsPage />}
        {currentPage === 'settings' && <SettingsWorkspacePage />}
        {currentPage === 'account' && <AccountPage />}
        {currentPage === 'properties' && <PropertiesWorkspacePage />}
        {currentPage === 'contacts' && <ContactsPage />}
        {currentPage === 'attendance' && <AttendancePage />}
        {currentPage === 'admin' && user.isOwner && <AdminPage />}
        {currentPage === 'commission' && user.isOwner && <CommissionCalculatorPage />}
        {currentPage === 'payroll' && <PayrollWorkspacePage />}
      </Suspense>
    </SidebarLayout>
  );
}

export default App;
