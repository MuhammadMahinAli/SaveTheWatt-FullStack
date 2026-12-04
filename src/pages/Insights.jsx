import React, { useMemo } from 'react';
import { Icon } from '../components/common/Icon';
import { SavingsSimulator } from '../components/insights/SavingsSimulator';

const ROOM_BAR_COLORS = [
  'var(--color-primary)',
  'var(--color-success)',
  'var(--color-warning)',
  'var(--color-accent)',
  'var(--color-muted-sage)',
];

/**
 * Insights page: What-If Savings Simulator, dynamic room-wise consumption breakdown,
 * 4-month Budget vs Estimated Spending chart, and CSV Report export.
 */
export function Insights({
  prediction,
  settings,
  historicalSpending,
  currentMonth,
  isDemoMode,
  onRunSimulation,
  onExportReport,
}) {
  const { appliances, predictedMonthlyBill, estimatedMonthlyKwh } = prediction;

  const roomBreakdown = useMemo(() => {
    if (prediction.roomBreakdown) return prediction.roomBreakdown;
    const byRoom = {};
    appliances.forEach((device) => {
      const roomName = device.room || 'Other';
      if (!byRoom[roomName]) {
        byRoom[roomName] = { room: roomName, kwh: 0, cost: 0 };
      }
      byRoom[roomName].kwh += device.monthlyKwh;
      byRoom[roomName].cost += device.monthlyCost;
    });

    return Object.values(byRoom)
      .sort((a, b) => b.kwh - a.kwh)
      .map((entry) => ({
        ...entry,
        sharePct:
          estimatedMonthlyKwh > 0
            ? Math.round((entry.kwh / estimatedMonthlyKwh) * 100)
            : 0,
      }));
  }, [appliances, estimatedMonthlyKwh, prediction.roomBreakdown]);

  const spendingSeries = useMemo(() => {
    const current = {
      month: currentMonth || 'Current (Est)',
      estimatedBill: predictedMonthlyBill,
      isCurrent: true,
    };
    return [...historicalSpending, current];
  }, [historicalSpending, predictedMonthlyBill, currentMonth]);

  const maxSpend = Math.max(
    settings.monthlyBudget,
    ...spendingSeries.map((m) => m.estimatedBill),
    1
  );

  const headroom = settings.monthlyBudget - predictedMonthlyBill;

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header Row */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
        }}
      >
        <div>
          <h2 className="text-headline-md">Energy Insights &amp; Savings Simulator</h2>
          <p className="text-body-sm text-muted">
            Analyze room-wise consumption, budget pace, and simulate bill reductions.
          </p>
        </div>

        <button type="button" onClick={onExportReport} className="btn btn-primary">
          <Icon name="download" size={18} />
          <span>Export Report</span>
        </button>
      </div>

      {/* Interactive Savings Simulator */}
      <SavingsSimulator
        appliances={appliances}
        currentBill={predictedMonthlyBill}
        ratePerKwh={settings.ratePerKwh}
        isDemoMode={isDemoMode}
        onRunSimulation={onRunSimulation}
      />

      {/* Charts Row: Room-Wise Breakdown + Budget vs Estimated Spending */}
      <div className="grid-2">
        {/* Room-Wise Breakdown */}
        <article className="card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <h3 className="text-headline-sm">Room-Wise Consumption Breakdown</h3>

          {roomBreakdown.length === 0 ? (
            <p className="text-body-md text-muted">
              No appliances registered yet. Add devices to view consumption by room.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {roomBreakdown.map((item, idx) => (
                <div key={item.room}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      marginBottom: '4px',
                    }}
                  >
                    <span className="text-label-md">{item.room}</span>
                    <span className="text-label-md tabular-nums">
                      {item.kwh.toFixed(1)} kWh · RM {item.cost.toFixed(2)}
                    </span>
                  </div>
                  <div className="meter-track">
                    <div
                      className="meter-fill"
                      style={{
                        width: `${Math.max(4, item.sharePct)}%`,
                        backgroundColor: ROOM_BAR_COLORS[idx % ROOM_BAR_COLORS.length],
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>

        {/* Budget vs Estimated Spending */}
        <article className="card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <h3 className="text-headline-sm">Budget vs Estimated Spending</h3>
            <span className="badge badge-subtle tabular-nums">
              Cap: RM {settings.monthlyBudget}
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${spendingSeries.length}, 1fr)`,
              gap: '12px',
              alignItems: 'end',
              height: '180px',
              paddingTop: '16px',
              borderBottom: '1px solid var(--color-outline-variant)',
            }}
          >
            {spendingSeries.map((item) => {
              const barPct = Math.round((item.estimatedBill / maxSpend) * 100);
              const overBudget = item.estimatedBill > settings.monthlyBudget;
              let fillColor = 'var(--color-primary)';
              if (item.isCurrent) fillColor = 'var(--color-accent)';
              else if (overBudget) fillColor = 'var(--color-warning)';

              return (
                <div
                  key={item.month}
                  style={{
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    gap: '6px',
                  }}
                >
                  <span className="text-label-sm text-muted tabular-nums">
                    RM {Math.round(item.estimatedBill)}
                  </span>
                  <div
                    style={{
                      width: '100%',
                      maxWidth: '44px',
                      height: `${Math.max(12, barPct * 0.72)}%`,
                      backgroundColor: fillColor,
                      borderRadius: '6px 6px 0 0',
                      border: item.isCurrent ? '1px solid rgba(16, 46, 42, 0.35)' : 'none',
                    }}
                    title={`${item.month}: RM ${item.estimatedBill.toFixed(2)} vs RM ${settings.monthlyBudget} budget`}
                  />
                  <span
                    className={item.isCurrent ? 'text-label-sm' : 'text-body-sm text-muted'}
                  >
                    {item.month}
                  </span>
                </div>
              );
            })}
          </div>

          <p className="text-body-sm text-muted tabular-nums">
            {headroom >= 0
              ? `Current cycle is tracking RM ${headroom.toFixed(2)} below your RM ${settings.monthlyBudget.toFixed(
                  2
                )} monthly budget.`
              : `Current cycle is tracking RM ${Math.abs(headroom).toFixed(
                  2
                )} above your RM ${settings.monthlyBudget.toFixed(2)} monthly budget.`}
          </p>
        </article>
      </div>
    </section>
  );
}
