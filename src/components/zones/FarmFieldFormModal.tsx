import React, { useState } from 'react';
import { X, TreePine, Layers } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import type { Farm, Field, IrrigationType } from '../../lib/database.types';

interface Props {
  type: 'farm' | 'field';
  farmId?: string;
  item?: Farm | Field;
  onClose: () => void;
  onSaved: () => void;
}

export default function FarmFieldFormModal({ type, farmId, item, onClose, onSaved }: Props) {
  const { activeWorkspace } = useWorkspace();
  const [farmForm, setFarmForm] = useState({
    name: (item as Farm)?.name ?? '',
    climate_region: (item as Farm)?.climate_region ?? '',
    timezone: (item as Farm)?.timezone ?? 'America/Los_Angeles',
    total_area_acres: (item as Farm)?.total_area_acres ?? 0,
  });
  const [fieldForm, setFieldForm] = useState({
    name: (item as Field)?.name ?? '',
    crop_type: (item as Field)?.crop_type ?? '',
    irrigation_type: ((item as Field)?.irrigation_type ?? 'drip') as IrrigationType,
    root_depth_inches: (item as Field)?.root_depth_inches ?? 24,
    area_acres: (item as Field)?.area_acres ?? 0,
    notes: (item as Field)?.notes ?? '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError('');
    if (type === 'farm') {
      const { error: err } = item
        ? await supabase.from('farms').update(farmForm).eq('id', (item as Farm).id)
        : await supabase.from('farms').insert({ ...farmForm, workspace_id: activeWorkspace!.id });
      if (err) { setError(err.message); setLoading(false); return; }
    } else {
      const { error: err } = item
        ? await supabase.from('fields').update(fieldForm).eq('id', (item as Field).id)
        : await supabase.from('fields').insert({ ...fieldForm, farm_id: farmId! });
      if (err) { setError(err.message); setLoading(false); return; }
    }
    onSaved(); onClose();
  }

  const irrigationTypes: IrrigationType[] = ['drip', 'pivot', 'sprinkler', 'flood', 'subsurface'];
  const timezones = ['America/Los_Angeles', 'America/Denver', 'America/Chicago', 'America/New_York', 'UTC'];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-emerald-500/15 rounded-lg flex items-center justify-center">
              {type === 'farm' ? <TreePine className="w-5 h-5 text-emerald-400" /> : <Layers className="w-5 h-5 text-emerald-400" />}
            </div>
            <h2 className="text-white font-semibold text-lg">{item ? 'Edit' : 'New'} {type === 'farm' ? 'Farm' : 'Field'}</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-400 text-sm">{error}</div>}
          {type === 'farm' ? (
            <>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Farm Name *</label>
                <input type="text" required value={farmForm.name} onChange={e => setFarmForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  placeholder="North Ranch" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Climate Region</label>
                <input type="text" value={farmForm.climate_region} onChange={e => setFarmForm(f => ({ ...f, climate_region: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  placeholder="San Joaquin Valley, CA" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">Timezone</label>
                  <select value={farmForm.timezone} onChange={e => setFarmForm(f => ({ ...f, timezone: e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 text-white focus:outline-none focus:border-emerald-500">
                    {timezones.map(tz => <option key={tz} value={tz}>{tz.split('/')[1] ?? tz}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">Total Acres</label>
                  <input type="number" min={0} step={0.1} value={farmForm.total_area_acres} onChange={e => setFarmForm(f => ({ ...f, total_area_acres: +e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 text-white focus:outline-none focus:border-emerald-500" />
                </div>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Field Name *</label>
                <input type="text" required value={fieldForm.name} onChange={e => setFieldForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  placeholder="West Block 1" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Crop Type</label>
                <input type="text" value={fieldForm.crop_type} onChange={e => setFieldForm(f => ({ ...f, crop_type: e.target.value }))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  placeholder="Almonds, Tomatoes, Corn..." />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">Irrigation Type</label>
                  <select value={fieldForm.irrigation_type} onChange={e => setFieldForm(f => ({ ...f, irrigation_type: e.target.value as IrrigationType }))}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 text-white focus:outline-none focus:border-emerald-500">
                    {irrigationTypes.map(t => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-1.5">Root Depth (in)</label>
                  <input type="number" min={1} step={1} value={fieldForm.root_depth_inches} onChange={e => setFieldForm(f => ({ ...f, root_depth_inches: +e.target.value }))}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 text-white focus:outline-none focus:border-emerald-500" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">Notes</label>
                <textarea value={fieldForm.notes} onChange={e => setFieldForm(f => ({ ...f, notes: e.target.value }))} rows={2}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-none" />
              </div>
            </>
          )}
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-lg border border-slate-700 text-slate-400 hover:text-white transition-colors text-sm">Cancel</button>
            <button type="submit" disabled={loading} className="flex-1 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white font-medium transition-colors text-sm">
              {loading ? 'Saving...' : item ? 'Save Changes' : `Create ${type === 'farm' ? 'Farm' : 'Field'}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
