import React, { useEffect, useState } from 'react';
import {
  Droplets, AlertTriangle, CheckCircle, Clock, Plus,
  ArrowRight, Zap, Activity, Layers,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import type { Zone, IrrigationRecommendation, Farm, Field } from '../../lib/database.types';

interface ZoneWithContext extends Zone {
  fieldName: string;
  farmName: string;
  latestRec: IrrigationRecommendation | null;
}

const URGENCY = {
  immediate: { label: 'Irrigate Now', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/30', dot: 'bg-red-500', order: 0 },
  today: { label: 'Irrigate Today', color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/30', dot: 'bg-orange-500', order: 1 },
  tomorrow: { label: 'Tomorrow', color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/30', dot: 'bg-yellow-500', order: 2 },
  within_3_days: { label: 'Within 3 Days', color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/30', dot: 'bg-blue-500', order: 3 },
  monitor: { label: 'Monitor', color: 'text-slate-400', bg: 'bg-slate-500/10 border-slate-500/30', dot: 'bg-slate-500', order: 4 },
  skip: { label: 'Optimal', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/30', dot: 'bg-emerald-500', order: 5 },
};

export default function Dashboard({ onNavigate }: { onNavigate: (page: string, params?: Record<string, string>) => void }) {
  const { activeWorkspace, farms } = useWorkspace();
  const [zones, setZones] = useState<ZoneWithContext[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (activeWorkspace) loadZones();
    else setLoading(false);
  }, [activeWorkspace, farms]);

  async function loadZones() {
    setLoading(true);
    const farmIds = farms.map(f => f.id);
    if (!farmIds.length) { setZones([]); setLoading(false); return; }

    const { data: fields } = await supabase.from('fields').select('id,name,farm_id').in('farm_id', farmIds);
    const fieldIds = (fields ?? []).map(f => f.id);
    if (!fieldIds.length) { setZones([]); setLoading(false); return; }

    const { data: zoneData } = await supabase.from('zones').select('*').in('field_id', fieldIds).eq('active', true);
    if (!zoneData?.length) { setZones([]); setLoading(false); return; }

    const zoneIds = zoneData.map(z => z.id);
    const { data: recs } = await supabase
      .from('irrigation_recommendations')
      .select('*').in('zone_id', zoneIds)
      .eq('acknowledged', false)
      .order('generated_at', { ascending: false });

    const latestRec: Record<string, IrrigationRecommendation> = {};
    recs?.forEach(r => { if (!latestRec[r.zone_id]) latestRec[r.zone_id] = r; });

    const farmMap: Record<string, string> = {};
    farms.forEach(f => { farmMap[f.id] = f.name; });
    const fieldMap: Record<string, Field> = {};
    (fields as Field[])?.forEach(f => { fieldMap[f.id] = f; });

    setZones(zoneData.map(z => ({
      ...z,
      fieldName: fieldMap[z.field_id]?.name ?? '',
      farmName: farmMap[fieldMap[z.field_id]?.farm_id ?? ''] ?? '',
      latestRec: latestRec[z.id] ?? null,
    })));
    setLoading(false);
  }

  if (!activeWorkspace) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-center">
          <div className="w-16 h-16 bg-emerald-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Droplets className="w-8 h-8 text-emerald-400" />
          </div>
          <h2 className="text-xl font-bold text-white mb-2">No Workspace Selected</h2>
          <p className="text-slate-400 mb-6 max-w-sm">Create a workspace to start managing your irrigation zones.</p>
          <button onClick={() => onNavigate('new-workspace')}
            className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-white rounded-lg font-medium transition-colors">
            Create Workspace
          </button>
        </div>
      </div>
    );
  }

  const sorted = [...zones].sort((a, b) => {
    const ao = URGENCY[a.latestRec?.urgency ?? 'monitor']?.order ?? 4;
    const bo = URGENCY[b.latestRec?.urgency ?? 'monitor']?.order ?? 4;
    return ao - bo;
  });

  const actionZones = sorted.filter(z => z.latestRec?.irrigate);
  const otherZones = sorted.filter(z => !z.latestRec?.irrigate);

  const stats = {
    total: zones.length,
    irrigateNow: zones.filter(z => z.latestRec?.urgency === 'immediate' || z.latestRec?.urgency === 'today').length,
    monitor: zones.filter(z => z.latestRec?.urgency === 'monitor' || z.latestRec?.urgency === 'within_3_days').length,
    optimal: zones.filter(z => !z.latestRec || z.latestRec.urgency === 'skip').length,
  };

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6 max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">{activeWorkspace.name}</h1>
            <p className="text-slate-400 mt-0.5 text-sm">
              {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => onNavigate('zones')}
              className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded-lg text-sm transition-colors">
              <Layers className="w-4 h-4" />Manage Zones
            </button>
            <button onClick={() => onNavigate('recommendations')}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-white rounded-lg text-sm font-medium transition-colors">
              <Zap className="w-4 h-4" />Recommendations
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Total Zones', value: stats.total, icon: Activity, color: 'text-slate-300', bg: 'bg-slate-800/60 border-slate-700' },
            { label: 'Needs Water', value: stats.irrigateNow, icon: AlertTriangle, color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/20' },
            { label: 'Monitoring', value: stats.monitor, icon: Clock, color: 'text-yellow-400', bg: 'bg-yellow-500/10 border-yellow-500/20' },
            { label: 'Optimal', value: stats.optimal, icon: CheckCircle, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' },
          ].map(s => {
            const Icon = s.icon;
            return (
              <div key={s.label} className={`rounded-xl p-4 border ${s.bg}`}>
                <Icon className={`w-5 h-5 ${s.color} mb-3`} />
                <div className="text-2xl font-bold text-white">{s.value}</div>
                <div className="text-slate-400 text-sm">{s.label}</div>
              </div>
            );
          })}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : zones.length === 0 ? (
          <div className="text-center py-20 bg-slate-800/30 border border-slate-700 rounded-xl">
            <Droplets className="w-14 h-14 text-slate-700 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-white mb-2">No zones configured</h3>
            <p className="text-slate-400 mb-6 max-w-sm mx-auto">Add farms, fields, and irrigation zones to get started.</p>
            <button onClick={() => onNavigate('zones')}
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-white rounded-lg font-medium transition-colors text-sm mx-auto">
              <Plus className="w-4 h-4" />Add First Zone
            </button>
          </div>
        ) : (
          <>
            {actionZones.length > 0 && (
              <section>
                <h2 className="text-base font-semibold text-white mb-3 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400" />Action Required
                </h2>
                <div className="space-y-2">
                  {actionZones.map(zone => <ZoneRow key={zone.id} zone={zone} onNavigate={onNavigate} />)}
                </div>
              </section>
            )}
            {otherZones.length > 0 && (
              <section>
                <h2 className="text-base font-semibold text-white mb-3">All Other Zones</h2>
                <div className="space-y-2">
                  {otherZones.map(zone => <ZoneRow key={zone.id} zone={zone} onNavigate={onNavigate} />)}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function ZoneRow({ zone, onNavigate }: { zone: ZoneWithContext; onNavigate: (page: string, params?: Record<string, string>) => void }) {
  const rec = zone.latestRec;
  const cfg = URGENCY[rec?.urgency ?? 'monitor'] ?? URGENCY.monitor;
  return (
    <div onClick={() => onNavigate('zone', { zoneId: zone.id })}
      className="flex items-center gap-4 px-4 py-3.5 bg-slate-800/50 border border-slate-700/60 rounded-xl hover:border-slate-500 hover:bg-slate-800 transition-all cursor-pointer group">
      <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${cfg.dot} ${rec?.urgency === 'immediate' ? 'animate-pulse' : ''}`} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-white font-medium text-sm">{zone.name}</span>
          <span className="text-slate-500 text-xs">·</span>
          <span className="text-slate-400 text-sm">{zone.fieldName}</span>
          <span className="text-slate-500 text-xs hidden sm:inline">·</span>
          <span className="text-slate-500 text-xs hidden sm:inline">{zone.farmName}</span>
        </div>
        <div className="flex items-center flex-wrap gap-2">
          <span className={`px-2 py-0.5 rounded text-xs font-medium border ${cfg.bg} ${cfg.color}`}>{cfg.label}</span>
          {rec && (
            <>
              <span className="text-slate-500 text-xs">Deficit: <span className="text-slate-300">{rec.moisture_deficit_inches.toFixed(2)}"</span></span>
              {rec.irrigate && <span className="text-slate-500 text-xs">Apply: <span className="text-slate-300">{rec.recommended_volume_inches.toFixed(2)}" ({Math.round(rec.recommended_duration_minutes)} min)</span></span>}
              <span className="text-slate-500 text-xs">Confidence: <span className="text-slate-300">{Math.round(rec.confidence_score * 100)}%</span></span>
            </>
          )}
        </div>
      </div>
      <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-slate-400 transition-colors flex-shrink-0" />
    </div>
  );
}
