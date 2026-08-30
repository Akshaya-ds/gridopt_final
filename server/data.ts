import { GeneratorConfig, BatteryConfig } from '../src/types';

export const DEFAULT_GENERATORS: GeneratorConfig[] = [
  {
    id: 'G1',
    type: 'Coal',
    name: 'Coal Unit 1 (Baseload)',
    minMw: 80,
    maxMw: 280,
    cost: 44,
    startupCost: 2200,
    co2: 0.82,
    rampUp: 90,
    rampDown: 90,
    minUpTime: 4,
    minDownTime: 4,
    initialStatus: 1,
    available: true,
  },
  {
    id: 'G2',
    type: 'Coal',
    name: 'Coal Unit 2 (Intermediate)',
    minMw: 60,
    maxMw: 220,
    cost: 50,
    startupCost: 1800,
    co2: 0.82,
    rampUp: 80,
    rampDown: 80,
    minUpTime: 4,
    minDownTime: 4,
    initialStatus: 1,
    available: true,
  },
  {
    id: 'G3',
    type: 'Gas',
    name: 'Combined Cycle Gas (CCGT)',
    minMw: 40,
    maxMw: 260,
    cost: 66,
    startupCost: 850,
    co2: 0.44,
    rampUp: 140,
    rampDown: 140,
    minUpTime: 2,
    minDownTime: 2,
    initialStatus: 0,
    available: true,
  },
  {
    id: 'G4',
    type: 'Gas',
    name: 'Gas Peaker 1 (Fast-Start)',
    minMw: 20,
    maxMw: 180,
    cost: 82,
    startupCost: 450,
    co2: 0.42,
    rampUp: 180,
    rampDown: 180,
    minUpTime: 1,
    minDownTime: 1,
    initialStatus: 0,
    available: true,
  },
  {
    id: 'G5',
    type: 'Gas',
    name: 'Gas Peaker 2 (Quick-Response)',
    minMw: 20,
    maxMw: 140,
    cost: 94,
    startupCost: 350,
    co2: 0.42,
    rampUp: 180,
    rampDown: 180,
    minUpTime: 1,
    minDownTime: 1,
    initialStatus: 0,
    available: true,
  },
];

export const DEFAULT_BATTERY: BatteryConfig = {
  maxChargePower: 150,
  maxDischargePower: 150,
  capacity: 600,
  minSoc: 10,
  maxSoc: 90,
  initialSoc: 50,
  chargeEfficiency: 0.95,
  dischargeEfficiency: 0.95,
  selfDischargeRate: 0.001,
};

// Deterministic 24-hour baseline hourly parameters
// Reflects realistic regional grid (e.g. 500MW night base up to 1050MW evening peak)
export const BASELINE_24H_DEMAND: number[] = [
  540, 510, 485, 470, 490, 560, 
  680, 810, 890, 930, 915, 890, 
  870, 860, 880, 920, 970, 1030, 
  1050, 1020, 950, 840, 720, 610
];

export const BASELINE_24H_SOLAR: number[] = [
  0, 0, 0, 0, 0, 15,
  70, 160, 260, 330, 370, 390,
  380, 350, 290, 200, 100, 30,
  0, 0, 0, 0, 0, 0
];

export const BASELINE_24H_WIND: number[] = [
  140, 145, 150, 135, 120, 110,
  95, 85, 75, 70, 65, 70,
  80, 90, 100, 110, 125, 140,
  155, 165, 170, 160, 150, 145
];

export const BASELINE_24H_HYDRO: number[] = [
  60, 60, 55, 55, 55, 60,
  70, 85, 90, 90, 85, 80,
  80, 80, 85, 90, 95, 100,
  100, 95, 90, 80, 70, 65
];

export const BASELINE_24H_TEMPERATURE: number[] = [
  18, 17, 17, 16, 16, 18,
  20, 23, 26, 28, 30, 31,
  32, 32, 31, 30, 28, 26,
  24, 23, 21, 20, 19, 18
];
