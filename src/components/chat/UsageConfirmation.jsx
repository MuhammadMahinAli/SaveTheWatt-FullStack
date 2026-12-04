import React, { useState, useEffect } from 'react';
import { Icon } from '../common/Icon';
import { Modal } from '../common/Modal';

/**
 * Interactive confirmation card rendered inside a Watt AI message.
 * Users can inline-edit parsed durations and must explicitly click
 * "Confirm & Save" before any usage record is persisted.
 */
export function UsageConfirmation({ messageId, items, ratePerKwh, confirmedSummary, onConfirm }) {
  const [isEditing, setIsEditing] = useState(false);
  const [editableItems, setEditableItems] = useState(() =>
    items.map((item) => ({ ...item }))
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (confirmedSummary) {
    return (
      <div
        style={{
          padding: '14px',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--color-surface-subtle)',
          border: '1px solid var(--color-outline)',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            color: 'var(--color-primary)',
          }}
        >
          <Icon name="check_circle" size={18} />
          <span className="font-headline text-label-md">Usage Confirmed &amp; Saved</span>
        </div>
        <p className="text-body-sm text-muted tabular-nums">
          Estimated energy: <strong>{confirmedSummary.totalKwh.toFixed(2)} kWh</strong> · Estimated
          cost: <strong>RM {confirmedSummary.totalCost.toFixed(2)}</strong>
        </p>
      </div>
    );
  }

  const formatDuration = (minutes) => {
    if (minutes >= 60) {
      const hrs = minutes / 60;
      return `${Number.isInteger(hrs) ? hrs.toFixed(1) : hrs.toFixed(2)} hrs`;
    }
    return `${minutes} mins`;
  };

  const handleMinutesChange = (index, value) => {
    const num = Math.max(1, parseInt(value, 10) || 0);
    setEditableItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, minutes: num } : item))
    );
  };

  const handleConfirmClick = async () => {
    const valid = editableItems.filter((item) => item.minutes > 0);
    if (valid.length === 0) {
      setError('Please enter at least 1 minute for one appliance.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      await onConfirm(messageId, valid);
    } catch (err) {
      setError(err.message || 'Could not save usage.');
    } finally {
      setSaving(false);
    }
  };

  const previewKwh = editableItems.reduce((sum, item) => {
    const itemKwh = Number(
      (((item.watts * (item.qty || 1) * (item.dutyCycle || 1) * (item.minutes / 60)) / 1000)).toFixed(2)
    );
    return sum + itemKwh;
  }, 0);

  return (
    <div
      style={{
        padding: '14px',
        borderRadius: 'var(--radius-md)',
        backgroundColor: 'var(--color-surface-subtle)',
        border: '1px solid var(--color-outline)',
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
      }}
    >
      {editableItems.map((item, idx) => (
        <div
          key={`${item.applianceId}-${idx}`}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            fontSize: '12px',
          }}
        >
          <span>
            {item.name} ({item.watts}W)
          </span>
          {isEditing ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <input
                type="number"
                min="1"
                max="1440"
                value={item.minutes}
                onChange={(e) => handleMinutesChange(idx, e.target.value)}
                aria-label={`Duration in minutes for ${item.name}`}
                className="input tabular-nums"
                style={{ width: '82px', padding: '4px 8px', fontSize: '12px' }}
              />
              <span className="text-body-sm text-muted">mins</span>
            </div>
          ) : (
            <strong className="tabular-nums">{formatDuration(item.minutes)}</strong>
          )}
        </div>
      ))}

      <div
        className="text-body-sm text-muted tabular-nums"
        style={{ paddingTop: '4px', borderTop: '1px solid var(--color-outline-variant)' }}
      >
        Estimated impact: {previewKwh.toFixed(2)} kWh · RM {(previewKwh * ratePerKwh).toFixed(2)}
      </div>

      {error && (
        <p className="text-body-sm text-error" role="alert">
          {error}
        </p>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingTop: '4px' }}>
        <button
          type="button"
          disabled={saving}
          onClick={handleConfirmClick}
          className="btn btn-accent btn-sm"
          style={{ padding: '7px 14px' }}
        >
          {saving ? 'Saving...' : 'Confirm & Save'}
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => setIsEditing((prev) => !prev)}
          className="btn btn-secondary btn-sm"
          style={{ padding: '7px 14px' }}
        >
          {isEditing ? 'Done Editing' : 'Edit'}
        </button>
      </div>
    </div>
  );
}

/**
 * Manual Usage Entry Modal.
 * Provides a non-AI fallback to log appliance runtime whenever AI is offline or user prefers forms.
 */
export function ManualUsageModal({ isOpen, appliances, ratePerKwh, onClose, onSaveUsage }) {
  const [selectedId, setSelectedId] = useState('');
  const [minutes, setMinutes] = useState(60);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedId(appliances[0]?.id ? String(appliances[0].id) : '');
      setMinutes(60);
      setError('');
    }
  }, [isOpen, appliances]);

  const selectedDevice = appliances.find((a) => String(a.id) === String(selectedId));
  const numericMinutes = parseInt(minutes, 10) || 0;
  const estKwh = selectedDevice
    ? (selectedDevice.watts * (selectedDevice.qty || 1) * (selectedDevice.dutyCycle || 1) * (numericMinutes / 60)) / 1000
    : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDevice) {
      setError('Please select a registered appliance first.');
      return;
    }
    if (numericMinutes < 1 || numericMinutes > 1440) {
      setError('Duration must be between 1 and 1,440 minutes.');
      return;
    }

    setSaving(true);
    try {
      await onSaveUsage([
        {
          applianceId: selectedDevice.id,
          name: selectedDevice.name,
          watts: selectedDevice.watts,
          qty: selectedDevice.qty,
          minutes: numericMinutes,
        },
      ]);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not log usage.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Log Appliance Usage Manually"
      subtitle="Record usage directly without AI parsing"
    >
      {appliances.length === 0 ? (
        <p className="text-body-md text-muted">
          You have no registered appliances yet. Add a device in My Devices first.
        </p>
      ) : (
        <form
          onSubmit={handleSubmit}
          style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}
        >
          <div className="form-field">
            <label htmlFor="manual-usage-device" className="text-label-md">
              Registered Appliance
            </label>
            <select
              id="manual-usage-device"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="select"
            >
              {appliances.map((device) => (
                <option key={device.id} value={device.id}>
                  {device.name} ({device.watts}W · {device.room})
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="manual-usage-mins" className="text-label-md">
              Duration Used (Minutes)
            </label>
            <input
              id="manual-usage-mins"
              type="number"
              min="1"
              max="1440"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              className="input tabular-nums"
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', paddingTop: '4px' }}>
              {[30, 45, 60, 180, 360].map((presetMins) => (
                <button
                  key={presetMins}
                  type="button"
                  onClick={() => setMinutes(presetMins)}
                  className="badge badge-subtle tabular-nums"
                  style={{ padding: '4px 10px' }}
                >
                  {presetMins >= 60 ? `${presetMins / 60} hr` : `${presetMins} min`}
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              padding: '12px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-surface-subtle)',
              border: '1px solid var(--color-outline-variant)',
            }}
          >
            <p className="text-body-sm text-muted tabular-nums">
              Estimated draw: <strong>{estKwh.toFixed(2)} kWh</strong> · Est. cost:{' '}
              <strong>RM {(estKwh * ratePerKwh).toFixed(2)}</strong>
            </p>
          </div>

          {error && (
            <p className="text-body-sm text-error" role="alert">
              {error}
            </p>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', paddingTop: '4px' }}>
            <button type="button" onClick={onClose} className="btn btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn btn-primary">
              {saving ? 'Saving...' : 'Confirm & Save Usage'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
