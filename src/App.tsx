import { useState } from 'react';
import LoginPage from '@/pages/LoginPage';
import SidebarLayout from '@/components/SidebarLayout';
import { WorkspaceDashboard, WorkspaceLeads, FollowUpsPage, PipelinePage, SiteVisitsPage, MessagesPage, TeamPage, ReportsPage, AccountPage, SettingsWorkspacePage, PropertiesWorkspacePage, AttendancePage, ContactsPage } from '@/pages/WorkspacePages';
import AdminPage from '@/pages/AdminPage';
import CommissionCalculatorPage from '@/pages/CommissionCalculatorPage';
import { PayrollWorkspacePage } from '@/pages/PayrollWorkspacePage';
import { useAuth } from '@/lib/auth';
import type { Page } from '@/types';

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
    </SidebarLayout>
  );
}

export default App;
