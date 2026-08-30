import React, { useState } from 'react';
import { HourlyForecastItem, HourlyRenewableItem, HourlyDispatchResult, GeneratorConfig } from '../types';

interface ChartTooltipProps {
  title: string;
  items: { label: string; value: string | number; color?: string }[];
}

export const CustomChartTooltip: React.FC<ChartTooltipProps> = ({ title, items }) => (
  <div className="bg-white/95 backdrop-blur-xs border border-slate-200/60 rounded-xl shadow-md p-3 text-xs z-50 pointer-events-none min-w-[170px]">
    <div className="font-semibold text-slate-800 border-b border-slate-100/80 pb-1.5 mb-1.5 flex items-center justify-between">
      <span>{title}</span>
    </div>
    <div className="space-y-1">
      {items.map((it, idx) => (
        <div key={idx} className="flex items-center justify-between gap-3 text-slate-600">
          <div className="flex items-center gap-1.5">
            {it.color && <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: it.color }} />}
            <span>{it.label}</span>
          </div>
          <span className="font-semibold text-slate-900">{it.value}</span>
        </div>
      ))}
    </div>
  </div>
);

// 1. Demand Forecast Chart
export const DemandForecastChart: React.FC<{
  data: HourlyForecastItem[];
  height?: number;
}> = ({ data, height = 280 }) => {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  if (!data || data.length === 0) return null;

  const maxVal = Math.max(...data.map(d => d.demandUpper)) * 1.1;
  const minVal = Math.max(0, Math.min(...data.map(d => d.demandLower)) * 0.85);
  const range = maxVal - minVal || 1;

  const width = 800;
  const padLeft = 55;
  const padRight = 20;
  const padTop = 25;
  const padBottom = 35;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  const getX = (index: number) => padLeft + (index / (data.length - 1)) * plotWidth;
  const getY = (val: number) => padTop + plotHeight - ((val - minVal) / range) * plotHeight;

  // Build SVG Paths
  const upperPoints = data.map((d, i) => `${getX(i)},${getY(d.demandUpper)}`).join(' ');
  const lowerPoints = data.slice().reverse().map((d, i) => `${getX(data.length - 1 - i)},${getY(d.demandLower)}`).join(' ');
  const bandPath = `M ${getX(0)},${getY(data[0].demandUpper)} L ${upperPoints} L ${lowerPoints} Z`;

  const demandLine = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(d.demand)}`).join(' ');

  // Y-axis ticks
  const yTicks = [
    Math.round(minVal),
    Math.round(minVal + range * 0.33),
    Math.round(minVal + range * 0.66),
    Math.round(maxVal),
  ];

  return (
    <div className="relative w-full overflow-hidden select-none">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        style={{ minHeight: `${height}px` }}
        onMouseLeave={() => setHoverIndex(null)}
      >
        <defs>
          <linearGradient id="forecastBandGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="demandLineGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#2563EB" />
            <stop offset="50%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#4F46E5" />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        {yTicks.map((tick, i) => (
          <g key={i}>
            <line
              x1={padLeft}
              y1={getY(tick)}
              x2={width - padRight}
              y2={getY(tick)}
              stroke="#E8E5DD"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
            <text
              x={padLeft - 10}
              y={getY(tick) + 4}
              textAnchor="end"
              className="text-[11px] fill-slate-500 font-mono"
            >
              {tick} MW
            </text>
          </g>
        ))}

        {/* Confidence Band */}
        <path d={bandPath} fill="url(#forecastBandGrad)" />

        {/* Demand Line */}
        <path
          d={demandLine}
          fill="none"
          stroke="url(#demandLineGrad)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Hover overlay columns */}
        {data.map((d, i) => {
          const x = getX(i);
          const y = getY(d.demand);
          const isHovered = hoverIndex === i;

          return (
            <g
              key={i}
              className="cursor-pointer"
              onMouseEnter={() => setHoverIndex(i)}
            >
              {/* Invisible touch/hover target */}
              <rect
                x={x - (plotWidth / (data.length - 1)) / 2}
                y={padTop}
                width={plotWidth / (data.length - 1)}
                height={plotHeight}
                fill="transparent"
              />

              {/* X Axis labels */}
              {i % 3 === 0 && (
                <text
                  x={x}
                  y={height - 10}
                  textAnchor="middle"
                  className="text-[11px] fill-slate-600 font-mono"
                >
                  {d.timeLabel}
                </text>
              )}

              {/* Hover indicator */}
              {isHovered && (
                <>
                  <line
                    x1={x}
                    y1={padTop}
                    x2={x}
                    y2={padTop + plotHeight}
                    stroke="#2563EB"
                    strokeWidth="1.5"
                    strokeDasharray="2 2"
                  />
                  <circle
                    cx={x}
                    cy={y}
                    r="5.5"
                    fill="#2563EB"
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                  />
                </>
              )}
            </g>
          );
        })}
      </svg>

      {/* Floating Tooltip */}
      {hoverIndex !== null && data[hoverIndex] && (
        <div
          className="absolute pointer-events-none transition-all duration-75"
          style={{
            left: `${(getX(hoverIndex) / width) * 100}%`,
            top: `${Math.max(10, (getY(data[hoverIndex].demand) / height) * 100 - 45)}%`,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <CustomChartTooltip
            title={`Hour ${data[hoverIndex].timeLabel}`}
            items={[
              { label: 'Forecast Demand', value: `${data[hoverIndex].demand} MW`, color: '#2563EB' },
              { label: 'Upper 95% Bound', value: `${data[hoverIndex].demandUpper} MW`, color: '#93C5FD' },
              { label: 'Lower 95% Bound', value: `${data[hoverIndex].demandLower} MW`, color: '#BFDBFE' },
              { label: 'Industrial Load', value: `${data[hoverIndex].industrialLoad} MW`, color: '#64748B' },
              { label: 'Residential Load', value: `${data[hoverIndex].residentialLoad} MW`, color: '#94A3B8' },
              { label: 'Ambient Temp', value: `${data[hoverIndex].temperature} °C`, color: '#F59E0B' },
            ]}
          />
        </div>
      )}
    </div>
  );
};

// 2. Renewable Breakdown Chart (Solar, Wind, Hydro, Total)
export const RenewableBreakdownChart: React.FC<{
  data: HourlyRenewableItem[];
  height?: number;
}> = ({ data, height = 280 }) => {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  if (!data || data.length === 0) return null;

  const maxVal = Math.max(...data.map(d => d.totalRenewable)) * 1.15 || 500;
  const width = 800;
  const padLeft = 55;
  const padRight = 20;
  const padTop = 25;
  const padBottom = 35;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  const getX = (index: number) => padLeft + (index / (data.length - 1)) * plotWidth;
  const getY = (val: number) => padTop + plotHeight - (val / maxVal) * plotHeight;

  // Stacked areas calculation
  // Base: 0
  // Level 1: Hydro
  // Level 2: Hydro + Wind
  // Level 3: Hydro + Wind + Solar (Total)
  const hydroPoints = data.map((d, i) => `${getX(i)},${getY(d.hydro)}`).join(' ');
  const hydroArea = `M ${getX(0)},${getY(0)} L ${data.map((d, i) => `${getX(i)},${getY(0)}`).join(' ')} L ${hydroPoints} Z`;

  const windTop = data.map((d, i) => `${getX(i)},${getY(d.hydro + d.wind)}`).join(' ');
  const windBottom = data.slice().reverse().map((d, i) => `${getX(data.length - 1 - i)},${getY(d.hydro)}`).join(' ');
  const windArea = `M ${getX(0)},${getY(data[0].hydro)} L ${windTop} L ${windBottom} Z`;

  const solarTop = data.map((d, i) => `${getX(i)},${getY(d.totalRenewable)}`).join(' ');
  const solarBottom = data.slice().reverse().map((d, i) => `${getX(data.length - 1 - i)},${getY(d.hydro + d.wind)}`).join(' ');
  const solarArea = `M ${getX(0)},${getY(data[0].hydro + data[0].wind)} L ${solarTop} L ${solarBottom} Z`;

  const totalLine = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(d.totalRenewable)}`).join(' ');

  const yTicks = [0, Math.round(maxVal * 0.33), Math.round(maxVal * 0.66), Math.round(maxVal)];

  return (
    <div className="relative w-full overflow-hidden select-none">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        style={{ minHeight: `${height}px` }}
        onMouseLeave={() => setHoverIndex(null)}
      >
        <defs>
          <linearGradient id="solarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#FDE68A" stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id="windGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.18" />
          </linearGradient>
          <linearGradient id="hydroGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#A7F3D0" stopOpacity="0.18" />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        {yTicks.map((tick, i) => (
          <g key={i}>
            <line
              x1={padLeft}
              y1={getY(tick)}
              x2={width - padRight}
              y2={getY(tick)}
              stroke="#E8E5DD"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
            <text
              x={padLeft - 10}
              y={getY(tick) + 4}
              textAnchor="end"
              className="text-[11px] fill-slate-500 font-mono"
            >
              {tick} MW
            </text>
          </g>
        ))}

        {/* Stacked Areas */}
        <path d={hydroArea} fill="url(#hydroGrad)" />
        <path d={windArea} fill="url(#windGrad)" />
        <path d={solarArea} fill="url(#solarGrad)" />

        {/* Total Renewable Line */}
        <path
          d={totalLine}
          fill="none"
          stroke="#0D9488"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Hover interaction points */}
        {data.map((d, i) => {
          const x = getX(i);
          const y = getY(d.totalRenewable);
          const isHovered = hoverIndex === i;

          return (
            <g
              key={i}
              className="cursor-pointer"
              onMouseEnter={() => setHoverIndex(i)}
            >
              <rect
                x={x - (plotWidth / (data.length - 1)) / 2}
                y={padTop}
                width={plotWidth / (data.length - 1)}
                height={plotHeight}
                fill="transparent"
              />

              {i % 3 === 0 && (
                <text
                  x={x}
                  y={height - 10}
                  textAnchor="middle"
                  className="text-[11px] fill-slate-600 font-mono"
                >
                  {d.timeLabel}
                </text>
              )}

              {isHovered && (
                <>
                  <line
                    x1={x}
                    y1={padTop}
                    x2={x}
                    y2={padTop + plotHeight}
                    stroke="#059669"
                    strokeWidth="1.5"
                    strokeDasharray="2 2"
                  />
                  <circle
                    cx={x}
                    cy={y}
                    r="5"
                    fill="#059669"
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                  />
                </>
              )}
            </g>
          );
        })}
      </svg>

      {/* Floating Tooltip */}
      {hoverIndex !== null && data[hoverIndex] && (
        <div
          className="absolute pointer-events-none transition-all duration-75"
          style={{
            left: `${(getX(hoverIndex) / width) * 100}%`,
            top: `${Math.max(10, (getY(data[hoverIndex].totalRenewable) / height) * 100 - 45)}%`,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <CustomChartTooltip
            title={`Renewables @ ${data[hoverIndex].timeLabel}`}
            items={[
              { label: 'Total Renewable', value: `${data[hoverIndex].totalRenewable} MW`, color: '#059669' },
              { label: 'Solar Output', value: `${data[hoverIndex].solar} MW`, color: '#F59E0B' },
              { label: 'Wind Output', value: `${data[hoverIndex].wind} MW`, color: '#0EA5E9' },
              { label: 'Hydro Output', value: `${data[hoverIndex].hydro} MW`, color: '#10B981' },
            ]}
          />
        </div>
      )}
    </div>
  );
};

// 3. Generation Mix & Dispatch Stacked Chart
export const GenerationDispatchChart: React.FC<{
  dispatch: HourlyDispatchResult[];
  generators: GeneratorConfig[];
  height?: number;
}> = ({ dispatch, generators, height = 320 }) => {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  if (!dispatch || dispatch.length === 0) return null;

  const maxVal = Math.max(...dispatch.map(d => d.demand)) * 1.15 || 1100;
  const width = 800;
  const padLeft = 55;
  const padRight = 20;
  const padTop = 25;
  const padBottom = 35;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  const getX = (index: number) => padLeft + (index / (dispatch.length - 1)) * plotWidth;
  const getY = (val: number) => padTop + plotHeight - (val / maxVal) * plotHeight;

  // Colors for generators - refined and softer
  const genColors: Record<string, string> = {
    G1: '#475569', // Slate Coal 1
    G2: '#64748B', // Cool Slate Coal 2
    G3: '#D97706', // Warm Amber Gas 1
    G4: '#EA580C', // Terracotta Gas 2
    G5: '#0D9488', // Soft Teal Hydro
  };

  const demandLine = dispatch.map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(d.demand)}`).join(' ');
  const yTicks = [0, Math.round(maxVal * 0.25), Math.round(maxVal * 0.5), Math.round(maxVal * 0.75), Math.round(maxVal)];

  return (
    <div className="relative w-full overflow-hidden select-none">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        style={{ minHeight: `${height}px` }}
        onMouseLeave={() => setHoverIndex(null)}
      >
        {/* Grid lines */}
        {yTicks.map((tick, i) => (
          <g key={i}>
            <line
              x1={padLeft}
              y1={getY(tick)}
              x2={width - padRight}
              y2={getY(tick)}
              stroke="#E8E5DD"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
            <text
              x={padLeft - 10}
              y={getY(tick) + 4}
              textAnchor="end"
              className="text-[11px] fill-slate-500 font-mono"
            >
              {tick} MW
            </text>
          </g>
        ))}

        {/* Stacked Bars per Hour */}
        {dispatch.map((d, i) => {
          const x = getX(i);
          const barWidth = Math.max(8, (plotWidth / dispatch.length) * 0.65);
          let currentY = 0;

          // 1. Renewables (Solar + Wind + Hydro ren)
          const renH = (d.renewableUsed / maxVal) * plotHeight;
          const renY = padTop + plotHeight - (currentY / maxVal) * plotHeight - renH;
          currentY += d.renewableUsed;

          // 2. Battery Discharge
          const batDisH = (d.batteryDischarge / maxVal) * plotHeight;
          const batDisY = padTop + plotHeight - (currentY / maxVal) * plotHeight - batDisH;
          currentY += d.batteryDischarge;

          // 3. Generators
          const genBars: { id: string; y: number; h: number; color: string }[] = [];
          generators.forEach(g => {
            const p = d.generatorOutput[g.id] || 0;
            if (p > 0) {
              const gh = (p / maxVal) * plotHeight;
              const gy = padTop + plotHeight - (currentY / maxVal) * plotHeight - gh;
              genBars.push({ id: g.id, y: gy, h: gh, color: genColors[g.id] || '#64748B' });
              currentY += p;
            }
          });

          return (
            <g key={i}>
              {/* Renewable bar */}
              {renH > 0 && (
                <rect
                  x={x - barWidth / 2}
                  y={renY}
                  width={barWidth}
                  height={renH}
                  fill="#10B981"
                  opacity="0.85"
                  rx="1"
                />
              )}

              {/* Battery Discharge bar */}
              {batDisH > 0 && (
                <rect
                  x={x - barWidth / 2}
                  y={batDisY}
                  width={barWidth}
                  height={batDisH}
                  fill="#06B6D4"
                  opacity="0.9"
                  rx="1"
                />
              )}

              {/* Generator bars */}
              {genBars.map(gb => (
                <rect
                  key={gb.id}
                  x={x - barWidth / 2}
                  y={gb.y}
                  width={barWidth}
                  height={gb.h}
                  fill={gb.color}
                  opacity="0.9"
                  rx="1"
                />
              ))}

              {/* Curtailment indicator if any */}
              {d.curtailment > 0 && (
                <circle
                  cx={x}
                  cy={getY(d.totalRenewable) - 8}
                  r="3.5"
                  fill="#EF4444"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
              )}
            </g>
          );
        })}

        {/* Target Demand Contour Line */}
        <path
          d={demandLine}
          fill="none"
          stroke="#1E293B"
          strokeWidth="2.5"
          strokeDasharray="6 3"
        />

        {/* Hover interaction */}
        {dispatch.map((d, i) => {
          const x = getX(i);
          const isHovered = hoverIndex === i;

          return (
            <g
              key={i}
              className="cursor-pointer"
              onMouseEnter={() => setHoverIndex(i)}
            >
              <rect
                x={x - (plotWidth / (dispatch.length - 1)) / 2}
                y={padTop}
                width={plotWidth / (dispatch.length - 1)}
                height={plotHeight}
                fill="transparent"
              />

              {i % 3 === 0 && (
                <text
                  x={x}
                  y={height - 10}
                  textAnchor="middle"
                  className="text-[11px] fill-slate-500 font-mono"
                >
                  {d.timeLabel}
                </text>
              )}

              {isHovered && (
                <>
                  <line
                    x1={x}
                    y1={padTop}
                    x2={x}
                    y2={padTop + plotHeight}
                    stroke="#2563EB"
                    strokeWidth="1.5"
                  />
                  <circle
                    cx={x}
                    cy={getY(d.demand)}
                    r="5"
                    fill="#1E293B"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                </>
              )}
            </g>
          );
        })}
      </svg>

      {/* Floating Tooltip */}
      {hoverIndex !== null && dispatch[hoverIndex] && (
        <div
          className="absolute pointer-events-none transition-all duration-75"
          style={{
            left: `${(getX(hoverIndex) / width) * 100}%`,
            top: `${Math.max(10, (getY(dispatch[hoverIndex].demand) / height) * 100 - 55)}%`,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <CustomChartTooltip
            title={`Dispatch Breakdown @ ${dispatch[hoverIndex].timeLabel}`}
            items={[
              { label: 'Demand', value: `${dispatch[hoverIndex].demand} MW`, color: '#1E293B' },
              { label: 'Renewables Used', value: `${dispatch[hoverIndex].renewableUsed} MW`, color: '#10B981' },
              { label: 'Battery Discharging', value: `${dispatch[hoverIndex].batteryDischarge} MW`, color: '#06B6D4' },
              { label: 'Battery Charging', value: `${dispatch[hoverIndex].batteryCharge} MW`, color: '#3B82F6' },
              ...generators
                .filter(g => (dispatch[hoverIndex].generatorOutput[g.id] || 0) > 0)
                .map(g => ({
                  label: `${g.id} (${g.name})`,
                  value: `${dispatch[hoverIndex].generatorOutput[g.id]} MW`,
                  color: genColors[g.id],
                })),
              ...(dispatch[hoverIndex].curtailment > 0
                ? [{ label: 'Curtailment', value: `${dispatch[hoverIndex].curtailment} MW`, color: '#EF4444' }]
                : []),
              { label: 'Hourly Cost', value: `$${dispatch[hoverIndex].hourlyCost.toLocaleString()}`, color: '#64748B' },
            ]}
          />
        </div>
      )}
    </div>
  );
};

// 4. Battery SOC & Power Flow Chart
export const BatterySocFlowChart: React.FC<{
  dispatch: HourlyDispatchResult[];
  height?: number;
}> = ({ dispatch, height = 240 }) => {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  if (!dispatch || dispatch.length === 0) return null;

  const width = 800;
  const padLeft = 55;
  const padRight = 55;
  const padTop = 25;
  const padBottom = 35;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  const getX = (index: number) => padLeft + (index / (dispatch.length - 1)) * plotWidth;
  // Left Axis: SOC % (0 to 100)
  const getYSoc = (soc: number) => padTop + plotHeight - (soc / 100) * plotHeight;
  // Right Axis: Power MW (-150 to +150)
  const maxPower = 150;
  const getYPower = (mw: number) => padTop + plotHeight / 2 - (mw / maxPower) * (plotHeight / 2);

  const socLine = dispatch.map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getYSoc(d.batterySoc)}`).join(' ');

  return (
    <div className="relative w-full overflow-hidden select-none">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        style={{ minHeight: `${height}px` }}
        onMouseLeave={() => setHoverIndex(null)}
      >
        <defs>
          <linearGradient id="socAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0284C7" stopOpacity="0.20" />
            <stop offset="100%" stopColor="#0284C7" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* Zero Power center line */}
        <line
          x1={padLeft}
          y1={getYPower(0)}
          x2={width - padRight}
          y2={getYPower(0)}
          stroke="#D6D3CD"
          strokeWidth="1"
        />

        {/* Y Grid Lines for SOC */}
        {[0, 25, 50, 75, 100].map((soc, i) => (
          <g key={i}>
            <line
              x1={padLeft}
              y1={getYSoc(soc)}
              x2={width - padRight}
              y2={getYSoc(soc)}
              stroke="#E8E5DD"
              strokeDasharray="4 4"
              strokeWidth="1"
            />
            <text
              x={padLeft - 8}
              y={getYSoc(soc) + 4}
              textAnchor="end"
              className="text-[10px] fill-slate-500 font-mono"
            >
              {soc}%
            </text>
          </g>
        ))}

        {/* Battery Power Bars (Charge = down/green/blue, Discharge = up/cyan) */}
        {dispatch.map((d, i) => {
          const x = getX(i);
          const barW = (plotWidth / dispatch.length) * 0.45;

          // Charge (negative on power convention or downward bar)
          if (d.batteryCharge > 0) {
            const barH = (d.batteryCharge / maxPower) * (plotHeight / 2);
            return (
              <rect
                key={`chg-${i}`}
                x={x - barW / 2}
                y={getYPower(0)}
                width={barW}
                height={barH}
                fill="#3B82F6"
                opacity="0.8"
                rx="1"
              />
            );
          }

          // Discharge (upward bar)
          if (d.batteryDischarge > 0) {
            const barH = (d.batteryDischarge / maxPower) * (plotHeight / 2);
            return (
              <rect
                key={`dis-${i}`}
                x={x - barW / 2}
                y={getYPower(0) - barH}
                width={barW}
                height={barH}
                fill="#06B6D4"
                opacity="0.8"
                rx="1"
              />
            );
          }

          return null;
        })}

        {/* SOC Area & Line */}
        <path
          d={`M ${getX(0)},${getYSoc(0)} L ${dispatch.map((d, i) => `${getX(i)},${getYSoc(d.batterySoc)}`).join(' ')} L ${getX(dispatch.length - 1)},${getYSoc(0)} Z`}
          fill="url(#socAreaGrad)"
        />
        <path
          d={socLine}
          fill="none"
          stroke="#0284C7"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Hover interaction points */}
        {dispatch.map((d, i) => {
          const x = getX(i);
          const y = getYSoc(d.batterySoc);
          const isHovered = hoverIndex === i;

          return (
            <g
              key={i}
              className="cursor-pointer"
              onMouseEnter={() => setHoverIndex(i)}
            >
              <rect
                x={x - (plotWidth / (dispatch.length - 1)) / 2}
                y={padTop}
                width={plotWidth / (dispatch.length - 1)}
                height={plotHeight}
                fill="transparent"
              />

              {i % 3 === 0 && (
                <text
                  x={x}
                  y={height - 10}
                  textAnchor="middle"
                  className="text-[11px] fill-slate-600 font-mono"
                >
                  {d.timeLabel}
                </text>
              )}

              {isHovered && (
                <>
                  <line
                    x1={x}
                    y1={padTop}
                    x2={x}
                    y2={padTop + plotHeight}
                    stroke="#0284C7"
                    strokeWidth="1.5"
                    strokeDasharray="2 2"
                  />
                  <circle
                    cx={x}
                    cy={y}
                    r="5"
                    fill="#0284C7"
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                  />
                </>
              )}
            </g>
          );
        })}
      </svg>

      {/* Floating Tooltip */}
      {hoverIndex !== null && dispatch[hoverIndex] && (
        <div
          className="absolute pointer-events-none transition-all duration-75"
          style={{
            left: `${(getX(hoverIndex) / width) * 100}%`,
            top: `${Math.max(10, (getYSoc(dispatch[hoverIndex].batterySoc) / height) * 100 - 45)}%`,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <CustomChartTooltip
            title={`Battery State @ ${dispatch[hoverIndex].timeLabel}`}
            items={[
              { label: 'State of Charge (SOC)', value: `${dispatch[hoverIndex].batterySoc}%`, color: '#0284C7' },
              { label: 'Stored Energy', value: `${dispatch[hoverIndex].batteryEnergy} MWh`, color: '#38BDF8' },
              { label: 'Charging Power', value: `${dispatch[hoverIndex].batteryCharge} MW`, color: '#3B82F6' },
              { label: 'Discharging Power', value: `${dispatch[hoverIndex].batteryDischarge} MW`, color: '#06B6D4' },
            ]}
          />
        </div>
      )}
    </div>
  );
};
