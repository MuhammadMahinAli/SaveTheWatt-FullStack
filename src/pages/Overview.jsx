import React from 'react';
import { Icon, getCategoryIconName } from '../components/common/Icon';
import { SummaryCards } from '../components/dashboard/SummaryCards';
import { ConsumptionChart } from '../components/dashboard/ConsumptionChart';
import { CostBreakdown } from '../components/dashboard/CostBreakdown';
import { OptimizationCards } from '../components/dashboard/OptimizationCards';

/**
 * Main Dashboard Overview tab preserving the Google Stitch bento layout.
 */
export function Overview({
  prediction,
  settings,
  trends,
  usageLogs,
  onNavigateTab,
  onOpenAddModal,
  onInspectDevice,
  onAskAiPreset,
  onOpenManualUsage,
}) {
  const { appliances, highestAppliance, predictedMonthlyBill } = prediction;

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Estimate Notice Banner + Quick Actions */}
      <div
        className="card"
        style={{
          padding: '16px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: '1 1 320px' }}>
          <span
            style={{
              width: '36px',
              height: '36px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-accent-container)',
              border: '1px solid var(--color-outline)',
              color: 'var(--color-on-accent-container)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Icon name="eco" size={20} />
          </span>
          <div>
            <p className="font-headline text-label-lg">Household Energy Overview</p>
            <p className="text-body-sm text-muted">
              30-day bills use planned appliance hours. Activity charts use manually logged
              usage—not live smart-meter readings.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          <button type="button" onClick={onOpenManualUsage} className="btn btn-primary btn-sm">
            <Icon name="edit_note" size={16} />
            <span>Log Usage</span>
          </button>
          <button type="button" onClick={onOpenAddModal} className="btn btn-subtle">
            <Icon name="add" size={16} />
            <span>Add Device</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('ai')}
            className="btn btn-accent btn-sm"
          >
            <Icon name="auto_awesome" size={16} />
            <span>Ask Watt AI</span>
          </button>
        </div>
      </div>

      {/* Top KPI Row */}
      <SummaryCards
        prediction={prediction}
        settings={settings}
        applianceCount={appliances.length}
      />

      {/* Middle Row: Trend Chart + Device Breakdown */}
      <div className="grid-12">
        <ConsumptionChart
          trends={trends}
          ratePerKwh={settings.ratePerKwh}
          onViewInsights={() => onNavigateTab('insights')}
        />
        <CostBreakdown
          appliances={appliances}
          totalBill={predictedMonthlyBill}
          onInspectDevice={onInspectDevice}
          onViewAllDevices={() => onNavigateTab('devices')}
        />
      </div>

      {/* Smart Appliance Optimization Trio */}
      <OptimizationCards onAskAiPreset={onAskAiPreset} />

      {/* Bottom Row: Highest Appliance + Recent Usage Activity + Personalized AI Recommendation */}
      <div className="grid-12">
        {/* Highest Consuming Appliance */}
        <article
          className="card col-span-4"
          style={{
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="text-label-md text-muted">Highest Consuming Appliance</span>
            <span className="badge badge-warning">High Draw</span>
          </div>

          {highestAppliance ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <span
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--color-primary)',
                    color: 'var(--color-on-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Icon name={getCategoryIconName(highestAppliance.category)} size={24} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <p className="text-headline-sm">{highestAppliance.name}</p>
                  <p className="text-body-sm text-muted tabular-nums">
                    {highestAppliance.watts}W · {highestAppliance.monthlyKwh.toFixed(1)} kWh/mo · RM{' '}
                    {highestAppliance.monthlyCost.toFixed(2)} est.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onInspectDevice(highestAppliance)}
                className="btn btn-subtle"
                style={{ width: '100%', padding: '9px 14px' }}
              >
                Inspect Device Pattern
              </button>
            </>
          ) : (
            <p className="text-body-sm text-muted">
              Add an appliance to identify your highest-consuming device.
            </p>
          )}
        </article>

        {/* Recent Usage Activity */}
        <article
          className="card col-span-4"
          style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h3 className="text-title-md">Recent Usage Activity</h3>
            <span className="text-body-sm text-muted">Logged</span>
          </div>

          {usageLogs.length === 0 ? (
            <p className="text-body-sm text-muted">
              No usage logged yet. Click &quot;Log Usage&quot; or tell Watt AI what you ran today.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {usageLogs.slice(0, 3).map((log, index) => {
                const cost = (log.kwh * settings.ratePerKwh).toFixed(2);
                const isLast = index === Math.min(2, usageLogs.length - 1);
                return (
                  <div
                    key={log.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 0',
                      borderBottom: isLast ? 'none' : '1px solid var(--color-outline-variant)',
                    }}
                  >
                    <div>
                      <p className="text-label-md">{log.applianceName}</p>
                      <p className="text-body-sm text-muted tabular-nums">
                        {log.durationLabel} · {log.kwh.toFixed(2)} kWh
                      </p>
                    </div>
                    <span className="font-headline text-label-md tabular-nums">RM {cost}</span>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        {/* Watt AI Recommendation Card */}
        <article
          className="card-accent col-span-4"
          style={{
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--color-primary)',
                  color: 'var(--color-on-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon name="auto_awesome" size={16} />
              </span>
              <span className="font-headline text-label-md">Watt AI Recommendation</span>
            </div>
            <p className="text-title-md">
              Trim ~RM {prediction.potentialSavingsRm.toFixed(2)} this month with targeted tweaks
            </p>
            <p className="text-body-sm text-subtle">
              Explore a 25% reduction in adjustable appliance runtime against
              your RM {settings.monthlyBudget} monthly budget.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={() => onNavigateTab('insights')}
              className="btn btn-primary btn-sm"
              style={{ flex: 1, padding: '9px 12px' }}
            >
              Simulate Savings
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('ai')}
              className="btn btn-secondary btn-sm"
              style={{ padding: '9px 14px' }}
            >
              Chat
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}
