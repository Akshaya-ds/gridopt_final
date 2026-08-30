export interface GeneratorConfig {
  id: string;
  type: 'Coal' | 'Gas' | 'Hydro';
  name: string;
  minMw: number;
  maxMw: number;
  cost: number;        // $/MWh
  startupCost: number; // $
  co2: number;         // tCO2/MWh
  rampUp: number;      // MW/h
  rampDown: number;    // MW/h
  minUpTime: number;   // hours
  minDownTime: number; // hours
  initialStatus: number; // 1 or 0
  available?: boolean; // outage simulator flag
}

export interface BatteryConfig {
  maxChargePower: number;    // MW
  maxDischargePower: number; // MW
  capacity: number;          // MWh
  minSoc: number;            // % (e.g. 10)
  maxSoc: number;            // % (e.g. 90)
  initialSoc: number;        // % (e.g. 50)
  chargeEfficiency: number;  // 0.95
  dischargeEfficiency: number; // 0.95
  selfDischargeRate: number; // per hour (0.001)
}

export interface HourlyForecastItem {
  hour: number;
  timeLabel: string;
  demand: number;           // MW
  demandLower: number;      // MW
  demandUpper: number;      // MW
  temperature: number;      // °C
  industrialLoad: number;   // MW
  residentialLoad: number;  // MW
}

export interface HourlyRenewableItem {
  hour: number;
  timeLabel: string;
  solar: number;            // MW
  wind: number;             // MW
  hydro: number;            // MW
  totalRenewable: number;   // MW
}

export interface HourlyDispatchResult {
  hour: number;
  timeLabel: string;
  demand: number;
  solar: number;
  wind: number;
  hydro: number;
  totalRenewable: number;
  renewableUsed: number;
  curtailment: number;
  netDemand: number;
  batteryCharge: number;
  batteryDischarge: number;
  batterySoc: number;        // %
  batteryEnergy: number;     // MWh
  generatorOutput: Record<string, number>; // id -> MW
  generatorStatus: Record<string, number>; // id -> 1/0
  generatorStartup: Record<string, number>; // id -> 1/0
  totalThermal: number;      // MW from Coal + Gas
  totalGeneration: number;   // MW
  unservedEnergy: number;    // MW
  hourlyCost: number;        // $
  hourlyEmissions: number;   // tCO2
  systemMarginalPrice: number; // $/MWh
}

export interface OptimizationSummary {
  totalDemandMWh: number;
  totalRenewableMWh: number;
  renewableSharePercent: number;
  totalThermalMWh: number;
  totalOperatingCost: number;
  fuelCost: number;
  startupCost: number;
  totalEmissionsTons: number;
  emissionsAvoidedTons: number;
  totalCurtailedMWh: number;
  curtailmentPercent: number;
  batteryEnergyChargedMWh: number;
  batteryEnergyDischargedMWh: number;
  batteryCycles: number;
  peakDemandMW: number;
  peakNetDemandMW: number;
  peakThermalMW: number;
  averageDemandMW: number;
  minimumDemandMW: number;
  generatorUtilization: Record<string, number>; // id -> %
  unservedEnergyTotalMWh: number;
  gridReliabilityScore: number; // 0-100%
  averageCostPerMWh: number;
}

export interface GridIntelligenceData {
  condition: {
    peakDemand: number;
    averageDemand: number;
    minimumDemand: number;
    totalRenewableGen: number;
    peakRenewableHour: string;
    maxDeficitMW: number;
    maxSurplusMW: number;
    deficitHoursCount: number;
    surplusHoursCount: number;
    netLoadRampMax: number;
  };
  generationMix: {
    solarPercent: number;
    windPercent: number;
    hydroPercent: number;
    coalPercent: number;
    gasPercent: number;
    cleanEnergyShare: number;
    thermalShare: number;
  };
  flexibility: {
    batteryTotalCharged: number;
    batteryTotalDischarged: number;
    batteryPeakChargeHour: string;
    batteryPeakDischargeHour: string;
    minSoc: number;
    maxSoc: number;
    peakShavingImpactMW: number;
    roundtripLossesMWh: number;
  };
  efficiency: {
    totalCost: number;
    fuelCost: number;
    startupCost: number;
    costPerMWh: number;
    totalEmissions: number;
    emissionsAvoided: number;
    curtailedEnergyMWh: number;
    curtailmentRate: number;
    avgCapacityFactor: number;
  };
}

export interface ExplanationItem {
  id: string;
  category: 'unit-commitment' | 'battery' | 'renewables' | 'cost-emissions' | 'reliability';
  title: string;
  explanation: string;
  metricBadge?: string;
  impactLevel: 'positive' | 'neutral' | 'warning';
}

export interface SimulationParams {
  demandModifier: number;      // e.g. 1.0 (100%), 1.15 (+15%), 0.85 (-15%)
  solarModifier: number;       // e.g. 1.0, 1.25, 0.7
  windModifier: number;        // e.g. 1.0, 1.3, 0.5
  hydroModifier: number;       // e.g. 1.0
  batteryCapacityModifier: number; // e.g. 1.0, 0.0 (no battery), 2.0 (doubled)
  disabledGenerators?: string[]; // IDs of tripped/offline generators
  carbonTaxPerTon?: number;    // $/tCO2
  scenarioName?: string;
}

export interface SimulationComparison {
  baselineSummary: OptimizationSummary;
  scenarioSummary: OptimizationSummary;
  baselineDispatch: HourlyDispatchResult[];
  scenarioDispatch: HourlyDispatchResult[];
  delta: {
    costDeltaPercent: number;
    costDeltaAbsolute: number;
    emissionsDeltaPercent: number;
    emissionsDeltaAbsolute: number;
    curtailmentDeltaPercent: number;
    curtailmentDeltaAbsolute: number;
    peakThermalDeltaMW: number;
    renewableShareDeltaPercent: number;
  };
  scenarioInsights: string[];
}
