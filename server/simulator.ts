import {
  SimulationParams,
  SimulationComparison,
  GeneratorConfig,
  BatteryConfig,
} from '../src/types';
import { generateDemandForecast } from './forecasting';
import { generateRenewablesData } from './renewables';
import { runOptimization } from './optimizer';
import { DEFAULT_GENERATORS, DEFAULT_BATTERY } from './data';

export function runSimulation(params: SimulationParams): SimulationComparison {
  // 1. Run Baseline (Standard parameters)
  const baselineForecast = generateDemandForecast(1.0);
  const baselineRenewables = generateRenewablesData(1.0, 1.0, 1.0);
  const baselineOpt = runOptimization({
    forecast: baselineForecast.forecast,
    renewables: baselineRenewables.renewables,
    generators: DEFAULT_GENERATORS,
    battery: DEFAULT_BATTERY,
    carbonTaxPerTon: 0,
  });

  // 2. Run Scenario with modified inputs
  const scenarioDemandMod = params.demandModifier ?? 1.0;
  const scenarioSolarMod = params.solarModifier ?? 1.0;
  const scenarioWindMod = params.windModifier ?? 1.0;
  const scenarioHydroMod = params.hydroModifier ?? 1.0;
  const batteryCapMod = params.batteryCapacityModifier ?? 1.0;
  const disabledGens = new Set(params.disabledGenerators || []);

  const scenarioForecast = generateDemandForecast(scenarioDemandMod);
  const scenarioRenewables = generateRenewablesData(scenarioSolarMod, scenarioWindMod, scenarioHydroMod);

  const scenarioGenerators: GeneratorConfig[] = DEFAULT_GENERATORS.map(g => ({
    ...g,
    available: !disabledGens.has(g.id),
  }));

  const scenarioBattery: BatteryConfig = {
    ...DEFAULT_BATTERY,
    capacity: DEFAULT_BATTERY.capacity * batteryCapMod,
    maxChargePower: DEFAULT_BATTERY.maxChargePower * (batteryCapMod === 0 ? 0 : Math.min(2, Math.max(0.5, batteryCapMod))),
    maxDischargePower: DEFAULT_BATTERY.maxDischargePower * (batteryCapMod === 0 ? 0 : Math.min(2, Math.max(0.5, batteryCapMod))),
  };

  const scenarioOpt = runOptimization({
    forecast: scenarioForecast.forecast,
    renewables: scenarioRenewables.renewables,
    generators: scenarioGenerators,
    battery: scenarioBattery,
    carbonTaxPerTon: params.carbonTaxPerTon || 0,
  });

  // 3. Compute Delta Metrics
  const baseCost = baselineOpt.summary.totalOperatingCost;
  const scenCost = scenarioOpt.summary.totalOperatingCost;
  const costDeltaAbs = scenCost - baseCost;
  const costDeltaPct = baseCost > 0 ? Math.round(((costDeltaAbs) / baseCost) * 1000) / 10 : 0;

  const baseEmiss = baselineOpt.summary.totalEmissionsTons;
  const scenEmiss = scenarioOpt.summary.totalEmissionsTons;
  const emissDeltaAbs = Math.round((scenEmiss - baseEmiss) * 10) / 10;
  const emissDeltaPct = baseEmiss > 0 ? Math.round(((emissDeltaAbs) / baseEmiss) * 1000) / 10 : 0;

  const baseCurt = baselineOpt.summary.totalCurtailedMWh;
  const scenCurt = scenarioOpt.summary.totalCurtailedMWh;
  const curtDeltaAbs = Math.round((scenCurt - baseCurt) * 10) / 10;
  const curtDeltaPct = baseCurt > 0 ? Math.round(((curtDeltaAbs) / baseCurt) * 1000) / 10 : (scenCurt > 0 ? 100 : 0);

  const peakThermalDeltaMW = scenarioOpt.summary.peakThermalMW - baselineOpt.summary.peakThermalMW;
  const renewableShareDeltaPercent = Math.round((scenarioOpt.summary.renewableSharePercent - baselineOpt.summary.renewableSharePercent) * 10) / 10;

  // 4. Generate Scenario Insights
  const scenarioInsights: string[] = [];

  if (costDeltaAbs > 0) {
    scenarioInsights.push(`Total grid operating cost increased by $${Math.abs(costDeltaAbs).toLocaleString()} (+${costDeltaPct}%) compared to baseline.`);
  } else if (costDeltaAbs < 0) {
    scenarioInsights.push(`Total grid operating cost decreased by $${Math.abs(costDeltaAbs).toLocaleString()} (${costDeltaPct}%) compared to baseline.`);
  } else {
    scenarioInsights.push(`Operating cost remained virtually unchanged under this scenario configuration.`);
  }

  if (disabledGens.size > 0) {
    const trippedNames = DEFAULT_GENERATORS.filter(g => disabledGens.has(g.id)).map(g => g.name).join(', ');
    scenarioInsights.push(`Outage on [${trippedNames}] forced re-dispatch onto higher-marginal-cost peakers, shifting thermal burden across available units.`);
  }

  if (batteryCapMod === 0) {
    scenarioInsights.push(`Removing battery storage increased evening thermal peak demand and raised startup cycling costs.`);
  } else if (batteryCapMod >= 1.5) {
    scenarioInsights.push(`Expanded ${scenarioBattery.capacity} MWh battery capacity absorbed additional midday surplus and smoothed evening thermal ramping.`);
  }

  if (scenarioSolarMod > 1.2 || scenarioWindMod > 1.2) {
    if (scenCurt > 0) {
      scenarioInsights.push(`High renewable penetration triggered ${scenCurt} MWh of curtailment due to grid absorption and battery charging power limits.`);
    } else {
      scenarioInsights.push(`High renewable generation elevated clean energy share to ${scenarioOpt.summary.renewableSharePercent}% with zero curtailment.`);
    }
  }

  if (emissDeltaAbs < 0) {
    scenarioInsights.push(`CO2 emissions dropped by ${Math.abs(emissDeltaAbs)} tons (${emissDeltaPct}%), accelerating decarbonization.`);
  }

  return {
    baselineSummary: baselineOpt.summary,
    scenarioSummary: scenarioOpt.summary,
    baselineDispatch: baselineOpt.dispatch,
    scenarioDispatch: scenarioOpt.dispatch,
    delta: {
      costDeltaPercent: costDeltaPct,
      costDeltaAbsolute: costDeltaAbs,
      emissionsDeltaPercent: emissDeltaPct,
      emissionsDeltaAbsolute: emissDeltaAbs,
      curtailmentDeltaPercent: curtDeltaPct,
      curtailmentDeltaAbsolute: curtDeltaAbs,
      peakThermalDeltaMW,
      renewableShareDeltaPercent,
    },
    scenarioInsights,
  };
}
