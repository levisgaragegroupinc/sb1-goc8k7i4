import React, { useEffect, useState } from 'react';
import { Wifi, RefreshCw, CheckCircle, Clock, Settings, Link, Unlink } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import type { ZentraIntegration, Sensor } from '../../lib/database.types';
import ZentraConfigModal from './ZentraConfigModal';

interface SensorWithZone extends Sensor { zoneName: string; fieldName: string; lastValue: number | null; lastValueTime: string | null }

export default function SensorsPage() {
  const { activeWorkspace, farms } = useWorkspace();
  const [zentra, setZentra] = useState<ZentraIntegration | null>(null);
  const [sensors, setSensors] = useState<SensorWithZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => { if (activeWorkspace) loadAll(); }, [activeWorkspace, farms]);

  async function loadAll() {
    setLoading(true);
    const { data: z } = await supabase.from('zentra_integrations').select('*').eq('workspace_id', activeWorkspace!.id).maybeSingle();
    setZentra(z);

    const farmIds = farms.map(f => f.id);
    if (!farmIds.length) { setSensors([]); setLoading(false); return; }
    const { data: fields } = await supabase.from('fields').select('id,name,farm_id').in('farm_id', farmIds);
    const fieldIds = (fields ?? []).map(f => f.id);
    if (!fieldIds.length) { setSensors([]); setLoading(false); return; }
    const { data: zones } = await supabase.from('zones').select('id,name,field_id').in('field_id', fieldIds);
    const zoneIds = (zones ?? []).map(z => z.id);
    if (!zoneIds.length) { setSensors([]); setLoading(false); return; }
    const { data: sensorData } = await supabase.from('sensors').select('*').in('zone_id', zoneIds).order('created_at');

    const sensorIds = (sensorData ?? []).map(s => s.id);
    const readings: Record<string, { value: number; recorded_at: string }> = {};
    if (sensorIds.length) {
      const { data: lr } = await supabase.from('sensor_readings').select('sensor_id,value,recorded_at').in('sensor_id', sensorIds).order('recorded_at', { ascending: false }).limit(sensorIds.length * 2);
      lr?.forEach(r => { if (!readings[r.sensor_id]) readings[r.sensor_id] = { value: r.value, recorded_at: r.recorded_at }; });
    }

    const zoneMap: Record<string, { name: string; fieldId: string }> = {};
    (zones ?? []).forEach(z => { zoneMap[z.id] = { name: z.name, fieldId: z.field_id }; });
    const fieldMap: Record<string, string> = {};
    (fields ?? []).forEach(f => { fieldMap[f.id] = f.name; });

    setSensors((sensorData ?? []).map(s => ({
      ...s,
      zoneName: zoneMap[s.zone_id]?.name ?? '',
      fieldName: fieldMap[zoneMap[s.zone_id]?.fieldId ?? ''] ?? '',
      lastValue: readings[s.id]?.value ?? null,
      lastValueTime: readings[s.id]?.recorded_at ?? null,
    })));
    setLoading(false);
  }

  async function simulateSync() {
    if (!zentra) return;
    setSyncing(true);
    await supabase.from('zentra_integrations').update({ last_sync_at: new Date().toISOString(), status: 'active' }).eq('id', zentra.id);
    await loadAll();
    setSyncing(false);
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6 max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Sensors & ZENTRA</h1>
            <p className="text-slate-400 mt-0.5">Manage devices and ZENTRA Cloud v5 integration</p>
          </div>
        </div>

        {/* ZENTRA card */}
        <div className={`rounded-xl p-5 border ${zentra ? 'bg-teal-500/5 border-teal-500/20' : 'bg-slate-800/50 border-slate-700'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${zentra ? 'bg-teal-500/20' : 'bg-slate-700'}`}>
                <Wifi className={`w-5 h-5 ${zentra ? 'text-teal-400' : 'text-slate-400'}`} />
              </div>
              <div>
                <div className="text-white font-semibold">ZENTRA Cloud v5</div>
                <div className="text-slate-400 text-sm flex items-center gap-1.5">
                  {zentra ? (zentra.status === 'active'
                    ? <><CheckCircle className="w-3.5 h-3.5 text-teal-400" />Connected · {zentra.device_count} devices</>
                    : <><Clock className="w-3.5 h-3.5 text-yellow-400" />Pending sync</>
                  ) : 'Not configured'}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              {zentra && <button onClick={simulateSync} disabled={syncing} className="flex items-center gap-2 px-3 py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-lg text-sm transition-colors"><RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />Sync</button>}
              <button onClick={() => setShowModal(true)} className="flex items-center gap-2 px-3 py-2 bg-teal-500 hover:bg-teal-400 text-white rounded-lg text-sm font-medium transition-colors">
                <Settings className="w-4 h-4" />{zentra ? 'Configure' : 'Connect ZENTRA'}
              </button>
            </div>
          </div>
          {zentra && (
            <div className="mt-4 grid grid-cols-3 gap-4 pt-4 border-t border-teal-500/10 text-sm">
              <div><div className="text-slate-400 text-xs mb-0.5">Last Sync</div><div className="text-white">{zentra.last_sync_at ? new Date(zentra.last_sync_at).toLocaleString() : 'Never'}</div></div>
              <div><div className="text-slate-400 text-xs mb-0.5">Interval</div><div className="text-white">{zentra.sync_interval_minutes} min</div></div>
              <div><div className="text-slate-400 text-xs mb-0.5">Status</div><div className={`capitalize ${zentra.status === 'active' ? 'text-teal-400' : 'text-yellow-400'}`}>{zentra.status}</div></div>
            </div>
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4">
            <div className="text-2xl font-bold text-white">{sensors.length}</div>
            <div className="text-slate-400 text-sm">Total Sensors</div>
          </div>
          <div className="bg-teal-500/5 border border-teal-500/20 rounded-xl p-4">
            <div className="text-2xl font-bold text-teal-400">{sensors.filter(s => s.zentra_device_id || s.zentra_device_sn).length}</div>
            <div className="text-slate-400 text-sm">ZENTRA Linked</div>
          </div>
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4">
            <div className="text-2xl font-bold text-slate-300">{sensors.filter(s => !s.zentra_device_id && !s.zentra_device_sn).length}</div>
            <div className="text-slate-400 text-sm">Manual Entry</div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16"><div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>
        ) : sensors.length === 0 ? (
          <div className="text-center py-16 bg-slate-800/30 rounded-xl border border-slate-700">
            <Wifi className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-white font-medium mb-1">No sensors yet</p>
            <p className="text-slate-400 text-sm">Add sensors from each zone's detail page</p>
          </div>
        ) : (
          <div className="bg-slate-800/50 border border-slate-700 rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-700 bg-slate-800/30 grid grid-cols-12 text-xs font-medium text-slate-500 uppercase tracking-wider">
              <span className="col-span-3">Sensor</span><span className="col-span-2">Zone / Field</span>
              <span className="col-span-2">Type</span><span className="col-span-2">Depth</span>
              <span className="col-span-2">Latest Reading</span><span className="col-span-1">ZENTRA</span>
            </div>
            {sensors.map(sensor => (
              <div key={sensor.id} className="px-5 py-3 border-b border-slate-700/50 last:border-0 hover:bg-slate-700/20 transition-colors grid grid-cols-12 items-center gap-2">
                <div className="col-span-3">
                  <div className="text-slate-200 text-sm font-medium">{sensor.name || sensor.sensor_type.replace(/_/g, ' ')}</div>
                  {sensor.zentra_device_sn && <div className="text-slate-500 text-xs">SN: {sensor.zentra_device_sn}</div>}
                </div>
                <div className="col-span-2"><div className="text-slate-300 text-sm">{sensor.zoneName}</div><div className="text-slate-500 text-xs">{sensor.fieldName}</div></div>
                <div className="col-span-2"><span className="text-xs px-2 py-0.5 bg-slate-700 text-slate-300 rounded">{sensor.sensor_type.replace(/_/g, ' ')}</span></div>
                <div className="col-span-2 text-slate-400 text-sm">{sensor.depth_inches > 0 ? `${sensor.depth_inches}"` : 'Surface'}</div>
                <div className="col-span-2">
                  {sensor.lastValue !== null ? (
                    <div><div className="text-white text-sm">{sensor.lastValue.toFixed(3)} {sensor.unit}</div><div className="text-slate-600 text-xs">{sensor.lastValueTime ? new Date(sensor.lastValueTime).toLocaleDateString() : ''}</div></div>
                  ) : <span className="text-slate-600 text-sm">No data</span>}
                </div>
                <div className="col-span-1">
                  {sensor.zentra_device_id || sensor.zentra_device_sn ? <Link className="w-4 h-4 text-teal-400" /> : <Unlink className="w-4 h-4 text-slate-600" />}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {showModal && <ZentraConfigModal integration={zentra} workspaceId={activeWorkspace!.id} onClose={() => setShowModal(false)} onSaved={loadAll} />}
    </div>
  );
}
