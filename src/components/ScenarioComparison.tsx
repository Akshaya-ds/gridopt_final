import React from 'react';
import { Trash2, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { SavedScenario } from '../types';

interface Props {
  scenarios: SavedScenario[];
  onDelete: (id: string) => void;
}

const Delta: React.FC<{ val: number; fmt?: (v: number) => string; lowerIsBetter?: boolean }> = ({
  val, fmt, lowerIsBetter = false
}) => {
  const better = lowerIsBetter ? val < 0 : val > 0;
  const color = val === 0 ? 'text-slate-500' : better ? 'text-emerald-600' : 'text-red-600';
  const Icon = val === 0 ? Minus : val > 0 ? TrendingUp : TrendingDown;
  const display = fmt ? fmt(val) : val.toFixed(1);
  return (
    <span className={`flex items-center gap-0.5 font-semibold ${color}`}>
      <Icon className="w-3 h-3" />
      {val > 0 ? '+' : ''}{display}
    </span>
  );
};

export const ScenarioComparison: React.FC<Props> = ({ scenarios, onDelete }) => {
  if (scenarios.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-12 text-center">
        <div className="text-4xl mb-3">📊</div>
        <h3 className="font-bold text-slate-800 text-base mb-1">No Saved Scenarios Yet</h3>
        <p className="text-sm text-slate-500 max-w-xs mx-auto">
          Run a scenario in the What-If Scenario Builder, then click "Save for Comparison" to compare results side-by-side.
        </p>
      </div>
    );
  }

  const baseScen = scenarios[0];

  const metrics = [
    {
      key: 'demand_supplied_mwh',
      label: 'Demand Supplied',
      fmt: (v: number) => `${v.toFixed(1)} MW`,
      delta: (a: SavedScenario, b: SavedScenario) => a.result.demand_supplied_mwh - b.result.demand_supplied_mwh,
      lowerIsBetter: false,
    },
    {
      key: 'total_cost_usd',
      label: 'Operating Cost',
      fmt: (v: number) => `$${v.toLocaleString(undefined, { maximumFractionDigits: 0 })}`,
      delta: (a: SavedScenario, b: SavedScenario) => a.result.total_cost_usd - b.result.total_cost_usd,
      lowerIsBetter: true,
    },
    {
      key: 'total_emissions_t',
      label: 'CO₂ Emissions',
      fmt: (v: number) => `${v.toFixed(2)} t`,
      delta: (a: SavedScenario, b: SavedScenario) => a.result.total_emissions_t - b.result.total_emissions_t,
      lowerIsBetter: true,
    },
    {
      key: 'renewable_utilization_pct',
      label: 'Renewable Util.',
      fmt: (v: number) => `${v.toFixed(1)}%`,
      delta: (a: SavedScenario, b: SavedScenario) => a.result.renewable_utilization_pct - b.result.renewable_utilization_pct,
      lowerIsBetter: false,
    },
    {
      key: 'battery_discharge_mwh',
      label: 'Battery Discharge',
      fmt: (v: number) => `${v.toFixed(1)} MW`,
      delta: (a: SavedScenario, b: SavedScenario) => a.result.battery_discharge_mwh - b.result.battery_discharge_mwh,
      lowerIsBetter: false,
    },
    {
      key: 'unmet_demand_mwh',
      label: 'Unmet Demand',
      fmt: (v: number) => `${v.toFixed(1)} MW`,
      delta: (a: SavedScenario, b: SavedScenario) => a.result.unmet_demand_mwh - b.result.unmet_demand_mwh,
      lowerIsBetter: true,
    },
    {
      key: 'total_generation_mwh',
      label: 'Total Generation',
      fmt: (v: number) => `${v.toFixed(1)} MW`,
      delta: (a: SavedScenario, b: SavedScenario) => a.result.total_generation_mwh - b.result.total_generation_mwh,
      lowerIsBetter: false,
    },
    {
      key: 'remaining_battery_mwh',
      label: 'Remaining Battery',
      fmt: (v: number) => `${v.toFixed(1)} MWh`,
      delta: (a: SavedScenario, b: SavedScenario) => a.result.remaining_battery_mwh - b.result.remaining_battery_mwh,
      lowerIsBetter: false,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-gradient-to-br from-slate-50 to-blue-50 rounded-3xl border border-slate-200 p-6">
        <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">Scenario Comparison</h2>
        <p className="text-xs text-slate-600 mt-1">
          {scenarios.length} saved scenario{scenarios.length > 1 ? 's' : ''}. First scenario is the reference baseline; deltas show difference vs baseline.
        </p>
      </div>

      {/* Comparison table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left min-w-[700px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="px-5 py-3 text-xs font-bold text-slate-600 w-36">Metric</th>
                {scenarios.map((s, i) => (
                  <th key={s.id} className="px-4 py-3 text-xs font-bold text-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          {i === 0 && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-blue-100 text-blue-700">BASE</span>}
                          <span className="truncate max-w-[120px]">{s.name}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 font-normal mt-0.5">
                          {new Date(s.timestamp).toLocaleTimeString()}
                        </div>
                      </div>
                      <button onClick={() => onDelete(s.id)}
                        className="p-1 rounded-lg hover:bg-red-50 text-slate-300 hover:text-red-500 transition-colors shrink-0">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {/* Generator commitment row */}
              <tr className="bg-slate-50/50">
                <td className="px-5 py-3 text-xs font-bold text-slate-600">Generators ON</td>
                {scenarios.map(s => (
                  <td key={s.id} className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {s.result.dispatch
                        .filter(d => d.committed && !['solar', 'wind', 'hydro'].includes(d.generator_id))
                        .map((d, i) => (
                          <span key={i} className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-100">
                            {d.generator_id}
                          </span>
                        ))}
                      {s.result.dispatch.filter(d => d.committed && !['solar', 'wind', 'hydro'].includes(d.generator_id)).length === 0 && (
                        <span className="text-[10px] text-slate-400">none</span>
                      )}
                    </div>
                  </td>
                ))}
              </tr>

              {/* Solver row */}
              <tr>
                <td className="px-5 py-3 text-xs font-bold text-slate-600">Solver</td>
                {scenarios.map(s => (
                  <td key={s.id} className="px-4 py-3">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${s.result.qaoa_layers > 0
                      ? 'bg-indigo-100 text-indigo-800'
                      : 'bg-amber-100 text-amber-800'
                      }`}>
                      {s.result.qaoa_layers > 0 ? `QAOA ${s.result.qaoa_layers}L·${s.result.n_qubits}Q` : 'Classical'}
                    </span>
                  </td>
                ))}
              </tr>

              {/* Scenario inputs */}
              <tr className="bg-slate-50/50">
                <td className="px-5 py-3 text-xs font-bold text-slate-600">Demand</td>
                {scenarios.map(s => (
                  <td key={s.id} className="px-4 py-3 text-xs font-mono text-slate-700">
                    {s.payload.demandMw.toFixed(0)} MW
                  </td>
                ))}
              </tr>
              <tr>
                <td className="px-5 py-3 text-xs font-bold text-slate-600">Solar / Wind / Hydro</td>
                {scenarios.map(s => (
                  <td key={s.id} className="px-4 py-3 text-xs font-mono text-slate-700">
                    {s.payload.solarMw} / {s.payload.windMw} / {s.payload.hydroMw} MW
                  </td>
                ))}
              </tr>
              <tr className="bg-slate-50/50">
                <td className="px-5 py-3 text-xs font-bold text-slate-600">Battery Init / Max</td>
                {scenarios.map(s => (
                  <td key={s.id} className="px-4 py-3 text-xs font-mono text-slate-700">
                    {s.payload.battery.initialEnergy} / {s.payload.battery.maxCapacity} MWh
                  </td>
                ))}
              </tr>

              {/* Metric rows */}
              {metrics.map(metric => (
                <tr key={metric.key} className="hover:bg-slate-50/40 transition-colors">
                  <td className="px-5 py-3 text-xs font-semibold text-slate-600">{metric.label}</td>
                  {scenarios.map((s, i) => {
                    const val = (s.result as any)[metric.key] as number;
                    const delta = i > 0 ? metric.delta(s, baseScen) : null;
                    return (
                      <td key={s.id} className="px-4 py-3">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-xs font-mono font-bold text-slate-800">
                            {metric.fmt(val)}
                          </span>
                          {delta !== null && (
                            <Delta val={delta} fmt={v => metric.fmt(Math.abs(v)).replace(/[^0-9.,]/g, '') + (metric.fmt(0).replace(/[0-9.,]/g, '').trim())}
                              lowerIsBetter={metric.lowerIsBetter} />
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Energy mix bars */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6">
        <h3 className="font-bold text-slate-900 text-sm mb-4 pb-2 border-b border-slate-100">Energy Distribution Comparison</h3>
        <div className="space-y-4">
          {scenarios.map(s => {
            const totalGen = Math.max(s.result.total_generation_mwh, 1);
            const renewable = s.result.dispatch
              .filter(d => ['Solar', 'Wind', 'Hydro'].includes(d.gtype))
              .reduce((sum, d) => sum + d.output_mw, 0);
            const thermal = s.result.dispatch
              .filter(d => !['Solar', 'Wind', 'Hydro'].includes(d.gtype))
              .reduce((sum, d) => sum + d.output_mw, 0);
            const battery = s.result.battery_discharge_mwh;
            return (
              <div key={s.id}>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1.5">
                  <span className="truncate max-w-[200px]">{s.name}</span>
                  <span className="font-mono text-slate-500">{s.result.total_generation_mwh.toFixed(1)} MW total</span>
                </div>
                <div className="h-5 rounded-full overflow-hidden flex gap-0.5">
                  {renewable > 0 && (
                    <div title={`Renewable: ${renewable.toFixed(0)} MW`}
                      className="bg-emerald-400 transition-all" style={{ width: `${(renewable / totalGen) * 100}%` }} />
                  )}
                  {battery > 0 && (
                    <div title={`Battery: ${battery.toFixed(0)} MW`}
                      className="bg-teal-400 transition-all" style={{ width: `${(battery / totalGen) * 100}%` }} />
                  )}
                  {thermal > 0 && (
                    <div title={`Thermal: ${thermal.toFixed(0)} MW`}
                      className="bg-orange-400 transition-all" style={{ width: `${(thermal / totalGen) * 100}%` }} />
                  )}
                </div>
                <div className="flex gap-3 mt-1">
                  {renewable > 0 && <span className="text-[10px] text-emerald-700 font-semibold">🟢 Renewable {((renewable / totalGen) * 100).toFixed(0)}%</span>}
                  {battery > 0 && <span className="text-[10px] text-teal-700 font-semibold">🔵 Battery {((battery / totalGen) * 100).toFixed(0)}%</span>}
                  {thermal > 0 && <span className="text-[10px] text-orange-700 font-semibold">🟠 Thermal {((thermal / totalGen) * 100).toFixed(0)}%</span>}
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-4 text-[10px] text-slate-500">
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-emerald-400 inline-block" /> Renewables (solar, wind, hydro)</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-teal-400 inline-block" /> Battery discharge</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-orange-400 inline-block" /> Thermal generators</span>
        </div>
      </div>
    </div>
  );
};
