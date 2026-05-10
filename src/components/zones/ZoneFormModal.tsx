import React, { useState } from 'react';
import { X, Layers } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { Zone, CropStage, ZonePriority } from '../../lib/database.types';

interface Props {
  fieldId: string;
  zone?: Zone;
  onClose: () => void;
  onSaved: () => void;
}

export default function ZoneFormModal({ fieldId, zone, onClose, onSaved }: Props) {
  const [form, setForm] = useState({
    name: zone?.name ?? '',
    soil_type: zone?.soil_type ?? 'loam',
    irrigation_efficiency: zone?.irrigation_efficiency ?? 0.85,
    flow_rate_gpm: zone?.flow_rate_gpm ?? 0,
    rooting_depth_inches: zone?.rooting_depth_inches ?? 24,
    crop_stage: (zone?.crop_stage ?? 'vegetative') as CropStage,
    priority_level: (zone?.priority_level ?? 'medium') as ZonePriority,
    field_capacity: zone?.field_capacity ?? 0.35,
    wilting_point: zone?.wilting_point ?? 0.15,
    area_acres: zone?.area_acres ?? 0,
    valve_id: zone?.valve_id ?? '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError('');
    const payload = {
      ...form, field_id: fieldId,
      irrigation_efficiency: +form.irrigation_efficiency,
      flow_rate_gpm: +form.flow_rate_gpm,
      rooting_depth_inches: +form.rooting_depth_inches,
      field_capacity: +form.field_capacity,
      wilting_point: +form.wilting_point,
      area_acres: +form.area_acres,
    };
    const { error: err } = zone
      ? await supabase.from('zones').update(payload).eq('id', zone.id)
      : await supabase.from('zones').insert(payload);
    if (err) { setError(err.message); setLoading(false); return; }
    onSaved(); onClose();
  }

  const cropStages: CropStage[] = ['germination','seedling','vegetative','flowering','fruiting','maturation','dormant'];
  const priorities: ZonePriority[] = ['critical','high','medium','low'];
  const soilTypes = ['sand','loamy sand','sandy loam','loam','silt loam','silt','clay loam','clay'];

  const inputCls = "w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors";
  const labelCls = "block text-sm font-medium text-slate-300 mb-1.5";

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg my-4">
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-emerald-500/15 rounded-lg flex items-center justify-center">
              <Layers className="w-5 h-5 text-emerald-400" />
            </div>
            <h2 className="text-white font-semibold text-lg">{zone ? 'Edit Zone' : 'New Zone'}</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-400 text-sm">{error}</div>}
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className={labelCls}>Zone Name *</label>
              <input type="text" required value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className={inputCls} placeholder="Zone A – North Block" />
            </div>
            <div>
              <label className={labelCls}>Soil Type</label>
              <select value={form.soil_type} onChange={e => setForm(f => ({ ...f, soil_type: e.target.value }))} className={inputCls}>
                {soilTypes.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Priority</label>
              <select value={form.priority_level} onChange={e => setForm(f => ({ ...f, priority_level: e.target.value as ZonePriority }))} className={inputCls}>
                {priorities.map(p => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Crop Stage</label>
              <select value={form.crop_stage} onChange={e => setForm(f => ({ ...f, crop_stage: e.target.value as CropStage }))} className={inputCls}>
                {cropStages.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Flow Rate (GPM)</label>
              <input type="number" min={0} step={0.1} value={form.flow_rate_gpm} onChange={e => setForm(f => ({ ...f, flow_rate_gpm: +e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Root Depth (in)</label>
              <input type="number" min={1} step={1} value={form.rooting_depth_inches} onChange={e => setForm(f => ({ ...f, rooting_depth_inches: +e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Field Capacity (v/v)</label>
              <input type="number" min={0} max={1} step={0.01} value={form.field_capacity} onChange={e => setForm(f => ({ ...f, field_capacity: +e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Wilting Point (v/v)</label>
              <input type="number" min={0} max={1} step={0.01} value={form.wilting_point} onChange={e => setForm(f => ({ ...f, wilting_point: +e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Irrigation Efficiency</label>
              <input type="number" min={0.1} max={1} step={0.01} value={form.irrigation_efficiency} onChange={e => setForm(f => ({ ...f, irrigation_efficiency: +e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Area (acres)</label>
              <input type="number" min={0} step={0.01} value={form.area_acres} onChange={e => setForm(f => ({ ...f, area_acres: +e.target.value }))} className={inputCls} />
            </div>
            <div className="col-span-2">
              <label className={labelCls}>Valve / Controller ID</label>
              <input type="text" value={form.valve_id} onChange={e => setForm(f => ({ ...f, valve_id: e.target.value }))} className={inputCls} placeholder="VALVE-01" />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-lg border border-slate-700 text-slate-400 hover:text-white transition-colors text-sm">Cancel</button>
            <button type="submit" disabled={loading || !form.name.trim()} className="flex-1 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white font-medium transition-colors text-sm">
              {loading ? 'Saving...' : zone ? 'Save Changes' : 'Create Zone'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
