import React, { useState } from 'react';
import {
  Droplets, LayoutDashboard, Map, Layers, Settings,
  ChevronDown, ChevronRight, Plus, LogOut, Building2,
  Wifi, BarChart3, Zap, Users, TreePine,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useWorkspace } from '../../contexts/WorkspaceContext';

interface SidebarProps {
  activePage: string;
  onNavigate: (page: string, params?: Record<string, string>) => void;
}

export default function Sidebar({ activePage, onNavigate }: SidebarProps) {
  const { profile, signOut } = useAuth();
  const { workspaces, activeWorkspace, setActiveWorkspace, farms } = useWorkspace();
  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const [farmsExpanded, setFarmsExpanded] = useState(true);

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'map', label: 'Farm Map', icon: Map },
    { id: 'zones', label: 'Zones', icon: Layers },
    { id: 'sensors', label: 'Sensors & ZENTRA', icon: Wifi },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'recommendations', label: 'Recommendations', icon: Zap },
    { id: 'team', label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col h-screen flex-shrink-0">
      {/* Logo */}
      <div className="px-4 py-4 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 bg-emerald-500 rounded-lg flex items-center justify-center flex-shrink-0 shadow-md shadow-emerald-500/20">
            <Droplets className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="text-white font-bold text-base">AquaZone</div>
            <div className="text-emerald-400 text-xs">Precision Irrigation</div>
          </div>
        </div>
      </div>

      {/* Workspace selector */}
      <div className="px-3 py-3 border-b border-slate-800">
        <div className="relative">
          <button onClick={() => setWsDropdownOpen(!wsDropdownOpen)}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors">
            <div className="w-8 h-8 bg-slate-700 rounded-lg flex items-center justify-center flex-shrink-0">
              <Building2 className="w-4 h-4 text-slate-300" />
            </div>
            <div className="flex-1 min-w-0 text-left">
              <div className="text-white text-sm font-medium truncate">{activeWorkspace?.name ?? 'Select workspace'}</div>
              <div className="text-slate-500 text-xs truncate">{activeWorkspace?.organization_display_name ?? ''}</div>
            </div>
            <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform flex-shrink-0 ${wsDropdownOpen ? 'rotate-180' : ''}`} />
          </button>
          {wsDropdownOpen && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-slate-800 border border-slate-700 rounded-lg shadow-xl z-50 overflow-hidden">
              {workspaces.map(ws => (
                <button key={ws.id} onClick={() => { setActiveWorkspace(ws); setWsDropdownOpen(false); onNavigate('dashboard'); }}
                  className={`w-full text-left px-3 py-2.5 text-sm hover:bg-slate-700 transition-colors ${activeWorkspace?.id === ws.id ? 'text-emerald-400' : 'text-slate-300'}`}>
                  <div className="font-medium">{ws.name}</div>
                  <div className="text-xs text-slate-500">{ws.organization_display_name}</div>
                </button>
              ))}
              <div className="border-t border-slate-700">
                <button onClick={() => { setWsDropdownOpen(false); onNavigate('new-workspace'); }}
                  className="w-full text-left px-3 py-2.5 text-sm text-slate-400 hover:bg-slate-700 hover:text-white transition-colors flex items-center gap-2">
                  <Plus className="w-3.5 h-3.5" />New Workspace
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
        {navItems.map(item => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button key={item.id} onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${isActive ? 'bg-emerald-500/15 text-emerald-400 font-medium' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}>
              <Icon className="w-4 h-4 flex-shrink-0" />
              {item.label}
            </button>
          );
        })}

        {/* Farms quick links */}
        {farms.length > 0 && (
          <div className="pt-2">
            <button onClick={() => setFarmsExpanded(!farmsExpanded)}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-500 uppercase tracking-wider hover:text-slate-400 transition-colors">
              {farmsExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              Farms
            </button>
            {farmsExpanded && farms.slice(0, 6).map(farm => (
              <button key={farm.id} onClick={() => onNavigate('zones')}
                className="w-full flex items-center gap-2 pl-6 pr-3 py-1.5 rounded-lg text-sm text-slate-500 hover:text-slate-300 hover:bg-slate-800 transition-colors">
                <TreePine className="w-3.5 h-3.5 flex-shrink-0" />
                <span className="truncate">{farm.name}</span>
              </button>
            ))}
          </div>
        )}
      </nav>

      {/* User footer */}
      <div className="px-3 py-3 border-t border-slate-800">
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <div className="w-8 h-8 bg-emerald-500/20 border border-emerald-500/30 rounded-full flex items-center justify-center flex-shrink-0">
            <span className="text-emerald-400 text-xs font-bold">
              {profile?.full_name?.charAt(0)?.toUpperCase() ?? '?'}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-white text-sm font-medium truncate">{profile?.full_name ?? 'User'}</div>
            <div className="text-slate-500 text-xs truncate">{profile?.email}</div>
          </div>
          <button onClick={signOut} className="text-slate-500 hover:text-slate-300 transition-colors p-1" title="Sign out">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
