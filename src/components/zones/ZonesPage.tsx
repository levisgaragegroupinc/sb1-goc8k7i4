import React, { useEffect, useState } from 'react';
import { Plus, ChevronRight, Layers, CreditCard as Edit2, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import type { Farm, Field, Zone } from '../../lib/database.types';
import ZoneFormModal from './ZoneFormModal';
import FarmFieldFormModal from './FarmFieldFormModal';

interface FieldWithZones extends Field { zones: Zone[] }
interface FarmWithFields extends Farm { fields: FieldWithZones[] }

export default function ZonesPage({ onNavigate }: { onNavigate: (page: string, params?: Record<string, string>) => void }) {
  const { activeWorkspace, farms, refreshFarms } = useWorkspace();
  const [farmTree, setFarmTree] = useState<FarmWithFields[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedFarms, setExpandedFarms] = useState<Set<string>>(new Set());
  const [expandedFields, setExpandedFields] = useState<Set<string>>(new Set());
  const [zoneModal, setZoneModal] = useState<{ fieldId: string; zone?: Zone } | null>(null);
  const [farmModal, setFarmModal] = useState<{ type: 'farm' | 'field'; farmId?: string; item?: Farm | Field } | null>(null);

  useEffect(() => { if (activeWorkspace) loadTree(); }, [activeWorkspace, farms]);

  async function loadTree() {
    setLoading(true);
    const farmIds = farms.map(f => f.id);
    if (!farmIds.length) { setFarmTree([]); setLoading(false); return; }
    const { data: fields } = await supabase.from('fields').select('*').in('farm_id', farmIds).order('name');
    const fieldIds = (fields ?? []).map(f => f.id);
    const { data: zones } = fieldIds.length
      ? await supabase.from('zones').select('*').in('field_id', fieldIds).order('name')
      : { data: [] };

    const zonesMap: Record<string, Zone[]> = {};
    (zones ?? []).forEach(z => { (zonesMap[z.field_id] ??= []).push(z); });
    const fieldsMap: Record<string, FieldWithZones[]> = {};
    (fields ?? []).forEach(f => { (fieldsMap[f.farm_id] ??= []).push({ ...f, zones: zonesMap[f.id] ?? [] }); });

    setFarmTree(farms.map(farm => ({ ...farm, fields: fieldsMap[farm.id] ?? [] })));
    if (expandedFarms.size === 0) setExpandedFarms(new Set(farms.map(f => f.id)));
    setLoading(false);
  }

  const priorityColors: Record<string, string> = {
    critical: 'text-red-400 bg-red-500/10 border-red-500/30',
    high: 'text-orange-400 bg-orange-500/10 border-orange-500/30',
    medium: 'text-blue-400 bg-blue-500/10 border-blue-500/30',
    low: 'text-slate-400 bg-slate-500/10 border-slate-500/30',
  };

  function toggleFarm(id: string) {
    setExpandedFarms(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }
  function toggleField(id: string) {
    setExpandedFields(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6 max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Zones</h1>
            <p className="text-slate-400 mt-0.5">Manage farms, fields, and irrigation zones</p>
          </div>
          <button onClick={() => setFarmModal({ type: 'farm' })}
            className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 rounded-lg text-sm transition-colors">
            <Plus className="w-4 h-4" />Add Farm
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : farmTree.length === 0 ? (
          <div className="text-center py-16 bg-slate-800/30 rounded-xl border border-slate-700">
            <Layers className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <h3 className="text-white font-medium mb-2">No farms yet</h3>
            <p className="text-slate-400 text-sm mb-4">Add your first farm to start creating zones</p>
            <button onClick={() => setFarmModal({ type: 'farm' })}
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-white rounded-lg text-sm font-medium transition-colors">
              Add Farm
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {farmTree.map(farm => (
              <div key={farm.id} className="bg-slate-800/40 border border-slate-700 rounded-xl overflow-hidden">
                <div className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-slate-700/30 transition-colors" onClick={() => toggleFarm(farm.id)}>
                  <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform ${expandedFarms.has(farm.id) ? 'rotate-90' : ''}`} />
                  <span className="text-white font-semibold flex-1">{farm.name}</span>
                  {farm.climate_region && <span className="text-slate-500 text-sm">· {farm.climate_region}</span>}
                  <span className="text-slate-500 text-xs">{farm.fields.length} field{farm.fields.length !== 1 ? 's' : ''}</span>
                  <button onClick={e => { e.stopPropagation(); setFarmModal({ type: 'field', farmId: farm.id }); }}
                    className="px-2.5 py-1 text-xs bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-md transition-colors flex items-center gap-1">
                    <Plus className="w-3 h-3" />Field
                  </button>
                  <button onClick={e => { e.stopPropagation(); setFarmModal({ type: 'farm', item: farm }); }}
                    className="p-1.5 text-slate-500 hover:text-slate-300 transition-colors">
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {expandedFarms.has(farm.id) && (
                  <div className="border-t border-slate-700/50">
                    {farm.fields.length === 0 ? (
                      <div className="px-10 py-3 text-slate-500 text-sm">No fields — add a field above.</div>
                    ) : farm.fields.map(field => (
                      <div key={field.id}>
                        <div className="flex items-center gap-3 px-8 py-2.5 cursor-pointer hover:bg-slate-700/20 transition-colors border-b border-slate-700/30" onClick={() => toggleField(field.id)}>
                          <ChevronRight className={`w-3.5 h-3.5 text-slate-500 transition-transform ${expandedFields.has(field.id) ? 'rotate-90' : ''}`} />
                          <span className="text-slate-200 font-medium flex-1">{field.name}</span>
                          <span className="text-slate-500 text-xs">{field.crop_type && `${field.crop_type} ·`} {field.irrigation_type}</span>
                          <span className="text-slate-500 text-xs">{field.zones.length} zone{field.zones.length !== 1 ? 's' : ''}</span>
                          <button onClick={e => { e.stopPropagation(); setZoneModal({ fieldId: field.id }); }}
                            className="px-2.5 py-1 text-xs bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 rounded-md transition-colors flex items-center gap-1 border border-emerald-500/20">
                            <Plus className="w-3 h-3" />Zone
                          </button>
                          <button onClick={e => { e.stopPropagation(); setFarmModal({ type: 'field', farmId: farm.id, item: field }); }}
                            className="p-1.5 text-slate-500 hover:text-slate-300 transition-colors">
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {expandedFields.has(field.id) && (
                          <div>
                            {field.zones.length === 0 ? (
                              <div className="px-16 py-3 text-slate-600 text-sm">No zones in this field.</div>
                            ) : field.zones.map(zone => (
                              <div key={zone.id}
                                className="flex items-center gap-3 px-14 py-2.5 hover:bg-slate-700/20 transition-colors border-b border-slate-700/20 last:border-0 cursor-pointer group"
                                onClick={() => onNavigate('zone', { zoneId: zone.id })}>
                                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${zone.active ? 'bg-emerald-500' : 'bg-slate-600'}`} />
                                <span className="text-slate-300 group-hover:text-white transition-colors flex-1">{zone.name}</span>
                                <span className="text-slate-600 text-xs">{zone.soil_type} · {zone.crop_stage}</span>
                                <span className={`px-2 py-0.5 rounded text-xs border ${priorityColors[zone.priority_level]}`}>{zone.priority_level}</span>
                                <span className="text-slate-600 text-xs">{zone.flow_rate_gpm > 0 ? `${zone.flow_rate_gpm} GPM` : '—'}</span>
                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button onClick={e => { e.stopPropagation(); setZoneModal({ fieldId: field.id, zone }); }} className="p-1.5 text-slate-500 hover:text-slate-300 transition-colors"><Edit2 className="w-3.5 h-3.5" /></button>
                                  <button onClick={async e => { e.stopPropagation(); await supabase.from('zones').update({ active: !zone.active }).eq('id', zone.id); loadTree(); }}
                                    className="p-1.5 text-slate-500 hover:text-slate-300 transition-colors">
                                    {zone.active ? <ToggleRight className="w-4 h-4 text-emerald-400" /> : <ToggleLeft className="w-4 h-4" />}
                                  </button>
                                  <button onClick={async e => { e.stopPropagation(); if (confirm('Delete this zone and all its data?')) { await supabase.from('zones').delete().eq('id', zone.id); loadTree(); } }}
                                    className="p-1.5 text-slate-500 hover:text-red-400 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {zoneModal && <ZoneFormModal fieldId={zoneModal.fieldId} zone={zoneModal.zone} onClose={() => setZoneModal(null)} onSaved={loadTree} />}
      {farmModal && <FarmFieldFormModal type={farmModal.type} farmId={farmModal.farmId} item={farmModal.item} onClose={() => setFarmModal(null)} onSaved={() => { refreshFarms(); loadTree(); }} />}
    </div>
  );
}
