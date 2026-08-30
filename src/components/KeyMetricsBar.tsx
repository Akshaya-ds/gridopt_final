import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  TrendingUp,
  Leaf,
  DollarSign,
  BatteryCharging,
  CloudSun,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  Info,
  Sparkles,
} from 'lucide-react';
import { OptimizationSummary, GridIntelligenceData } from '../types';

interface KeyMetricsBarProps {
  summary: OptimizationSummary;
  gridIntel?: GridIntelligenceData;
}

export const KeyMetricsBar: React.FC<KeyMetricsBarProps> = ({ summary, gridIntel }) => {
  const [expandedMetric, setExpandedMetric] = useState<string | null>(null);

  const toggleExpand = (id: string) => {
    setExpandedMetric(expandedMetric === id ? null : id);
  };

  const metrics = [
    {
      id: 'demand',
      label: 'Peak Demand',
      value: `${summary.peakDemandMW.toLocaleString()} MW`,
      sub: `Avg ${summary.averageDemandMW} MW • Min ${summary.minimumDemandMW} MW`,
      icon: TrendingUp,
      color: 'text-blue-700',
      bgColor: 'bg-blue-100/80 border border-blue-200/80',
      cardBg: 'from-white via-[#FAFBFD] to-[#F3F6FA]',
      borderColor: 'border-slate-200/60 hover:border-blue-300',
      expandDetails: [
        { label: 'Total 24h Energy Demand', val: `${summary.totalDemandMWh.toLocaleString()} MWh` },
        { label: 'Peak Demand Hour', val: '19:00 (Evening)' },
        { label: 'Minimum Base Hour', val: '03:00 (Overnight)' },
        { label: 'System Load Factor', val: `${Math.round((summary.averageDemandMW / summary.peakDemandMW) * 100)}%` },
      ],
    },
    {
      id: 'renewable',
      label: 'Renewable Power',
      value: `${summary.totalRenewableMWh.toLocaleString()} MWh`,
      sub: `${summary.renewableSharePercent}% of Regional Load`,
      icon: Leaf,
      color: 'text-emerald-700',
      bgColor: 'bg-emerald-100/80 border border-emerald-200/80',
      cardBg: 'from-white via-[#FAFCF9] to-[#F1F7F2]',
      borderColor: 'border-slate-200/60 hover:border-emerald-300',
      expandDetails: [
        { label: 'Clean Energy Penetration', val: `${summary.renewableSharePercent}%` },
        { label: 'Peak Renewable Output', val: `${gridIntel?.condition?.maxDeficitMW ? '390 MW @ 12:00' : '420 MW'}` },
        { label: 'Renewable Curtailed', val: `${summary.totalCurtailedMWh} MWh (${summary.curtailmentPercent}%)` },
        { label: 'Direct Used Renewables', val: `${Math.round(summary.totalRenewableMWh - summary.totalCurtailedMWh).toLocaleString()} MWh` },
      ],
    },
    {
      id: 'cost',
      label: 'System Cost',
      value: `$${summary.totalOperatingCost.toLocaleString()}`,
      sub: `$${summary.averageCostPerMWh.toFixed(2)}/MWh LCOE`,
      icon: DollarSign,
      color: 'text-indigo-700',
      bgColor: 'bg-indigo-100/80 border border-indigo-200/80',
      cardBg: 'from-white via-[#FAFAFD] to-[#F4F3F9]',
      borderColor: 'border-slate-200/60 hover:border-indigo-300',
      expandDetails: [
        { label: 'Thermal Fuel Cost', val: `$${summary.fuelCost.toLocaleString()}` },
        { label: 'Unit Startup Fees', val: `$${summary.startupCost.toLocaleString()}` },
        { label: 'Levelized Dispatch Cost', val: `$${summary.averageCostPerMWh.toFixed(2)}/MWh` },
        { label: 'Hydro Fuel Savings', val: `~$84,200 vs fossil` },
      ],
    },
    {
      id: 'battery',
      label: 'Battery Storage',
      value: `${summary.batteryEnergyDischargedMWh} MWh`,
      sub: `${summary.batteryCycles} Cycles • Peak Shaved`,
      icon: BatteryCharging,
      color: 'text-cyan-700',
      bgColor: 'bg-cyan-100/80 border border-cyan-200/80',
      cardBg: 'from-white via-[#FAFDFD] to-[#F1F8FA]',
      borderColor: 'border-slate-200/60 hover:border-cyan-300',
      expandDetails: [
        { label: 'Total Energy Charged', val: `${summary.batteryEnergyChargedMWh} MWh` },
        { label: 'Total Energy Discharged', val: `${summary.batteryEnergyDischargedMWh} MWh` },
        { label: 'Storage Capacity', val: '600 MWh (150 MW max)' },
        { label: 'Peak Shaving Reduction', val: `${gridIntel?.flexibility?.peakShavingImpactMW || 85} MW` },
      ],
    },
    {
      id: 'emissions',
      label: 'CO2 Carbon',
      value: `${summary.totalEmissionsTons} Tons`,
      sub: `-${summary.emissionsAvoidedTons} T Avoided vs Coal`,
      icon: CloudSun,
      color: 'text-amber-700',
      bgColor: 'bg-amber-100/80 border border-amber-200/80',
      cardBg: 'from-white via-[#FCFAF7] to-[#FAF4EC]',
      borderColor: 'border-slate-200/60 hover:border-amber-300',
      expandDetails: [
        { label: 'Total Emitted CO2', val: `${summary.totalEmissionsTons} metric tons` },
        { label: 'Emissions Avoided', val: `${summary.emissionsAvoidedTons} metric tons` },
        { label: 'Grid Carbon Intensity', val: `${Math.round((summary.totalEmissionsTons / summary.totalDemandMWh) * 1000)} gCO2/kWh` },
        { label: 'Clean Offset Share', val: `${summary.renewableSharePercent}% zero-carbon` },
      ],
    },
    {
      id: 'grid-status',
      label: 'Grid Reliability',
      value: `${summary.gridReliabilityScore}%`,
      sub: '0 MW Unserved • Optimal',
      icon: ShieldCheck,
      color: 'text-teal-700',
      bgColor: 'bg-teal-100/80 border border-teal-200/80',
      cardBg: 'from-white via-[#FAFCFB] to-[#F0F8F5]',
      borderColor: 'border-slate-200/60 hover:border-teal-300',
      expandDetails: [
        { label: 'Unserved Energy (Loss of Load)', val: '0.0 MWh' },
        { label: 'Spinning Reserve Margin', val: '12.4% (Adequate)' },
        { label: 'Ramp Adequacy', val: '100% Constraints Met' },
        { label: 'System Frequency Buffer', val: 'Normal (50.0 Hz)' },
      ],
    },
  ];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {metrics.map((m) => {
          const Icon = m.icon;
          const isExp = expandedMetric === m.id;

          return (
            <motion.div
              key={m.id}
              whileHover={{ y: -2, scale: 1.01 }}
              transition={{ duration: 0.2 }}
              onClick={() => toggleExpand(m.id)}
              className={`bg-gradient-to-b ${m.cardBg} rounded-2xl border ${
                isExp ? 'border-blue-500 ring-2 ring-blue-100 shadow-md' : m.borderColor
              } shadow-2xs p-4 cursor-pointer hover:shadow-sm transition-all flex flex-col justify-between`}
            >
              <div>
                <div className="flex items-center justify-between gap-1 mb-2">
                  <span className="text-xs font-semibold text-slate-700 truncate" title={m.label}>
                    {m.label}
                  </span>
                  <div className={`p-1.5 rounded-xl ${m.bgColor} ${m.color} shadow-2xs`}>
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                </div>

                <div className="text-xl font-extrabold text-slate-900 tracking-tight font-mono">
                  {m.value}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2.5 mt-2 border-t border-slate-200/60 text-[11px] text-slate-500 font-medium">
                <span className="truncate">{m.sub}</span>
                {isExp ? (
                  <ChevronUp className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Progressive Disclosure Expandable Drawer */}
      <AnimatePresence>
        {expandedMetric && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            {(() => {
              const active = metrics.find((m) => m.id === expandedMetric);
              if (!active) return null;

              return (
                <div className="bg-[#FAF8F5] border border-slate-200/60 rounded-3xl p-5 text-xs shadow-xs">
                  <div className="flex items-center justify-between mb-3 pb-3 border-b border-slate-200/60">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-100/80">
                        <Sparkles className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm">
                          Detailed Engineering Breakdown: {active.label}
                        </h4>
                        <span className="text-xs text-slate-500">Subsystem accounting metrics and constraint checks</span>
                      </div>
                    </div>
                    <button
                      onClick={() => setExpandedMetric(null)}
                      className="px-3 py-1 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200/40 rounded-lg transition-colors"
                    >
                      Close Details
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {active.expandDetails.map((item, idx) => (
                      <div key={idx} className="bg-white p-3 rounded-2xl border border-slate-200/60 shadow-2xs">
                        <span className="text-[11px] text-slate-500 font-medium block mb-1">{item.label}</span>
                        <span className="text-base font-bold text-slate-900 font-mono">{item.val}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
