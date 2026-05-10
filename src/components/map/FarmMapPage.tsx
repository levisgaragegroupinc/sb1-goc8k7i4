import React, { useEffect, useState } from 'react';
import { Map, Layers, ArrowRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import type { Zone, IrrigationRecommendation } from '../../lib/database.types';

interface ZoneMapData extends Zone {
  fieldName: string; farmName: string; farmId: string; fieldId: string;
  latestRec: IrrigationRecommendation | null;
}

const URGENCY = {
  immediate: { label: 'Irrigate Now', hex: '#ef4444', bg: 'bg-red-500', border: 'border-red-500', text: 'text-red-400' },
  today: { label: 'Today', hex: '#f97316', bg: 'bg-orange-500', border: 'border-orange-500', text: 'text-orange-400' },
  tomorrow: { label: 'Tomorrow', hex: '#eab308', bg: 'bg-yellow-500', border: 'border-yellow-500', text: 'text-yellow-400' },
  within_3_days: { label: 'Within 3 Days', hex: '#3b82f6', bg: 'bg-blue-500', border: 'border-blue-500', text: 'text-blue-400' },
  monitor: { label: 'Monitoring', hex: '#64748b', bg: 'bg-slate-500', border: 'border-slate-500', text: 'text-slate-400' },
  skip: { label: 'Optimal', hex: '#22c55e', bg: 'bg-emerald-500', border: 'border-emerald-500', text: 'text-emerald-400' },
};

export default function FarmMapPage({ onNavigate }: { onNavigate: (page: string, params?: Record<string, string>) => void }) {
  const { activeWorkspace, farms } = useWorkspace();
  const [zones, setZones] = useState<ZoneMapData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<ZoneMapData | null>(null);
  const [filterFarm, setFilterFarm] = useState('all');

  useEffect(() => { if (activeWorkspace) loadZones(); }, [activeWorkspace, farms]);

  async function loadZones() {
    setLoading(true);
    const farmIds = farms.map(f => f.id);
    if (!farmIds.length) { setZones([]); setLoading(false); return; }
    const { data: fields } = await supabase.from('fields').select('id,name,farm_id').in('farm_id', farmIds);
    const fieldIds = (fields ?? []).map(f => f.id);
    if (!fieldIds.length) { setZones([]); setLoading(false); return; }
    const { data: zoneData } = await supabase.from('zones').select('*').in('field_id', fieldIds);
    if (!zoneData?.length) { setZones([]); setLoading(false); return; }

    const zoneIds = zoneData.map(z => z.id);
    const { data: recs } = await supabase.from('irrigation_recommendations').select('*').in('zone_id', zoneIds).eq('acknowledged', false).order('generated_at', { ascending: false });
    const latestRec: Record<string, IrrigationRecommendation> = {};
    recs?.forEach(r => { if (!latestRec[r.zone_id]) latestRec[r.zone_id] = r; });

    const farmMap: Record<string, string> = {};
    farms.forEach(f => { farmMap[f.id] = f.name; });
    const fieldMap: Record<string, { name: string; farmId: string }> = {};
    (fields ?? []).forEach(f => { fieldMap[f.id] = { name: f.name, farmId: f.farm_id }; });

    setZones(zoneData.map(z => ({
      ...z,
      fieldName: fieldMap[z.field_id]?.name ?? '',
      farmName: farmMap[fieldMap[z.field_id]?.farmId ?? ''] ?? '',
      farmId: fieldMap[z.field_id]?.farmId ?? '',
      fieldId: z.field_id,
      latestRec: latestRec[z.id] ?? null,
    })));
    setLoading(false);
  }

  const filtered = filterFarm === 'all' ? zones : zones.filter(z => z.farmId === filterFarm);
  const legendItems = Object.entries(URGENCY).map(([key, cfg]) => ({
    key, ...cfg,
    count: filtered.filter(z => (z.latestRec?.urgency ?? 'monitor') === key || (key === 'monitor' && !z.latestRec)).length,
  })).filter(i => i.count > 0);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6 max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Farm Map</h1>
            <p className="text-slate-400 mt-0.5">Visual overview of all zones and their irrigation status</p>
          </div>
          <select value={filterFarm} onChange={e => setFilterFarm(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500">
            <option value="all">All Farms</option>
            {farms.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-2">
          {legendItems.map(item => (
            <div key={item.key} className="flex items-center gap-2 px-3 py-1.5 bg-slate-800/50 border border-slate-700 rounded-lg">
              <div className={`w-2.5 h-2.5 rounded-full ${item.bg} ${item.key === 'immediate' ? 'animate-pulse' : ''}`} />
              <span className="text-slate-300 text-sm">{item.label}</span>
              <span className={`text-xs font-bold ${item.text}`}>{item.count}</span>
            </div>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20"><div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 bg-slate-800/30 rounded-xl border border-slate-700">
            <Map className="w-14 h-14 text-slate-600 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-white mb-2">No zones to display</h3>
            <p className="text-slate-400">Add farms and zones to visualize your irrigation layout</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            <div className="lg:col-span-3 space-y-6">
              {farms.filter(f => filterFarm === 'all' || f.id === filterFarm).map(farm => {
                const farmZones = filtered.filter(z => z.farmId === farm.id);
                if (!farmZones.length) return null;
                return (
                  <div key={farm.id}>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-1 h-5 bg-emerald-500 rounded-full" />
                      <h3 className="text-white font-semibold">{farm.name}</h3>
                      {farm.climate_region && <span className="text-slate-500 text-sm">· {farm.climate_region}</span>}
                    </div>
                    {Array.from(new Set(farmZones.map(z => z.fieldId))).map(fieldId => {
                      const fieldZones = farmZones.filter(z => z.fieldId === fieldId);
                      return (
                        <div key={fieldId} className="mb-4">
                          <div className="text-slate-500 text-xs font-medium uppercase tracking-wider mb-2 pl-1">{fieldZones[0]?.fieldName}</div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                            {fieldZones.map(zone => {
                              const urgency = zone.latestRec?.urgency ?? 'monitor';
                              const cfg = URGENCY[urgency];
                              const paw = (zone.field_capacity - zone.wilting_point) * zone.rooting_depth_inches;
                              const def = zone.latestRec?.moisture_deficit_inches ?? 0;
                              const fill = paw > 0 ? Math.max(0.05, Math.min(1, 1 - def / paw)) : 0.5;
                              const isSelected = selected?.id === zone.id;
                              return (
                                <div key={zone.id} onClick={() => setSelected(isSelected ? null : zone)}
                                  className={`relative rounded-xl border-2 cursor-pointer transition-all duration-200 overflow-hidden min-h-[90px] ${isSelected ? `${cfg.border} scale-105 shadow-lg` : 'border-slate-700 hover:border-slate-500'}`}>
                                  <div className="absolute bottom-0 left-0 right-0 opacity-15 transition-all duration-500" style={{ height: `${fill * 100}%`, backgroundColor: cfg.hex }} />
                                  <div className="relative p-3">
                                    <div className={`w-2.5 h-2.5 rounded-full ${cfg.bg} mb-2 ${urgency === 'immediate' ? 'animate-pulse' : ''}`} />
                                    <div className="text-white text-sm font-medium leading-tight">{zone.name}</div>
                                    <div className={`text-xs font-medium ${cfg.text} mt-0.5`}>{cfg.label}</div>
                                    {zone.latestRec?.irrigate && <div className="text-white text-xs mt-1 font-semibold">{zone.latestRec.recommended_volume_inches.toFixed(2)}" needed</div>}
                                    <div className="text-slate-500 text-xs capitalize">{zone.priority_level}</div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Side panel */}
            <div className="lg:col-span-1 space-y-4">
              <div className="sticky top-6 space-y-4">
                {selected ? (
                  <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-5">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h3 className="text-white font-semibold">{selected.name}</h3>
                        <p className="text-slate-400 text-sm">{selected.fieldName}</p>
                        <p className="text-slate-500 text-xs">{selected.farmName}</p>
                      </div>
                      <button onClick={() => setSelected(null)} className="text-slate-500 hover:text-white text-xl leading-none">×</button>
                    </div>
                    {selected.latestRec ? (
                      <div className="space-y-2 text-sm">
                        {(() => { const c = URGENCY[selected.latestRec.urgency]; return <div className={`px-3 py-2 rounded-lg border text-center font-medium ${c.border} ${c.text}`}>{c.label}</div>; })()}
                        <div className="flex justify-between pt-1"><span className="text-slate-400">Deficit</span><span className="text-white">{selected.latestRec.moisture_deficit_inches.toFixed(2)}"</span></div>
                        {selected.latestRec.irrigate && <>
                          <div className="flex justify-between"><span className="text-slate-400">Apply</span><span className="text-white">{selected.latestRec.recommended_volume_inches.toFixed(2)}"</span></div>
                          <div className="flex justify-between"><span className="text-slate-400">Duration</span><span className="text-white">{Math.round(selected.latestRec.recommended_duration_minutes)} min</span></div>
                        </>}
                        <div className="flex justify-between"><span className="text-slate-400">Stress</span><span className={selected.latestRec.cwsi > 0.5 ? 'text-red-400' : 'text-emerald-400'}>{(selected.latestRec.cwsi * 100).toFixed(0)}%</span></div>
                        {selected.latestRec.reasoning && <p className="text-slate-500 text-xs border-t border-slate-700 pt-2">{selected.latestRec.reasoning}</p>}
                      </div>
                    ) : <p className="text-slate-500 text-sm">No recommendation available</p>}
                    <div className="mt-3 pt-3 border-t border-slate-700 space-y-1 text-xs text-slate-500">
                      <div className="flex justify-between"><span>Soil</span><span className="text-slate-300">{selected.soil_type}</span></div>
                      <div className="flex justify-between"><span>Stage</span><span className="text-slate-300 capitalize">{selected.crop_stage}</span></div>
                      <div className="flex justify-between"><span>Root depth</span><span className="text-slate-300">{selected.rooting_depth_inches}"</span></div>
                    </div>
                    <button onClick={() => onNavigate('zone', { zoneId: selected.id })}
                      className="w-full mt-4 flex items-center justify-center gap-2 py-2 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 rounded-lg text-sm border border-emerald-500/20 transition-colors">
                      View Zone Detail <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="bg-slate-800/30 border border-slate-700 rounded-xl p-5 text-center">
                    <Layers className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                    <p className="text-slate-400 text-sm">Click a zone card to see details</p>
                  </div>
                )}

                <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-4">
                  <div className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-3">Status Summary</div>
                  {legendItems.map(item => (
                    <div key={item.key} className="flex items-center justify-between mb-2 last:mb-0">
                      <div className="flex items-center gap-2"><div className={`w-2 h-2 rounded-full ${item.bg}`} /><span className="text-slate-400 text-sm">{item.label}</span></div>
                      <span className={`text-sm font-bold ${item.text}`}>{item.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
