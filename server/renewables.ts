import { HourlyRenewableItem } from '../src/types';
import { BASELINE_24H_SOLAR, BASELINE_24H_WIND, BASELINE_24H_HYDRO } from './data';

export interface RenewablesResponse {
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

export function generateRenewablesData(
  solarModifier: number = 1.0,
  windModifier: number = 1.0,
  hydroModifier: number = 1.0
): RenewablesResponse {
  const renewables: HourlyRenewableItem[] = [];
  let totalSolar = 0;
  let totalWind = 0;
  let totalHydro = 0;
  let totalRen = 0;

  let peakSolar = 0;
  let peakSolarHour = '';
  let peakWind = 0;
  let peakWindHour = '';
  let peakHydro = 0;
  let peakRen = 0;
  let peakRenHour = '';

  for (let h = 0; h < 24; h++) {
    const timeLabel = `${h.toString().padStart(2, '0')}:00`;
    const s = Math.round(BASELINE_24H_SOLAR[h] * solarModifier);
    const w = Math.round(BASELINE_24H_WIND[h] * windModifier);
    const hyd = Math.round(BASELINE_24H_HYDRO[h] * hydroModifier);
    const tot = s + w + hyd;

    totalSolar += s;
    totalWind += w;
    totalHydro += hyd;
    totalRen += tot;

    if (s > peakSolar) {
      peakSolar = s;
      peakSolarHour = timeLabel;
    }
    if (w > peakWind) {
      peakWind = w;
      peakWindHour = timeLabel;
    }
    if (hyd > peakHydro) {
      peakHydro = hyd;
    }
    if (tot > peakRen) {
      peakRen = tot;
      peakRenHour = timeLabel;
    }

    renewables.push({
      hour: h,
      timeLabel,
      solar: s,
      wind: w,
      hydro: hyd,
      totalRenewable: tot,
    });
  }

  const solarSharePercent = totalRen > 0 ? Math.round((totalSolar / totalRen) * 1000) / 10 : 0;
  const windSharePercent = totalRen > 0 ? Math.round((totalWind / totalRen) * 1000) / 10 : 0;
  const hydroSharePercent = totalRen > 0 ? Math.round((totalHydro / totalRen) * 1000) / 10 : 0;

  return {
    renewables,
    metrics: {
      totalSolarMWh: totalSolar,
      totalWindMWh: totalWind,
      totalHydroMWh: totalHydro,
      totalRenewableMWh: totalRen,
      peakSolarMW: peakSolar,
      peakSolarHour,
      peakWindMW: peakWind,
      peakWindHour,
      peakHydroMW: peakHydro,
      peakRenewableMW: peakRen,
      peakRenewableHour: peakRenHour,
      solarSharePercent,
      windSharePercent,
      hydroSharePercent,
    },
  };
}
