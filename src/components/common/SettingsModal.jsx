import React, { useState, useEffect } from 'react';
import { Modal } from './Modal';
import { BILLING_PERIOD_OPTIONS } from '../../data/mockData';

/**
 * Household Energy Settings Modal.
 * Allows editing electricity rate (RM/kWh), monthly budget, billing period,
 * and switching between Demo Mode (mockApi) and Java Backend Mode (fetch to HttpServer).
 */
export function SettingsModal({
  isOpen,
  onClose,
  settings,
  isDemoMode,
  onSaveSettings,
  onToggleDemoMode,
}) {
  const [ratePerKwh, setRatePerKwh] = useState(settings.ratePerKwh);
  const [monthlyBudget, setMonthlyBudget] = useState(settings.monthlyBudget);
  const [location, setLocation] = useState(settings.location || 'Petaling Jaya');
  const [latitude, setLatitude] = useState(settings.latitude ?? 3.1073);
  const [longitude, setLongitude] = useState(settings.longitude ?? 101.6067);
  const [billingPeriod, setBillingPeriod] = useState(settings.billingPeriod);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRatePerKwh(settings.ratePerKwh);
      setMonthlyBudget(settings.monthlyBudget);
      setBillingPeriod(settings.billingPeriod);
      setLocation(settings.location || "Petaling Jaya");
      setLatitude(settings.latitude ?? 3.1073);
      setLongitude(settings.longitude ?? 101.6067);
      setError('');
    }
  }, [isOpen, settings]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const parsedRate = parseFloat(ratePerKwh);
    const parsedBudget = parseFloat(monthlyBudget);

    if (Number.isNaN(parsedRate) || parsedRate <= 0) {
      setError('Electricity rate must be greater than RM 0.00/kWh.');
      return;
    }
    if (Number.isNaN(parsedBudget) || parsedBudget < 10) {
      setError('Monthly budget must be at least RM 10.');
      return;
    }

    setSaving(true);
    try {
      await onSaveSettings({
        ...settings,
        ratePerKwh: Number(parsedRate.toFixed(2)),
        monthlyBudget: Number(parsedBudget.toFixed(2)),
        billingPeriod,
        location, latitude: Number(latitude), longitude: Number(longitude),
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Household Energy Settings">
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <div className="form-field">
            <label htmlFor="settings-rate" className="text-label-md">
              Electricity Rate (RM/kWh)
            </label>
            <input
              id="settings-rate"
              type="number"
              step="0.01"
              min="0.01"
              value={ratePerKwh}
              onChange={(e) => setRatePerKwh(e.target.value)}
              className="input tabular-nums"
            />
          </div>

          <div className="form-field">
            <label htmlFor="settings-budget" className="text-label-md">
              Monthly Budget (RM)
            </label>
            <input
              id="settings-budget"
              type="number"
              step="5"
              min="10"
              value={monthlyBudget}
              onChange={(e) => setMonthlyBudget(e.target.value)}
              className="input tabular-nums"
            />
          </div>
        </div>

        <div className="form-field">
          {!isDemoMode && <div style={{display:'grid',gap:8,marginBottom:12}}>
            <label className="text-label-md" htmlFor="weather-location">Weather location (city)</label>
            <input id="weather-location" className="input" value={location} onChange={e=>setLocation(e.target.value)} required />
            <div className="grid-2">
              <label className="text-label-sm">Latitude<input className="input" type="number" min="-90" max="90" step="any" value={latitude} onChange={e=>setLatitude(e.target.value)} required/></label>
              <label className="text-label-sm">Longitude<input className="input" type="number" min="-180" max="180" step="any" value={longitude} onChange={e=>setLongitude(e.target.value)} required/></label>
            </div>
            <p className="text-body-sm text-muted">Enter approximate city coordinates for Google Weather. Default: Petaling Jaya.</p>
          </div>}
          <label htmlFor="settings-period" className="text-label-md">
            Billing Period
          </label>
          <select
            id="settings-period"
            value={billingPeriod}
            onChange={(e) => setBillingPeriod(e.target.value)}
            className="select"
          >
            {BILLING_PERIOD_OPTIONS.map((period) => (
              <option key={period} value={period}>
                {period}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <span className="text-label-md">Tracking Method</span>
          <div
            style={{
              padding: '12px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-surface-subtle)',
              border: '1px solid var(--color-outline)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span className="text-body-md">{settings.trackingMethod}</span>
            <span className="badge badge-accent">Active</span>
          </div>
        </div>

        <div className="form-field">
          <span className="text-label-md">Backend Connection Mode</span>
          <div
            style={{
              padding: '12px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-surface-subtle)',
              border: '1px solid var(--color-outline)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
            }}
          >
            <div>
              <p className="text-label-md">
                {isDemoMode ? 'Demo Mode (Mock API Preview)' : 'Live Java HttpServer Mode'}
              </p>
              <p className="text-body-sm text-muted">
                {isDemoMode
                  ? 'Using temporary in-memory demo data.'
                  : 'Sending fetch() requests to /api on Java HttpServer.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onToggleDemoMode(!isDemoMode)}
              className="btn btn-secondary btn-sm"
            >
              {isDemoMode ? 'Switch to Java API' : 'Switch to Demo'}
            </button>
          </div>
        </div>

        {error && (
          <p className="text-body-sm text-error" role="alert">
            {error}
          </p>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', paddingTop: '8px' }}>
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn btn-primary">
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
