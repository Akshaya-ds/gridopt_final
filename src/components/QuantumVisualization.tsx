import React, { useState } from 'react';
import { QuantumOptResult } from '../types';
import { Info } from 'lucide-react';

interface Props {
  result: QuantumOptResult;
}

const Section: React.FC<{
  title: string;
  badge?: string;
  badgeColor?: string;
  children: React.ReactNode;
}> = ({
  title,
  badge,
  badgeColor = 'bg-indigo-100 text-indigo-800',
  children
}) => (
  <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
    <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 bg-slate-50">
      <h4 className="font-bold text-slate-900 text-sm">{title}</h4>
      {badge && (
        <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${badgeColor}`}>
          {badge}
        </span>
      )}
    </div>
    <div className="p-5">{children}</div>
  </div>
);

const CodeBlock: React.FC<{ children: string }> = ({ children }) => (
  <pre className="bg-slate-900 text-green-300 rounded-xl p-4 text-xs font-mono overflow-x-auto whitespace-pre-wrap">
    {children}
  </pre>
);

export const QuantumVisualization: React.FC<Props> = ({ result }) => {
  const [showFullQUBO, setShowFullQUBO] = useState(false);
  const [showAllMeasurements, setShowAllMeasurements] = useState(false);

  const isQuantumSolve = result.qaoa_layers > 0;
  const n = result.n_qubits;

  // Convert measurement counts into numbers safely.
  const measurementCounts: Record<string, number> = Object.fromEntries(
    Object.entries(result.measurement_counts ?? {}).map(([bitstring, value]) => [
      bitstring,
      Number(value) || 0
    ])
  );

  // Build QAOA circuit representation
  const buildCircuitText = () => {
    if (n === 0) return 'No qubits (all demand met by renewables)';

    const lines: string[] = [];

    lines.push(`Quantum Circuit: ${n}-qubit QAOA (${result.qaoa_layers} layers)`);
    lines.push('─'.repeat(60));
    lines.push('Initial State: |ψ₀⟩ = H⊗ⁿ|0…0⟩ (uniform superposition)');
    lines.push('');

    for (let p = 0; p < result.qaoa_layers; p++) {
      lines.push(`Layer ${p + 1}:`);
      lines.push(`  Cost Hamiltonian U_C(γ=${result.optimal_gamma[p]?.toFixed(4) ?? '?'})`);

      result.ising_h_diag.forEach((h, i) => {
        if (Math.abs(h) > 1e-4) {
          lines.push(`    q${i}: Rz(2γ·${h.toFixed(4)}) [local field]`);
        }
      });

      result.ising_j_pairs.forEach(([i, j, J]) => {
        if (Math.abs(J) > 1e-4) {
          lines.push(`    q${i}–q${j}: CNOT → Rz(2γ·${J.toFixed(4)}) → CNOT [ZZ coupling]`);
        }
      });

      lines.push(`  Mixer Hamiltonian U_B(β=${result.optimal_beta[p]?.toFixed(4) ?? '?'})`);

      for (let i = 0; i < n; i++) {
        lines.push(`    q${i}: Rx(2β)`);
      }

      lines.push('');
    }

    lines.push('Measurement: computational basis (1024 shots)');
    return lines.join('\n');
  };

  // Build Ising Hamiltonian representation
  const buildIsingText = () => {
    if (n === 0) return 'H = 0 (no thermal generators)';

    const terms: string[] = [];

    result.ising_h_diag.forEach((h, i) => {
      if (Math.abs(h) > 1e-4) {
        terms.push(`${h.toFixed(4)}·Z${i}`);
      }
    });

    result.ising_j_pairs.forEach(([i, j, J]) => {
      if (Math.abs(J) > 1e-4) {
        terms.push(`${J.toFixed(4)}·Z${i}Z${j}`);
      }
    });

    return terms.length > 0
      ? `H = ${terms.join(' + ')}`
      : 'H = constant (no cross-terms)';
  };

  // Measurement histogram
  const topMeasurements = Object.entries(measurementCounts)
    .sort(([, a], [, b]) => b - a)
    .slice(0, showAllMeasurements ? undefined : 10);

  const totalShots = Object.values(measurementCounts).reduce(
    (sum, value) => sum + value,
    0
  );

  return (
    <div className="space-y-5">

      {/* Meta Information */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Qubits (Generators)', value: `${n}` },
          {
            label: 'QAOA Layers',
            value: isQuantumSolve ? `${result.qaoa_layers}` : 'N/A (classical)'
          },
          {
            label: 'COBYLA Iterations',
            value: isQuantumSolve ? `${result.iterations}` : 'N/A'
          },
          {
            label: 'Final Energy ⟨H⟩',
            value: isQuantumSolve ? result.final_energy.toFixed(4) : 'N/A'
          }
        ].map(item => (
          <div
            key={item.label}
            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm"
          >
            <p className="text-xs font-semibold text-slate-500 mb-1">
              {item.label}
            </p>
            <p className="text-lg font-extrabold font-mono text-indigo-700">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Simulator Information */}
      <div
        className={`flex items-start gap-3 p-4 rounded-2xl border ${
          isQuantumSolve
            ? 'bg-indigo-50 border-indigo-200'
            : 'bg-amber-50 border-amber-200'
        }`}
      >
        <Info
          className={`w-4 h-4 mt-0.5 shrink-0 ${
            isQuantumSolve ? 'text-indigo-600' : 'text-amber-600'
          }`}
        />

        <div>
          <p
            className={`text-xs font-bold ${
              isQuantumSolve ? 'text-indigo-800' : 'text-amber-800'
            }`}
          >
            Simulator: {result.simulator_type}
          </p>

          <p className="text-[11px] text-slate-600 mt-0.5">
            {isQuantumSolve
              ? `Exact statevector simulation: encodes all 2^${n} = ${Math.pow(2, n)} amplitude values in memory. No hardware QPU required.`
              : result.limitation_note}
          </p>
        </div>
      </div>

      {/* QUBO Matrix */}
      <Section title="QUBO Formulation" badge={`${n}×${n} matrix`}>
        {n === 0 ? (
          <p className="text-sm text-slate-500">
            No thermal generators → QUBO is empty.
          </p>
        ) : (
          <>
            <p className="text-xs text-slate-600 mb-3">
              <strong>Objective:</strong> minimize x<sup>T</sup>Qx where x ∈ {'{0,1}'}<sup>{n}</sup> (binary commitment decisions).
              Q encodes generator costs and demand-coverage penalties.
              Diagonal = marginal cost + self-penalty; off-diagonal = coupling penalty.
            </p>

            <div className="overflow-x-auto">
              <table className="text-xs font-mono text-right">
                <thead>
                  <tr>
                    <th className="pr-3 text-slate-400 text-left font-normal">
                      Q
                    </th>

                    {result.qubo_matrix[0]?.map((_, j) => (
                      <th
                        key={j}
                        className="px-2 py-1 text-slate-500 font-semibold"
                      >
                        G{j + 1}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {(showFullQUBO
                    ? result.qubo_matrix
                    : result.qubo_matrix.slice(0, 6)
                  ).map((row, i) => (
                    <tr key={i} className="border-t border-slate-100">
                      <td className="pr-3 text-slate-500 font-semibold py-1">
                        G{i + 1}
                      </td>

                      {row.map((val, j) => (
                        <td
                          key={j}
                          className={`px-2 py-1 ${
                            i === j
                              ? 'bg-blue-50 text-blue-800 font-bold'
                              : val > 0
                                ? 'text-orange-700'
                                : val < 0
                                  ? 'text-emerald-700'
                                  : 'text-slate-300'
                          }`}
                        >
                          {val.toFixed(2)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {result.qubo_matrix.length > 6 && (
              <button
                onClick={() => setShowFullQUBO(!showFullQUBO)}
                className="mt-2 text-xs font-semibold text-blue-600 hover:underline"
              >
                {showFullQUBO ? 'Show less' : `Show all ${n} rows…`}
              </button>
            )}
          </>
        )}
      </Section>

      {/* Ising Hamiltonian */}
      <Section
        title="Ising Hamiltonian"
        badge="QUBO → Ising transform"
        badgeColor="bg-purple-100 text-purple-800"
      >
        <p className="text-xs text-slate-600 mb-3">
          Transform: x_i = (1 − z_i)/2 where z_i ∈ {'{−1,+1}'}.
          Converts QUBO into Ising form:
          H = Σᵢ hᵢZᵢ + Σᵢ&lt;ⱼ JᵢⱼZᵢZⱼ + constant.
        </p>

        <CodeBlock>{buildIsingText()}</CodeBlock>

        {result.ising_j_pairs.length > 0 && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div>
              <p className="text-[10px] font-bold text-slate-500 uppercase mb-2">
                Local Fields (hᵢ)
              </p>

              {result.ising_h_diag.map((h, i) => (
                <div
                  key={i}
                  className="flex justify-between text-xs py-0.5"
                >
                  <span className="text-slate-600 font-mono">
                    h{i} (G{i + 1})
                  </span>

                  <span
                    className={`font-mono font-bold ${
                      h < 0 ? 'text-blue-700' : 'text-orange-700'
                    }`}
                  >
                    {h.toFixed(4)}
                  </span>
                </div>
              ))}
            </div>

            <div>
              <p className="text-[10px] font-bold text-slate-500 uppercase mb-2">
                Couplings (Jᵢⱼ)
              </p>

              {result.ising_j_pairs.map(([i, j, J], k) => (
                <div
                  key={k}
                  className="flex justify-between text-xs py-0.5"
                >
                  <span className="text-slate-600 font-mono">
                    J{i},{j}
                  </span>

                  <span
                    className={`font-mono font-bold ${
                      J < 0 ? 'text-blue-700' : 'text-orange-700'
                    }`}
                  >
                    {J.toFixed(4)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Section>

      {/* QAOA Circuit */}
      <Section
        title="QAOA Circuit"
        badge={
          isQuantumSolve
            ? `${result.qaoa_layers} layers · ${n} qubits`
            : 'Not executed (classical fallback)'
        }
      >
        {isQuantumSolve ? (
          <>
            <CodeBlock>{buildCircuitText()}</CodeBlock>

            {result.optimal_gamma.length > 0 && (
              <div className="mt-3 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase mb-2">
                    Optimal γ (cost angles)
                  </p>

                  {result.optimal_gamma.map((g, i) => (
                    <div
                      key={i}
                      className="flex justify-between text-xs py-0.5"
                    >
                      <span className="text-slate-600 font-mono">
                        γ{i + 1}
                      </span>

                      <span className="font-mono font-bold text-indigo-700">
                        {g.toFixed(6)} rad
                      </span>
                    </div>
                  ))}
                </div>

                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase mb-2">
                    Optimal β (mixer angles)
                  </p>

                  {result.optimal_beta.map((b, i) => (
                    <div
                      key={i}
                      className="flex justify-between text-xs py-0.5"
                    >
                      <span className="text-slate-600 font-mono">
                        β{i + 1}
                      </span>

                      <span className="font-mono font-bold text-purple-700">
                        {b.toFixed(6)} rad
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-slate-500">
            QAOA was not executed. {result.limitation_note}
          </p>
        )}
      </Section>

      {/* Measurement Results */}
      {isQuantumSolve && Object.keys(measurementCounts).length > 0 && (
        <Section
          title="Measurement Results"
          badge={`${totalShots} shots · Best: |${result.best_bitstring}⟩`}
          badgeColor="bg-emerald-100 text-emerald-800"
        >
          <p className="text-xs text-slate-600 mb-4">
            Bitstrings sampled from the final QAOA statevector.
            Each bit = generator commitment (1 = ON, 0 = OFF).
            Best feasible solution (lowest Ising energy with sufficient
            capacity) is highlighted.
          </p>

          <div className="space-y-1.5">
            {topMeasurements.map(([bs, count], i) => {
              const pct =
                totalShots > 0
                  ? Math.round((count / totalShots) * 100)
                  : 0;

              const isBest = bs === result.best_bitstring;

              return (
                <div
                  key={i}
                  className={`flex items-center gap-3 p-2 rounded-xl ${
                    isBest
                      ? 'bg-emerald-50 border border-emerald-200'
                      : 'bg-slate-50'
                  }`}
                >
                  <span
                    className={`font-mono text-sm font-bold w-24 shrink-0 ${
                      isBest ? 'text-emerald-800' : 'text-slate-700'
                    }`}
                  >
                    |{bs}⟩

                    {isBest && (
                      <span className="ml-1 text-[10px] text-emerald-600">
                        ★
                      </span>
                    )}
                  </span>

                  <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        isBest ? 'bg-emerald-500' : 'bg-indigo-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <span className="text-xs font-mono text-slate-600 w-16 text-right">
                    {count} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>

          {Object.keys(measurementCounts).length > 10 && (
            <button
              onClick={() => setShowAllMeasurements(!showAllMeasurements)}
              className="mt-3 text-xs font-semibold text-blue-600 hover:underline"
            >
              {showAllMeasurements
                ? 'Show top 10 only'
                : `Show all ${Object.keys(measurementCounts).length} bitstrings`}
            </button>
          )}
        </Section>
      )}

      {/* Best Feasible Solution */}
      {isQuantumSolve && result.best_bitstring && (
        <Section
          title="Best Feasible Solution"
          badge="Selected for dispatch"
          badgeColor="bg-emerald-100 text-emerald-800"
        >
          <p className="text-xs text-slate-600 mb-3">
            The bitstring with lowest Ising energy that also provides
            sufficient committed capacity to meet demand.
          </p>

          <div className="font-mono text-lg font-bold text-indigo-700 mb-4 flex gap-1 flex-wrap">
            {result.best_bitstring.split('').map((bit, i) => (
              <span
                key={i}
                className={`w-8 h-8 flex items-center justify-center rounded-lg text-sm font-extrabold border ${
                  bit === '1'
                    ? 'bg-indigo-600 text-white border-indigo-700'
                    : 'bg-slate-100 text-slate-400 border-slate-200'
                }`}
              >
                {bit}
              </span>
            ))}
          </div>

          <p className="text-xs text-slate-600">
            Generator assignment:{' '}

            {result.best_bitstring.split('').map((b, i) => (
              <span
                key={i}
                className={`font-semibold ${
                  b === '1' ? 'text-indigo-700' : 'text-slate-400'
                }`}
              >
                {' '}G{i + 1}={b === '1' ? 'ON' : 'off'}
              </span>
            ))}
          </p>
        </Section>
      )}
    </div>
  );
};