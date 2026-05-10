import React, { useEffect, useState } from 'react';
import { BarChart3, Droplets, Zap, Calendar, TrendingUp } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useWorkspace } from '../../contexts/WorkspaceContext';

interface ZoneSummary {
  zoneId: string; zoneName: string; fieldName: string;
  totalIrrigation: number; totalET: number; totalRainfall: number;
  avgCWSI: number; eventCount: number;
}

export default function AnalyticsPage() {
  const { activeWorkspace, farms } = useWorkspace();
  const [summaries, setSummaries] = useState<ZoneSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(30);

  useEffect(() => { if (activeWorkspace) loadAnalytics(); }, [activeWorkspace, farms, days]);

  async function loadAnalytics() {
    setLoading(true);
    const farmIds = farms.map(f => f.id);
    if (!farmIds.length) { setSummaries([]); setLoading(false); return; }
    const { data: fields } = await supabase.from('fields').select('id,name,farm_id').in('farm_id', farmIds);
    const fieldIds = (fields ?? []).map(f => f.id);
    if (!fieldIds.length) { setSummaries([]); setLoading(false); return; }
    const { data: zones } = await supabase.from('zones').select('id,name,field_id').in('field_id', fieldIds);
    if (!zones?.length) { setSummaries([]); setLoading(false); return; }

    const zoneIds = zones.map(z => z.id);
    const since = new Date(); since.setDate(since.getDate() - days);
    const sinceStr = since.toISOString().split('T')[0];

    const [{ data: balances }, { data: events }] = await Promise.all([
      supabase.from('water_balance_snapshots').select('*').in('zone_id', zoneIds).gte('snapshot_date', sinceStr),
      supabase.from('irrigation_events').select('zone_id').in('zone_id', zoneIds).gte('started_at', since.toISOString()),
    ]);

    const fieldMap: Record<string, string> = {};
    (fields ?? []).forEach(f => { fieldMap[f.id] = f.name; });

    const smap: Record<string, ZoneSummary & { cwsiSum: number; count: number }> = {};
    zones.forEach(z => {
      smap[z.id] = { zoneId: z.id, zoneName: z.name, fieldName: fieldMap[z.field_id] ?? '', totalIrrigation: 0, totalET: 0, totalRainfall: 0, avgCWSI: 0, eventCount: 0, cwsiSum: 0, count: 0 };
    });

    (balances ?? []).forEach(b => {
      if (!smap[b.zone_id]) return;
      smap[b.zone_id].totalIrrigation += b.irrigation_inches;
      smap[b.zone_id].totalET += b.et_inches;
      smap[b.zone_id].totalRainfall += b.rainfall_inches;
      smap[b.zone_id].cwsiSum += b.cwsi;
      smap[b.zone_id].count++;
    });
    (events ?? []).forEach(e => { if (smap[e.zone_id]) smap[e.zone_id].eventCount++; });

    setSummaries(Object.values(smap)
      .map(s => ({ ...s, avgCWSI: s.count > 0 ? s.cwsiSum / s.count : 0, totalIrrigation: Math.round(s.totalIrrigation * 100) / 100, totalET: Math.round(s.totalET * 100) / 100, totalRainfall: Math.round(s.totalRainfall * 100) / 100 }))
      .filter(s => s.totalIrrigation > 0 || s.totalET > 0 || s.eventCount > 0));
    setLoading(false);
  }

  const totals = summaries.reduce((a, s) => ({ irrigation: a.irrigation + s.totalIrrigation, et: a.et + s.totalET, rainfall: a.rainfall + s.totalRainfall, events: a.events + s.eventCount }), { irrigation: 0, et: 0, rainfall: 0, events: 0 });

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="p-6 max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Analytics</h1>
            <p className="text-slate-400 mt-0.5">Water use efficiency across all zones</p>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-400" />
            <select value={days} onChange={e => setDays(+e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500">
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Irrigation', value: `${totals.irrigation.toFixed(1)}"`, icon: Droplets, color: 'text-blue-400', bg: 'bg-blue-500/10 border-blue-500/20' },
            { label: 'Total ET', value: `${totals.et.toFixed(1)}"`, icon: TrendingUp, color: 'text-orange-400', bg: 'bg-orange-500/10 border-orange-500/20' },
            { label: 'Total Rainfall', value: `${totals.rainfall.toFixed(1)}"`, icon: Droplets, color: 'text-teal-400', bg: 'bg-teal-500/10 border-teal-500/20' },
            { label: 'Irrigation Events', value: totals.events.toString(), icon: Zap, color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/20' },
          ].map(s => {
            const Icon = s.icon;
            return (
              <div key={s.label} className={`rounded-xl p-4 border ${s.bg}`}>
                <Icon className={`w-5 h-5 ${s.color} mb-3`} />
                <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
                <div className="text-white text-sm">{s.label}</div>
              </div>
            );
          })}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16"><div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>
        ) : summaries.length === 0 ? (
          <div className="text-center py-16 bg-slate-800/30 rounded-xl border border-slate-700">
            <BarChart3 className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <p className="text-white font-medium mb-1">No data yet</p>
            <p className="text-slate-400 text-sm">Run recommendations and log irrigation events to see analytics</p>
          </div>
        ) : (
          <>
            <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-5">
              <h3 className="text-white font-semibold mb-4">Water Budget by Zone</h3>
              <div className="space-y-5">
                {summaries.map(s => {
                  const maxVal = Math.max(s.totalIrrigation, s.totalET, s.totalRainfall, 0.01);
                  return (
                    <div key={s.zoneId}>
                      <div className="flex justify-between mb-2">
                        <span className="text-slate-200 text-sm font-medium">{s.zoneName}</span>
                        <span className="text-slate-500 text-xs">{s.fieldName}</span>
                      </div>
                      {[
                        { label: 'Irrigation', val: s.totalIrrigation, color: 'bg-blue-500' },
                        { label: 'ET', val: s.totalET, color: 'bg-orange-500' },
                        { label: 'Rainfall', val: s.totalRainfall, color: 'bg-teal-500' },
                      ].map(row => (
                        <div key={row.label} className="flex items-center gap-2 mb-1">
                          <span className="text-slate-500 text-xs w-14 text-right flex-shrink-0">{row.label}</span>
                          <div className="flex-1 h-2 bg-slate-700 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full ${row.color}`} style={{ width: `${(row.val / maxVal) * 100}%` }} />
                          </div>
                          <span className="text-slate-300 text-xs w-12 text-right flex-shrink-0">{row.val.toFixed(2)}"</span>
                        </div>
                      ))}
                      {s.avgCWSI > 0 && (
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-slate-500 text-xs w-14 text-right flex-shrink-0">CWSI</span>
                          <div className="flex-1 h-1.5 bg-slate-700 rounded-full">
                            <div className={`h-full rounded-full ${s.avgCWSI > 0.5 ? 'bg-red-500' : s.avgCWSI > 0.3 ? 'bg-yellow-500' : 'bg-emerald-500'}`} style={{ width: `${s.avgCWSI * 100}%` }} />
                          </div>
                          <span className={`text-xs w-12 text-right flex-shrink-0 ${s.avgCWSI > 0.5 ? 'text-red-400' : 'text-emerald-400'}`}>{(s.avgCWSI * 100).toFixed(0)}%</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-slate-800/50 border border-slate-700 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-700 bg-slate-800/30">
                <h3 className="text-white font-semibold">Zone Efficiency Table</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-700">
                      {['Zone', 'Irrigation"', 'ET"', 'Rainfall"', 'CWSI Avg', 'Events', 'WUE'].map(h => (
                        <th key={h} className={`py-2.5 text-xs font-medium text-slate-500 uppercase tracking-wider ${h === 'Zone' ? 'text-left px-5' : 'text-right px-4'}`}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {summaries.map(s => {
                      const wue = (s.totalIrrigation + s.totalRainfall) > 0 ? ((s.totalET / (s.totalIrrigation + s.totalRainfall)) * 100).toFixed(0) : '—';
                      return (
                        <tr key={s.zoneId} className="border-b border-slate-700/50 last:border-0 hover:bg-slate-700/20 transition-colors">
                          <td className="px-5 py-3"><div className="text-slate-200 font-medium">{s.zoneName}</div><div className="text-slate-500 text-xs">{s.fieldName}</div></td>
                          <td className="px-4 py-3 text-right text-blue-300">{s.totalIrrigation.toFixed(2)}</td>
                          <td className="px-4 py-3 text-right text-orange-300">{s.totalET.toFixed(2)}</td>
                          <td className="px-4 py-3 text-right text-teal-300">{s.totalRainfall.toFixed(2)}</td>
                          <td className="px-4 py-3 text-right"><span className={s.avgCWSI > 0.5 ? 'text-red-400' : s.avgCWSI > 0.3 ? 'text-yellow-400' : 'text-emerald-400'}>{(s.avgCWSI * 100).toFixed(0)}%</span></td>
                          <td className="px-4 py-3 text-right text-slate-300">{s.eventCount}</td>
                          <td className="px-4 py-3 text-right text-slate-300">{wue}%</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
