import React from 'react';
import { Icon } from '../common/Icon';

/**
 * Smart Cooling, Smart Laundry, and Smart Cooking optimization trio.
 * Avoids promising exact unverified savings; clearly notes illustrative assumptions.
 */
export function OptimizationCards({ onAskAiPreset }) {
  const cards = [
    {
      id: 'smart-cooling',
      title: 'Smart Cooling',
      badge: 'Try simulator',
      icon: 'ac_unit',
      iconBg: 'var(--color-primary-container)',
      iconColor: 'var(--color-on-primary-container)',
      description:
        'Air conditioners typically account for the largest share of household draw. Try a comfortable temperature and a timer; actual savings depend on the unit and weather.',
      cta: 'Optimize cooling with Watt AI →',
      prompt: 'What AC temperature should I use today?',
    },
    {
      id: 'smart-laundry',
      title: 'Smart Laundry',
      badge: 'Try simulator',
      icon: 'local_laundry_service',
      iconBg: 'var(--color-accent-container)',
      iconColor: 'var(--color-on-accent-container)',
      borderIcon: true,
      description:
        'Consolidate 5 small loads into 3 full cold-water cycles per week and air-dry outdoors on sunny afternoons.',
      cta: 'Plan laundry schedule →',
      prompt: 'Plan my laundry schedule.',
    },
    {
      id: 'smart-cooking',
      title: 'Smart Cooking',
      badge: 'Try simulator',
      icon: 'cooking',
      iconBg: 'var(--color-warning-container)',
      iconColor: 'var(--color-on-warning-container)',
      description:
        'Switch rice cookers off Keep-Warm after 20 mins and batch small reheats to trim unnecessary standby wattage.',
      cta: 'Compare cooking draw →',
      prompt: 'Which cooking appliance consumes the most electricity?',
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <h2 className="text-headline-sm">Smart Appliance Optimization</h2>
      <div className="grid-3">
        {cards.map((card) => (
          <article
            key={card.id}
            className="card"
            style={{
              padding: '20px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: '16px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: card.iconBg,
                    color: card.iconColor,
                    border: card.borderIcon ? '1px solid var(--color-outline)' : 'none',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon name={card.icon} size={20} />
                </span>
                <span className="badge badge-accent tabular-nums">{card.badge}</span>
              </div>

              <h3 className="text-title-md">{card.title}</h3>
              <p className="text-body-md text-muted">{card.description}</p>
            </div>

            <button
              type="button"
              onClick={() => onAskAiPreset(card.prompt)}
              style={{
                alignSelf: 'flex-start',
                background: 'none',
                border: 'none',
                padding: 0,
                color: 'var(--color-primary)',
                fontSize: '12px',
                fontWeight: 600,
              }}
            >
              {card.cta}
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
