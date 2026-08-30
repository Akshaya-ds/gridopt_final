import React from 'react';
import { Sparkles, CheckCircle2, AlertCircle, Info, Zap } from 'lucide-react';
import { ExplanationItem } from '../types';

export const ExplanationCard: React.FC<{ items: ExplanationItem[] }> = ({ items }) => {
  if (!items || items.length === 0) return null;

  return (
    <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200 shadow-xs p-5">
      <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200/80">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-blue-50 text-blue-700 border border-blue-200">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 text-sm">Optimization Intelligence & Engineering Rationale</h3>
            <p className="text-xs text-slate-500">Autonomous mathematical synthesis of Unit Commitment & Dispatch decisions</p>
          </div>
        </div>
        <span className="text-[11px] font-mono font-bold px-2 py-0.5 bg-emerald-50 text-emerald-800 rounded-md border border-emerald-200">
          MIP Solved
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {items.map((item) => {
          const isPositive = item.impactLevel === 'positive';
          const isWarning = item.impactLevel === 'warning';

          return (
            <div
              key={item.id}
              className={`p-3.5 rounded-xl border ${
                isPositive
                  ? 'border-emerald-200 bg-emerald-50/50'
                  : isWarning
                  ? 'border-amber-200 bg-amber-50/50'
                  : 'border-slate-200 bg-[#FAFBFD]'
              } flex items-start gap-3 transition-all hover:border-slate-300`}
            >
              <div className="mt-0.5 shrink-0">
                {isPositive ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : isWarning ? (
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                ) : (
                  <Info className="w-4 h-4 text-blue-600" />
                )}
              </div>

              <div className="flex-1">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <h4 className="font-semibold text-slate-900 text-xs">{item.title}</h4>
                  {item.metricBadge && (
                    <span className="text-[10px] font-mono font-semibold px-2 py-0.5 bg-white text-slate-700 rounded border border-slate-200 shadow-2xs shrink-0">
                      {item.metricBadge}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{item.explanation}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
