import json
import sys
import math
import traceback

import numpy as np
from scipy.optimize import minimize
from qiskit import QuantumCircuit
from qiskit.quantum_info import Statevector


# ============================================================
# CONFIGURATION
# ============================================================

MAX_QAOA_QUBITS = 8
QAOA_LAYERS = 1
QAOA_SHOTS = 512
QAOA_MAX_ITERATIONS = 40
RANDOM_SEED = 42

BATTERY_QAOA_LAYERS = 1
BATTERY_QAOA_MAX_ITERATIONS = 35

# Balanced objective defaults. These can be overridden by the input
# payload using costWeight and emissionsWeight.
DEFAULT_COST_WEIGHT = 0.50
DEFAULT_EMISSIONS_WEIGHT = 0.50


# ============================================================
# INPUT HELPERS
# ============================================================

def get_value(obj, *keys, default=0):
    for key in keys:
        if key in obj and obj[key] is not None:
            return obj[key]
    return default


def as_float(value, default=0.0):
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def normalize_generators(payload):
    result = []

    for g in payload.get("generators", []):
        maximum = max(0.0, as_float(get_value(g, "maxMw", "max_mw")))
        available = max(
            0.0,
            as_float(get_value(g, "available", "maxMw", "max_mw"), maximum)
        )

        result.append({
            "id": str(g.get("id", f"G{len(result) + 1}")),
            "name": str(g.get("name", "Generator")),
            "type": str(g.get("type", "Thermal")),
            "min": max(0.0, as_float(get_value(g, "minMw", "min_mw"))),
            "max": maximum,
            "available": available,
            "cost": max(0.0, as_float(g.get("cost", 0))),
            "startup": max(
                0.0,
                as_float(get_value(g, "startupCost", "startup_cost"))
            ),
            "co2": max(0.0, as_float(g.get("co2", 0))),
            "ramp_up": as_float(get_value(g, "rampUp", "ramp_up"), 1e9),
            "ramp_down": as_float(get_value(g, "rampDown", "ramp_down"), 1e9),
            "min_up": int(as_float(get_value(g, "minUpTime", "min_up_time"))),
            "min_down": int(as_float(get_value(g, "minDownTime", "min_down_time"))),
            "initial_status": bool(g.get("initialStatus", False)),
        })

    return result


def normalize_battery(payload):
    b = payload.get("battery", {})

    capacity = as_float(
        get_value(b, "capacity", "maxCapacity", "max_capacity"), 600
    )

    initial_energy = get_value(
        b, "initialEnergy", "initial_energy", default=None
    )

    if initial_energy is None:
        initial_soc = as_float(
            get_value(b, "initialSoc", "initial_soc"), 0.5
        )
        if initial_soc > 1:
            initial_soc /= 100.0
        initial_energy = capacity * initial_soc

    min_soc = max(0.0, min(1.0, as_float(
        get_value(b, "minSoc", "min_soc"), 0.0
    )))
    max_soc = max(min_soc, min(1.0, as_float(
        get_value(b, "maxSoc", "max_soc"), 1.0
    )))

    return {
        "capacity": max(0.0, capacity),
        "initial": max(0.0, min(capacity, as_float(initial_energy))),
        "max_charge": max(0.0, as_float(get_value(
            b, "maxChargePower", "maxChargeMw", "max_charge_mw"
        ), 150)),
        "max_discharge": max(0.0, as_float(get_value(
            b, "maxDischargePower", "maxDischargeMw", "max_discharge_mw"
        ), 150)),
        "charge_eff": max(0.01, min(1.0, as_float(
            get_value(b, "chargeEfficiency", "charge_efficiency"), 0.95
        ))),
        "discharge_eff": max(0.01, min(1.0, as_float(
            get_value(b, "dischargeEfficiency", "discharge_efficiency"), 0.95
        ))),
        "min_soc": min_soc,
        "max_soc": max_soc,
    }


def extract_hours(payload):
    forecast = payload.get("forecast")
    renewables = payload.get("renewables")

    if isinstance(forecast, list) and forecast:
        renewable_by_hour = {
            int(r.get("hour", 0)): r for r in (renewables or [])
        }
        hours = []

        for index, f in enumerate(forecast):
            hour_number = int(f.get("hour", index))
            r = renewable_by_hour.get(hour_number, {})

            hours.append({
                "hour": hour_number,
                "timeLabel": f.get("timeLabel", f"Hour {hour_number + 1}"),
                "demand": max(0.0, as_float(get_value(f, "demand", "demandMw"))),
                "solar": max(0.0, as_float(get_value(r, "solar", "solarMw"))),
                "wind": max(0.0, as_float(get_value(r, "wind", "windMw"))),
                "hydro": max(0.0, as_float(get_value(r, "hydro", "hydroMw"))),
            })

        return hours

    if isinstance(payload.get("demandForecast"), list):
        demands = payload["demandForecast"]
        solar = payload.get("solarForecast", [])
        wind = payload.get("windForecast", [])
        hydro = payload.get("hydroForecast", [])

        return [{
            "hour": i,
            "timeLabel": f"Hour {i + 1}",
            "demand": max(0.0, as_float(demands[i])),
            "solar": max(0.0, as_float(solar[i] if i < len(solar) else 0)),
            "wind": max(0.0, as_float(wind[i] if i < len(wind) else 0)),
            "hydro": max(0.0, as_float(hydro[i] if i < len(hydro) else 0)),
        } for i in range(len(demands))]

    return [{
        "hour": 0,
        "timeLabel": "Hour 1",
        "demand": max(0.0, as_float(payload.get("demandMw", 500))),
        "solar": max(0.0, as_float(payload.get("solarMw", 0))),
        "wind": max(0.0, as_float(payload.get("windMw", 0))),
        "hydro": max(0.0, as_float(payload.get("hydroMw", 0))),
    }]


# ============================================================
# BALANCED OBJECTIVE
# ============================================================

def get_objective_config(payload, generators):
    cost_weight = max(0.0, as_float(
        payload.get("costWeight"), DEFAULT_COST_WEIGHT
    ))
    emissions_weight = max(0.0, as_float(
        payload.get("emissionsWeight"), DEFAULT_EMISSIONS_WEIGHT
    ))

    weight_sum = cost_weight + emissions_weight
    if weight_sum <= 0:
        cost_weight = DEFAULT_COST_WEIGHT
        emissions_weight = DEFAULT_EMISSIONS_WEIGHT
        weight_sum = 1.0

    cost_weight /= weight_sum
    emissions_weight /= weight_sum

    positive_costs = [g["cost"] for g in generators if g["cost"] > 0]
    positive_emissions = [g["co2"] for g in generators if g["co2"] > 0]

    cost_scale = max(positive_costs, default=1.0)
    emissions_scale = max(positive_emissions, default=1.0)

    carbon_tax = max(
        0.0,
        as_float(get_value(payload, "carbonTax", "carbonTaxPerTon"))
    )

    return {
        "cost_weight": cost_weight,
        "emissions_weight": emissions_weight,
        "cost_scale": cost_scale,
        "emissions_scale": emissions_scale,
        "carbon_tax": carbon_tax,
    }


def generator_balanced_rate(generator, objective):
    """
    Converts cost and emissions rates into one dimensionless weighted score.
    Lower score is preferred.

    If a carbon tax is supplied, it is added to the cost component before
    normalization. With no carbon tax, the default 50/50 weights still
    explicitly include emissions.
    """
    cost_component = generator["cost"] + (
        generator["co2"] * objective["carbon_tax"]
    )

    normalized_cost = cost_component / max(
        1e-9, objective["cost_scale"]
    )
    normalized_emissions = generator["co2"] / max(
        1e-9, objective["emissions_scale"]
    )

    return (
        objective["cost_weight"] * normalized_cost
        + objective["emissions_weight"] * normalized_emissions
    )


def balanced_score(cost, emissions, objective):
    """
    Normalized system-level score. Cost and emissions are normalized using
    the same generator reference scales and then combined by the weights.
    Lower is better.
    """
    # The same reference scales are used for every candidate being compared.
    normalized_cost = cost / max(1e-9, objective["cost_scale"])
    normalized_emissions = emissions / max(
        1e-9, objective["emissions_scale"]
    )

    return (
        objective["cost_weight"] * normalized_cost
        + objective["emissions_weight"] * normalized_emissions
    )


# ============================================================
# QUBO: GENERATOR COMMITMENT
# ============================================================

def build_qubo(generators, demand, objective):
    n_generators = len(generators)

    actual_capacities = [
        int(math.floor(min(g["max"], g["available"])))
        for g in generators
    ]

    target = int(math.ceil(max(0.0, demand)))
    total_capacity = sum(actual_capacities)

    if target <= 0 or total_capacity < target:
        return None

    available_slack_qubits = MAX_QAOA_QUBITS - n_generators
    if available_slack_qubits < 0:
        return None

    scale = 1

    while True:
        scaled_capacities = [
            int(math.ceil(capacity / scale))
            for capacity in actual_capacities
        ]
        scaled_target = int(math.ceil(target / scale))
        max_slack = sum(scaled_capacities) - scaled_target

        if max_slack < 0:
            return None

        slack_weights = []
        remaining = max_slack
        weight = 1

        while remaining > 0:
            current = min(weight, remaining)
            slack_weights.append(current)
            remaining -= current
            weight *= 2

        if len(slack_weights) <= available_slack_qubits:
            break

        scale *= 2

    coefficients = scaled_capacities + [-x for x in slack_weights]
    n = len(coefficients)

    # QUBO commitment proxy: startup cost plus weighted operating score.
    # The sampled feasible commitments are subsequently ranked using the
    # exact same dispatch function and the actual cost/emissions totals.
    linear_costs = []

    for g in generators:
        capacity = min(g["max"], g["available"])
        minimum = min(g["min"], capacity)

        # Estimate a meaningful operating amount even when min output is 0.
        estimated_output = max(
            minimum,
            min(capacity, max(1.0, demand / max(1, n_generators)))
        )

        rate = generator_balanced_rate(g, objective)
        reference_cost = objective["cost_scale"]

        operating_proxy = rate * reference_cost * estimated_output
        linear_costs.append(max(0.0, operating_proxy + g["startup"]))

    penalty = max(100.0, sum(linear_costs) * 10.0 + 1.0)
    Q = np.zeros((n, n), dtype=float)

    for i in range(n):
        a = coefficients[i]
        Q[i, i] += penalty * (a * a - 2 * scaled_target * a)

        if i < n_generators:
            Q[i, i] += linear_costs[i]

        for j in range(i + 1, n):
            Q[i, j] += 2 * penalty * coefficients[i] * coefficients[j]

    return Q, actual_capacities, slack_weights


def qubo_energy(bits, Q):
    x = np.asarray([int(b) for b in bits], dtype=float)
    energy = 0.0

    for i in range(len(x)):
        energy += Q[i, i] * x[i]
        for j in range(i + 1, len(x)):
            energy += Q[i, j] * x[i] * x[j]

    return float(energy)


# ============================================================
# QUBO TO ISING
# ============================================================

def qubo_to_ising(Q):
    n = Q.shape[0]
    h = np.zeros(n)
    J = np.zeros((n, n))
    offset = 0.0

    for i in range(n):
        offset += Q[i, i] / 2.0
        h[i] -= Q[i, i] / 2.0

        for j in range(i + 1, n):
            value = Q[i, j]
            offset += value / 4.0
            h[i] -= value / 4.0
            h[j] -= value / 4.0
            J[i, j] += value / 4.0

    return h, J, offset


def ising_energy(bits, h, J, offset):
    spins = np.asarray([1 - 2 * int(b) for b in bits], dtype=float)
    energy = offset

    for i in range(len(spins)):
        energy += h[i] * spins[i]
        for j in range(i + 1, len(spins)):
            energy += J[i, j] * spins[i] * spins[j]

    return float(energy)


# ============================================================
# QAOA CIRCUIT
# ============================================================

def create_qaoa_circuit(params, n, p, h, J):
    gamma = params[:p]
    beta = params[p:]

    qc = QuantumCircuit(n)
    qc.h(range(n))

    for layer in range(p):
        for i in range(n):
            if abs(h[i]) > 1e-12:
                qc.rz(2 * gamma[layer] * float(h[i]), i)

        for i in range(n):
            for j in range(i + 1, n):
                if abs(J[i, j]) > 1e-12:
                    qc.cx(i, j)
                    qc.rz(2 * gamma[layer] * float(J[i, j]), j)
                    qc.cx(i, j)

        for i in range(n):
            qc.rx(2 * beta[layer], i)

    return qc


def qaoa_probabilities(params, n, p, h, J):
    circuit = create_qaoa_circuit(params, n, p, h, J)
    state = Statevector(circuit)
    return state.probabilities()


def qaoa_expectation(params, n, p, h, J, offset):
    probabilities = qaoa_probabilities(params, n, p, h, J)
    expectation = 0.0

    for index, probability in enumerate(probabilities):
        if probability < 1e-12:
            continue

        bits = format(index, f"0{n}b")[::-1]
        expectation += probability * ising_energy(bits, h, J, offset)

    return float(expectation)


def optimize_qaoa_parameters(n, h, J, offset, p, max_iterations, seed):
    rng = np.random.default_rng(seed)
    initial = rng.uniform(0.0, np.pi, 2 * p)

    result = minimize(
        lambda params: qaoa_expectation(
            params, n, p, h, J, offset
        ),
        initial,
        method="COBYLA",
        options={"maxiter": max_iterations, "rhobeg": 0.5}
    )

    probabilities = qaoa_probabilities(result.x, n, p, h, J)

    samples = rng.choice(
        len(probabilities),
        size=QAOA_SHOTS,
        p=probabilities
    )

    counts = {}
    for index in samples:
        bits = format(index, f"0{n}b")[::-1]
        counts[bits] = counts.get(bits, 0) + 1

    return result, counts


# ============================================================
# GENERATOR DISPATCH AND COMMITMENT
# ============================================================

def dispatch_generators(generators, committed, demand, objective):
    ordered = sorted(
        generators,
        key=lambda g: generator_balanced_rate(g, objective)
    )

    output_by_id = {}
    remaining = max(0.0, demand)

    for g in ordered:
        available = min(g["max"], g["available"])

        if g["id"] not in committed or available <= 0:
            output_by_id[g["id"]] = 0.0
            continue

        if remaining <= 0:
            output_by_id[g["id"]] = 0.0
            continue

        minimum = min(g["min"], available)
        output = min(available, max(remaining, minimum))
        output_by_id[g["id"]] = output
        remaining -= output

    results = []

    for g in generators:
        output = output_by_id.get(g["id"], 0.0)
        is_committed = g["id"] in committed

        results.append({
            "generator_id": g["id"],
            "generator_name": g["name"],
            "type": g["type"],
            "committed": is_committed,
            "output_mw": round(output, 2),
            "cost_usd": round(
                output * g["cost"] + (
                    g["startup"] if is_committed else 0.0
                ), 2
            ),
            "emissions_t": round(output * g["co2"], 3),
        })

    return results


def totals(dispatch):
    return (
        round(sum(x["cost_usd"] for x in dispatch), 2),
        round(sum(x["emissions_t"] for x in dispatch), 3),
        round(sum(x["output_mw"] for x in dispatch), 2),
    )


def classical_commitment(generators, demand, objective):
    ordered = sorted(
        generators,
        key=lambda g: generator_balanced_rate(g, objective)
    )

    committed = set()
    capacity = 0.0

    for g in ordered:
        available = min(g["max"], g["available"])
        if available <= 0:
            continue

        if capacity < demand:
            committed.add(g["id"])
            capacity += available

    return committed


def evaluate_commitment(generators, committed, demand, objective):
    dispatch = dispatch_generators(
        generators, committed, demand, objective
    )
    cost, emissions, output = totals(dispatch)
    score = balanced_score(cost, emissions, objective)

    return {
        "dispatch": dispatch,
        "cost": cost,
        "emissions": emissions,
        "output": output,
        "score": score,
    }


# ============================================================
# GENERATOR COMMITMENT QAOA
# ============================================================

def run_qaoa(generators, demand, objective):
    formulation = build_qubo(generators, demand, objective)

    if formulation is None:
        return None

    Q, capacities, slack_weights = formulation
    n = Q.shape[0]
    h, J, offset = qubo_to_ising(Q)

    result, counts = optimize_qaoa_parameters(
        n, h, J, offset,
        QAOA_LAYERS, QAOA_MAX_ITERATIONS, RANDOM_SEED
    )

    best_bits = None
    best_eval = None
    best_energy = float("inf")
    generator_count = len(generators)
    target = math.ceil(demand)

    # Rank all measured feasible candidates by the real balanced objective,
    # not merely by the approximate QUBO proxy.
    for bits in counts:
        generator_bits = bits[:generator_count]
        selected_capacity = sum(
            capacities[i]
            for i, bit in enumerate(generator_bits)
            if bit == "1"
        )

        if selected_capacity < target:
            continue

        committed = {
            generators[i]["id"]
            for i, bit in enumerate(generator_bits)
            if bit == "1"
        }

        evaluation = evaluate_commitment(
            generators, committed, demand, objective
        )

        # Feasibility check includes actual dispatch serving the demand.
        if evaluation["output"] + 1e-6 < demand:
            continue

        if best_eval is None or evaluation["score"] < best_eval["score"]:
            best_bits = bits
            best_eval = evaluation
            best_energy = qubo_energy(bits, Q)

    if best_bits is None:
        return {
            "feasible": False,
            "n_qubits": n,
            "iterations": int(result.nfev),
            "energy": float(result.fun),
            "counts": counts,
            "best_bits": "",
            "gamma": result.x[:QAOA_LAYERS].tolist(),
            "beta": result.x[QAOA_LAYERS:].tolist(),
            "qubo": Q.tolist(),
            "ising_h": h.tolist(),
        }

    committed = {
        generators[i]["id"]
        for i, bit in enumerate(best_bits[:generator_count])
        if bit == "1"
    }

    return {
        "feasible": True,
        "committed": committed,
        "evaluation": best_eval,
        "n_qubits": n,
        "iterations": int(result.nfev),
        "energy": best_energy,
        "counts": counts,
        "best_bits": best_bits,
        "gamma": result.x[:QAOA_LAYERS].tolist(),
        "beta": result.x[QAOA_LAYERS:].tolist(),
        "qubo": Q.tolist(),
        "ising_h": h.tolist(),
    }


# ============================================================
# BATTERY QUBO + QAOA
# ============================================================

def build_battery_actions(hour, battery, current_energy, marginal_rate):
    demand = hour["demand"]
    renewable_total = hour["solar"] + hour["wind"] + hour["hydro"]

    deficit = max(0.0, demand - renewable_total)
    surplus = max(0.0, renewable_total - demand)

    min_energy = battery["capacity"] * battery["min_soc"]
    max_energy = battery["capacity"] * battery["max_soc"]

    discharge_limit = min(
        battery["max_discharge"],
        max(0.0, current_energy - min_energy) * battery["discharge_eff"],
        deficit
    )

    charge_limit = min(
        battery["max_charge"],
        max(0.0, max_energy - current_energy) / battery["charge_eff"],
        surplus
    )

    actions = [0.0]

    if discharge_limit > 1e-9:
        actions.extend([
            -discharge_limit / 3.0,
            -2.0 * discharge_limit / 3.0,
            -discharge_limit,
        ])

    if charge_limit > 1e-9:
        actions.extend([
            charge_limit / 3.0,
            2.0 * charge_limit / 3.0,
            charge_limit,
        ])

    unique_actions = []
    for action in actions:
        if not any(abs(action - old) < 1e-8 for old in unique_actions):
            unique_actions.append(action)

    marginal_rate = max(0.01, marginal_rate)
    cycling_penalty = marginal_rate * 0.02
    curtailment_penalty = marginal_rate * 0.25

    action_costs = []

    for action in unique_actions:
        discharge = max(0.0, -action)
        charge = max(0.0, action)

        thermal_after = max(0.0, deficit - discharge)
        curtailment_after = max(0.0, surplus - charge)

        objective_value = (
            thermal_after * marginal_rate
            + curtailment_after * curtailment_penalty
            + abs(action) * cycling_penalty
        )
        action_costs.append(float(objective_value))

    return unique_actions, action_costs, {
        "deficit_mw": deficit,
        "surplus_mw": surplus,
        "max_feasible_charge_mw": charge_limit,
        "max_feasible_discharge_mw": discharge_limit,
    }


def build_one_hot_qubo(action_costs):
    n = len(action_costs)
    spread = max(action_costs) - min(action_costs) if n else 0.0
    penalty = max(100.0, spread * 10.0 + 10.0)

    Q = np.zeros((n, n), dtype=float)

    for i, cost in enumerate(action_costs):
        Q[i, i] = float(cost) - penalty
        for j in range(i + 1, n):
            Q[i, j] = 2.0 * penalty

    return Q


def run_battery_qaoa(hour, battery, current_energy, marginal_rate, seed):
    actions, action_costs, limits = build_battery_actions(
        hour, battery, current_energy, marginal_rate
    )

    Q = build_one_hot_qubo(action_costs)
    n = Q.shape[0]
    h, J, offset = qubo_to_ising(Q)

    result, counts = optimize_qaoa_parameters(
        n, h, J, offset,
        BATTERY_QAOA_LAYERS, BATTERY_QAOA_MAX_ITERATIONS, seed
    )

    best_index = None
    best_energy = float("inf")
    best_bits = ""

    for bits in counts:
        if bits.count("1") != 1:
            continue

        energy = qubo_energy(bits, Q)
        if energy < best_energy:
            best_energy = energy
            best_bits = bits
            best_index = bits.index("1")

    if best_index is None:
        return {
            "feasible": False,
            "action_mw": 0.0,
            "n_qubits": n,
            "iterations": int(result.nfev),
            "energy": float(result.fun),
            "best_bits": "",
            "counts": counts,
            "qubo": Q.tolist(),
            "ising_h": h.tolist(),
            "gamma": result.x[:BATTERY_QAOA_LAYERS].tolist(),
            "beta": result.x[BATTERY_QAOA_LAYERS:].tolist(),
            "limits": limits,
            "actions": actions,
            "action_costs": action_costs,
        }

    return {
        "feasible": True,
        "action_mw": float(actions[best_index]),
        "n_qubits": n,
        "iterations": int(result.nfev),
        "energy": float(best_energy),
        "best_bits": best_bits,
        "counts": counts,
        "qubo": Q.tolist(),
        "ising_h": h.tolist(),
        "gamma": result.x[:BATTERY_QAOA_LAYERS].tolist(),
        "beta": result.x[BATTERY_QAOA_LAYERS:].tolist(),
        "limits": limits,
        "actions": actions,
        "action_costs": action_costs,
    }


def estimate_marginal_balanced_rate(generators, objective):
    candidates = [
        generator_balanced_rate(g, objective)
        for g in generators
        if min(g["max"], g["available"]) > 0
    ]
    return min(candidates) if candidates else 1.0


def apply_battery_action(hour, battery, current_energy, action_mw):
    demand = hour["demand"]
    renewable_total = hour["solar"] + hour["wind"] + hour["hydro"]

    min_energy = battery["capacity"] * battery["min_soc"]
    max_energy = battery["capacity"] * battery["max_soc"]

    charge = max(0.0, action_mw)
    discharge = max(0.0, -action_mw)

    surplus = max(0.0, renewable_total - demand)
    deficit = max(0.0, demand - renewable_total)

    charge = min(
        charge,
        surplus,
        battery["max_charge"],
        max(0.0, max_energy - current_energy) / battery["charge_eff"]
    )

    discharge = min(
        discharge,
        deficit,
        battery["max_discharge"],
        max(0.0, current_energy - min_energy) * battery["discharge_eff"]
    )

    new_energy = (
        current_energy
        + charge * battery["charge_eff"]
        - discharge / battery["discharge_eff"]
    )
    new_energy = min(max_energy, max(min_energy, new_energy))

    renewable_to_load = min(renewable_total, demand)
    renewable_used = min(
        renewable_total,
        renewable_to_load + charge
    )

    thermal_demand = max(
        0.0, demand - renewable_to_load - discharge
    )
    curtailment = max(0.0, renewable_total - renewable_used)

    return {
        **hour,
        "renewable_total": renewable_total,
        "renewable_used": renewable_used,
        "renewable_to_load": renewable_to_load,
        "renewable_to_battery": charge,
        "curtailment": curtailment,
        "battery_charge": charge,
        "battery_discharge": discharge,
        "battery_energy": new_energy,
        "thermal_demand": thermal_demand,
        "battery_action_mw": charge - discharge,
    }


def schedule_battery_qaoa(hours, battery, generators, objective):
    energy = battery["initial"]
    scheduled = []
    records = []
    qaoa_hours = 0
    fallback_hours = 0
    marginal_rate = estimate_marginal_balanced_rate(
        generators, objective
    )

    for index, hour in enumerate(hours):
        result = run_battery_qaoa(
            hour, battery, energy, marginal_rate,
            RANDOM_SEED + 1000 + index
        )

        if result["feasible"]:
            action = result["action_mw"]
            method = "QAOA Battery"
            qaoa_hours += 1
        else:
            actions, costs, _ = build_battery_actions(
                hour, battery, energy, marginal_rate
            )
            action = actions[int(np.argmin(costs))]
            method = "Classical Battery Fallback"
            fallback_hours += 1

        applied = apply_battery_action(
            hour, battery, energy, action
        )
        energy = applied["battery_energy"]
        applied["battery_method"] = method
        scheduled.append(applied)

        records.append({
            "hour": hour["hour"],
            "method": method,
            "action_mw": round(applied["battery_action_mw"], 4),
            "charge_mw": round(applied["battery_charge"], 4),
            "discharge_mw": round(applied["battery_discharge"], 4),
            "soc_mwh": round(energy, 4),
            "n_qubits": result["n_qubits"],
            "iterations": result["iterations"],
            "energy": result["energy"],
            "best_bitstring": result["best_bits"],
            "measurement_counts": result["counts"],
            "qubo_matrix": result["qubo"],
            "ising_h": result["ising_h"],
            "gamma": result["gamma"],
            "beta": result["beta"],
            "candidate_actions_mw": result["actions"],
            "candidate_action_costs": result["action_costs"],
            "feasibility_limits": result["limits"],
        })

    return scheduled, records, qaoa_hours, fallback_hours


def schedule_battery_classical(hours, battery):
    energy = battery["initial"]
    capacity = battery["capacity"]
    min_energy = capacity * battery["min_soc"]
    max_energy = capacity * battery["max_soc"]
    results = []

    for hour in hours:
        demand = hour["demand"]
        renewable_total = hour["solar"] + hour["wind"] + hour["hydro"]
        surplus = max(0.0, renewable_total - demand)
        deficit = max(0.0, demand - renewable_total)

        charge = 0.0
        discharge = 0.0
        previous_energy = energy

        if surplus > 0:
            room = max(0.0, max_energy - energy)
            charge = min(
                surplus,
                battery["max_charge"],
                room / battery["charge_eff"]
            )
            energy += charge * battery["charge_eff"]
        elif deficit > 0:
            available_energy = max(0.0, energy - min_energy)
            discharge = min(
                deficit,
                battery["max_discharge"],
                available_energy * battery["discharge_eff"]
            )
            energy -= discharge / battery["discharge_eff"]

        results.append(apply_battery_action(
            hour, battery, previous_energy, charge - discharge
        ))

    return results


# ============================================================
# MAIN OPTIMIZATION PIPELINE
# ============================================================

def optimize(payload):
    generators = normalize_generators(payload)
    battery = normalize_battery(payload)
    hours = extract_hours(payload)
    objective = get_objective_config(payload, generators)

    scheduled_hours, battery_records, battery_qaoa_hours, battery_fallback_hours = (
        schedule_battery_qaoa(hours, battery, generators, objective)
    )

    classical_scheduled_hours = schedule_battery_classical(hours, battery)

    hourly_results = []
    qaoa_records = []
    total_iterations = 0
    qaoa_hours = 0
    fallback_hours = 0

    for h in scheduled_hours:
        thermal_demand = h["thermal_demand"]

        available_gens = [
            g for g in generators
            if g["available"] > 0 and g["max"] > 0
        ]

        total_capacity = sum(
            min(g["max"], g["available"])
            for g in available_gens
        )

        qaoa_result = None

        if thermal_demand <= 1e-9:
            committed = set()
            method = "Renewables + Battery"

        elif total_capacity < thermal_demand:
            committed = classical_commitment(
                available_gens, thermal_demand, objective
            )
            method = "Classical Capacity Fallback"
            fallback_hours += 1

        else:
            qaoa_result = run_qaoa(
                available_gens, thermal_demand, objective
            )

            if qaoa_result and qaoa_result["feasible"]:
                committed = qaoa_result["committed"]
                method = "QAOA"
                qaoa_hours += 1
                total_iterations += qaoa_result["iterations"]
            else:
                committed = classical_commitment(
                    available_gens, thermal_demand, objective
                )
                method = "Classical Feasibility Fallback"
                fallback_hours += 1

        generator_dispatch = dispatch_generators(
            available_gens, committed, thermal_demand, objective
        )
        thermal_cost, thermal_emissions, thermal_output = totals(
            generator_dispatch
        )

        renewable_remaining = h["renewable_used"]
        solar_output = min(h["solar"], renewable_remaining)
        renewable_remaining -= solar_output
        wind_output = min(h["wind"], renewable_remaining)
        renewable_remaining -= wind_output
        hydro_output = min(h["hydro"], renewable_remaining)

        renewable_dispatch = [
            {
                "generator_id": "SOLAR",
                "generator_name": "Solar Generation",
                "type": "Solar",
                "committed": solar_output > 0,
                "output_mw": round(solar_output, 2),
                "cost_usd": 0.0,
                "emissions_t": 0.0,
            },
            {
                "generator_id": "WIND",
                "generator_name": "Wind Generation",
                "type": "Wind",
                "committed": wind_output > 0,
                "output_mw": round(wind_output, 2),
                "cost_usd": 0.0,
                "emissions_t": 0.0,
            },
            {
                "generator_id": "HYDRO",
                "generator_name": "Hydro Generation",
                "type": "Hydro",
                "committed": hydro_output > 0,
                "output_mw": round(hydro_output, 2),
                "cost_usd": 0.0,
                "emissions_t": 0.0,
            },
        ]

        total_generation = (
            h["renewable_used"]
            + h["battery_discharge"]
            + thermal_output
        )
        net_to_load = max(0.0, total_generation - h["battery_charge"])
        supplied = min(net_to_load, h["demand"])
        unmet = max(0.0, h["demand"] - supplied)
        excess = max(0.0, net_to_load - h["demand"])

        hourly_results.append({
            "hour": h["hour"],
            "timeLabel": h["timeLabel"],
            "demand": round(h["demand"], 2),
            "solar": round(h["solar"], 2),
            "wind": round(h["wind"], 2),
            "hydro": round(h["hydro"], 2),
            "totalRenewable": round(h["renewable_total"], 2),
            "renewableUsed": round(h["renewable_used"], 2),
            "renewableToBattery": round(h["renewable_to_battery"], 2),
            "curtailment": round(h["curtailment"], 2),
            "netDemand": round(h["thermal_demand"], 2),
            "batteryCharge": round(h["battery_charge"], 2),
            "batteryDischarge": round(h["battery_discharge"], 2),
            "batteryAction": round(h["battery_action_mw"], 2),
            "batteryMethod": h["battery_method"],
            "batterySoc": round(
                h["battery_energy"] / battery["capacity"], 4
            ) if battery["capacity"] > 0 else 0,
            "batteryEnergy": round(h["battery_energy"], 2),
            "generatorOutput": generator_dispatch,
            "renewableDispatch": renewable_dispatch,
            "generatorStatus": {
                g["id"]: g["id"] in committed for g in available_gens
            },
            "totalThermal": round(thermal_output, 2),
            "totalGeneration": round(total_generation, 2),
            "demandSupplied": round(supplied, 2),
            "unservedEnergy": round(unmet, 2),
            "excessGeneration": round(excess, 2),
            "hourlyCost": thermal_cost,
            "hourlyEmissions": thermal_emissions,
            "hourlyBalancedScore": balanced_score(
                thermal_cost, thermal_emissions, objective
            ),
            "optimizationMethod": method,
        })

        if qaoa_result:
            qaoa_records.append({
                "hour": h["hour"],
                "n_qubits": qaoa_result["n_qubits"],
                "iterations": qaoa_result["iterations"],
                "energy": qaoa_result["energy"],
                "best_bitstring": qaoa_result["best_bits"],
                "measurement_counts": qaoa_result["counts"],
                "qubo_matrix": qaoa_result["qubo"],
                "ising_h": qaoa_result["ising_h"],
                "gamma": qaoa_result["gamma"],
                "beta": qaoa_result["beta"],
                "balanced_objective_score": qaoa_result["evaluation"]["score"],
            })

    # Classical baseline: classical battery policy + classical commitment.
    classical_hours = []

    for h in classical_scheduled_hours:
        thermal_demand = h["thermal_demand"]
        committed = classical_commitment(
            generators, thermal_demand, objective
        )
        dispatch = dispatch_generators(
            generators, committed, thermal_demand, objective
        )
        cost, emissions, output = totals(dispatch)

        classical_hours.append({
            "hour": h["hour"],
            "dispatch": dispatch,
            "cost": cost,
            "emissions": emissions,
            "thermal_output": output,
            "battery_charge": h["battery_charge"],
            "battery_discharge": h["battery_discharge"],
        })

    total_cost = round(sum(x["hourlyCost"] for x in hourly_results), 2)
    total_emissions = round(
        sum(x["hourlyEmissions"] for x in hourly_results), 3
    )

    classical_cost = round(sum(x["cost"] for x in classical_hours), 2)
    classical_emissions = round(
        sum(x["emissions"] for x in classical_hours), 3
    )

    total_demand = sum(x["demand"] for x in hourly_results)
    total_supplied = sum(x["demandSupplied"] for x in hourly_results)
    total_unmet = sum(x["unservedEnergy"] for x in hourly_results)

    total_renewable = sum(x["totalRenewable"] for x in hourly_results)
    renewable_used = sum(x["renewableUsed"] for x in hourly_results)
    total_battery_charge = sum(x["batteryCharge"] for x in hourly_results)
    total_battery_discharge = sum(x["batteryDischarge"] for x in hourly_results)

    qaoa_balanced_score = balanced_score(
        total_cost, total_emissions, objective
    )
    classical_balanced_score = balanced_score(
        classical_cost, classical_emissions, objective
    )

    cost_difference = (
        (total_cost - classical_cost) / classical_cost * 100
        if classical_cost > 0 else 0.0
    )
    emissions_difference = (
        (total_emissions - classical_emissions)
        / classical_emissions * 100
        if classical_emissions > 0 else 0.0
    )
    balanced_difference = (
        (qaoa_balanced_score - classical_balanced_score)
        / classical_balanced_score * 100
        if classical_balanced_score > 0 else 0.0
    )

    simulator_type = (
        "Qiskit Statevector QAOA Simulation"
        if qaoa_hours > 0 or battery_qaoa_hours > 0
        else "Classical Feasibility Fallback"
    )

    return {
        "n_qubits": max(
            [x["n_qubits"] for x in qaoa_records], default=0
        ),
        "qaoa_layers": QAOA_LAYERS,
        "simulator_type": simulator_type,
        "iterations": total_iterations,
        "final_energy": qaoa_records[-1]["energy"] if qaoa_records else 0.0,
        "best_bitstring": qaoa_records[-1]["best_bitstring"] if qaoa_records else "",
        "measurement_counts": qaoa_records[-1]["measurement_counts"] if qaoa_records else {},
        "optimal_gamma": qaoa_records[-1]["gamma"] if qaoa_records else [],
        "optimal_beta": qaoa_records[-1]["beta"] if qaoa_records else [],
        "qubo_matrix": qaoa_records[-1]["qubo_matrix"] if qaoa_records else [],
        "ising_h_diag": qaoa_records[-1]["ising_h"] if qaoa_records else [],

        "hourly_dispatch": hourly_results,
        "qaoa_hourly_details": qaoa_records,
        "qaoa_hours": qaoa_hours,
        "classical_fallback_hours": fallback_hours,

        "battery_qaoa_hours": battery_qaoa_hours,
        "battery_classical_fallback_hours": battery_fallback_hours,
        "battery_qaoa_hourly_details": battery_records,

        "dispatch": [
            item for hour in hourly_results
            for item in hour["generatorOutput"]
        ],

        "total_demand_mwh": round(total_demand, 2),
        "demand_supplied_mwh": round(total_supplied, 2),
        "unmet_demand_mwh": round(total_unmet, 2),
        "total_generation_mwh": round(sum(
            x["totalGeneration"] for x in hourly_results
        ), 2),
        "renewable_generation_mwh": round(total_renewable, 2),
        "renewable_used_mwh": round(renewable_used, 2),
        "renewable_utilization_pct": round(
            renewable_used / total_renewable * 100
            if total_renewable > 0 else 0.0, 2
        ),
        "battery_charge_mwh": round(total_battery_charge, 2),
        "battery_discharge_mwh": round(total_battery_discharge, 2),
        "remaining_battery_mwh": (
            hourly_results[-1]["batteryEnergy"] if hourly_results else 0.0
        ),

        "total_cost_usd": total_cost,
        "total_emissions_t": total_emissions,
        "classical_cost_usd": classical_cost,
        "classical_emissions_t": classical_emissions,
        "quantum_vs_classical_cost_pct": round(cost_difference, 2),

        "balanced_objective": {
            "name": "Balanced Cost and CO2",
            "cost_weight": objective["cost_weight"],
            "emissions_weight": objective["emissions_weight"],
            "cost_scale": objective["cost_scale"],
            "emissions_scale": objective["emissions_scale"],
            "qaoa_score": round(qaoa_balanced_score, 6),
            "classical_score": round(classical_balanced_score, 6),
            "qaoa_vs_classical_pct": round(balanced_difference, 2),
            "emissions_difference_pct": round(emissions_difference, 2),
        },

        "classical_dispatch": [
            item for hour in classical_hours
            for item in hour["dispatch"]
        ],

        "explanation": (
            f"Optimized {len(hourly_results)} hourly periods using a "
            f"balanced objective: {objective['cost_weight']:.0%} cost "
            f"and {objective['emissions_weight']:.0%} CO2. "
            f"Generator commitment QAOA ran for {qaoa_hours} hours. "
            f"Battery QAOA ran for {battery_qaoa_hours} hours. "
            f"Generator classical fallback: {fallback_hours} hours. "
            f"Battery classical fallback: {battery_fallback_hours} hours. "
            f"Total demand: {total_demand:.2f} MWh. "
            f"Supplied: {total_supplied:.2f} MWh. "
            f"Unmet: {total_unmet:.2f} MWh."
        ),

        "limitation_note": (
            "Generator commitment and discrete battery actions use separate "
            "hourly QAOA/QUBO simulations. QAOA candidates are ranked using "
            "the actual balanced dispatch score, while the QUBO uses a "
            "commitment-cost proxy. Economic dispatch and feasibility checks "
            "remain classical. The 24-hour process is sequential, not one "
            "globally coupled QAOA circuit. Qiskit Statevector is a classical "
            "simulation of quantum circuits; no quantum hardware advantage "
            "is claimed. The classical baseline uses a separate rule-based "
            "battery schedule, so system-level differences include battery "
            "policy differences as well as generator commitment."
        ),
    }


# ============================================================
# MAIN
# ============================================================

def main():
    try:
        payload = json.loads(sys.stdin.read())
        result = optimize(payload)
        print(json.dumps(result, allow_nan=False))
    except Exception as error:
        print(json.dumps({
            "error": str(error),
            "traceback": traceback.format_exc(),
        }), file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
