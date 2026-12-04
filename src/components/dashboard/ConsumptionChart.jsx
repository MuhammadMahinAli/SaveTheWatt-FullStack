import React, { useState } from 'react';
import { TREND_DATASETS } from '../../data/mockData';

const MODES = [
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
];

/**
 * Interactive SVG/CSS bar chart displaying estimated kWh across
 * Daily, Weekly, or Monthly timeframes.
 */
export function ConsumptionChart({ trends = TREND_DATASETS, ratePerKwh, onViewInsights }) {
  const [mode, setMode] = useState('daily');
  const dataset = trends[mode] || TREND_DATASETS.daily;
  const maxVal = Math.max(...dataset.values, 0);
  const peakIndex = dataset.values.indexOf(maxVal);
  const peakLabel = maxVal > 0 ? dataset.labels[peakIndex] : "No usage logged";
  const peakCost = (maxVal * ratePerKwh).toFixed(2);

  const summaryPrefix =
    mode === 'daily' ? 'Peak day' : mode === 'weekly' ? 'Peak week' : 'Peak month';

  return (
    <article
      className="card col-span-7"
      style={{
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '20px',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        <div>
          <h2 className="text-headline-sm">Energy Consumption Trend</h2>
          <p className="text-body-sm text-muted">
            Logged estimated kWh across your selected timeframe
          </p>
        </div>

        <div role="tablist" aria-label="Trend timeframe" className="segmented">
          {MODES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={mode === item.id}
              onClick={() => setMode(item.id)}
              className={`segmented-btn ${mode === item.id ? 'active' : ''}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Bar Chart */}
      <div
        style={{
          width: '100%',
          height: '220px',
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: '12px',
          paddingTop: '24px',
          paddingBottom: '8px',
          borderBottom: '1px solid var(--color-outline-variant)',
        }}
      >
        {dataset.values.map((val, idx) => {
          const heightPct = Math.round((val / Math.max(maxVal, 1)) * 100);
          const isPeak = idx === peakIndex;
          return (
            <div
              key={dataset.labels[idx]}
              style={{
                flex: 1,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: '8px',
              }}
            >
              <span className="text-label-sm text-muted tabular-nums">{val}</span>
              <div
                title={`${dataset.labels[idx]}: ${val} kWh (RM ${(val * ratePerKwh).toFixed(2)} est.)`}
                style={{
                  width: '100%',
                  maxWidth: '38px',
                  height: `${Math.max(14, heightPct * 0.72)}%`,
                  borderRadius: '6px 6px 0 0',
                  backgroundColor: isPeak ? 'var(--color-accent)' : 'var(--color-primary)',
                  border: isPeak ? '1px solid rgba(16, 46, 42, 0.3)' : 'none',
                  transition: 'height 220ms ease-out',
                }}
              />
              <span className="text-body-sm text-muted">{dataset.labels[idx]}</span>
            </div>
          );
        })}
      </div>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        <span className="text-body-sm text-muted tabular-nums">
          {summaryPrefix}: {peakLabel} ({maxVal} kWh · RM {peakCost} est.)
        </span>
        <button
          type="button"
          onClick={onViewInsights}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            color: 'var(--color-primary)',
            fontSize: '12px',
            fontWeight: 600,
          }}
        >
          Full analytics →
        </button>
      </div>
    </article>
  );
}
