import React, { useEffect, useState } from 'react';
import { ArrowLeft, Droplets, Zap, Activity, CloudRain, BarChart3, Plus, RefreshCw } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { Zone, Sensor, SensorReading, WaterBalanceSnapshot, IrrigationRecommendation, IrrigationEvent } from '../../lib/database.types';
import { computeRecommendation, computeWaterBalance } from '../../lib/recommendationEngine';
import AddSensorModal from '../sensors/AddSensorModal';
import LogIrrigationModal from './LogIrrigationModal';

const URGENCY = {
  immediate: { label: 'Irrigate Now', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/30' },
  today: { label: 'Today', color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/30' },
  tomorrow: { label: 'Tomorrow', color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/30' },
  within_3_days: { label: 'Within 3 Days', color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/30' },
  monitor: { label: 'Monitor', color: 'text-slate-400', bg: 'bg-slate-500/10 border-slate-500/30' },
  skip: { label: 'Optimal / Skip', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/30' },
};

export default function ZoneDetailPage({ zoneId, onBack }: { zoneId: string; onBack: () => void }) {
  const [zone, setZone] = useState<Zone | null>(null);
  const [sensors, setSensors] = useState<Sensor[]>([]);
  const [readings, setReadings] = useState<SensorReading[]>([]);
  const [latestBalance, setLatestBalance] = useState<WaterBalanceSnapshot | null>(null);
  const [balHistory, setBalHistory] = useState<WaterBalanceSnapshot[]>([]);
  const [latestRec, setLatestRec] = useState<IrrigationRecommendation | null>(null);
  const [events, setEvents] = useState<IrrigationEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [computing, setComputing] = useState(false);
  const [showSensorModal, setShowSensorModal] = useState(false);
  const [showLogModal, setShowLogModal] = useState(false);

  useEffect(() => { loadAll(); }, [zoneId]);

  async function loadAll() {
    setLoading(true);
    const [{ data: z }, { data: s }, { data: r }, { data: bal }, { data: recs }, { data: evts }] = await Promise.all([
      supabase.from('zones').select('*').eq('id', zoneId).maybeSingle(),
      supabase.from('sensors').select('*').eq('zone_id', zoneId).eq('active', true),
      supabase.from('sensor_readings').select('*').eq('zone_id', zoneId).order('recorded_at', { ascending: false }).limit(50),
      supabase.from('water_balance_snapshots').select('*').eq('zone_id', zoneId).order('snapshot_date', { ascending: false }).limit(14),
      supabase.from('irrigation_recommendations').select('*').eq('zone_id', zoneId).order('generated_at', { ascending: false }).limit(1),
      supabase.from('irrigation_events').select('*').eq('zone_id', zoneId).order('started_at', { ascending: false }).limit(10),
    ]);
    setZone(z);
    setSensors(s ?? []);
    setReadings(r ?? []);
    setLatestBalance(bal?.[0] ?? null);
    setBalHistory(bal ?? []);
    setLatestRec(recs?.[0] ?? null);
    setEvents(evts ?? []);
    setLoading(false);
  }

  async function runRecommendation() {
    if (!zone) return;
    setComputing(true);
    const latestByType: Record<string, number> = {};
    readings.forEach(r => {
      const sensor = sensors.find(s => s.id === r.sensor_id);
      if (sensor && !latestByType[sensor.sensor_type]) latestByType[sensor.sensor_type] = r.value;
    });
    const et = Math.min(latestByType['et_actual'] ?? latestByType['et_reference'] ?? 0.15, 0.5);
    const rainfall = Math.min(latestByType['rainfall'] ?? 0, 2);
    const today = new Date().toISOString().split('T')[0];
    const newBal = computeWaterBalance(zone, latestBalance, { rainfall, irrigation: 0, et, soilMoisture: latestByType['soil_moisture'], soilEC: latestByType['soil_ec'] }, today);
    await supabase.from('water_balance_snapshots').upsert({ ...newBal, zone_id: zoneId, snapshot_date: today });
    const rec = computeRecommendation({ zone, latestBalance: { ...newBal, id: '', created_at: '' }, recentReadings: readings.map(r => ({ type: sensors.find(s => s.id === r.sensor_id)?.sensor_type ?? 'unknown', value: r.value, recorded_at: r.recorded_at })), etForecast: et });
    await supabase.from('irrigation_recommendations').insert(rec);
    await loadAll();
    setComputing(false);
  }

  if (loading) return <div className="flex-1 flex items-center justify-center"><div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>;
  if (!zone) return <div className="flex-1 flex items-center justify-center"><p className="text-slate-400">Zone not found. <button onClick={onBack} className="text-emerald-400 underline">Go back</button></p></div>;

  const cfg = URGENCY[latestRec?.urgency ?? 'monitor'];
  const paw = (zone.field_capacity - zone.wilting_point) * zone.rooting_depth_inches;
  const currentStorage = latestBalance?.soil_water_storage ?? zone.field_capacity * zone.rooting_depth_inches * 0.75;
  const storePct = Math.min(100, Math.max(0, ((currentStorage - zone.wilting_point * zone.rooting_depth_inches) / paw) * 100));

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6 max-w-7xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <button onClick={onBack} className="flex items-center gap-2 text-slate-400 hover:text-white text-sm mb-3 transition-colors">
              <ArrowLeft className="w-4 h-4" />Back to Dashboard
            </button>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-white">{zone.name}</h1>
              <span className={`px-3 py-1 rounded-lg text-sm font-medium border ${cfg.bg} ${cfg.color}`}>{cfg.label}</span>
              <span className="text-slate-500 text-sm capitalize">{zone.priority_level} priority</span>
            </div>
            <p className="text-slate-400 text-sm mt-1">{zone.soil_type} · {zone.crop_stage} · {zone.rooting_depth_inches}" root depth{zone.area_acres > 0 ? ` · ${zone.area_acres} ac` : ''}{zone.valve_id ? ` · Valve: ${zone.valve_id}` : ''}</p>
          </div>
          <div className="flex gap-2 flex-shrink-0">
            <button onClick={() => setShowLogModal(true)} className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded-lg text-sm transition-colors">
              <Plus className="w-4 h-4" />Log Irrigation
            </button>
            <button onClick={runRecommendation} disabled={computing}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-white rounded-lg text-sm font-medium transition-colors">
              {computing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
              {computing ? 'Computing...' : 'Run Recommendation'}
            </button>
          </div>
        </div>

        {/* Top row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Recommendation */}
          <div className={`rounded-xl p-5 border ${latestRec?.irrigate ? 'bg-red-500/5 border-red-500/20' : 'bg-slate-800/50 border-slate-700'}`}>
            <div className="flex items-center gap-2 mb-4">
              <Zap className={`w-5 h-5 ${latestRec?.irrigate ? 'text-red-400' : 'text-slate-400'}`} />
              <h3 className="text-white font-semibold">Recommendation</h3>
            </div>
            {latestRec ? (
              <div className="space-y-3">
                <div className={`text-xl font-bold ${cfg.color}`}>{cfg.label}</div>
                {latestRec.irrigate && (
                  <div className="space-y-1.5 text-sm">
                    <div className="flex justify-between"><span className="text-slate-400">Apply</span><span className="text-white font-medium">{latestRec.recommended_volume_inches.toFixed(2)}"</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Duration</span><span className="text-white">{Math.round(latestRec.recommended_duration_minutes)} min</span></div>
                  </div>
                )}
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between"><span className="text-slate-400">Deficit</span><span className="text-white">{latestRec.moisture_deficit_inches.toFixed(2)}"</span></div>
                  <div className="flex justify-between"><span className="text-slate-400">CWSI</span>
                    <span className={latestRec.cwsi > 0.6 ? 'text-red-400 font-medium' : latestRec.cwsi > 0.3 ? 'text-yellow-400' : 'text-emerald-400'}>
                      {(latestRec.cwsi * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="flex justify-between"><span className="text-slate-400">Confidence</span><span className="text-white">{Math.round(latestRec.confidence_score * 100)}%</span></div>
                </div>
                {latestRec.reasoning && <p className="text-slate-500 text-xs border-t border-slate-700 pt-3 leading-relaxed">{latestRec.reasoning}</p>}
                {!latestRec.acknowledged && (
                  <button onClick={async () => { await supabase.from('irrigation_recommendations').update({ acknowledged: true, acknowledged_at: new Date().toISOString() }).eq('id', latestRec.id); loadAll(); }}
                    className="w-full py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 text-sm transition-colors">
                    Acknowledge
                  </button>
                )}
                <p className="text-slate-600 text-xs">{new Date(latestRec.generated_at).toLocaleString()}</p>
              </div>
            ) : (
              <div className="text-center py-4">
                <p className="text-slate-500 text-sm mb-3">No recommendation yet</p>
                <button onClick={runRecommendation} disabled={computing} className="px-4 py-2 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 rounded-lg text-sm">Generate Now</button>
              </div>
            )}
          </div>

          {/* Soil Water Status */}
          <div className="lg:col-span-2 rounded-xl bg-slate-800/50 border border-slate-700 p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Droplets className="w-5 h-5 text-blue-400" />
                <h3 className="text-white font-semibold">Soil Water Status</h3>
              </div>
              {latestBalance && <span className="text-slate-500 text-xs">{latestBalance.snapshot_date}</span>}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-5">
              {[
                { label: 'Storage', value: `${currentStorage.toFixed(2)}"`, sub: 'current', color: 'text-blue-400' },
                { label: 'Plant-Available', value: `${(latestBalance?.plant_available_water ?? 0).toFixed(2)}"`, sub: 'water', color: 'text-emerald-400' },
                { label: 'Deficit', value: `${(latestBalance?.deficit_inches ?? 0).toFixed(2)}"`, sub: 'to field cap', color: 'text-orange-400' },
                { label: 'Status', value: latestBalance?.soil_moisture_status === 'too_dry' ? 'Too Dry' : latestBalance?.soil_moisture_status === 'too_wet' ? 'Too Wet' : 'Optimal', sub: 'moisture', color: latestBalance?.soil_moisture_status === 'too_dry' ? 'text-red-400' : latestBalance?.soil_moisture_status === 'too_wet' ? 'text-blue-400' : 'text-emerald-400' },
              ].map(m => (
                <div key={m.label}>
                  <div className={`text-xl font-bold ${m.color}`}>{m.value}</div>
                  <div className="text-white text-xs font-medium">{m.label}</div>
                  <div className="text-slate-500 text-xs">{m.sub}</div>
                </div>
              ))}
            </div>
            {/* PAW gauge */}
            <div>
              <div className="flex justify-between text-xs text-slate-500 mb-1.5">
                <span>Wilting Point</span>
                <span className="text-slate-300 font-medium">{storePct.toFixed(0)}% PAW</span>
                <span>Field Capacity</span>
              </div>
              <div className="h-3.5 bg-slate-700 rounded-full overflow-hidden">
                <div className={`h-full rounded-full transition-all duration-500 ${storePct < 25 ? 'bg-red-500' : storePct < 50 ? 'bg-orange-500' : storePct > 90 ? 'bg-blue-500' : 'bg-emerald-500'}`}
                  style={{ width: `${storePct}%` }} />
              </div>
            </div>
            {/* 7-day history bars */}
            {balHistory.length > 1 && (
              <div className="mt-4">
                <div className="text-xs text-slate-500 mb-2">Daily PAW (last {Math.min(balHistory.length, 7)} days)</div>
                <div className="flex items-end gap-1 h-12">
                  {[...balHistory].slice(0, 7).reverse().map((b, i) => {
                    const frac = paw > 0 ? Math.min(1, b.plant_available_water / paw) : 0.5;
                    return (
                      <div key={i} className="flex-1 flex flex-col items-center gap-0.5">
                        <div className={`w-full rounded-sm ${frac < 0.25 ? 'bg-red-500/60' : frac > 0.9 ? 'bg-blue-500/60' : 'bg-emerald-500/60'}`}
                          style={{ height: `${Math.max(8, frac * 100)}%` }} />
                        <span className="text-slate-600 text-xs">{b.snapshot_date.slice(5)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sensors + Events */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl bg-slate-800/50 border border-slate-700 p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2"><Activity className="w-5 h-5 text-teal-400" /><h3 className="text-white font-semibold">Sensors</h3></div>
              <button onClick={() => setShowSensorModal(true)} className="flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300"><Plus className="w-3.5 h-3.5" />Add</button>
            </div>
            {sensors.length === 0 ? (
              <p className="text-slate-500 text-sm text-center py-4">No sensors linked to this zone</p>
            ) : sensors.map(sensor => {
              const last = readings.find(r => r.sensor_id === sensor.id);
              return (
                <div key={sensor.id} className="flex items-center gap-3 py-2.5 border-b border-slate-700/50 last:border-0">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="text-slate-200 text-sm font-medium">{sensor.name || sensor.sensor_type.replace(/_/g, ' ')}</div>
                    <div className="text-slate-500 text-xs">{sensor.depth_inches > 0 ? `${sensor.depth_inches}"` : 'surface'}{sensor.zentra_device_sn ? ` · SN: ${sensor.zentra_device_sn}` : ''}</div>
                  </div>
                  {last ? (
                    <div className="text-right"><div className="text-white text-sm font-medium">{last.value.toFixed(3)} {sensor.unit}</div><div className="text-slate-500 text-xs">{new Date(last.recorded_at).toLocaleDateString()}</div></div>
                  ) : <span className="text-slate-600 text-xs">No data</span>}
                </div>
              );
            })}
          </div>

          <div className="rounded-xl bg-slate-800/50 border border-slate-700 p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2"><CloudRain className="w-5 h-5 text-blue-400" /><h3 className="text-white font-semibold">Irrigation Events</h3></div>
              <button onClick={() => setShowLogModal(true)} className="flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300"><Plus className="w-3.5 h-3.5" />Log</button>
            </div>
            {events.length === 0 ? (
              <p className="text-slate-500 text-sm text-center py-4">No events logged</p>
            ) : events.slice(0, 6).map(evt => (
              <div key={evt.id} className="flex items-center gap-3 py-2.5 border-b border-slate-700/50 last:border-0">
                <div className="w-2 h-2 rounded-full bg-blue-400 flex-shrink-0" />
                <div className="flex-1">
                  <div className="text-slate-200 text-sm">{new Date(evt.started_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>
                  <div className="text-slate-500 text-xs capitalize">{evt.trigger_type}</div>
                </div>
                <div className="text-right">
                  {evt.volume_inches > 0 && <div className="text-blue-300 text-sm">{evt.volume_inches.toFixed(2)}"</div>}
                  {evt.duration_minutes > 0 && <div className="text-slate-500 text-xs">{Math.round(evt.duration_minutes)} min</div>}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Water balance inputs */}
        {latestBalance && (
          <div className="rounded-xl bg-slate-800/50 border border-slate-700 p-5">
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 className="w-5 h-5 text-emerald-400" />
              <h3 className="text-white font-semibold">Water Balance Inputs</h3>
              <span className="text-slate-500 text-sm ml-1">— {latestBalance.snapshot_date}</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-4">
              {[
                { label: 'Rainfall', value: `${latestBalance.rainfall_inches.toFixed(3)}"`, color: 'text-blue-300' },
                { label: 'Irrigation', value: `${latestBalance.irrigation_inches.toFixed(3)}"`, color: 'text-teal-300' },
                { label: 'ET', value: `${latestBalance.et_inches.toFixed(3)}"`, color: 'text-orange-300' },
                { label: 'Deep Drain', value: `${latestBalance.deep_drainage_inches.toFixed(3)}"`, color: 'text-slate-400' },
                { label: 'CWSI', value: `${(latestBalance.cwsi * 100).toFixed(0)}%`, color: latestBalance.cwsi > 0.6 ? 'text-red-400' : 'text-emerald-400' },
                ...(latestBalance.soil_ec_avg !== null ? [{ label: 'Soil EC', value: `${latestBalance.soil_ec_avg?.toFixed(2)} dS/m`, color: 'text-yellow-300' }] : []),
              ].map(m => (
                <div key={m.label}>
                  <div className={`text-lg font-bold ${m.color}`}>{m.value}</div>
                  <div className="text-slate-400 text-xs">{m.label}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {showSensorModal && <AddSensorModal zoneId={zoneId} onClose={() => setShowSensorModal(false)} onSaved={loadAll} />}
      {showLogModal && <LogIrrigationModal zone={zone} onClose={() => setShowLogModal(false)} onSaved={loadAll} />}
    </div>
  );
}
