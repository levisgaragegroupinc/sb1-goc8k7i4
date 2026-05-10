import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Workspace, WorkspaceMember, Farm } from '../lib/database.types';
import { useAuth } from './AuthContext';

interface WorkspaceContextType {
  workspaces: Workspace[];
  activeWorkspace: Workspace | null;
  setActiveWorkspace: (ws: Workspace) => void;
  members: WorkspaceMember[];
  farms: Farm[];
  loadingWorkspaces: boolean;
  refreshWorkspaces: () => Promise<void>;
  refreshFarms: () => Promise<void>;
  userRole: string | null;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWorkspace, setActiveWorkspaceState] = useState<Workspace | null>(null);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [farms, setFarms] = useState<Farm[]>([]);
  const [loadingWorkspaces, setLoadingWorkspaces] = useState(true);
  const [userRole, setUserRole] = useState<string | null>(null);

  async function refreshWorkspaces() {
    if (!user) return;
    setLoadingWorkspaces(true);
    const { data } = await supabase.from('workspaces').select('*').order('created_at');
    setWorkspaces(data ?? []);
    if (data && data.length > 0 && !activeWorkspace) {
      setActiveWorkspaceState(data[0]);
    }
    setLoadingWorkspaces(false);
  }

  async function refreshFarms() {
    if (!activeWorkspace) return;
    const { data } = await supabase.from('farms').select('*').eq('workspace_id', activeWorkspace.id).order('name');
    setFarms(data ?? []);
  }

  async function loadMembers(wsId: string) {
    const { data } = await supabase
      .from('workspace_members')
      .select('*, profiles(full_name, email, avatar_url)')
      .eq('workspace_id', wsId);
    setMembers((data as WorkspaceMember[]) ?? []);
    const mine = data?.find(m => m.user_id === user?.id);
    setUserRole(mine?.role ?? null);
  }

  function setActiveWorkspace(ws: Workspace) {
    setActiveWorkspaceState(ws);
  }

  useEffect(() => {
    if (user) refreshWorkspaces();
    else { setWorkspaces([]); setActiveWorkspaceState(null); setLoadingWorkspaces(false); }
  }, [user]);

  useEffect(() => {
    if (activeWorkspace) { refreshFarms(); loadMembers(activeWorkspace.id); }
  }, [activeWorkspace]);

  return (
    <WorkspaceContext.Provider value={{
      workspaces, activeWorkspace, setActiveWorkspace,
      members, farms, loadingWorkspaces, refreshWorkspaces, refreshFarms, userRole,
    }}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
}
