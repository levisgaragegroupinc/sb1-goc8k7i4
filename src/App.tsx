import React, { useState } from 'react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { WorkspaceProvider } from './contexts/WorkspaceContext';
import AuthPage from './components/auth/AuthPage';
import Sidebar from './components/layout/Sidebar';
import Dashboard from './components/dashboard/Dashboard';
import ZonesPage from './components/zones/ZonesPage';
import ZoneDetailPage from './components/zones/ZoneDetailPage';
import FarmMapPage from './components/map/FarmMapPage';
import SensorsPage from './components/sensors/SensorsPage';
import RecommendationsPage from './components/recommendations/RecommendationsPage';
import AnalyticsPage from './components/analytics/AnalyticsPage';
import SettingsPage from './components/settings/SettingsPage';
import NewWorkspaceModal from './components/workspace/NewWorkspaceModal';
import { Droplets } from 'lucide-react';

interface NavState { page: string; params: Record<string, string> }

function AppShell() {
  const { user, loading } = useAuth();
  const [nav, setNav] = useState<NavState>({ page: 'dashboard', params: {} });
  const [showNewWs, setShowNewWs] = useState(false);

  function navigate(page: string, params: Record<string, string> = {}) {
    if (page === 'new-workspace') { setShowNewWs(true); return; }
    setNav({ page, params });
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 bg-emerald-500 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/30">
            <Droplets className="w-7 h-7 text-white" />
          </div>
          <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-400 text-sm">Loading AquaZone...</p>
        </div>
      </div>
    );
  }

  if (!user) return <AuthPage />;

  function renderPage() {
    switch (nav.page) {
      case 'dashboard': return <Dashboard onNavigate={navigate} />;
      case 'zones': return <ZonesPage onNavigate={navigate} />;
      case 'zone': return nav.params.zoneId ? <ZoneDetailPage zoneId={nav.params.zoneId} onBack={() => navigate('dashboard')} /> : <ZonesPage onNavigate={navigate} />;
      case 'map': return <FarmMapPage onNavigate={navigate} />;
      case 'sensors': return <SensorsPage />;
      case 'recommendations': return <RecommendationsPage onNavigate={navigate} />;
      case 'analytics': return <AnalyticsPage />;
      case 'team': return <SettingsPage />;
      default: return <Dashboard onNavigate={navigate} />;
    }
  }

  return (
    <WorkspaceProvider>
      <div className="min-h-screen bg-slate-950 flex overflow-hidden">
        <Sidebar activePage={nav.page} onNavigate={navigate} />
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden">{renderPage()}</main>
      </div>
      {showNewWs && <NewWorkspaceModal onClose={() => setShowNewWs(false)} />}
    </WorkspaceProvider>
  );
}

export default function App() {
  return <AuthProvider><AppShell /></AuthProvider>;
}
