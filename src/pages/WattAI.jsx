import React, { useEffect, useRef } from 'react';
import { Icon } from '../components/common/Icon';
import { ChatMessage } from '../components/chat/ChatMessage';
import { ChatInput } from '../components/chat/ChatInput';
import { SavingsRecommendation } from '../components/chat/SavingsRecommendation';
import { SUGGESTED_CHAT_PROMPTS } from '../data/mockData';

const WEATHER_OPTIONS = [
  { id: 'Sunny', icon: 'wb_sunny' },
  { id: 'Rainy', icon: 'rainy' },
  { id: 'Cloudy', icon: 'cloud' },
];

/**
 * Watt AI Chat page.
 * Preserves Stitch chat workspace, weather selector, conversation starters,
 * structured usage confirmation cards, and internal loading/clarification/error/offline states
 * without exposing a developer-testing panel.
 */
export function WattAI({
  messages,
  weather,
  isSending,
  isDemoMode,
  settings,
  potentialSavingsRm,
  appliances,
  onChangeWeather,
  onSendMessage,
  onConfirmUsage,
  onNavigateInsights,
  onOpenManualUsage,
}) {
  const threadRef = useRef(null);

  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <section className="grid-12" style={{ alignItems: 'start' }}>
      {/* Chat Workspace */}
      <div
        className="card col-span-8"
        style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
      >
        {/* Header + Weather Selector */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--color-outline)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span
              style={{
                width: '40px',
                height: '40px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-primary)',
                color: 'var(--color-accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Icon name="auto_awesome" size={20} />
            </span>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h2 className="text-title-md">Watt AI Energy Assistant</h2>
                {isDemoMode && <span className="badge badge-subtle">Demo Preview</span>}
              </div>
              <p className="text-body-sm text-muted">
                Personalized advice using your rate, budget &amp; local weather
              </p>
            </div>
          </div>

          {isDemoMode ? <div className="segmented" role="group" aria-label="Demo weather">
            {WEATHER_OPTIONS.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => onChangeWeather(w.id)}
                className={`segmented-btn ${weather === w.id ? 'active' : ''}`}
              >
                <Icon name={w.icon} size={15} />
                <span>{w.id}</span>
              </button>
            ))}
          </div> : <span className="badge badge-subtle">{weather}</span>}
        </div>

        {/* Chat Messages Thread */}
        <div ref={threadRef} className="chat-thread">
          {messages.map((msg) => (
            <ChatMessage
              key={msg.id}
              message={msg}
              ratePerKwh={settings.ratePerKwh}
              onConfirmUsage={onConfirmUsage}
              onRetry={onSendMessage}
              onOpenManualUsage={onOpenManualUsage}
            />
          ))}
        </div>

        {/* Suggested Conversation Starters */}
        <div
          style={{
            padding: '12px 16px',
            borderTop: '1px solid var(--color-outline-variant)',
            backgroundColor: 'var(--color-surface-card)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          {SUGGESTED_CHAT_PROMPTS.map((starter) => (
            <button
              key={starter.id}
              type="button"
              disabled={isSending}
              onClick={() => onSendMessage(starter.message)}
              style={{
                padding: '6px 12px',
                borderRadius: 'var(--radius-full)',
                border: starter.highlight
                  ? '1px solid rgba(16, 46, 42, 0.32)'
                  : '1px solid var(--color-outline)',
                backgroundColor: starter.highlight
                  ? 'var(--color-accent-container)'
                  : 'var(--color-surface-subtle)',
                color: 'var(--color-on-surface)',
                fontSize: '11px',
                fontWeight: 600,
              }}
            >
              {starter.label}
            </button>
          ))}
        </div>

        {/* Message Input */}
        <ChatInput onSend={onSendMessage} disabled={isSending} />
      </div>

      {/* Right Column: Actionable Savings & Manual Usage Fallback */}
      <SavingsRecommendation
        potentialSavingsRm={potentialSavingsRm}
        appliances={appliances}
        isDemoMode={isDemoMode}
        onSimulateSavings={onNavigateInsights}
        onOpenManualUsage={onOpenManualUsage}
      />
    </section>
  );
}
