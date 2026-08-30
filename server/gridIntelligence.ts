import { GridIntelligenceData, HourlyDispatchResult, OptimizationSummary, GeneratorConfig } from '../src/types';

export function computeGridIntelligence(
  dispatch: HourlyDispatchResult[],
  summary: OptimizationSummary,
  generators: GeneratorConfig[]
): GridIntelligenceData {
  let peakDemand = 0;
  let minDemand = Infinity;
  let maxDeficit = 0;
  let maxSurplus = 0;
  let deficitHours = 0;
  let surplusHours = 0;
  let maxRamp = 0;

  let peakRenMW = 0;
  let peakRenHour = '12:00';

  let peakBatChargeMW = 0;
  let peakBatChargeHour = '12:00';
  let peakBatDischargeMW = 0;
  let peakBatDischargeHour = '19:00';
  let minSoc = 100;
  let maxSoc = 0;

  let totalSolarMWh = 0;
  let totalWindMWh = 0;
  let totalHydroRenMWh = 0;
  let totalCoalMWh = 0;
  let totalGasMWh = 0;

  const coalIds = new Set(generators.filter(g => g.type === 'Coal').map(g => g.id));
  const gasIds = new Set(generators.filter(g => g.type === 'Gas').map(g => g.id));
  const hydroIds = new Set(generators.filter(g => g.type === 'Hydro').map(g => g.id));

  for (let t = 0; t < dispatch.length; t++) {
    const row = dispatch[t];
    if (row.demand > peakDemand) peakDemand = row.demand;
    if (row.demand < minDemand) minDemand = row.demand;

    if (row.totalRenewable > peakRenMW) {
      peakRenMW = row.totalRenewable;
      peakRenHour = row.timeLabel;
    }

    const net = row.demand - row.totalRenewable;
    if (net > 0) {
      deficitHours++;
      if (net > maxDeficit) maxDeficit = net;
    } else if (net < 0) {
      surplusHours++;
      if (Math.abs(net) > maxSurplus) maxSurplus = Math.abs(net);
    }

    if (t > 0) {
      const ramp = Math.abs(row.netDemand - dispatch[t - 1].netDemand);
      if (ramp > maxRamp) maxRamp = ramp;
    }

    if (row.batteryCharge > peakBatChargeMW) {
      peakBatChargeMW = row.batteryCharge;
      peakBatChargeHour = row.timeLabel;
    }
    if (row.batteryDischarge > peakBatDischargeMW) {
      peakBatDischargeMW = row.batteryDischarge;
      peakBatDischargeHour = row.timeLabel;
    }

    if (row.batterySoc < minSoc) minSoc = row.batterySoc;
    if (row.batterySoc > maxSoc) maxSoc = row.batterySoc;

    totalSolarMWh += row.solar;
    totalWindMWh += row.wind;
    totalHydroRenMWh += row.hydro;

    // Generators
    Object.entries(row.generatorOutput).forEach(([id, mw]) => {
      if (coalIds.has(id)) totalCoalMWh += mw;
      else if (gasIds.has(id)) totalGasMWh += mw;
      else if (hydroIds.has(id)) totalHydroRenMWh += mw;
    });
  }

  const totalDeliveredEnergy = totalSolarMWh + totalWindMWh + totalHydroRenMWh + totalCoalMWh + totalGasMWh;
  const solarPercent = totalDeliveredEnergy > 0 ? Math.round((totalSolarMWh / totalDeliveredEnergy) * 1000) / 10 : 0;
  const windPercent = totalDeliveredEnergy > 0 ? Math.round((totalWindMWh / totalDeliveredEnergy) * 1000) / 10 : 0;
  const hydroPercent = totalDeliveredEnergy > 0 ? Math.round((totalHydroRenMWh / totalDeliveredEnergy) * 1000) / 10 : 0;
  const coalPercent = totalDeliveredEnergy > 0 ? Math.round((totalCoalMWh / totalDeliveredEnergy) * 1000) / 10 : 0;
  const gasPercent = totalDeliveredEnergy > 0 ? Math.round((totalGasMWh / totalDeliveredEnergy) * 1000) / 10 : 0;

  const cleanEnergyShare = Math.round((solarPercent + windPercent + hydroPercent) * 10) / 10;
  const thermalShare = Math.round((coalPercent + gasPercent) * 10) / 10;

  // Peak shaving impact: how much the peak deficit was reduced by battery discharge
  const rawPeakDeficit = maxDeficit;
  const postBatteryPeakNet = summary.peakNetDemandMW;
  const peakShavingImpactMW = Math.max(0, Math.round(rawPeakDeficit - postBatteryPeakNet));
  const roundtripLossesMWh = Math.max(0, Math.round((summary.batteryEnergyChargedMWh - summary.batteryEnergyDischargedMWh) * 10) / 10);

  // Average capacity factor of active generators
  const utilValues = Object.values(summary.generatorUtilization);
  const avgCapacityFactor = utilValues.length > 0
    ? Math.round((utilValues.reduce((a, b) => a + b, 0) / utilValues.length) * 10) / 10
    : 0;

  return {
    condition: {
      peakDemand,
      averageDemand: summary.averageDemandMW,
      minimumDemand: minDemand,
      totalRenewableGen: summary.totalRenewableMWh,
      peakRenewableHour: peakRenHour,
      maxDeficitMW: Math.round(maxDeficit),
      maxSurplusMW: Math.round(maxSurplus),
      deficitHoursCount: deficitHours,
      surplusHoursCount: surplusHours,
      netLoadRampMax: Math.round(maxRamp),
    },
    generationMix: {
      solarPercent,
      windPercent,
      hydroPercent,
      coalPercent,
      gasPercent,
      cleanEnergyShare,
      thermalShare,
    },
    flexibility: {
      batteryTotalCharged: summary.batteryEnergyChargedMWh,
      batteryTotalDischarged: summary.batteryEnergyDischargedMWh,
      batteryPeakChargeHour: peakBatChargeHour,
      batteryPeakDischargeHour: peakBatDischargeHour,
      minSoc,
      maxSoc,
      peakShavingImpactMW,
      roundtripLossesMWh,
    },
    efficiency: {
      totalCost: summary.totalOperatingCost,
      fuelCost: summary.fuelCost,
      startupCost: summary.startupCost,
      costPerMWh: summary.averageCostPerMWh,
      totalEmissions: summary.totalEmissionsTons,
      emissionsAvoided: summary.emissionsAvoidedTons,
      curtailedEnergyMWh: summary.totalCurtailedMWh,
      curtailmentRate: summary.curtailmentPercent,
      avgCapacityFactor,
    },
  };
}
