import React, { useEffect, useState } from 'react';
import { Zap, RefreshCw, CheckCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import type { Zone, IrrigationRecommendation } from '../../lib/database.types';
import { computeRecommendation, computeWaterBalance } from '../../lib/recommendationEngine';

interface ZoneRec { zone: Zone; zoneName: string; fieldName: string; farmName: string; recommendation: IrrigationRecommendation | null; running: boolean }

const URGENCY = {
  immediate: { label: 'Irrigate Now', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/30', dot: 'bg-red-500', order: 0 },
  today: { label: 'Today', color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/30', dot: 'bg-orange-500', order: 1 },
  tomorrow: { label: 'Tomorrow', color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/30', dot: 'bg-yellow-500', order: 2 },
  within_3_days: { label: 'Within 3 Days', color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/30', dot: 'bg-blue-500', order: 3 },
  monitor: { label: 'Monitor', color: 'text-slate-400', bg: 'bg-slate-500/10 border-slate-500/30', dot: 'bg-slate-500', order: 4 },
  skip: { label: 'Optimal', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/30', dot: 'bg-emerald-500', order: 5 },
};

export default function RecommendationsPage({ onNavigate }: { onNavigate: (page: string, params?: Record<string, string>) => void }) {
  const { activeWorkspace, farms } = useWorkspace();
  const [zoneRecs, setZoneRecs] = useState<ZoneRec[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningAll, setRunningAll] = useState(false);
  const [filter, setFilter] = useState<'all' | 'action' | 'optimal'>('all');

  useEffect(() => { if (activeWorkspace) loadZones(); }, [activeWorkspace, farms]);

  async function loadZones() {
    setLoading(true);
    const farmIds = farms.map(f => f.id);
    if (!farmIds.length) { setZoneRecs([]); setLoading(false); return; }
    const { data: fields } = await supabase.from('fields').select('id,name,farm_id').in('farm_id', farmIds);
    const fieldIds = (fields ?? []).map(f => f.id);
    if (!fieldIds.length) { setZoneRecs([]); setLoading(false); return; }
    const { data: zoneData } = await supabase.from('zones').select('*').in('field_id', fieldIds).eq('active', true);
    if (!zoneData?.length) { setZoneRecs([]); setLoading(false); return; }

    const zoneIds = zoneData.map(z => z.id);
    const { data: recs } = await supabase.from('irrigation_recommendations').select('*').in('zone_id', zoneIds).order('generated_at', { ascending: false });
    const latestRec: Record<string, IrrigationRecommendation> = {};
    recs?.forEach(r => { if (!latestRec[r.zone_id]) latestRec[r.zone_id] = r; });

    const farmMap: Record<string, string> = {};
    farms.forEach(f => { farmMap[f.id] = f.name; });
    const fieldMap: Record<string, { name: string; farmId: string }> = {};
    (fields ?? []).forEach(f => { fieldMap[f.id] = { name: f.name, farmId: f.farm_id }; });

    setZoneRecs(zoneData.map(z => ({
      zone: z, zoneName: z.name,
      fieldName: fieldMap[z.field_id]?.name ?? '',
      farmName: farmMap[fieldMap[z.field_id]?.farmId ?? ''] ?? '',
      recommendation: latestRec[z.id] ?? null,
      running: false,
    })));
    setLoading(false);
  }

  async function runForZone(zoneId: string) {
    setZoneRecs(prev => prev.map(z => z.zone.id === zoneId ? { ...z, running: true } : z));
    const zr = zoneRecs.find(z => z.zone.id === zoneId);
    if (!zr) return;

    const { data: latestBalance } = await supabase.from('water_balance_snapshots').select('*').eq('zone_id', zoneId).order('snapshot_date', { ascending: false }).limit(1).maybeSingle();
    const { data: sensors } = await supabase.from('sensors').select('*').eq('zone_id', zoneId).eq('active', true);
    const { data: readings } = await supabase.from('sensor_readings').select('*').eq('zone_id', zoneId).order('recorded_at', { ascending: false }).limit(20);

    const latestByType: Record<string, number> = {};
    (readings ?? []).forEach(r => {
      const s = (sensors ?? []).find(s => s.id === r.sensor_id);
      if (s && !latestByType[s.sensor_type]) latestByType[s.sensor_type] = r.value;
    });

    const et = Math.min(latestByType['et_actual'] ?? latestByType['et_reference'] ?? 0.15, 0.5);
    const rainfall = Math.min(latestByType['rainfall'] ?? 0, 2);
    const today = new Date().toISOString().split('T')[0];
    const newBal = computeWaterBalance(zr.zone, latestBalance, { rainfall, irrigation: 0, et, soilMoisture: latestByType['soil_moisture'] }, today);
    await supabase.from('water_balance_snapshots').upsert({ ...newBal, zone_id: zoneId, snapshot_date: today });

    const rec = computeRecommendation({
      zone: zr.zone,
      latestBalance: { ...newBal, id: '', created_at: '' },
      recentReadings: (readings ?? []).map(r => ({ type: (sensors ?? []).find(s => s.id === r.sensor_id)?.sensor_type ?? 'unknown', value: r.value, recorded_at: r.recorded_at })),
      etForecast: et,
    });
    await supabase.from('irrigation_recommendations').insert(rec);
    await loadZones();
  }

  async function runAll() {
    setRunningAll(true);
    for (const zr of zoneRecs) await runForZone(zr.zone.id);
    setRunningAll(false);
  }

  const filtered = [...zoneRecs]
    .filter(z => {
      if (filter === 'action') return z.recommendation?.irrigate;
      if (filter === 'optimal') return !z.recommendation?.irrigate;
      return true;
    })
    .sort((a, b) => (URGENCY[a.recommendation?.urgency ?? 'monitor']?.order ?? 4) - (URGENCY[b.recommendation?.urgency ?? 'monitor']?.order ?? 4));

  const actionCount = zoneRecs.filter(z => z.recommendation?.irrigate).length;

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6 max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Recommendations</h1>
            <p className="text-slate-400 mt-0.5">Zone-level irrigation decisions</p>
          </div>
          <div className="flex gap-2">
            {actionCount > 0 && (
              <button onClick={async () => {
                const ids = zoneRecs.filter(z => z.recommendation && !z.recommendation.acknowledged && z.recommendation.irrigate).map(z => z.recommendation!.id);
                if (ids.length) { await supabase.from('irrigation_recommendations').update({ acknowledged: true, acknowledged_at: new Date().toISOString() }).in('id', ids); loadZones(); }
              }} className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded-lg text-sm transition-colors">
                <CheckCircle className="w-4 h-4" />Acknowledge All
              </button>
            )}
            <button onClick={runAll} disabled={runningAll || !zoneRecs.length}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-white rounded-lg text-sm font-medium transition-colors">
              {runningAll ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
              {runningAll ? 'Computing...' : 'Run All Zones'}
            </button>
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-1 bg-slate-800/50 border border-slate-700 rounded-lg p-1 w-fit">
          {(['all', 'action', 'optimal'] as const).map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-4 py-1.5 rounded text-sm font-medium transition-colors ${filter === f ? 'bg-emerald-500 text-white' : 'text-slate-400 hover:text-white'}`}>
              {f === 'action' ? `Action Needed (${actionCount})` : f === 'all' ? 'All' : 'Optimal'}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20"><div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 bg-slate-800/30 rounded-xl border border-slate-700">
            <Zap className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-white font-medium mb-2">No zones to show</p>
            <p className="text-slate-400 text-sm">Add zones then run recommendations to see results</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(zr => {
              const cfg = URGENCY[zr.recommendation?.urgency ?? 'monitor'];
              return (
                <div key={zr.zone.id} onClick={() => onNavigate('zone', { zoneId: zr.zone.id })}
                  className="rounded-xl border border-slate-700 bg-slate-800/50 hover:border-slate-500 p-5 cursor-pointer transition-all">
                  <div className="flex items-start gap-4">
                    <div className={`w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0 ${cfg.dot} ${zr.recommendation?.urgency === 'immediate' ? 'animate-pulse' : ''}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="text-white font-semibold">{zr.zoneName}</span>
                        <span className="text-slate-500 text-sm">{zr.fieldName} · {zr.farmName}</span>
                      </div>
                      <div className="flex items-center flex-wrap gap-3">
                        <span className={`px-2.5 py-0.5 rounded-lg text-xs font-medium border ${cfg.bg} ${cfg.color}`}>{cfg.label}</span>
                        {zr.recommendation ? (
                          <>
                            {zr.recommendation.irrigate && <span className="text-sm text-slate-400">Apply <strong className="text-white">{zr.recommendation.recommended_volume_inches.toFixed(2)}"</strong> <span className="text-slate-500">({Math.round(zr.recommendation.recommended_duration_minutes)} min)</span></span>}
                            <span className="text-slate-500 text-sm">Deficit: <span className="text-slate-300">{zr.recommendation.moisture_deficit_inches.toFixed(2)}"</span></span>
                            <span className="text-slate-500 text-sm">CWSI: <span className={zr.recommendation.cwsi > 0.5 ? 'text-red-300' : 'text-emerald-300'}>{(zr.recommendation.cwsi * 100).toFixed(0)}%</span></span>
                            <span className="text-slate-500 text-sm">Confidence: <span className="text-slate-300">{Math.round(zr.recommendation.confidence_score * 100)}%</span></span>
                          </>
                        ) : <span className="text-slate-500 text-sm">No recommendation — click Refresh</span>}
                      </div>
                      {zr.recommendation?.reasoning && <p className="text-slate-500 text-sm mt-2 line-clamp-1">{zr.recommendation.reasoning}</p>}
                    </div>
                    <div className="flex flex-col items-end gap-2 flex-shrink-0">
                      <button onClick={e => { e.stopPropagation(); runForZone(zr.zone.id); }} disabled={zr.running}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-lg text-xs transition-colors">
                        <RefreshCw className={`w-3 h-3 ${zr.running ? 'animate-spin' : ''}`} />Refresh
                      </button>
                      {zr.recommendation && !zr.recommendation.acknowledged && zr.recommendation.irrigate && (
                        <button onClick={async e => { e.stopPropagation(); await supabase.from('irrigation_recommendations').update({ acknowledged: true, acknowledged_at: new Date().toISOString() }).eq('id', zr.recommendation!.id); loadZones(); }}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 rounded-lg text-xs border border-emerald-500/30 transition-colors">
                          <CheckCircle className="w-3 h-3" />Acknowledge
                        </button>
                      )}
                      {zr.recommendation && <span className="text-slate-600 text-xs">{new Date(zr.recommendation.generated_at).toLocaleTimeString()}</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
