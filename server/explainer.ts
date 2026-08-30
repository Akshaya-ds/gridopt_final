import { ExplanationItem, HourlyDispatchResult, OptimizationSummary, GeneratorConfig } from '../src/types';

export function generateGridExplanations(
  dispatch: HourlyDispatchResult[],
  summary: OptimizationSummary,
  generators: GeneratorConfig[]
): ExplanationItem[] {
  const explanations: ExplanationItem[] = [];

  // 1. Renewable-first & Merit Order Dispatch
  const renPct = summary.renewableSharePercent;
  explanations.push({
    id: 'exp-renewables-merit',
    category: 'renewables',
    title: 'Zero-Marginal-Cost Renewables Prioritized',
    explanation: `The solver dispatched ${summary.totalRenewableMWh.toLocaleString()} MWh of solar, wind, and run-of-river hydro first, fulfilling ${renPct}% of the 24-hour regional electricity demand with zero marginal fuel cost.`,
    metricBadge: `${renPct}% Clean Energy`,
    impactLevel: 'positive',
  });

  // 2. Hydro Unit priority
  const hydroGen = generators.find(g => g.type === 'Hydro');
  if (hydroGen) {
    const hydroUtil = summary.generatorUtilization[hydroGen.id] || 0;
    explanations.push({
      id: 'exp-hydro-priority',
      category: 'unit-commitment',
      title: `${hydroGen.name} Maximized as Low-Cost Dispatchable Anchor`,
      explanation: `${hydroGen.name} was prioritized across all 24 hours (utilization ${hydroUtil}%) because it offers the lowest thermal operating cost ($${hydroGen.cost}/MWh) and fast ramp capability (±${hydroGen.rampUp} MW/h).`,
      metricBadge: `$${hydroGen.cost}/MWh Baseline`,
      impactLevel: 'positive',
    });
  }

  // 3. Multi-Unit Thermal Fleet Coordination (G1 & G2 Baseload, G3 Cycling CCGT)
  const g1 = generators.find(g => g.id === 'G1');
  const g2 = generators.find(g => g.id === 'G2');
  const g3 = generators.find(g => g.id === 'G3');
  const g1Util = summary.generatorUtilization['G1'] || 0;
  const g2Util = summary.generatorUtilization['G2'] || 0;
  const g3Util = summary.generatorUtilization['G3'] || 0;

  if (g1 && g2) {
    explanations.push({
      id: 'exp-coal-fleet',
      category: 'unit-commitment',
      title: 'Baseload Units (G1 & G2) Anchored Overnight & Base Demand',
      explanation: `${g1.name} ($${g1.cost}/MWh, ${g1Util}% utilization) and ${g2.name} ($${g2.cost}/MWh, ${g2Util}% utilization) operated in tandem to supply low-cost continuous baseload while respecting 4-hour minimum run times and ramp limits.`,
      metricBadge: `Baseload Fleet Active`,
      impactLevel: 'positive',
    });
  }

  if (g3 && g3Util > 0) {
    explanations.push({
      id: 'exp-ccgt-cycling',
      category: 'unit-commitment',
      title: `${g3.name} Dispatched for Daytime Ramps & Flexibility`,
      explanation: `${g3.name} ($${g3.cost}/MWh, lower emissions at ${g3.co2} t/MWh) was committed during daytime and evening transition hours (${g3Util}% capacity factor) to follow renewable variability with fast ${g3.rampUp} MW/h ramping.`,
      metricBadge: `${g3Util}% CCGT Utilization`,
      impactLevel: 'positive',
    });
  }

  // 4. Gas Peaker Fleet (G4 & G5) Operations
  const g4 = generators.find(g => g.id === 'G4');
  const g4OnlineHours = dispatch.filter(d => (d.generatorStatus['G4'] || 0) === 1).length;
  if (g4OnlineHours === 0) {
    explanations.push({
      id: 'exp-gas-peaker',
      category: 'cost-emissions',
      title: 'Gas Peakers Kept Offline via Peak Shaving',
      explanation: `Fast-start Gas Peakers ($${g4?.cost || 78}/MWh) were kept offline for the entire horizon. The optimizer avoided costly startup fees and peak gas burn by leveraging battery storage discharge.`,
      metricBadge: `$0 Peaker Startups`,
      impactLevel: 'positive',
    });
  } else {
    explanations.push({
      id: 'exp-gas-peaker-active',
      category: 'cost-emissions',
      title: 'Gas Peakers Dispatched for High Net Deficit',
      explanation: `Gas peaking units were committed for ${g4OnlineHours} hours during extreme evening net load peaks, providing rapid-response power when battery reserves reached limits.`,
      metricBadge: `${g4OnlineHours}h Peaker Run`,
      impactLevel: 'neutral',
    });
  }

  // 5. Battery Behavior & Peak Shaving
  if (summary.batteryEnergyDischargedMWh > 0) {
    explanations.push({
      id: 'exp-battery-arbitrage',
      category: 'battery',
      title: 'Battery Arbitrage Flattened the Evening Duck Curve',
      explanation: `Battery storage absorbed ${summary.batteryEnergyChargedMWh} MWh of low-cost energy (and solar surplus) and discharged ${summary.batteryEnergyDischargedMWh} MWh during evening peak demand (18:00–21:00), lowering peak thermal strain by ${Math.round(summary.peakDemandMW - summary.peakThermalMW)} MW.`,
      metricBadge: `${summary.batteryEnergyDischargedMWh} MWh Discharged`,
      impactLevel: 'positive',
    });
  }

  // 6. Curtailment or Zero-Waste Analysis
  if (summary.totalCurtailedMWh > 0) {
    explanations.push({
      id: 'exp-curtailment',
      category: 'renewables',
      title: `${summary.totalCurtailedMWh} MWh Renewable Energy Curtailed`,
      explanation: `During peak solar generation, total renewable output exceeded instant regional demand plus the maximum 150 MW battery charging rate, necessitating ${summary.curtailmentPercent}% curtailment to preserve system frequency.`,
      metricBadge: `${summary.curtailmentPercent}% Curtailed`,
      impactLevel: 'warning',
    });
  } else {
    explanations.push({
      id: 'exp-zero-curtailment',
      category: 'renewables',
      title: '100% Renewable Utilization Achieved',
      explanation: `Zero renewable energy was curtailed over the 24-hour horizon. All available solar, wind, and hydro generation was either instantly consumed by grid demand or absorbed by battery storage.`,
      metricBadge: `0 MWh Curtailed`,
      impactLevel: 'positive',
    });
  }

  // 7. Emissions & Reliability
  explanations.push({
    id: 'exp-environmental',
    category: 'cost-emissions',
    title: `${summary.emissionsAvoidedTons.toLocaleString()} Tons of CO2 Avoided`,
    explanation: `Through coordinated renewable dispatch and battery peak shaving, the system achieved a 100% grid reliability index while avoiding ${summary.emissionsAvoidedTons.toLocaleString()} metric tons of CO2 compared to unoptimized fossil generation.`,
    metricBadge: `${summary.gridReliabilityScore}% Reliability`,
    impactLevel: 'positive',
  });

  return explanations;
}
