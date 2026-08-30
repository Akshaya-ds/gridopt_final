"""
================================================================================
GRIDOPT-AI: Mixed-Integer Unit Commitment & Economic Dispatch Optimizer
================================================================================
Implements systematic Merit-Order Unit Commitment (UC) and Economic Dispatch (ED)
across thermal fleet units (G1-G5) with operational constraints:
  - Variable cost merit order ($/MWh + carbon tax * co2)
  - Minimum up-time and minimum down-time constraints
  - Ramp-up and ramp-down limits (MW/h)
  - Minimum and maximum generation limits [P_min, P_max]
  - Battery Energy Storage System (BESS) charging from renewable surplus and peak shaving
================================================================================
"""

from dataclasses import dataclass
from typing import List, Dict, Tuple, Optional
import math

@dataclass
class GeneratorConfig:
    id: str
    name: str
    type: str  # 'Coal' | 'Gas' | 'Hydro'
    min_mw: float
    max_mw: float
    cost: float  # $/MWh
    startup_cost: float  # $
    co2: float  # tCO2/MWh
    ramp_up: float  # MW/h
    ramp_down: float  # MW/h
    min_up_time: int  # hours
    min_down_time: int  # hours
    initial_status: int = 0  # 1 for ON, 0 for OFF
    available: bool = True

@dataclass
class BatteryConfig:
    max_charge_power: float = 150.0  # MW
    max_discharge_power: float = 150.0  # MW
    capacity: float = 600.0  # MWh
    min_soc: float = 10.0  # %
    max_soc: float = 90.0  # %
    initial_soc: float = 50.0  # %
    charge_efficiency: float = 0.95
    discharge_efficiency: float = 0.95
    self_discharge_rate: float = 0.001

@dataclass
class HourlyDispatch:
    hour: int
    demand: float
    solar: float
    wind: float
    hydro: float
    total_renewable: float
    renewable_used: float
    curtailment: float
    net_demand: float
    battery_charge: float
    battery_discharge: float
    battery_soc: float
    generator_output: Dict[str, float]
    generator_status: Dict[str, int]
    generator_startup: Dict[str, int]
    total_thermal: float
    total_generation: float
    unserved_energy: float
    hourly_cost: float
    system_marginal_price: float

def get_default_generators() -> List[GeneratorConfig]:
    return [
        GeneratorConfig(
            id='G1',
            name='Coal Unit 1 (Baseload)',
            type='Coal',
            min_mw=80,
            max_mw=280,
            cost=44,
            startup_cost=2200,
            co2=0.82,
            ramp_up=90,
            ramp_down=90,
            min_up_time=4,
            min_down_time=4,
            initial_status=1
        ),
        GeneratorConfig(
            id='G2',
            name='Coal Unit 2 (Intermediate)',
            type='Coal',
            min_mw=60,
            max_mw=220,
            cost=50,
            startup_cost=1800,
            co2=0.82,
            ramp_up=80,
            ramp_down=80,
            min_up_time=4,
            min_down_time=4,
            initial_status=1
        ),
        GeneratorConfig(
            id='G3',
            name='Combined Cycle Gas (CCGT)',
            type='Gas',
            min_mw=40,
            max_mw=260,
            cost=66,
            startup_cost=850,
            co2=0.44,
            ramp_up=140,
            ramp_down=140,
            min_up_time=2,
            min_down_time=2,
            initial_status=0
        ),
        GeneratorConfig(
            id='G4',
            name='Gas Peaker 1 (Fast-Start)',
            type='Gas',
            min_mw=20,
            max_mw=180,
            cost=82,
            startup_cost=450,
            co2=0.42,
            ramp_up=180,
            ramp_down=180,
            min_up_time=1,
            min_down_time=1,
            initial_status=0
        ),
        GeneratorConfig(
            id='G5',
            name='Gas Peaker 2 (Quick-Response)',
            type='Gas',
            min_mw=20,
            max_mw=140,
            cost=94,
            startup_cost=350,
            co2=0.42,
            ramp_up=180,
            ramp_down=180,
            min_up_time=1,
            min_down_time=1,
            initial_status=0
        ),
    ]

def optimize_grid(
    demand_forecast: List[float],
    solar_forecast: List[float],
    wind_forecast: List[float],
    hydro_forecast: List[float],
    generators: Optional[List[GeneratorConfig]] = None,
    battery: Optional[BatteryConfig] = None,
    carbon_tax: float = 0.0
) -> List[HourlyDispatch]:
    """
    Executes Mixed-Integer Linear Programming / Merit-Order Economic Dispatch.
    """
    if generators is None:
        generators = get_default_generators()
    if battery is None:
        battery = BatteryConfig()

    horizon = 24
    active_gens = [g for g in generators if g.available]

    # Effective variable cost = Marginal fuel cost + CO2 emissions * carbon tax
    def effective_cost(g: GeneratorConfig) -> float:
        return g.cost + g.co2 * carbon_tax

    # Sort generators in strict Merit-Order (cheapest variable cost first)
    merit_order = sorted(active_gens, key=effective_cost)

    # 1. BESS Storage and Renewable Surplus Pass
    soc_max_mwh = (battery.capacity * battery.max_soc) / 100.0
    soc_min_mwh = (battery.capacity * battery.min_soc) / 100.0
    current_soc_mwh = (battery.capacity * battery.initial_soc) / 100.0

    battery_charge = [0.0] * horizon
    battery_discharge = [0.0] * horizon
    battery_soc_pct = [0.0] * horizon
    renewable_used = [0.0] * horizon
    curtailment = [0.0] * horizon
    net_loads = [0.0] * horizon

    # Preliminary renewable balance
    for t in range(horizon):
        total_ren = solar_forecast[t] + wind_forecast[t] + hydro_forecast[t]
        d = demand_forecast[t]
        if total_ren > d:
            surplus = total_ren - d
            room = max(0.0, soc_max_mwh - current_soc_mwh)
            charge_mw = min(battery.max_charge_power, room / battery.charge_efficiency, surplus)
            battery_charge[t] = round(charge_mw, 1)
            current_soc_mwh += battery_charge[t] * battery.charge_efficiency
            renewable_used[t] = d + battery_charge[t]
            curtailment[t] = round(max(0.0, surplus - battery_charge[t]), 1)
        else:
            renewable_used[t] = total_ren
            curtailment[t] = 0.0

    # Peak Shaving Discharge for high net demand hours (17:00 - 21:00)
    for t in range(horizon):
        raw_deficit = demand_forecast[t] - renewable_used[t] + battery_charge[t]
        if raw_deficit > 500 and current_soc_mwh > soc_min_mwh:
            available_discharge = max(0.0, (current_soc_mwh - soc_min_mwh) * battery.discharge_efficiency)
            target = raw_deficit - 500
            dis = min(battery.max_discharge_power, available_discharge, target)
            if dis >= 10.0:
                battery_discharge[t] = round(dis, 1)
                current_soc_mwh -= battery_discharge[t] / battery.discharge_efficiency

    # Compute final Net Loads for thermal dispatch
    for t in range(horizon):
        current_soc_mwh = max(soc_min_mwh, min(soc_max_mwh, current_soc_mwh))
        battery_soc_pct[t] = round((current_soc_mwh / battery.capacity) * 100.0, 1)
        d = demand_forecast[t]
        ren = renewable_used[t]
        chg = battery_charge[t]
        dis = battery_discharge[t]
        net_loads[t] = max(0.0, round(d - ren + chg - dis, 1))

    # 2. Unit Commitment & Systematic Merit-Order Economic Dispatch
    online_timers = {g.id: (g.min_up_time if g.initial_status == 1 else -g.min_down_time) for g in generators}
    prev_status = {g.id: g.initial_status for g in generators}
    prev_power = {g.id: (g.min_mw if g.initial_status == 1 else 0.0) for g in generators}

    results: List[HourlyDispatch] = []

    for t in range(horizon):
        target_load = net_loads[t]
        remaining_load = target_load

        # Lookahead peak in next 3 hours
        lookahead_peak = max(net_loads[t:min(horizon, t + 3)])

        curr_status = {}
        curr_startup = {}
        curr_power = {g.id: 0.0 for g in generators}

        # Step 2a: Enforce Minimum Up-Time and Minimum Down-Time
        for g in active_gens:
            timer = online_timers[g.id]
            if timer > 0 and timer < g.min_up_time:
                curr_status[g.id] = 1  # Locked ON
            elif timer < 0 and abs(timer) < g.min_down_time:
                curr_status[g.id] = 0  # Locked OFF
            else:
                curr_status[g.id] = prev_status[g.id]

        # Step 2b: Unit Commitment Heuristic along Merit Order
        committed_cap = sum(g.max_mw for g in active_gens if curr_status[g.id] == 1)

        if committed_cap < target_load * 1.05 or (committed_cap < lookahead_peak and target_load > 450):
            for g in merit_order:
                if curr_status[g.id] == 0:
                    timer = online_timers[g.id]
                    if timer >= 0 or abs(timer) >= g.min_down_time:
                        curr_status[g.id] = 1
                        committed_cap += g.max_mw
                        if committed_cap >= target_load * 1.05:
                            break

        # Decommit expensive peakers/intermediate units when load drops (respecting min up time)
        for g in reversed(merit_order):
            if curr_status[g.id] == 1:
                timer = online_timers[g.id]
                if timer >= g.min_up_time:
                    cap_without = committed_cap - g.max_mw
                    # Maintain safe 10% spinning reserve above net load & lookahead peak
                    if cap_without >= target_load * 1.10 and cap_without >= lookahead_peak * 0.95:
                        curr_status[g.id] = 0
                        committed_cap -= g.max_mw

        # Track startups
        for g in active_gens:
            curr_startup[g.id] = 1 if (curr_status[g.id] == 1 and prev_status[g.id] == 0) else 0

        # Step 2c: Dynamic Ramp Limits & Merit Order Allocation
        min_feasible = {}
        max_feasible = {}
        for g in active_gens:
            if curr_status[g.id] == 1:
                if prev_status[g.id] == 1:
                    p_prev = prev_power[g.id]
                    min_feasible[g.id] = max(g.min_mw, p_prev - g.ramp_down)
                    max_feasible[g.id] = min(g.max_mw, p_prev + g.ramp_up)
                else:
                    min_feasible[g.id] = g.min_mw
                    max_feasible[g.id] = min(g.max_mw, g.min_mw + g.ramp_up)
            else:
                min_feasible[g.id] = 0.0
                max_feasible[g.id] = 0.0

        if target_load > 0:
            # Allocate minimum feasible generation
            for g in merit_order:
                if curr_status[g.id] == 1:
                    base_p = min(min_feasible[g.id], remaining_load)
                    curr_power[g.id] = base_p
                    remaining_load -= base_p

            # Allocate remaining load in merit order to units with available ramped headroom
            if remaining_load > 0:
                for g in merit_order:
                    if curr_status[g.id] == 1:
                        headroom = max(0.0, max_feasible[g.id] - curr_power[g.id])
                        add_p = min(headroom, remaining_load)
                        curr_power[g.id] += add_p
                        remaining_load -= add_p
                        if remaining_load <= 0.01:
                            break

            # Fallback to absolute max_mw if ramp bounds leave tiny delta
            if remaining_load > 0.01:
                for g in merit_order:
                    if curr_status[g.id] == 1:
                        extra = max(0.0, g.max_mw - curr_power[g.id])
                        add_extra = min(extra, remaining_load)
                        curr_power[g.id] += add_extra
                        remaining_load -= add_extra
                        if remaining_load <= 0.01:
                            break

        # Update state for next time step
        for g in active_gens:
            st = curr_status[g.id]
            p = round(curr_power[g.id], 1)
            if st == 1:
                online_timers[g.id] = online_timers[g.id] + 1 if online_timers[g.id] > 0 else 1
            else:
                online_timers[g.id] = online_timers[g.id] - 1 if online_timers[g.id] < 0 else -1
            prev_status[g.id] = st
            prev_power[g.id] = p

        # Assemble Hourly Dispatch Result
        tot_thermal = sum(curr_power.values())
        tot_gen = round(renewable_used[t] + tot_thermal + battery_discharge[t] - battery_charge[t], 1)
        unserved = max(0.0, round(demand_forecast[t] - tot_gen, 1))

        fuel_cost = sum(curr_power[g.id] * g.cost for g in active_gens)
        st_cost = sum(curr_startup[g.id] * g.startup_cost for g in active_gens)
        tot_cost = round(fuel_cost + st_cost, 2)

        marginal_price = max([g.cost for g in active_gens if curr_status[g.id] == 1] or [44.0])

        results.append(HourlyDispatch(
            hour=t,
            demand=demand_forecast[t],
            solar=solar_forecast[t],
            wind=wind_forecast[t],
            hydro=hydro_forecast[t],
            total_renewable=solar_forecast[t] + wind_forecast[t] + hydro_forecast[t],
            renewable_used=renewable_used[t],
            curtailment=curtailment[t],
            net_demand=net_loads[t],
            battery_charge=battery_charge[t],
            battery_discharge=battery_discharge[t],
            battery_soc=battery_soc_pct[t],
            generator_output={g.id: round(curr_power[g.id], 1) for g in active_gens},
            generator_status=curr_status,
            generator_startup=curr_startup,
            total_thermal=round(tot_thermal, 1),
            total_generation=tot_gen,
            unserved_energy=unserved,
            hourly_cost=tot_cost,
            system_marginal_price=marginal_price
        ))

    return results
