import React, { useState } from 'react';
import { Download, Search, Filter, Layers } from 'lucide-react';
import { HourlyDispatchResult, GeneratorConfig } from '../types';

interface ScheduleTableProps {
  dispatch: HourlyDispatchResult[];
  generators: GeneratorConfig[];
}

export const ScheduleTable: React.FC<ScheduleTableProps> = ({ dispatch, generators }) => {
  const [filterMode, setFilterMode] = useState<'all' | 'peaks' | 'renewables'>('all');

  const filteredData = dispatch.filter((row) => {
    if (filterMode === 'peaks') return row.demand >= 900;
    if (filterMode === 'renewables') return row.totalRenewable >= 250;
    return true;
  });

  const exportCSV = () => {
    const headers = [
      'Hour',
      'Demand (MW)',
      'Solar (MW)',
      'Wind (MW)',
      'Hydro (MW)',
      'Total Renewable (MW)',
      'Renewable Used (MW)',
      'Curtailment (MW)',
      'Battery Chg (MW)',
      'Battery Dischg (MW)',
      'Battery SOC (%)',
      ...generators.map(g => `${g.name} [${g.id}] (MW)`),
      'Total Thermal (MW)',
      'Hourly Cost ($)',
      'CO2 Emissions (t)',
    ];

    const rows = dispatch.map((r) => [
      r.timeLabel,
      r.demand,
      r.solar,
      r.wind,
      r.hydro,
      r.totalRenewable,
      r.renewableUsed,
      r.curtailment,
      r.batteryCharge,
      r.batteryDischarge,
      r.batterySoc,
      ...generators.map(g => r.generatorOutput[g.id] || 0),
      r.totalThermal,
      r.hourlyCost,
      r.hourlyEmissions,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `GRIDOPT_24h_Dispatch_Schedule_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-white/95 rounded-3xl border border-slate-200/60 shadow-xs overflow-hidden">
      {/* Table Header Controls */}
      <div className="p-5 border-b border-slate-200/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-[#FAF8F5]">
        <div>
          <h3 className="font-bold text-slate-900 text-base">24-Hour Dispatch Schedule Table</h3>
          <p className="text-xs text-slate-500">Hourly generation mix, battery flows, and generator commitments</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Filters */}
          <div className="flex items-center bg-white p-1 rounded-2xl border border-slate-200/60 shadow-2xs text-xs">
            <button
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                filterMode === 'all' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All 24 Hours
            </button>
            <button
              onClick={() => setFilterMode('peaks')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                filterMode === 'peaks' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Peak Hours (≥900 MW)
            </button>
            <button
              onClick={() => setFilterMode('renewables')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                filterMode === 'renewables' ? 'bg-blue-600 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              High Renewables
            </button>
          </div>

          {/* Export CSV */}
          <button
            onClick={exportCSV}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-white border border-slate-200/60 text-slate-700 hover:bg-[#FAF8F5] hover:text-slate-900 rounded-2xl shadow-2xs transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-blue-600" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Responsive Engineering Data Table */}
      <div className="overflow-x-auto max-h-[520px] scrollbar-thin">
        <table className="w-full text-xs text-left border-collapse">
          <thead className="sticky top-0 z-20 bg-[#FAF8F5]/95 backdrop-blur-md text-slate-700 font-bold border-b border-slate-200/60 text-[11px] uppercase tracking-wider">
            <tr>
              <th className="py-3 px-3.5 whitespace-nowrap text-slate-900">Hour</th>
              <th className="py-3 px-3 text-right whitespace-nowrap text-blue-700">Demand</th>
              <th className="py-3 px-3 text-right whitespace-nowrap text-amber-700 bg-amber-50/60">Solar</th>
              <th className="py-3 px-3 text-right whitespace-nowrap text-sky-700 bg-sky-50/60">Wind</th>
              <th className="py-3 px-3 text-right whitespace-nowrap text-emerald-700 bg-emerald-50/60">Hydro</th>
              <th className="py-3 px-3 text-right whitespace-nowrap font-extrabold text-emerald-800">Total Ren</th>
              <th className="py-3 px-3 text-right whitespace-nowrap font-extrabold text-amber-800 bg-amber-50/70">Net Load</th>
              <th className="py-3 px-3 text-right whitespace-nowrap text-blue-700">Bat Chg</th>
              <th className="py-3 px-3 text-right whitespace-nowrap text-cyan-700">Bat Dischg</th>
              <th className="py-3 px-3 text-right whitespace-nowrap font-bold text-slate-700">SOC</th>
              {generators.map((g) => (
                <th
                  key={g.id}
                  className={`py-3 px-3 text-right whitespace-nowrap ${
                    g.type === 'Coal'
                      ? 'text-slate-800 bg-[#FAF8F5]'
                      : g.cost <= 70
                      ? 'text-teal-800 bg-teal-50/60'
                      : 'text-amber-800 bg-amber-50/60'
                  }`}
                  title={`${g.name} (${g.type}) - $${g.cost}/MWh`}
                >
                  {g.id}
                  <span className="text-[9px] font-normal block text-slate-500">${g.cost}/MWh</span>
                </th>
              ))}
              <th className="py-3 px-3 text-right whitespace-nowrap font-bold text-slate-800">Thermal MW</th>
              <th className="py-3 px-3.5 text-right whitespace-nowrap font-extrabold text-slate-900">Cost ($)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100/80 font-mono">
            {filteredData.map((row) => {
              const isPeak = row.demand >= 1000;

              return (
                <tr
                  key={row.hour}
                  className={`hover:bg-blue-50/40 transition-colors ${
                    isPeak ? 'bg-amber-50/30' : ''
                  }`}
                >
                  <td className="py-2.5 px-3.5 whitespace-nowrap font-sans font-bold text-slate-900">
                    {row.timeLabel}
                  </td>
                  <td className="py-2.5 px-3 text-right font-extrabold text-blue-700">
                    {row.demand} MW
                  </td>
                  <td className="py-2.5 px-3 text-right text-amber-700 bg-amber-50/30 font-semibold">
                    {row.solar > 0 ? `${row.solar} MW` : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right text-sky-700 bg-sky-50/30 font-semibold">
                    {row.wind > 0 ? `${row.wind} MW` : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right text-emerald-700 bg-emerald-50/30 font-semibold">
                    {row.hydro} MW
                  </td>
                  <td className="py-2.5 px-3 text-right font-extrabold text-emerald-700">
                    {row.totalRenewable} MW
                  </td>
                  <td className="py-2.5 px-3 text-right font-extrabold text-amber-800 bg-amber-50/40">
                    {row.demand - row.totalRenewable} MW
                  </td>
                  <td className="py-2.5 px-3 text-right text-blue-700 font-semibold">
                    {row.batteryCharge > 0 ? `+${row.batteryCharge}` : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right text-cyan-700 font-semibold">
                    {row.batteryDischarge > 0 ? `-${row.batteryDischarge}` : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold text-slate-700">
                    {row.batterySoc}%
                  </td>
                  {generators.map((g) => {
                    const mw = row.generatorOutput[g.id] || 0;
                    const status = row.generatorStatus[g.id] || 0;
                    return (
                      <td
                        key={g.id}
                        className={`py-2.5 px-3 text-right ${
                          status === 1 ? 'font-bold text-slate-900' : 'text-slate-400'
                        }`}
                      >
                        {status === 1 ? `${mw} MW` : 'OFF'}
                      </td>
                    );
                  })}
                  <td className="py-2.5 px-3 text-right font-bold text-slate-800">
                    {row.totalThermal} MW
                  </td>
                  <td className="py-2.5 px-3.5 text-right font-bold text-emerald-700">
                    ${row.hourlyCost.toLocaleString()}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
