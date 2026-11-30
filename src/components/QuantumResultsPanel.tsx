import React from 'react';
import {
  CheckCircle2, XCircle, Battery, Leaf, DollarSign, Zap, AlertTriangle, BookmarkPlus, TrendingUp, TrendingDown,
} from 'lucide-react';
import { QuantumOptResult, QuantumDispatchResult } from '../types';

interface Props {
  result: QuantumOptResult;
  onSave: () => void;
  scenarioName: string;
}

const GEN_TYPE_COLORS: Record<string, { bg: string; text: string; dot: string }> = {
  Solar: { bg: 'bg-amber-50', text: 'text-amber-800', dot: 'bg-amber-400' },
  Wind: { bg: 'bg-sky-50', text: 'text-sky-800', dot: 'bg-sky-400' },
  Hydro: { bg: 'bg-cyan-50', text: 'text-cyan-800', dot: 'bg-cyan-400' },
  Coal: { bg: 'bg-slate-50', text: 'text-slate-800', dot: 'bg-slate-400' },
  Gas: { bg: 'bg-orange-50', text: 'text-orange-800', dot: 'bg-orange-400' },
  Nuclear: { bg: 'bg-violet-50', text: 'text-violet-800', dot: 'bg-violet-400' },
  Custom: { bg: 'bg-indigo-50', text: 'text-indigo-800', dot: 'bg-indigo-400' },
};

const KPICard: React.FC<{ label: string; value: string; sub?: string; color?: string; icon?: React.ReactNode }> = ({
  label, value, sub, color = 'text-slate-900', icon
}) => (
  <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
    <div className="flex items-center justify-between mb-1">
      <span className="text-xs font-semibold text-slate-500">{label}</span>
      {icon && <span className="text-slate-400">{icon}</span>}
    </div>
    <p className={`text-xl font-extrabold font-mono ${color}`}>{value}</p>
    {sub && <p className="text-[11px] text-slate-500 mt-0.5">{sub}</p>}
  </div>
);

const DispatchRow: React.FC<{ gen: QuantumDispatchResult; isQuantum?: boolean }> = ({ gen, isQuantum }) => {
  const colors = GEN_TYPE_COLORS[gen.gtype] || GEN_TYPE_COLORS.Custom;
  return (
    <tr className={`border-b border-slate-100 ${!gen.committed ? 'opacity-40' : ''}`}>
      <td className="py-2 pr-3">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${colors.dot}`} />
          <span className="text-xs font-semibold text-slate-700">{gen.generator_name}</span>
        </div>
      </td>
      <td className="py-2 pr-3">
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${colors.bg} ${colors.text}`}>
          {gen.gtype}
        </span>
      </td>
      <td className="py-2 pr-3 text-center">
        {gen.committed
          ? <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto" />
          : <XCircle className="w-4 h-4 text-slate-300 mx-auto" />}
      </td>
      <td className="py-2 pr-3 text-right">
        <span className="text-xs font-mono font-bold text-slate-800">{gen.output_mw.toFixed(1)}</span>
        <span className="text-[10px] text-slate-400 ml-1">MW</span>
      </td>
      <td className="py-2 pr-3 text-right">
        <span className="text-xs font-mono text-slate-700">
          {gen.cost_usd > 0 ? `$${gen.cost_usd.toLocaleString(undefined, { maximumFractionDigits: 0 })}` : '—'}
        </span>
      </td>
      <td className="py-2 text-right">
        <span className="text-xs font-mono text-slate-700">
          {gen.emissions_t > 0 ? `${gen.emissions_t.toFixed(2)} t` : '—'}
        </span>
      </td>
    </tr>
  );
};

export const QuantumResultsPanel: React.FC<Props> = ({ result, onSave, scenarioName }) => {
  const demandServedPct = result.demand_supplied_mwh > 0
    ? Math.round((result.demand_supplied_mwh / (result.demand_supplied_mwh + result.unmet_demand_mwh)) * 100)
    : 0;

  const isQuantumSolve = result.qaoa_layers > 0;

  return (
    <div className="space-y-5">
      {/* Solver badge */}
      <div className={`flex items-start gap-3 p-4 rounded-2xl border ${isQuantumSolve
        ? 'bg-indigo-50 border-indigo-200'
        : 'bg-amber-50 border-amber-200'}`}>
        <Zap className={`w-4 h-4 mt-0.5 shrink-0 ${isQuantumSolve ? 'text-indigo-600' : 'text-amber-600'}`} />
        <div>
          <p className={`text-xs font-bold ${isQuantumSolve ? 'text-indigo-800' : 'text-amber-800'}`}>
            {isQuantumSolve
              ? `✓ Solved via QAOA — ${result.simulator_type}`
              : `⚠ Solved via Classical Merit-Order — ${result.simulator_type}`}
          </p>
          <p className="text-[11px] text-slate-600 mt-0.5">{result.explanation}</p>
          {result.limitation_note && (
            <p className="text-[11px] text-orange-700 mt-1 font-semibold">⚠ {result.limitation_note}</p>
          )}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <KPICard label="Demand Supplied" value={`${result.demand_supplied_mwh.toFixed(1)} MW`}
          sub={`${demandServedPct}% of demand`}
          color={result.unmet_demand_mwh > 0 ? 'text-red-700' : 'text-emerald-700'}
          icon={<Zap className="w-4 h-4" />} />
        <KPICard label="Total Generation" value={`${result.total_generation_mwh.toFixed(1)} MW`}
          sub={`${result.renewable_utilization_pct}% renewable util.`}
          color="text-blue-700" icon={<TrendingUp className="w-4 h-4" />} />
        <KPICard label="Total Cost" value={`$${result.total_cost_usd.toLocaleString()}`}
          sub={result.classical_cost_usd > 0 ? `vs $${result.classical_cost_usd.toLocaleString()} classical` : 'No thermal cost'}
          color="text-slate-900" icon={<DollarSign className="w-4 h-4" />} />
        <KPICard label="CO₂ Emissions" value={`${result.total_emissions_t.toFixed(2)} t`}
          sub={`Classical: ${result.classical_emissions_t.toFixed(2)} t`}
          color="text-slate-700" icon={<Leaf className="w-4 h-4" />} />
      </div>

      {/* Secondary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1">
            <Battery className="w-3.5 h-3.5 text-teal-600" /> Battery Charge
          </p>
          <p className="text-lg font-extrabold font-mono text-teal-700">{result.battery_charge_mwh.toFixed(1)} MW</p>
          <p className="text-[10px] text-slate-500">charging from surplus</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1">
            <Battery className="w-3.5 h-3.5 text-blue-600" /> Battery Discharge
          </p>
          <p className="text-lg font-extrabold font-mono text-blue-700">{result.battery_discharge_mwh.toFixed(1)} MW</p>
          <p className="text-[10px] text-slate-500">supporting demand</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 mb-1">Remaining Battery</p>
          <p className="text-lg font-extrabold font-mono text-slate-800">{result.remaining_battery_mwh.toFixed(1)} MWh</p>
          <p className="text-[10px] text-slate-500">after this scenario</p>
        </div>
        <div className={`bg-white rounded-2xl border p-4 shadow-sm ${result.unmet_demand_mwh > 0 ? 'border-red-200 bg-red-50' : 'border-emerald-200 bg-emerald-50'}`}>
          <p className={`text-xs font-semibold mb-1 flex items-center gap-1 ${result.unmet_demand_mwh > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
            {result.unmet_demand_mwh > 0 ? <AlertTriangle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            Unmet Demand
          </p>
          <p className={`text-lg font-extrabold font-mono ${result.unmet_demand_mwh > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
            {result.unmet_demand_mwh.toFixed(1)} MW
          </p>
          <p className="text-[10px] text-slate-500">{result.unmet_demand_mwh > 0 ? 'demand not served' : 'fully served'}</p>
        </div>
      </div>

      {/* Quantum vs Classical cost comparison */}
      {result.classical_cost_usd > 0 && (
        <div className={`flex items-center gap-3 p-4 rounded-2xl border ${result.quantum_vs_classical_cost_pct <= 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}`}>
          {result.quantum_vs_classical_cost_pct <= 0
            ? <TrendingDown className="w-4 h-4 text-emerald-600 shrink-0" />
            : <TrendingUp className="w-4 h-4 text-amber-600 shrink-0" />}
          <p className={`text-xs font-semibold ${result.quantum_vs_classical_cost_pct <= 0 ? 'text-emerald-800' : 'text-amber-800'}`}>
            {isQuantumSolve ? 'Quantum QAOA' : 'Classical solver'} cost{' '}
            {result.quantum_vs_classical_cost_pct <= 0 ? 'is lower' : 'is higher'} than classical merit-order by{' '}
            <span className="font-mono font-extrabold">
              {Math.abs(result.quantum_vs_classical_cost_pct).toFixed(1)}%
            </span>
            {' '}($
            {Math.abs(result.total_cost_usd - result.classical_cost_usd).toLocaleString(undefined, { maximumFractionDigits: 0 })} difference)
          </p>
        </div>
      )}

      {/* Quantum Dispatch Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
          <h4 className="font-bold text-slate-900 text-sm">
            {isQuantumSolve ? '⚛ QAOA Optimal Dispatch' : 'Classical Dispatch'} — Generator Commitment
          </h4>
          <span className="text-xs text-slate-500">
            {result.dispatch.filter(d => d.committed).length} / {result.dispatch.length} generators committed
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-2">Generator</th>
                <th className="px-4 py-2">Type</th>
                <th className="px-4 py-2 text-center">Status</th>
                <th className="px-4 py-2 text-right">Output</th>
                <th className="px-4 py-2 text-right">Cost</th>
                <th className="px-4 py-2 text-right">CO₂</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 px-4">
              {result.dispatch.map((gen, i) => (
                <DispatchRow key={i} gen={gen} isQuantum={isQuantumSolve} />
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Classical Comparison Table (collapsed) */}
      {isQuantumSolve && result.classical_dispatch && result.classical_dispatch.length > 0 && (
        <details className="bg-slate-50 rounded-2xl border border-slate-200">
          <summary className="px-5 py-3 text-sm font-bold text-slate-700 cursor-pointer hover:text-slate-900">
            📊 Classical Merit-Order Comparison (baseline)
          </summary>
          <div className="overflow-x-auto px-5 pb-4">
            <table className="w-full text-left mt-2">
              <thead className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="py-2 pr-3">Generator</th>
                  <th className="py-2 pr-3 text-center">Committed</th>
                  <th className="py-2 pr-3 text-right">Output (MW)</th>
                  <th className="py-2 pr-3 text-right">Cost ($)</th>
                  <th className="py-2 text-right">CO₂ (t)</th>
                </tr>
              </thead>
              <tbody>
                {result.classical_dispatch.map((gen, i) => (
                  <tr key={i} className={`border-b border-slate-100 ${!gen.committed ? 'opacity-40' : ''}`}>
                    <td className="py-1.5 pr-3 text-xs text-slate-700">{gen.generator_name}</td>
                    <td className="py-1.5 pr-3 text-center">
                      {gen.committed ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mx-auto" /> : <XCircle className="w-3.5 h-3.5 text-slate-300 mx-auto" />}
                    </td>
                    <td className="py-1.5 pr-3 text-right text-xs font-mono">{gen.output_mw.toFixed(1)}</td>
                    <td className="py-1.5 pr-3 text-right text-xs font-mono">{gen.cost_usd > 0 ? `$${gen.cost_usd.toLocaleString(undefined, { maximumFractionDigits: 0 })}` : '—'}</td>
                    <td className="py-1.5 text-right text-xs font-mono">{gen.emissions_t > 0 ? gen.emissions_t.toFixed(3) : '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="text-xs font-bold text-slate-700 border-t border-slate-200">
                <tr>
                  <td className="pt-2 pr-3">TOTAL</td>
                  <td />
                  <td className="pt-2 pr-3 text-right font-mono">
                    {result.classical_dispatch.reduce((s, g) => s + g.output_mw, 0).toFixed(1)}
                  </td>
                  <td className="pt-2 pr-3 text-right font-mono">
                    ${result.classical_cost_usd.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </td>
                  <td className="pt-2 text-right font-mono">{result.classical_emissions_t.toFixed(3)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </details>
      )}

      {/* Save button */}
      <button onClick={onSave}
        className="flex items-center gap-2 px-5 py-2.5 text-xs font-bold bg-white border border-blue-200 text-blue-700 rounded-2xl hover:bg-blue-50 transition-colors shadow-sm">
        <BookmarkPlus className="w-4 h-4" /> Save "{scenarioName}" for Comparison
      </button>
    </div>
  );
};
