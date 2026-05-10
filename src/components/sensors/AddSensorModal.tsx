import React, { useState } from 'react';
import { X, Wifi } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { SensorType } from '../../lib/database.types';

const SENSOR_TYPES: { value: SensorType; label: string; unit: string }[] = [
  { value: 'soil_moisture', label: 'Soil Moisture (VWC)', unit: 'm³/m³' },
  { value: 'soil_water_potential', label: 'Soil Water Potential', unit: 'kPa' },
  { value: 'soil_ec', label: 'Soil EC (Salinity)', unit: 'dS/m' },
  { value: 'soil_temperature', label: 'Soil Temperature', unit: '°C' },
  { value: 'air_temperature', label: 'Air Temperature', unit: '°C' },
  { value: 'humidity', label: 'Relative Humidity', unit: '%' },
  { value: 'vpd', label: 'Vapor Pressure Deficit', unit: 'kPa' },
  { value: 'solar_radiation', label: 'Solar Radiation', unit: 'W/m²' },
  { value: 'rainfall', label: 'Rainfall', unit: 'mm' },
  { value: 'et_actual', label: 'Actual ET', unit: 'mm/day' },
  { value: 'et_reference', label: 'Reference ET (ETo)', unit: 'mm/day' },
  { value: 'flow_meter', label: 'Flow Meter', unit: 'GPM' },
  { value: 'pressure', label: 'Pressure Sensor', unit: 'PSI' },
];

export default function AddSensorModal({ zoneId, onClose, onSaved }: { zoneId: string; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ name: '', sensor_type: 'soil_moisture' as SensorType, depth_inches: 12, unit: 'm³/m³', zentra_device_id: '', zentra_sensor_id: '', zentra_device_sn: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function handleTypeChange(type: SensorType) {
    const preset = SENSOR_TYPES.find(t => t.value === type);
    setForm(f => ({ ...f, sensor_type: type, unit: preset?.unit ?? '' }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError('');
    const { error: err } = await supabase.from('sensors').insert({ ...form, zone_id: zoneId, depth_inches: +form.depth_inches });
    if (err) { setError(err.message); setLoading(false); return; }
    onSaved(); onClose();
  }

  const inputCls = "w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors";
  const smInputCls = "w-full bg-slate-800/50 border border-slate-700 rounded px-2 py-2 text-white text-sm placeholder-slate-600 focus:outline-none focus:border-emerald-500";

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-teal-500/15 rounded-lg flex items-center justify-center">
              <Wifi className="w-5 h-5 text-teal-400" />
            </div>
            <h2 className="text-white font-semibold text-lg">Add Sensor</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 text-red-400 text-sm">{error}</div>}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Sensor Type *</label>
            <select value={form.sensor_type} onChange={e => handleTypeChange(e.target.value as SensorType)} className={inputCls}>
              {SENSOR_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Display Name</label>
            <input type="text" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className={inputCls}
              placeholder={`e.g. ${SENSOR_TYPES.find(t => t.value === form.sensor_type)?.label} – 12"`} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Depth (inches)</label>
              <input type="number" min={0} step={1} value={form.depth_inches} onChange={e => setForm(f => ({ ...f, depth_inches: +e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Unit</label>
              <input type="text" value={form.unit} onChange={e => setForm(f => ({ ...f, unit: e.target.value }))} className={inputCls} />
            </div>
          </div>
          <div className="border-t border-slate-700 pt-4">
            <p className="text-slate-500 text-xs mb-3 flex items-center gap-1.5"><Wifi className="w-3 h-3" />ZENTRA Cloud linkage (optional)</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Device ID</label>
                <input type="text" value={form.zentra_device_id} onChange={e => setForm(f => ({ ...f, zentra_device_id: e.target.value }))} className={smInputCls} placeholder="z6-xxxx" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Sensor Port</label>
                <input type="text" value={form.zentra_sensor_id} onChange={e => setForm(f => ({ ...f, zentra_sensor_id: e.target.value }))} className={smInputCls} placeholder="port-1" />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-400 mb-1">Device Serial Number</label>
                <input type="text" value={form.zentra_device_sn} onChange={e => setForm(f => ({ ...f, zentra_device_sn: e.target.value }))} className={smInputCls} placeholder="06-00000" />
              </div>
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2.5 rounded-lg border border-slate-700 text-slate-400 hover:text-white transition-colors text-sm">Cancel</button>
            <button type="submit" disabled={loading} className="flex-1 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white font-medium transition-colors text-sm">
              {loading ? 'Adding...' : 'Add Sensor'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
