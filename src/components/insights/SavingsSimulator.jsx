import React, { useState, useEffect } from 'react';

/**
 * Interactive What-If Usage Simulator.
 * Lets the user adjust daily usage hours of top registered appliances
 * and compares Current Estimated Bill vs Proposed Estimated Bill.
 */
export function SavingsSimulator({
  appliances,
  currentBill,
  ratePerKwh,
  isDemoMode,
  onRunSimulation,
}) {
  // Pick up to 3 top-consuming appliances that can be adjusted (prefer non-24h fridge unless fewer devices)
  const adjustableDevices = React.useMemo(() => {
    const sorted = [...appliances].sort((a, b) => b.monthlyCost - a.monthlyCost);
    const nonAlwaysOn = sorted.filter((d) => d.category !== 'Refrigerator');
    return (nonAlwaysOn.length >= 2 ? nonAlwaysOn : sorted).slice(0, 3);
  }, [appliances]);

  const [proposedHours, setProposedHours] = useState({});
  const [simulationError, setSimulationError] = useState('');
  const [simResult, setSimResult] = useState({
    currentBill,
    proposedBill: currentBill,
    monthlySavingsRm: 0,
    energySavedKwh: 0,
  });

  // Reset sliders to an illustrative 20% reduction when appliance list changes
  useEffect(() => {
    const initial = {};
    adjustableDevices.forEach((device) => {
      initial[device.id] = Number(Math.max(0, device.hours * 0.75).toFixed(2));
    });
    setProposedHours(initial);
  }, [adjustableDevices]);

  // Recalculate simulation via API (mockApi in Demo Mode or Java /api/simulate)
  useEffect(() => {
    let active = true;
    const adjustments = adjustableDevices.map((d) => ({
      applianceId: d.id,
      proposedHours: proposedHours[d.id] ?? d.hours,
    }));

    if (adjustableDevices.length === 0) {
      setSimResult({
        currentBill: 0,
        proposedBill: 0,
        monthlySavingsRm: 0,
        energySavedKwh: 0,
      });
      return undefined;
    }

    const timer = setTimeout(() => {
      onRunSimulation(adjustments).then(res => {
        if (active) { setSimResult(res); setSimulationError(''); }
      }).catch(err => { if(active) setSimulationError(err.message || 'Simulation unavailable.'); });
    }, 150);
    return () => { active = false; clearTimeout(timer); };
  }, [adjustableDevices, proposedHours, appliances, currentBill, ratePerKwh, onRunSimulation]);

  const handleReset = () => {
    const baseline = {};
    adjustableDevices.forEach((device) => {
      baseline[device.id] = device.hours;
    });
    setProposedHours(baseline);
  };

  return (
    <article
      id="savings-simulator"
      className="card-highlight"
      style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span className="badge badge-accent">
              {isDemoMode ? 'Demo Simulator' : 'Interactive Simulator'}
            </span>
            <h3 className="text-headline-sm">What-If Usage Simulator</h3>
          </div>
          <p className="text-body-sm text-muted" style={{ marginTop: '4px' }}>
            Adjust daily hours below to compare your current estimated bill against proposed habits
            (illustrative estimate).
          </p>
        </div>

        <button type="button" onClick={handleReset} className="btn btn-subtle">
          Reset Baseline
        </button>
      </div>

      {simulationError && <p role="alert" className="text-error">{simulationError}</p>}
      {adjustableDevices.length === 0 ? (
        <p className="text-body-md text-muted">
          Add appliances in My Devices to unlock the interactive what-if simulator.
        </p>
      ) : (
        <div className="grid-12" style={{ alignItems: 'center' }}>
          {/* Sliders */}
          <div className="col-span-7" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {adjustableDevices.map((device) => {
              const currentVal = proposedHours[device.id] ?? device.hours;
              const maxHrs = Math.min(24, Math.max(4, Math.ceil(device.hours * 2)));
              const step = device.hours < 2 ? 0.05 : 0.25;
              return (
                <div key={device.id} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                    }}
                  >
                    <label htmlFor={`sim-slider-${device.id}`} className="text-label-md">
                      {device.name} ({device.watts}W × {device.qty})
                    </label>
                    <span className="font-headline text-label-md text-primary tabular-nums">
                      {Number(currentVal).toFixed(2).replace(/\.00$/, '.0')} hrs/day (was{' '}
                      {device.hours}h)
                    </span>
                  </div>
                  <input
                    id={`sim-slider-${device.id}`}
                    type="range"
                    min="0"
                    max={maxHrs}
                    step={step}
                    value={currentVal}
                    onChange={(e) =>
                      setProposedHours((prev) => ({
                        ...prev,
                        [device.id]: parseFloat(e.target.value),
                      }))
                    }
                    className="range-slider"
                  />
                </div>
              );
            })}
          </div>

          {/* Comparison Output */}
          <div
            className="card-primary col-span-5"
            style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '16px',
                paddingBottom: '16px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.2)',
              }}
            >
              <div>
                <p className="text-body-sm" style={{ opacity: 0.78 }}>
                  Current Est. Bill
                </p>
                <p className="text-headline-md tabular-nums">
                  RM {simResult.currentBill.toFixed(2)}
                </p>
              </div>
              <div>
                <p className="text-body-sm" style={{ opacity: 0.78 }}>
                  Proposed Est. Bill
                </p>
                <p
                  className="text-headline-md tabular-nums"
                  style={{ color: 'var(--color-accent)' }}
                >
                  RM {simResult.proposedBill.toFixed(2)}
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <p className="text-body-sm" style={{ opacity: 0.78 }}>
                  Monthly Savings
                </p>
                <p
                  className="text-headline-lg tabular-nums"
                  style={{ color: 'var(--color-accent)' }}
                >
                  {simResult.monthlySavingsRm >= 0 ? 'RM ' : '-RM '}
                  {Math.abs(simResult.monthlySavingsRm).toFixed(2)}
                </p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <p className="text-body-sm" style={{ opacity: 0.78 }}>
                  Energy Saved
                </p>
                <p className="text-title-md tabular-nums">
                  {simResult.energySavedKwh.toFixed(1)} kWh
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
