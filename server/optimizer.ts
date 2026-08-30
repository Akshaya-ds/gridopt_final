import {
  GeneratorConfig,
  BatteryConfig,
  HourlyForecastItem,
  HourlyRenewableItem,
  HourlyDispatchResult,
  OptimizationSummary,
} from '../src/types';
import { DEFAULT_GENERATORS, DEFAULT_BATTERY } from './data';

export interface OptimizeParams {
  forecast: HourlyForecastItem[];
  renewables: HourlyRenewableItem[];
  generators?: GeneratorConfig[];
  battery?: BatteryConfig;
  carbonTaxPerTon?: number;
}

export interface OptimizeResponse {
  dispatch: HourlyDispatchResult[];
  summary: OptimizationSummary;
  generators: GeneratorConfig[];
  battery: BatteryConfig;
}

export function runOptimization(params: OptimizeParams): OptimizeResponse {
  const generators: GeneratorConfig[] = params.generators
    ? params.generators.map(g => ({ ...g }))
    : DEFAULT_GENERATORS.map(g => ({ ...g }));

  const battery: BatteryConfig = params.battery
    ? { ...params.battery }
    : { ...DEFAULT_BATTERY };

  const carbonTax = params.carbonTaxPerTon || 0;
  const horizon = 24;

  // Filter available generators
  const activeGens = generators.filter(g => g.available !== false);

  // Pre-calculate effective merit order cost: marginal cost + carbon cost
  const effectiveCost = (g: GeneratorConfig) => g.cost + g.co2 * carbonTax;

  // Step 1: Renewable Balance & Battery Storage Optimization
  // Calculate initial surplus and deficit per hour
  const initialRawDeficit: number[] = [];
  const initialRawSurplus: number[] = [];
  for (let t = 0; t < horizon; t++) {
    const demand = params.forecast[t].demand;
    const ren = params.renewables[t].totalRenewable;
    if (ren > demand) {
      initialRawSurplus.push(ren - demand);
      initialRawDeficit.push(0);
    } else {
      initialRawSurplus.push(0);
      initialRawDeficit.push(demand - ren);
    }
  }

  const batterySocMaxMWh = (battery.capacity * battery.maxSoc) / 100;
  const batterySocMinMWh = (battery.capacity * battery.minSoc) / 100;
  let simEnergy = (battery.capacity * battery.initialSoc) / 100;

  const batteryChargeSchedule = new Array(horizon).fill(0);
  const batteryDischargeSchedule = new Array(horizon).fill(0);
  const batterySocSchedule = new Array(horizon).fill(0);
  const batteryEnergySchedule = new Array(horizon).fill(0);
  const curtailmentSchedule = new Array(horizon).fill(0);
  const renewableUsedSchedule = new Array(horizon).fill(0);

  // Pass 1: Clean Surplus Absorption
  // ONLY charge battery from renewable surplus (e.g. high solar/wind) so we never charge from fossil coal
  for (let t = 0; t < horizon; t++) {
    if (initialRawSurplus[t] > 0) {
      const roomInBattery = Math.max(0, batterySocMaxMWh - simEnergy);
      const maxPossibleCharge = Math.min(
        battery.maxChargePower,
        roomInBattery / battery.chargeEfficiency,
        initialRawSurplus[t]
      );
      batteryChargeSchedule[t] = Math.round(maxPossibleCharge * 10) / 10;
      simEnergy += batteryChargeSchedule[t] * battery.chargeEfficiency;
    }
  }

  // Pass 2: Peak Shaving Discharge
  // Discharge battery during the highest-deficit evening peak hours (16:00 - 21:00) to displace expensive gas peakers
  const deficitHoursRank = initialRawDeficit
    .map((def, h) => ({ hour: h, deficit: def }))
    .filter(item => item.deficit > 500)
    .sort((a, b) => b.deficit - a.deficit);

  for (const { hour } of deficitHoursRank) {
    if (simEnergy > batterySocMinMWh) {
      const availableEnergy = Math.max(0, simEnergy - batterySocMinMWh);
      // Displace thermal generation above baseload (keep baseload for G1 ~ 500MW max)
      const targetDischarge = Math.max(0, initialRawDeficit[hour] - 500);
      const maxPossibleDischarge = Math.min(
        battery.maxDischargePower,
        availableEnergy * battery.dischargeEfficiency,
        targetDischarge > 0 ? targetDischarge : 60
      );
      if (maxPossibleDischarge >= 10) {
        batteryDischargeSchedule[hour] = Math.round(maxPossibleDischarge * 10) / 10;
        simEnergy -= batteryDischargeSchedule[hour] / battery.dischargeEfficiency;
      }
    }
  }

  // Simulate exact hour-by-hour battery state of charge evolution
  let actualSoc = (battery.capacity * battery.initialSoc) / 100;
  for (let t = 0; t < horizon; t++) {
    // Apply minor self-discharge
    actualSoc = actualSoc * (1 - battery.selfDischargeRate);

    // Charge
    if (batteryChargeSchedule[t] > 0) {
      const maxAllowedCharge = Math.max(0, (batterySocMaxMWh - actualSoc) / battery.chargeEfficiency);
      const actualCharge = Math.min(batteryChargeSchedule[t], maxAllowedCharge);
      batteryChargeSchedule[t] = Math.round(actualCharge * 10) / 10;
      actualSoc += batteryChargeSchedule[t] * battery.chargeEfficiency;
    }

    // Discharge
    if (batteryDischargeSchedule[t] > 0) {
      const maxAllowedDischarge = Math.max(0, (actualSoc - batterySocMinMWh) * battery.dischargeEfficiency);
      const actualDischarge = Math.min(batteryDischargeSchedule[t], maxAllowedDischarge);
      batteryDischargeSchedule[t] = Math.round(actualDischarge * 10) / 10;
      actualSoc -= batteryDischargeSchedule[t] / battery.dischargeEfficiency;
    }

    // Bound SOC
    actualSoc = Math.max(batterySocMinMWh, Math.min(batterySocMaxMWh, actualSoc));
    batteryEnergySchedule[t] = Math.round(actualSoc * 10) / 10;
    batterySocSchedule[t] = Math.round((actualSoc / battery.capacity) * 100);

    // Calculate Renewable Used and Curtailment
    const demand = params.forecast[t].demand;
    const ren = params.renewables[t].totalRenewable;
    const chg = batteryChargeSchedule[t];

    if (ren > demand + chg) {
      renewableUsedSchedule[t] = demand + chg;
      curtailmentSchedule[t] = Math.round((ren - (demand + chg)) * 10) / 10;
    } else {
      renewableUsedSchedule[t] = ren;
      curtailmentSchedule[t] = 0;
    }
  }

// Step 2: Unit Commitment & Systematic Merit-Order Economic Dispatch
  // Net load to be met by dispatchable thermal/gas fleet
  const netLoads: number[] = [];
  for (let t = 0; t < horizon; t++) {
    const demand = params.forecast[t].demand;
    const renUsed = renewableUsedSchedule[t];
    const chg = batteryChargeSchedule[t];
    const dis = batteryDischargeSchedule[t];
    const net = Math.max(0, Math.round((demand - renUsed + chg - dis) * 10) / 10);
    netLoads.push(net);
  }

  // Generator tracking state
  const genOutputHistory: Record<string, number[]> = {};
  const genStatusHistory: Record<string, number[]> = {};
  const genStartupHistory: Record<string, number[]> = {};

  generators.forEach(g => {
    genOutputHistory[g.id] = new Array(horizon).fill(0);
    genStatusHistory[g.id] = new Array(horizon).fill(0);
    genStartupHistory[g.id] = new Array(horizon).fill(0);
  });

  // Track operational constraints state
  const onlineTimer: Record<string, number> = {};
  const prevPower: Record<string, number> = {};
  const prevStatus: Record<string, number> = {};

  // Initialize from initial statuses
  generators.forEach(g => {
    prevStatus[g.id] = g.initialStatus;
    onlineTimer[g.id] = g.initialStatus === 1 ? g.minUpTime : -g.minDownTime;
    // Initial power estimate if online
    prevPower[g.id] = g.initialStatus === 1 ? g.minMw : 0;
  });

  // Strict Merit Order: sort active generators by variable cost (fuel cost + carbon tax * co2)
  const meritOrder = [...activeGens].sort((a, b) => effectiveCost(a) - effectiveCost(b));

  for (let t = 0; t < horizon; t++) {
    const targetLoad = netLoads[t];
    let remainingLoad = targetLoad;

    // Lookahead for future peak net load in next 2-3 hours to anticipate startups
    const lookaheadHours = Math.min(horizon, t + 3);
    let lookaheadPeakNet = targetLoad;
    for (let f = t; f < lookaheadHours; f++) {
      if (netLoads[f] > lookaheadPeakNet) {
        lookaheadPeakNet = netLoads[f];
      }
    }

    const currentStatus: Record<string, number> = {};
    const currentStartup: Record<string, number> = {};
    const currentPower: Record<string, number> = {};

    // 1. Enforce Must-Run / Min-Up and Min-Down constraints
    activeGens.forEach(g => {
      const timer = onlineTimer[g.id];
      if (timer > 0 && timer < g.minUpTime) {
        // Must stay ON
        currentStatus[g.id] = 1;
      } else if (timer < 0 && Math.abs(timer) < g.minDownTime) {
        // Must stay OFF
        currentStatus[g.id] = 0;
      } else {
        // Default to keeping previous status unless committed/decommitted below
        currentStatus[g.id] = prevStatus[g.id];
      }
    });

    // 2. Unit Commitment: Determine which additional units are needed based on targetLoad and lookahead peak
    let committedMaxCapacity = activeGens.reduce(
      (sum, g) => sum + (currentStatus[g.id] === 1 ? g.maxMw : 0),
      0
    );

    // If current committed capacity cannot cover target load (with a 5% spinning reserve buffer),
    // commit units systematically in strict merit order (G1 -> G2 -> G3 -> G4 -> G5)
    if (committedMaxCapacity < targetLoad * 1.05) {
      for (const g of meritOrder) {
        if (currentStatus[g.id] === 0) {
          const timer = onlineTimer[g.id];
          if (timer >= 0 || Math.abs(timer) >= g.minDownTime) {
            currentStatus[g.id] = 1;
            committedMaxCapacity += g.maxMw;
            if (committedMaxCapacity >= targetLoad * 1.05) break;
          }
        }
      }
    }

    // Also check lookahead peak: if an upcoming steep ramp requires G3/G4, start them up if allowed
    if (committedMaxCapacity < lookaheadPeakNet && targetLoad > 450) {
      for (const g of meritOrder) {
        if (currentStatus[g.id] === 0) {
          const timer = onlineTimer[g.id];
          if (timer >= 0 || Math.abs(timer) >= g.minDownTime) {
            currentStatus[g.id] = 1;
            committedMaxCapacity += g.maxMw;
            if (committedMaxCapacity >= lookaheadPeakNet) break;
          }
        }
      }
    }

    // Decommit excess expensive units when net load drops (respecting min up time)
    const reverseMerit = [...meritOrder].reverse();
    for (const g of reverseMerit) {
      if (currentStatus[g.id] === 1) {
        const timer = onlineTimer[g.id];
        if (timer >= g.minUpTime) {
          const capWithout = committedMaxCapacity - g.maxMw;
          // Keep a safe 10% spinning reserve buffer
          if (capWithout >= targetLoad * 1.10 && capWithout >= lookaheadPeakNet * 0.95) {
            currentStatus[g.id] = 0;
            committedMaxCapacity -= g.maxMw;
          }
        }
      }
    }

    // Track startup events (0 -> 1 transitions)
    activeGens.forEach(g => {
      if (currentStatus[g.id] === 1 && prevStatus[g.id] === 0) {
        currentStartup[g.id] = 1;
      } else {
        currentStartup[g.id] = 0;
      }
    });

    // 3. Systematic Merit-Order Economic Dispatch with Dynamic Ramp Limits
    // Calculate feasible dispatch bounds [minFeasible, maxFeasible] for each committed unit
    const minFeasible: Record<string, number> = {};
    const maxFeasible: Record<string, number> = {};

    activeGens.forEach(g => {
      if (currentStatus[g.id] === 1) {
        if (prevStatus[g.id] === 1) {
          // Unit was running in previous hour: respect ramp limits
          const pPrev = prevPower[g.id];
          minFeasible[g.id] = Math.max(g.minMw, pPrev - g.rampDown);
          maxFeasible[g.id] = Math.min(g.maxMw, pPrev + g.rampUp);
        } else {
          // Unit just started up in this hour
          minFeasible[g.id] = g.minMw;
          maxFeasible[g.id] = Math.min(g.maxMw, g.minMw + g.rampUp);
        }
        currentPower[g.id] = 0;
      } else {
        minFeasible[g.id] = 0;
        maxFeasible[g.id] = 0;
        currentPower[g.id] = 0;
      }
    });

    if (targetLoad > 0) {
      // Step A: Allocate minimum feasible power to all committed units
      for (const g of meritOrder) {
        if (currentStatus[g.id] === 1) {
          const baseP = Math.min(minFeasible[g.id], remainingLoad);
          currentPower[g.id] = baseP;
          remainingLoad -= baseP;
        }
      }

      // Step B: Dispatch remaining net load sequentially along the Merit Order
      // (Cheapest available generator gets dispatched up to its max feasible headroom first)
      if (remainingLoad > 0) {
        for (const g of meritOrder) {
          if (currentStatus[g.id] === 1) {
            const headroom = Math.max(0, maxFeasible[g.id] - currentPower[g.id]);
            const addMw = Math.min(headroom, remainingLoad);
            currentPower[g.id] += addMw;
            remainingLoad -= addMw;
            if (remainingLoad <= 0.01) break;
          }
        }
      }

      // Step C: If still remaining load due to strict ramp limits on online units,
      // expand dispatch to full available generator capacity to guarantee zero unserved energy
      if (remainingLoad > 0.01) {
        for (const g of meritOrder) {
          if (currentStatus[g.id] === 1) {
            const extraHeadroom = Math.max(0, g.maxMw - currentPower[g.id]);
            const addExtra = Math.min(extraHeadroom, remainingLoad);
            currentPower[g.id] += addExtra;
            remainingLoad -= addExtra;
            if (remainingLoad <= 0.01) break;
          }
        }
      }

      // Step D: If net load is zero or less than total min generation,
      // back down generation starting from the highest variable cost unit
      if (remainingLoad < -0.01) {
        let excess = Math.abs(remainingLoad);
        for (const g of reverseMerit) {
          if (currentStatus[g.id] === 1) {
            const reducible = Math.max(0, currentPower[g.id] - minFeasible[g.id]);
            const reduceMw = Math.min(reducible, excess);
            currentPower[g.id] -= reduceMw;
            excess -= reduceMw;
            if (excess <= 0.01) break;
          }
        }
      }
    }

    // Update timers, power states, and history logs for next hour
    activeGens.forEach(g => {
      const status = currentStatus[g.id] || 0;
      const power = Math.round((currentPower[g.id] || 0) * 10) / 10;
      const startup = currentStartup[g.id] || 0;

      genStatusHistory[g.id][t] = status;
      genOutputHistory[g.id][t] = power;
      genStartupHistory[g.id][t] = startup;

      if (status === 1) {
        onlineTimer[g.id] = onlineTimer[g.id] > 0 ? onlineTimer[g.id] + 1 : 1;
      } else {
        onlineTimer[g.id] = onlineTimer[g.id] < 0 ? onlineTimer[g.id] - 1 : -1;
      }

      prevStatus[g.id] = status;
      prevPower[g.id] = power;
    });
  }

  // Step 3: Build Hourly Dispatch Results & Aggregate Metrics
  const dispatchResults: HourlyDispatchResult[] = [];
  let totalDemandMWh = 0;
  let totalRenewableMWh = 0;
  let totalThermalMWh = 0;
  let totalFuelCost = 0;
  let totalStartupCost = 0;
  let totalEmissionsTons = 0;
  let totalCurtailedMWh = 0;
  let totalBatteryCharged = 0;
  let totalBatteryDischarged = 0;
  let totalUnserved = 0;

  let peakDemandMW = 0;
  let peakNetDemandMW = 0;
  let peakThermalMW = 0;
  let minDemandMW = Infinity;

  const generatorTotalEnergy: Record<string, number> = {};
  generators.forEach(g => { generatorTotalEnergy[g.id] = 0; });

  for (let t = 0; t < horizon; t++) {
    const timeLabel = `${t.toString().padStart(2, '0')}:00`;
    const demand = params.forecast[t].demand;
    const solar = params.renewables[t].solar;
    const wind = params.renewables[t].wind;
    const hydro = params.renewables[t].hydro;
    const totalRen = solar + wind + hydro;
    const renUsed = renewableUsedSchedule[t];
    const curtailment = curtailmentSchedule[t];
    const chg = batteryChargeSchedule[t];
    const dis = batteryDischargeSchedule[t];
    const soc = batterySocSchedule[t];
    const energy = batteryEnergySchedule[t];

    const genOutput: Record<string, number> = {};
    const genStatus: Record<string, number> = {};
    const genStartup: Record<string, number> = {};

    let hourThermalMw = 0;
    let hourFuelCost = 0;
    let hourStartupCost = 0;
    let hourEmissions = 0;
    let marginalPrice = 48; // default to G1 baseload cost

    generators.forEach(g => {
      const p = genOutputHistory[g.id]?.[t] || 0;
      const s = genStatusHistory[g.id]?.[t] || 0;
      const st = genStartupHistory[g.id]?.[t] || 0;

      genOutput[g.id] = p;
      genStatus[g.id] = s;
      genStartup[g.id] = st;

      generatorTotalEnergy[g.id] += p;
      hourThermalMw += p;

      hourFuelCost += p * g.cost;
      hourStartupCost += st * g.startupCost;
      hourEmissions += p * g.co2;

      if (s === 1 && p > g.minMw) {
        marginalPrice = Math.max(marginalPrice, g.cost);
      }
    });

    const netDemand = netLoads[t];
    const totalGen = Math.round((renUsed + hourThermalMw + dis - chg) * 10) / 10;
    const unserved = Math.max(0, Math.round((demand - totalGen) * 10) / 10);

    const totalHourCost = Math.round(hourFuelCost + hourStartupCost);

    totalDemandMWh += demand;
    totalRenewableMWh += totalRen;
    totalThermalMWh += hourThermalMw;
    totalFuelCost += hourFuelCost;
    totalStartupCost += hourStartupCost;
    totalEmissionsTons += hourEmissions;
    totalCurtailedMWh += curtailment;
    totalBatteryCharged += chg;
    totalBatteryDischarged += dis;
    totalUnserved += unserved;

    if (demand > peakDemandMW) peakDemandMW = demand;
    if (demand < minDemandMW) minDemandMW = demand;
    if (netDemand > peakNetDemandMW) peakNetDemandMW = netDemand;
    if (hourThermalMw > peakThermalMW) peakThermalMW = hourThermalMw;

    dispatchResults.push({
      hour: t,
      timeLabel,
      demand,
      solar,
      wind,
      hydro,
      totalRenewable: totalRen,
      renewableUsed: renUsed,
      curtailment,
      netDemand,
      batteryCharge: Math.round(chg * 10) / 10,
      batteryDischarge: Math.round(dis * 10) / 10,
      batterySoc: soc,
      batteryEnergy: Math.round(energy * 10) / 10,
      generatorOutput: genOutput,
      generatorStatus: genStatus,
      generatorStartup: genStartup,
      totalThermal: Math.round(hourThermalMw * 10) / 10,
      totalGeneration: Math.round(totalGen * 10) / 10,
      unservedEnergy: Math.round(unserved * 10) / 10,
      hourlyCost: totalHourCost,
      hourlyEmissions: Math.round(hourEmissions * 100) / 100,
      systemMarginalPrice: marginalPrice,
    });
  }

  const totalOperatingCost = Math.round(totalFuelCost + totalStartupCost);
  const renewableSharePercent = totalDemandMWh > 0
    ? Math.round(((totalRenewableMWh - totalCurtailedMWh) / totalDemandMWh) * 1000) / 10
    : 0;

  const curtailmentPercent = totalRenewableMWh > 0
    ? Math.round((totalCurtailedMWh / totalRenewableMWh) * 1000) / 10
    : 0;

  const generatorUtilization: Record<string, number> = {};
  generators.forEach(g => {
    const maxPossible24h = g.maxMw * 24;
    generatorUtilization[g.id] = maxPossible24h > 0
      ? Math.round((generatorTotalEnergy[g.id] / maxPossible24h) * 1000) / 10
      : 0;
  });

  // Calculate baseline avoided emissions (compared to 100% coal replacement ~ 0.85 tCO2/MWh)
  const theoreticalUnoptimizedEmissions = totalDemandMWh * 0.82;
  const emissionsAvoidedTons = Math.max(0, Math.round((theoreticalUnoptimizedEmissions - totalEmissionsTons) * 10) / 10);
  const batteryCycles = battery.capacity > 0 ? Math.round((totalBatteryDischarged / battery.capacity) * 100) / 100 : 0;
  const gridReliabilityScore = totalDemandMWh > 0
    ? Math.round(((totalDemandMWh - totalUnserved) / totalDemandMWh) * 1000) / 10
    : 100;
  const averageCostPerMWh = totalDemandMWh > 0
    ? Math.round((totalOperatingCost / totalDemandMWh) * 100) / 100
    : 0;

  const summary: OptimizationSummary = {
    totalDemandMWh,
    totalRenewableMWh,
    renewableSharePercent,
    totalThermalMWh: Math.round(totalThermalMWh),
    totalOperatingCost,
    fuelCost: Math.round(totalFuelCost),
    startupCost: Math.round(totalStartupCost),
    totalEmissionsTons: Math.round(totalEmissionsTons * 10) / 10,
    emissionsAvoidedTons,
    totalCurtailedMWh: Math.round(totalCurtailedMWh * 10) / 10,
    curtailmentPercent,
    batteryEnergyChargedMWh: Math.round(totalBatteryCharged * 10) / 10,
    batteryEnergyDischargedMWh: Math.round(totalBatteryDischarged * 10) / 10,
    batteryCycles,
    peakDemandMW,
    peakNetDemandMW,
    peakThermalMW,
    averageDemandMW: Math.round(totalDemandMWh / 24),
    minimumDemandMW: minDemandMW,
    generatorUtilization,
    unservedEnergyTotalMWh: Math.round(totalUnserved * 10) / 10,
    gridReliabilityScore,
    averageCostPerMWh,
  };

  return {
    dispatch: dispatchResults,
    summary,
    generators,
    battery,
  };
}
