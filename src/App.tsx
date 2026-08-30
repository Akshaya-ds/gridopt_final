import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Zap,
  TrendingUp,
  Brain,
  Sliders,
  Cpu,
  RefreshCw,
  Clock,
  Layers,
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  FileSpreadsheet,
  Activity,
  Smile,
  Compass,
} from 'lucide-react';

import {
  HourlyForecastItem,
  HourlyRenewableItem,
  HourlyDispatchResult,
  OptimizationSummary,
  GridIntelligenceData,
  GeneratorConfig,
  BatteryConfig,
  ExplanationItem,
} from './types';
import { api } from './lib/api';

import { SimpleModeView } from './components/SimpleModeView';
import { HeroEnergyNetwork } from './components/HeroEnergyNetwork';
import { KeyMetricsBar } from './components/KeyMetricsBar';
import { ForecastView } from './components/ForecastView';
import { GridIntelligenceView } from './components/GridIntelligenceView';
import { OptimizationView } from './components/OptimizationView';
import { SimulatorView } from './components/SimulatorView';
import { GenerationDispatchChart } from './components/EnergyCharts';
import { GeneratorCard } from './components/GeneratorCard';
import { BatteryVisual } from './components/BatteryVisual';

type AppViewMode = 'simple' | 'advanced';
type TabType = 'overview' | 'forecast' | 'intelligence' | 'optimization' | 'simulator';

export default function App() {
  const [viewMode, setViewMode] = useState<AppViewMode>('simple');
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [selectedHour, setSelectedHour] = useState<number>(12); // default to midday solar peak

  // Main Data States
  const [forecast, setForecast] = useState<HourlyForecastItem[]>([]);
  const [forecastMetrics, setForecastMetrics] = useState<any>(null);
  const [renewables, setRenewables] = useState<HourlyRenewableItem[]>([]);
  const [renewablesMetrics, setRenewablesMetrics] = useState<any>(null);
  const [dispatch, setDispatch] = useState<HourlyDispatchResult[]>([]);
  const [summary, setSummary] = useState<OptimizationSummary | null>(null);
  const [gridIntel, setGridIntel] = useState<GridIntelligenceData | null>(null);
  const [generators, setGenerators] = useState<GeneratorConfig[]>([]);
  const [battery, setBattery] = useState<BatteryConfig | null>(null);
  const [explanations, setExplanations] = useState<ExplanationItem[]>([]);

  // Loading & Error States
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string>(new Date().toLocaleTimeString());

  // Initial Load
  const fetchAllData = async (silent = false) => {
    if (!silent) setIsLoading(true);
    else setIsRefreshing(true);
    setErrorMessage(null);

    try {
      const [fData, rData, oData] = await Promise.all([
        api.getForecast(),
        api.getRenewables(),
        api.runOptimization(),
      ]);

      setForecast(fData.forecast);
      setForecastMetrics(fData.metrics);
      setRenewables(rData.renewables);
      setRenewablesMetrics(rData.metrics);
      setDispatch(oData.dispatch);
      setSummary(oData.summary);
      setGenerators(oData.generators);
      setBattery(oData.battery);
      setGridIntel(oData.gridIntelligence);
      setExplanations(oData.explanations);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (err: any) {
      console.error('Failed to load grid data:', err);
      setErrorMessage(
        'Unable to communicate with the grid optimization engine. Please ensure backend services are running.'
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  // Quick scenario handler for Simple View
  const handleQuickScenario = async (scenario: string) => {
    setIsRefreshing(true);
    try {
      let solarMod = 1.0;
      let windMod = 1.0;
      let demandMod = 1.0;
      let batteryMod = 1.0;

      if (scenario === 'sunny') {
        solarMod = 1.4;
      } else if (scenario === 'windy') {
        windMod = 1.5;
      } else if (scenario === 'heatwave') {
        demandMod = 1.25;
        solarMod = 1.1;
      } else if (scenario === 'bigbattery') {
        batteryMod = 2.0;
      }

      const res = await api.runSimulation({
        demandModifier: demandMod,
        solarModifier: solarMod,
        windModifier: windMod,
        hydroModifier: 1.0,
        batteryCapacityModifier: batteryMod,
        disabledGenerators: [],
        carbonTaxPerTon: 0,
        scenarioName: scenario,
      });

      setDispatch(res.scenarioDispatch);
      setSummary(res.scenarioSummary);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (err) {
      console.error('Error applying scenario:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  return (
    <div className="min-h-screen bg-[#FDFCF8] text-slate-900 flex flex-col font-sans selection:bg-blue-500 selection:text-white">
      {/* Top Header Bar with Mode Switcher */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/60 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo & Brand Identity */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 via-sky-500 to-emerald-400 flex items-center justify-center text-white shadow-xs">
                <Zap className="w-5 h-5 fill-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-lg tracking-tight text-slate-900">
                    GRIDOPT<span className="text-blue-600">-AI</span>
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase bg-emerald-100/80 text-emerald-800 border border-emerald-200/80">
                    MIP Solved • Clean Grid
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 hidden sm:block">
                  Intelligent Electricity-Grid Planning & Unit Commitment Optimizer
                </p>
              </div>
            </div>

            {/* Mode Switcher & Re-run Button */}
            <div className="flex items-center gap-3">
              {/* Dual Mode Switcher Pill */}
              <div className="flex items-center bg-[#F7F5F0] p-1 rounded-2xl border border-slate-200/60 shadow-inner">
                <button
                  onClick={() => setViewMode('simple')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    viewMode === 'simple'
                      ? 'bg-white text-blue-600 shadow-xs ring-1 ring-slate-200/60'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Simple & Friendly</span>
                </button>
                <button
                  onClick={() => setViewMode('advanced')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    viewMode === 'advanced'
                      ? 'bg-white text-blue-600 shadow-xs ring-1 ring-slate-200/60'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Deep Engineering</span>
                </button>
              </div>

              <button
                onClick={() => fetchAllData(true)}
                disabled={isRefreshing || isLoading}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-2xl text-xs font-bold bg-white border border-slate-200/60 text-slate-700 hover:bg-[#FAF8F5] hover:text-blue-600 shadow-2xs transition-colors disabled:opacity-50"
                title="Refresh optimization solutions"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`} />
                <span className="hidden sm:inline">{isRefreshing ? 'Optimizing...' : 'Re-Run'}</span>
              </button>
            </div>
          </div>

          {/* Secondary Navigation Tabs (Shown in Deep Engineering mode) */}
          {viewMode === 'advanced' && (
            <motion.nav
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center space-x-1.5 overflow-x-auto py-2 border-t border-slate-100/80 scrollbar-none"
            >
              {[
                { id: 'overview', label: 'Grid Overview', icon: Layers },
                { id: 'forecast', label: 'Forecast & Renewables', icon: TrendingUp },
                { id: 'intelligence', label: 'Grid Intelligence', icon: Brain },
                { id: 'optimization', label: 'Optimization & Dispatch', icon: Cpu },
                { id: 'simulator', label: 'What-If Simulator', icon: Sliders },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;

                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as TabType)}
                    className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                      isActive
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </motion.nav>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Error Banner if any */}
        {errorMessage && (
          <div className="bg-red-50/80 border border-red-200/70 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs text-red-700">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => fetchAllData()}
              className="px-3 py-1 bg-white border border-red-300 rounded-lg font-semibold hover:bg-red-50 text-red-800 shrink-0"
            >
              Retry
            </button>
          </div>
        )}

        {/* Global Loading Spinner for Initial Turn */}
        {isLoading ? (
          <div className="bg-white rounded-3xl border border-slate-200/60 shadow-xs p-16 flex flex-col items-center justify-center space-y-4 text-center">
            <div className="w-12 h-12 border-4 border-blue-600 border-t-emerald-400 rounded-full animate-spin" />
            <div>
              <h3 className="font-bold text-slate-800 text-base">Solving 24-Hour Grid Unit Commitment...</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Executing machine learning load forecasts, calculating solar/wind penetration, and running Mixed-Integer Linear Programming.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* VIEW MODE 1: SIMPLE & FRIENDLY */}
            {viewMode === 'simple' && summary && (
              <SimpleModeView
                dispatch={dispatch}
                generators={generators}
                summary={summary}
                currentHour={selectedHour}
                onHourChange={setSelectedHour}
                onQuickScenario={handleQuickScenario}
                onExploreDeep={() => {
                  setViewMode('advanced');
                  setActiveTab('optimization');
                }}
              />
            )}

            {/* VIEW MODE 2: DEEP ENGINEERING */}
            {viewMode === 'advanced' && (
              <>
                {/* TAB 1: OVERVIEW */}
                {activeTab === 'overview' && summary && (
                  <div className="space-y-6">
                    {/* Hero Abstract Live Topology Flow */}
                    <HeroEnergyNetwork
                      dispatch={dispatch}
                      generators={generators}
                      currentHour={selectedHour}
                      onHourChange={setSelectedHour}
                    />

                    {/* 6 Core KPI Metrics with Progressive Disclosure */}
                    <KeyMetricsBar summary={summary} gridIntel={gridIntel || undefined} />

                    {/* Stacked 24h Generation Dispatch Preview */}
                    <div className="bg-white rounded-3xl border border-slate-200/60 shadow-xs p-6">
                      <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-100/80">
                        <div>
                          <h3 className="font-bold text-slate-900 text-sm">24-Hour Total Generation Dispatch vs Regional Demand</h3>
                          <span className="text-xs text-slate-500 font-mono">
                            Zero-carbon Renewables, Battery Injection & Thermal Unit Commitments (MW)
                          </span>
                        </div>
                        <button
                          onClick={() => setActiveTab('optimization')}
                          className="text-xs font-bold text-blue-600 hover:text-blue-800 underline"
                        >
                          View Full Schedule &rarr;
                        </button>
                      </div>

                      <GenerationDispatchChart dispatch={dispatch} generators={generators} height={280} />
                    </div>

                    {/* Generator Fleet Status Snapshot */}
                    <div className="bg-white rounded-3xl border border-slate-200/60 shadow-xs p-6">
                      <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100/80">
                        <div className="flex items-center gap-2">
                          <Cpu className="w-4 h-4 text-blue-600" />
                          <h3 className="font-bold text-slate-900 text-sm">
                            Thermal Fleet & Battery Storage (Hour {dispatch[selectedHour]?.timeLabel})
                          </h3>
                        </div>
                        <span className="text-xs font-mono text-slate-500">
                          Total Capacity: {generators.reduce((sum, g) => sum + g.maxMw, 0)} MW Thermal + {battery?.capacity || 600} MWh BESS
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                        {generators.map((gen) => (
                          <GeneratorCard
                            key={gen.id}
                            generator={gen}
                            currentDispatch={dispatch[selectedHour]}
                            utilizationPercent={summary.generatorUtilization[gen.id] || 0}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: FORECAST & RENEWABLES */}
                {activeTab === 'forecast' && (
                  <ForecastView
                    forecast={forecast}
                    renewables={renewables}
                    forecastMetrics={forecastMetrics}
                    renewablesMetrics={renewablesMetrics}
                  />
                )}

                {/* TAB 3: GRID INTELLIGENCE */}
                {activeTab === 'intelligence' && gridIntel && summary && (
                  <GridIntelligenceView
                    data={gridIntel}
                    summary={summary}
                    explanations={explanations}
                  />
                )}

                {/* TAB 4: OPTIMIZATION & DISPATCH */}
                {activeTab === 'optimization' && summary && battery && (
                  <OptimizationView
                    dispatch={dispatch}
                    summary={summary}
                    generators={generators}
                    battery={battery}
                    explanations={explanations}
                    selectedHour={selectedHour}
                    onHourChange={setSelectedHour}
                    onReoptimize={() => fetchAllData(true)}
                    isOptimizing={isRefreshing}
                  />
                )}

                {/* TAB 5: WHAT-IF SIMULATOR */}
                {activeTab === 'simulator' && battery && (
                  <SimulatorView generators={generators} battery={battery} />
                )}
              </>
            )}
          </>
        )}
      </main>

      {/* Clean Light Footer */}
      <footer className="bg-white border-t border-slate-200/60 py-5 mt-auto text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-lg bg-blue-600 flex items-center justify-center text-white">
              <Zap className="w-3 h-3 fill-white" />
            </div>
            <span className="font-bold text-slate-800">GRIDOPT-AI</span>
            <span>•</span>
            <span>Intelligent Mixed-Integer Grid Optimizer & Forecaster</span>
          </div>
          <div className="flex items-center gap-4 text-[11px] font-mono">
            <span className="text-emerald-700 font-semibold flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              100% Demand Served
            </span>
            <span>•</span>
            <span>Horizon: 24h</span>
            <span>•</span>
            <span>Updated: {lastUpdated}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
