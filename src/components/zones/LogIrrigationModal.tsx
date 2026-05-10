import React, { useState } from 'react';
import { X, CloudRain } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import type { Zone } from '../../lib/database.types';

export default function LogIrrigationModal({ zone, onClose, onSaved }: { zone: Zone; onClose: () => void; onSaved: () => void }) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    started_at: new Date().toISOString().slice(0, 16),
    duration_minutes: 0,
    volume_inches: 0,
    trigger_type: 'manual',
    notes: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError('');
    const { error: err } = await supabase.from('irrigation_events').insert({
      zone_id: zone.id,
      started_at: new Date(form.started_at).toISOString(),
      duration_minutes: +form.duration_minutes,
      volume_inches: +form.volume_inches,
      volume_gallons: +form.volume_inches * zone.area_acres * 27154,
      trigger_type: form.trigger_type,
      notes: form.notes,
      created_by: user?.id,
    });
    if (err) { setError(err.message); setLoading(false); return; }
    onSaved(); onClose();
  }

  const inputCls = "w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 text-white focus:outline-none focus:border-emerald-500 transition-colors";

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-blue-500/15 rounded-lg flex items-center justify-center">
              <CloudRain className="w-5 h-5 text-blue-400" />
            </div>
            <h2 className="text-white font-semibold text-lg">Log Irrigation Event</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-400 text-sm">{error}</div>}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Start Time *</label>
            <input type="datetime-local" required value={form.started_at} onChange={e => setForm(f => ({ ...f, started_at: e.target.value }))} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Duration (min)</label>
              <input type="number" min={0} step={1} value={form.duration_minutes} onChange={e => setForm(f => ({ ...f, duration_minutes: +e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Volume (inches)</label>
              <input type="number" min={0} step={0.01} value={form.volume_inches} onChange={e => setForm(f => ({ ...f, volume_inches: +e.target.value }))} className={inputCls} />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Trigger Type</label>
            <select value={form.trigger_type} onChange={e => setForm(f => ({ ...f, trigger_type: e.target.value }))} className={inputCls}>
              <option value="manual">Manual</option>
              <option value="scheduled">Scheduled</option>
              <option value="recommendation">Based on Recommendation</option>
              <option value="stress_alert">Stress Alert</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Notes</label>
            <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} rows={2}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-none" />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-lg border border-slate-700 text-slate-400 hover:text-white transition-colors text-sm">Cancel</button>
            <button type="submit" disabled={loading} className="flex-1 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white font-medium transition-colors text-sm">
              {loading ? 'Saving...' : 'Log Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
