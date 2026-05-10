import React, { useState } from 'react';
import { Settings, User, Building2, Users, Shield, Save } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import type { WorkspaceRole } from '../../lib/database.types';

const ROLE_LABELS: Record<WorkspaceRole, string> = { owner: 'Owner', farm_manager: 'Farm Manager', agronomist: 'Agronomist', external_viewer: 'External Viewer' };
const ROLE_DESC: Record<WorkspaceRole, string> = {
  owner: 'Full access including billing and member management',
  farm_manager: 'Manage farms, fields, zones, sensors, and recommendations',
  agronomist: 'View and generate recommendations, add sensor data',
  external_viewer: 'Read-only access to farms and recommendations',
};

export default function SettingsPage() {
  const { profile, user } = useAuth();
  const { activeWorkspace, members, userRole, refreshWorkspaces } = useWorkspace();
  const [tab, setTab] = useState<'profile' | 'workspace' | 'team'>('profile');
  const [profileName, setProfileName] = useState(profile?.full_name ?? '');
  const [wsName, setWsName] = useState(activeWorkspace?.name ?? '');
  const [wsOrg, setWsOrg] = useState(activeWorkspace?.organization_display_name ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState('');

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    await supabase.from('profiles').update({ full_name: profileName }).eq('id', user!.id);
    setSaving(false); setSaved('profile'); setTimeout(() => setSaved(''), 2000);
  }

  async function saveWorkspace(e: React.FormEvent) {
    e.preventDefault(); if (!activeWorkspace) return; setSaving(true);
    await supabase.from('workspaces').update({ name: wsName, organization_display_name: wsOrg }).eq('id', activeWorkspace.id);
    await refreshWorkspaces();
    setSaving(false); setSaved('ws'); setTimeout(() => setSaved(''), 2000);
  }

  const inputCls = "w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors";

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6 max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Settings</h1>
          <p className="text-slate-400 mt-0.5">Manage your profile and workspace</p>
        </div>
        <div className="flex gap-1 bg-slate-800/50 border border-slate-700 rounded-lg p-1 w-fit">
          {([['profile', 'Profile', User], ['workspace', 'Workspace', Building2], ['team', 'Team', Users]] as const).map(([id, label, Icon]) => (
            <button key={id} onClick={() => setTab(id)}
              className={`flex items-center gap-2 px-4 py-1.5 rounded text-sm font-medium transition-colors ${tab === id ? 'bg-emerald-500 text-white' : 'text-slate-400 hover:text-white'}`}>
              <Icon className="w-4 h-4" />{label}
            </button>
          ))}
        </div>

        {tab === 'profile' && (
          <form onSubmit={saveProfile} className="bg-slate-800/50 border border-slate-700 rounded-xl p-6 space-y-4">
            <h2 className="text-white font-semibold">Profile Settings</h2>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Full Name</label>
              <input type="text" value={profileName} onChange={e => setProfileName(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Email</label>
              <input type="email" value={profile?.email ?? ''} disabled className="w-full bg-slate-800/50 border border-slate-700 rounded-lg px-3 py-2.5 text-slate-500 cursor-not-allowed" />
            </div>
            <button type="submit" disabled={saving} className="flex items-center gap-2 px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors">
              <Save className="w-4 h-4" />{saved === 'profile' ? 'Saved!' : saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        )}

        {tab === 'workspace' && activeWorkspace && (
          <form onSubmit={saveWorkspace} className="bg-slate-800/50 border border-slate-700 rounded-xl p-6 space-y-4">
            <h2 className="text-white font-semibold">Workspace Settings</h2>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Workspace Name</label>
              <input type="text" value={wsName} onChange={e => setWsName(e.target.value)} disabled={userRole !== 'owner'} className={inputCls + (userRole !== 'owner' ? ' opacity-50 cursor-not-allowed' : '')} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Organization Display Name</label>
              <input type="text" value={wsOrg} onChange={e => setWsOrg(e.target.value)} disabled={userRole !== 'owner'} className={inputCls + (userRole !== 'owner' ? ' opacity-50 cursor-not-allowed' : '')} />
            </div>
            <div className="bg-slate-700/30 rounded-lg p-3">
              <div className="text-slate-400 text-xs mb-0.5">Workspace ID</div>
              <code className="text-slate-300 text-xs font-mono">{activeWorkspace.id}</code>
            </div>
            {userRole === 'owner' && (
              <button type="submit" disabled={saving} className="flex items-center gap-2 px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors">
                <Save className="w-4 h-4" />{saved === 'ws' ? 'Saved!' : saving ? 'Saving...' : 'Save Changes'}
              </button>
            )}
          </form>
        )}

        {tab === 'team' && (
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-700 flex items-center gap-2">
              <Users className="w-5 h-5 text-slate-400" />
              <h2 className="text-white font-semibold">Team Members</h2>
            </div>
            {members.length === 0 ? (
              <div className="p-6 text-center text-slate-500 text-sm">No members found</div>
            ) : members.map(m => (
              <div key={m.id} className="flex items-center gap-4 px-5 py-4 border-b border-slate-700/50 last:border-0">
                <div className="w-9 h-9 bg-slate-700 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-slate-300 text-sm font-bold">{((m.profiles as any)?.full_name || 'U').charAt(0).toUpperCase()}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-white text-sm font-medium">{(m.profiles as any)?.full_name || 'Unknown'}</div>
                  <div className="text-slate-500 text-xs">{(m.profiles as any)?.email}</div>
                </div>
                <span className={`px-2.5 py-1 rounded text-xs font-medium ${m.role === 'owner' ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' : m.role === 'farm_manager' ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30' : 'bg-slate-700 text-slate-400'}`}>
                  {ROLE_LABELS[m.role]}
                </span>
              </div>
            ))}
            <div className="px-5 py-4 border-t border-slate-700 bg-slate-800/30">
              <div className="flex items-center gap-2 mb-3"><Shield className="w-4 h-4 text-slate-400" /><span className="text-slate-400 text-xs font-semibold uppercase tracking-wider">Role Permissions</span></div>
              <div className="space-y-2">
                {(Object.entries(ROLE_LABELS) as [WorkspaceRole, string][]).map(([role, label]) => (
                  <div key={role} className="flex gap-3">
                    <span className={`text-xs font-medium flex-shrink-0 pt-0.5 ${role === 'owner' ? 'text-emerald-400' : role === 'farm_manager' ? 'text-blue-400' : 'text-slate-400'}`}>{label}</span>
                    <span className="text-slate-500 text-xs">{ROLE_DESC[role]}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
