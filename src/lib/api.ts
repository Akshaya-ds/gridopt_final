import {
  HourlyForecastItem,
  HourlyRenewableItem,
  HourlyDispatchResult,
  OptimizationSummary,
  GridIntelligenceData,
  ExplanationItem,
  GeneratorConfig,
  BatteryConfig,
  SimulationParams,
  SimulationComparison,
  QuantumScenarioPayload,
  QuantumOptResult,
} from '../types';

export interface OptimizeApiResponse {
  dispatch: HourlyDispatchResult[];
  summary: OptimizationSummary;
  generators: GeneratorConfig[];
  battery: BatteryConfig;
  gridIntelligence: GridIntelligenceData;
  explanations: ExplanationItem[];
}

export interface ForecastApiResponse {
  forecast: HourlyForecastItem[];
  metrics: {
    peakDemandMW: number;
    peakHour: string;
    averageDemandMW: number;
    minimumDemandMW: number;
    minimumHour: string;
    totalDemandMWh: number;
    loadFactor: number;
    demandTrend: string;
    modelType: string;
    modelAccuracyMape: number;
  };
}

export interface RenewablesApiResponse {
  renewables: HourlyRenewableItem[];
  metrics: {
    totalSolarMWh: number;
    totalWindMWh: number;
    totalHydroMWh: number;
    totalRenewableMWh: number;
    peakSolarMW: number;
    peakSolarHour: string;
    peakWindMW: number;
    peakWindHour: string;
    peakHydroMW: number;
    peakRenewableMW: number;
    peakRenewableHour: string;
    solarSharePercent: number;
    windSharePercent: number;
    hydroSharePercent: number;
  };
}

export const api = {
  async getForecast(modifier: number = 1.0): Promise<ForecastApiResponse> {
    const res = await fetch(`/api/forecast?modifier=${modifier}`);
    if (!res.ok) throw new Error('Failed to fetch forecast data');
    return res.json();
  },

  async getRenewables(solar: number = 1.0, wind: number = 1.0, hydro: number = 1.0): Promise<RenewablesApiResponse> {
    const res = await fetch(`/api/renewables?solar=${solar}&wind=${wind}&hydro=${hydro}`);
    if (!res.ok) throw new Error('Failed to fetch renewables data');
    return res.json();
  },

  async getGenerators(): Promise<{ generators: GeneratorConfig[] }> {
    const res = await fetch('/api/generators');
    if (!res.ok) throw new Error('Failed to fetch generators');
    return res.json();
  },

  async getBattery(): Promise<{ battery: BatteryConfig }> {
    const res = await fetch('/api/battery');
    if (!res.ok) throw new Error('Failed to fetch battery settings');
    return res.json();
  },

  async getOptimization(): Promise<OptimizeApiResponse> {
    return this.runOptimization();
  },

  async getGridIntelligence(): Promise<GridIntelligenceData> {
    const opt = await this.runOptimization();
    return opt.gridIntelligence;
  },

  async getExplanations(): Promise<{ items: ExplanationItem[] }> {
    const opt = await this.runOptimization();
    return { items: opt.explanations };
  },

  async runOptimization(payload?: {
    forecast?: HourlyForecastItem[];
    renewables?: HourlyRenewableItem[];
    generators?: GeneratorConfig[];
    battery?: BatteryConfig;
    carbonTaxPerTon?: number;
  }): Promise<OptimizeApiResponse> {
    const res = await fetch('/api/optimize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {}),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Optimization failed');
    }
    return res.json();
  },

  async runSimulation(params: SimulationParams): Promise<SimulationComparison> {
    const res = await fetch('/api/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Simulation failed');
    }
    return res.json();
  },

  async runQuantumOptimization(payload: QuantumScenarioPayload): Promise<QuantumOptResult> {
    const res = await fetch('/api/quantum-optimize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Quantum optimization failed');
    }
    return res.json();
  },
};
