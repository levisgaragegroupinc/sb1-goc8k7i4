import React, { useState } from 'react';
import { X, Wifi, Eye, EyeOff } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { ZentraIntegration } from '../../lib/database.types';

interface Props { integration: ZentraIntegration | null; workspaceId: string; onClose: () => void; onSaved: () => void }

export default function ZentraConfigModal({ integration, workspaceId, onClose, onSaved }: Props) {
  const [form, setForm] = useState({
    api_token: integration?.api_token ?? '',
    org_id: integration?.org_id ?? '',
    sync_interval_minutes: integration?.sync_interval_minutes ?? 60,
    sync_enabled: integration?.sync_enabled ?? true,
  });
  const [showToken, setShowToken] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError('');
    const { error: err } = integration
      ? await supabase.from('zentra_integrations').update(form).eq('id', integration.id)
      : await supabase.from('zentra_integrations').insert({ ...form, workspace_id: workspaceId, status: 'pending' });
    if (err) { setError(err.message); setLoading(false); return; }
    onSaved(); onClose();
  }

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-teal-500/15 rounded-lg flex items-center justify-center"><Wifi className="w-5 h-5 text-teal-400" /></div>
            <h2 className="text-white font-semibold text-lg">ZENTRA Cloud v5</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-400 text-sm">{error}</div>}
          <div className="bg-teal-500/5 border border-teal-500/20 rounded-lg p-3 text-teal-300 text-sm">
            Connect to ZENTRA Cloud v5 to automatically ingest sensor data from all linked devices.
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">API Token *</label>
            <div className="relative">
              <input type={showToken ? 'text' : 'password'} required value={form.api_token} onChange={e => setForm(f => ({ ...f, api_token: e.target.value }))}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 pr-10"
                placeholder="Your ZENTRA Cloud API token" />
              <button type="button" onClick={() => setShowToken(!showToken)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200">
                {showToken ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Organization ID (optional)</label>
            <input type="text" value={form.org_id} onChange={e => setForm(f => ({ ...f, org_id: e.target.value }))}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              placeholder="Restrict sync to specific org" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Sync Interval</label>
            <select value={form.sync_interval_minutes} onChange={e => setForm(f => ({ ...f, sync_interval_minutes: +e.target.value }))}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 text-white focus:outline-none focus:border-emerald-500">
              <option value={15}>Every 15 minutes</option>
              <option value={30}>Every 30 minutes</option>
              <option value={60}>Every hour</option>
              <option value={360}>Every 6 hours</option>
              <option value={1440}>Daily</option>
            </select>
          </div>
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={form.sync_enabled} onChange={e => setForm(f => ({ ...f, sync_enabled: e.target.checked }))} className="w-4 h-4 rounded accent-emerald-500" />
            <span className="text-slate-300 text-sm">Enable automatic sync</span>
          </label>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-lg border border-slate-700 text-slate-400 hover:text-white transition-colors text-sm">Cancel</button>
            <button type="submit" disabled={loading || !form.api_token} className="flex-1 px-4 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:opacity-50 text-white font-medium transition-colors text-sm">
              {loading ? 'Saving...' : integration ? 'Update' : 'Connect'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
