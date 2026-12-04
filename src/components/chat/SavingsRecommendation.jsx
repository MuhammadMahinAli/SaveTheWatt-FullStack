import React from 'react';
import { Icon } from '../common/Icon';
import { ACTIONABLE_RECOMMENDATIONS } from '../../data/mockData';

/**
 * Right-hand column in Watt AI showing actionable savings tips with simulator
 * buttons, plus a manual usage logging fallback card.
 */
export function SavingsRecommendation({ potentialSavingsRm, appliances = [], isDemoMode, onSimulateSavings, onOpenManualUsage }) {
  return (
    <div className="col-span-4" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <article className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <h3 className="text-title-md">Actionable Savings</h3>
          <span className="badge badge-accent tabular-nums">
            ~RM {potentialSavingsRm.toFixed(2)}/mo
          </span>
        </div>

        {(isDemoMode ? ACTIONABLE_RECOMMENDATIONS : appliances.filter(a => a.potentialSavingsRm > 0).sort((a,b) => b.potentialSavingsRm-a.potentialSavingsRm).slice(0,3).map(a => ({id:a.id,title:a.name,savingsText:`~RM ${a.potentialSavingsRm.toFixed(2)}/mo`,description:'Illustrative 25% reduction in daily operating time. Adjust in the simulator.'}))).map((rec) => (
          <div
            key={rec.id}
            style={{
              padding: '14px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-surface-subtle)',
              border: '1px solid var(--color-outline-variant)',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span className="font-headline text-label-lg">{rec.title}</span>
              <span className="text-label-sm text-primary tabular-nums">{rec.savingsText}</span>
            </div>
            <p className="text-body-sm text-muted">{rec.description}</p>
            <button
              type="button"
              onClick={onSimulateSavings}
              className="btn btn-primary btn-sm"
              style={{ alignSelf: 'flex-start' }}
            >
              Simulate Savings
            </button>
          </div>
        ))}
      </article>

      {/* Manual Usage Entry Fallback Card */}
      <article className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Icon name="edit_note" size={18} className="text-primary" />
          <h3 className="text-title-md">Direct Manual Logging</h3>
        </div>
        <p className="text-body-sm text-muted">
          Prefer logging hours directly or working while AI is unavailable? Record appliance runtime
          manually anytime.
        </p>
        <button
          type="button"
          onClick={onOpenManualUsage}
          className="btn btn-secondary btn-sm"
          style={{ alignSelf: 'flex-start' }}
        >
          Open Manual Usage Form
        </button>
      </article>
    </div>
  );
}
