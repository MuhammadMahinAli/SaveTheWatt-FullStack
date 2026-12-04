import React, { useState, useEffect } from 'react';
import { BrandLogo } from '../components/common/Icon';
import { TrackingMethod } from '../components/onboarding/TrackingMethod';
import { EnergySetup } from '../components/onboarding/EnergySetup';
import { ApplianceSetup } from '../components/onboarding/ApplianceSetup';
import { INITIAL_ONBOARDING_APPLIANCES, INITIAL_SETTINGS } from '../data/mockData';

const STEPS = [
  { num: 1, title: 'Tracking', subtitle: 'Choose method' },
  { num: 2, title: 'Energy Setup', subtitle: 'Rate & budget' },
  { num: 3, title: 'Appliances', subtitle: 'Add devices' },
];

/**
 * Three-step SaveTheWatt onboarding flow.
 * Shares state cleanly up to App.jsx when the user finishes or skips Step 3.
 */
export function Onboarding({ initialSettings, onFinishOnboarding, isDemoMode, backendError }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState(1);
  const [settings, setSettings] = useState({
    ...INITIAL_SETTINGS,
    ...initialSettings,
  });
  const [appliances, setAppliances] = useState(
    isDemoMode ? INITIAL_ONBOARDING_APPLIANCES.map((item) => ({ ...item })) : []
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  const handleStepClick = (targetStep) => {
    if (targetStep === 3) {
      const rate = parseFloat(settings.ratePerKwh);
      const budget = parseFloat(settings.monthlyBudget);
      if (Number.isNaN(rate) || rate <= 0 || Number.isNaN(budget) || budget < 10) {
        setStep(2);
        return;
      }
    }
    setStep(targetStep);
  };

  const handleUpdateSettings = (patch) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleAddAppliance = (appliance) => {
    setAppliances((prev) => [appliance, ...prev]);
  };

  const handleRemoveAppliance = (id) => {
    setAppliances((prev) => prev.filter((item) => item.id !== id));
  };

  const finishWithPayload = async (skipped) => {
    if (saving) return;
    setSaving(true); setError('');
    const cleanedSettings = {
      ...settings,
      ratePerKwh: Number((parseFloat(settings.ratePerKwh) || 0.43).toFixed(2)),
      monthlyBudget: Number((parseFloat(settings.monthlyBudget) || 180).toFixed(2)),
      previousMonthBill:
        settings.previousMonthBill === '' || settings.previousMonthBill === null
          ? null
          : Number(parseFloat(settings.previousMonthBill).toFixed(2)),
    };

    try { await onFinishOnboarding({ settings: cleanedSettings, appliances: skipped ? [] : appliances }); }
    catch (err) { setError(err.message || 'Unable to save onboarding. Check Java server.'); }
    finally { setSaving(false); }
  };

  return (
    <div className="onboarding-shell">
      {/* Top Header */}
      <header className="onboarding-header">
        <div className="onboarding-header-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <BrandLogo size={22} />
            </div>
            <div>
              <p className="text-title-md">SaveTheWatt</p>
              <p className="text-body-sm text-muted">Every Watt Matters.</p>
            </div>
          </div>

          <span className="badge badge-subtle tabular-nums" style={{ padding: '5px 12px', fontSize: '12px' }}>
            Step {step} of 3
          </span>
        </div>

        {/* Progress Bar */}
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${(step / 3) * 100}%` }} />
        </div>
      </header>

      {/* Main Content */}
      <main className="onboarding-main">
        {(error || backendError) && <p role="alert" className="text-error">{error || backendError}</p>}
        {saving && <p role="status">Saving to Java…</p>}
        {/* Step Indicator Tabs */}
        <nav aria-label="Onboarding steps">
          <ol className="step-tabs">
            {STEPS.map((s) => {
              const isActive = step === s.num;
              const isCompleted = step > s.num;
              return (
                <li key={s.num}>
                  <button
                    type="button"
                    onClick={() => handleStepClick(s.num)}
                    className={`step-pill ${isActive ? 'active' : ''} ${
                      isCompleted ? 'completed' : ''
                    }`}
                  >
                    <span className="step-pill-num tabular-nums">{s.num}</span>
                    <div style={{ minWidth: 0 }}>
                      <p
                        className={`text-label-md ${isActive ? '' : 'text-muted'}`}
                        style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                      >
                        {s.title}
                      </p>
                      <p className="text-body-sm text-muted sm-block">{s.subtitle}</p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {step === 1 && (
          <TrackingMethod
            selectedMethod={settings.trackingMethod}
            onSelectMethod={(method) => handleUpdateSettings({ trackingMethod: method })}
            onContinue={() => setStep(2)}
          />
        )}

        {step === 2 && (
          <EnergySetup
            settings={settings}
            onChangeSettings={handleUpdateSettings}
            onBack={() => setStep(1)}
            onContinue={() => setStep(3)}
          />
        )}

        {step === 3 && (
          <ApplianceSetup
            ratePerKwh={settings.ratePerKwh}
            appliances={appliances}
            onAddAppliance={handleAddAppliance}
            onRemoveAppliance={handleRemoveAppliance}
            onBack={() => setStep(2)}
            onSkip={() => finishWithPayload(true)}
            onComplete={() => finishWithPayload(false)}
          />
        )}
      </main>
    </div>
  );
}
