import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { api, isDemoModeEnabled, setDemoModeEnabled } from './services/api';
import {
  INITIAL_SETTINGS,
  TREND_DATASETS,
  HISTORICAL_SPENDING,
} from './data/mockData';
import { Onboarding } from './pages/Onboarding';
import { Overview } from './pages/Overview';
import { MyDevices } from './pages/MyDevices';
import { WattAI } from './pages/WattAI';
import { Insights } from './pages/Insights';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { NotificationDrawer } from './components/common/NotificationDrawer';
import { SettingsModal } from './components/common/SettingsModal';
import { DeleteConfirmDialog } from './components/common/Modal';
import { ApplianceForm } from './components/devices/ApplianceForm';
import { ApplianceDetails } from './components/devices/ApplianceDetails';
import { ManualUsageModal } from './components/chat/UsageConfirmation';
import { Icon } from './components/common/Icon';

/**
 * Root SaveTheWatt application component.
 * Manages shared React state for onboarding, dashboard tabs, appliances,
 * settings, Watt AI chat, notifications, and modals/drawers.
 */
export function App() {
  const [view, setView] = useState(() => isDemoModeEnabled() ? 'onboarding' : 'loading');
  const [activeTab, setActiveTab] = useState('overview');
  const [isDemoMode, setIsDemoMode] = useState(() => isDemoModeEnabled());

  // Core dashboard state synced from api.getDashboard()
  const [settings, setSettings] = useState(() => isDemoModeEnabled() ? INITIAL_SETTINGS : {...INITIAL_SETTINGS, previousMonthBill: null});
  const [prediction, setPrediction] = useState({
    predictedMonthlyBill: 0,
    estimatedMonthlyKwh: 0,
    dailyAverageKwh: 0,
    budgetUsedPercent: 0,
    remainingBudget: 0,
    potentialSavingsRm: 0,
    potentialSavingsKwh: 0,
    highestAppliance: null,
    appliances: [],
  });
  const [usageLogs, setUsageLogs] = useState([]);
  const [trends, setTrends] = useState({daily:{labels:[],values:[]},weekly:{labels:[],values:[]},monthly:{labels:[],values:[]}});
  const [historicalSpending, setHistoricalSpending] = useState([]);
  const [backendError, setBackendError] = useState('');

  // Watt AI chat state
  const [weather, setWeather] = useState('Weather unavailable');
  const [currentMonth, setCurrentMonth] = useState('Current (Est)');
  const [isSendingAi, setIsSendingAi] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);

  // Modals, drawers, and feedback toast
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsRead, setNotificationsRead] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState(null);
  const [inspectedDevice, setInspectedDevice] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [manualUsageOpen, setManualUsageOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => setToastMessage(''), 3200);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const loadDashboard = useCallback(async () => {
    try {
      setBackendError('');
      const data = await api.getDashboard();
      if (data.settings) setSettings(data.settings);
      if (data.prediction) setPrediction(data.prediction);
      if (Array.isArray(data.usageLogs)) setUsageLogs(data.usageLogs);
      if (data.trends) setTrends(data.trends);
      if (data.historicalSpending) setHistoricalSpending(data.historicalSpending);
      if (data.currentMonth) setCurrentMonth(data.currentMonth);
      return data;
    } catch (err) {
      setBackendError(err.message || 'Failed to load dashboard data.');
    }
  }, []);

  useEffect(() => {
    if (!isDemoModeEnabled()) loadDashboard().then((data) => {
      if (data) setView(data.settings?.onboardingCompleted ? 'dashboard' : 'onboarding');
      else setView('onboarding');
    });
  }, [loadDashboard]);
  useEffect(() => {
    if (view !== 'dashboard') return;
    api.getWeather().then(w => setWeather(w.status === 'LIVE' || w.status === 'DEMO'
      ? w.condition : w.status === 'STALE' ? w.condition + ' (cached)' : 'Weather unavailable')).catch(() => setWeather('Weather unavailable'));
  }, [view, isDemoMode, settings.latitude, settings.longitude]);
  const runSimulation = useCallback((adjustments) => api.simulateSavings(adjustments), []);
  // Initialize welcome message whenever settings bill changes & chat is empty
  useEffect(() => {
    setChatMessages((prev) => {
      if (prev.length > 0) return prev.map(m => m.id === 'welcome-1' ? {...m, text: `Hi! ${weather === 'Weather unavailable' ? 'Live weather is unavailable.' : 'Weather: ' + weather + '.'} Tell me what appliances you ran or ask how to reduce your electricity bill.`} : m);
      return [
        {
          id: 'welcome-1',
          sender: 'ai',
          status: 'welcome',
          text: `Hi! ${weather === 'Weather unavailable' ? 'Live weather is unavailable.' : 'Weather: ' + weather + '.'} Tell me what appliances you ran (e.g., "Today I used my AC for 6 hours, washing machine for 45 minutes and rice cooker for 30 minutes") or ask how to trim your estimated monthly bill.`,
          subtext: 'I will always ask you to confirm before saving any logged usage.',
        },
      ];
    });
  }, [weather]);

  // Complete Onboarding -> seed demo store or save to Java API -> load dashboard
  const handleFinishOnboarding = async ({ settings: newSettings, appliances }) => {
    if (isDemoMode) {
      api.seedDemoOnboarding({ settings: newSettings, appliances });
    } else {
      await api.saveSettings(newSettings);
      for (const device of appliances) await api.addAppliance(device);
      await api.completeOnboarding(newSettings);
    }

    await loadDashboard();
    setView('dashboard');
    setActiveTab('overview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Switch between Demo Mode and Live Java API Mode
  const handleToggleDemoMode = async (nextDemo) => {
    setDemoModeEnabled(nextDemo);
    setIsDemoMode(nextDemo);
    await loadDashboard();
    showToast(nextDemo ? 'Switched to Demo Mode (Mock API)' : 'Connected to Java HttpServer API');
  };

  // Settings save
  const handleSaveSettings = async (updatedSettings) => {
    await api.saveSettings(updatedSettings);
    await loadDashboard();
    showToast('Settings updated across dashboard');
  };

  // Appliance CRUD
  const handleOpenAddModal = () => {
    setEditingDevice(null);
    setDeviceModalOpen(true);
  };

  const handleOpenEditModal = (device) => {
    setInspectedDevice(null);
    setEditingDevice(device);
    setDeviceModalOpen(true);
  };

  const handleSaveDevice = async (devicePayload) => {
    if (devicePayload.id) {
      await api.updateAppliance(devicePayload);
      showToast('Appliance updated');
    } else {
      await api.addAppliance(devicePayload);
      showToast('Appliance added');
    }
    await loadDashboard();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    await api.deleteAppliance(deleteTarget.id);
    setDeleteTarget(null);
    setInspectedDevice(null);
    await loadDashboard();
    showToast('Appliance removed');
  };

  // Watt AI chat flow (with loading, clarification, error, and offline fallback states)
  const handleSendChatMessage = async (text) => {
    const userMsg = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text,
    };
    const loadingId = `ai-loading-${Date.now()}`;
    const loadingMsg = {
      id: loadingId,
      sender: 'ai',
      status: 'loading',
    };

    setChatMessages((prev) => [...prev, userMsg, loadingMsg]);
    setIsSendingAi(true);

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setChatMessages((prev) =>
        prev.map((m) =>
          m.id === loadingId
            ? {
                id: loadingId,
                sender: 'ai',
                status: 'offline',
                text: `Offline fallback active: Watt AI is unavailable offline. Reconnect to the Java server before logging usage. Current RM ${settings.ratePerKwh.toFixed(
                  2
                )}/kWh rate.`,
              }
            : m
        )
      );
      setIsSendingAi(false);
      return;
    }

    try {
      const history = chatMessages.filter(m => m.text && m.id !== 'welcome-1').slice(-12).map(m => ({role: m.sender === 'user' ? 'user' : 'assistant', message: m.text}));
      const response = await api.askAdvice({ message: text, weather, history });
      setChatMessages((prev) =>
        prev.map((m) =>
          m.id === loadingId
            ? {
                id: loadingId,
                sender: 'ai',
                status: response.status || 'advice',
                text: response.reply,
                parsedItems: response.parsedItems || [],
              }
            : m
        )
      );
    } catch (err) {
      setChatMessages((prev) =>
        prev.map((m) =>
          m.id === loadingId
            ? {
                id: loadingId,
                sender: 'ai',
                status: err.isOffline ? 'offline' : 'error',
                text: err.isOffline
                  ? `Offline fallback active: Java backend is unreachable. Reconnect to Java before saving usage (Rate: RM ${settings.ratePerKwh.toFixed(
                      2
                    )}/kWh).`
                  : err.message || 'Could not process your request. Please try again or log usage manually.',
                retryText: err.isOffline ? null : text,
              }
            : m
        )
      );
    } finally {
      setIsSendingAi(false);
    }
  };

  const handleConfirmChatUsage = async (messageId, entries) => {
    const result = await api.logUsage(entries);
    setChatMessages((prev) =>
      prev.map((m) =>
        m.id === messageId
          ? {
              ...m,
              confirmedSummary: {
                totalKwh: result.totalKwh,
                totalCost: result.totalCost,
              },
            }
          : m
      )
    );
    await loadDashboard();
    showToast(`Logged ${result.totalKwh.toFixed(2)} kWh (RM ${result.totalCost.toFixed(2)} est.)`);
  };

  const handleSaveManualUsage = async (entries) => {
    const result = await api.logUsage(entries);
    await loadDashboard();
    showToast(`Manually logged ${result.totalKwh.toFixed(2)} kWh (RM ${result.totalCost.toFixed(2)} est.)`);
  };

  const handleAskAiPreset = (prompt) => {
    setActiveTab('ai');
    handleSendChatMessage(prompt);
  };

  // Weather selector updates welcome message greeting if present
  const handleChangeWeather = (nextWeather) => {
    setWeather(nextWeather);
    setChatMessages((prev) =>
      prev.map((m) =>
        m.id === 'welcome-1'
          ? {
              ...m,
              text: `Hi! It's ${nextWeather} today. Tell me what appliances you ran (e.g., "Today I used my AC for 6 hours, washing machine for 45 minutes and rice cooker for 30 minutes") or ask how to trim your RM ${prediction.predictedMonthlyBill.toFixed(
                2
              )} estimated bill.`,
            }
          : m
      )
    );
  };

  // Export CSV report
  const handleExportReport = async () => {
    try {
      const report = await api.generateReport({
        settings,
        prediction,
      });
      if (report?.csvContent) {
        const blob = new Blob([report.csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = report.filename || 'SaveTheWatt_Report.csv';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }
      showToast('Energy report exported (SaveTheWatt_Energy_Report.csv)');
    } catch (err) {
      showToast(err.message || 'Could not export report.');
    }
  };

  // Dynamic Notifications computed from live state
  const notifications = useMemo(() => {
    const items = [];
    if (prediction.budgetUsedPercent >= 80) {
      items.push({
        id: 'notif-budget',
        type: 'warning',
        icon: 'warning',
        title: `Budget Warning (${prediction.budgetUsedPercent}% reached)`,
        message: `Projected bill RM ${prediction.predictedMonthlyBill.toFixed(
          2
        )} is approaching or exceeding your RM ${settings.monthlyBudget.toFixed(2)} monthly cap.`,
      });
    }
    if (prediction.highestAppliance) {
      const share =
        prediction.predictedMonthlyBill > 0
          ? Math.round(
              (prediction.highestAppliance.monthlyCost / prediction.predictedMonthlyBill) * 100
            )
          : 0;
      items.push({
        id: 'notif-high-draw',
        type: 'default',
        icon: 'bolt',
        title: 'High-Consumption Alert',
        message: `${prediction.highestAppliance.name} accounts for ~${share}% of your estimated monthly electricity cost.`,
      });
    }
    items.push({
      id: 'notif-saving',
      type: 'accent',
      icon: 'auto_awesome',
      title: 'Energy-Saving Opportunity',
      message: `Simulate reductions in Insights to explore saving ~RM ${prediction.potentialSavingsRm.toFixed(
        2
      )}/month.`,
    });
    items.push({
      id: 'notif-reminder',
      type: 'default',
      icon: 'schedule',
      title: 'Usage Logging Reminder',
      message: 'Log today’s appliance usage with Watt AI or manual entry to build your usage history.',
    });
    return items;
  }, [prediction, settings.monthlyBudget]);

  const unreadCount = notificationsRead ? 0 : notifications.length;

  if (view === 'loading') return <main style={{padding:32}}>Connecting to Java backend…</main>;
  if (view === 'onboarding') {
    return (
      <Onboarding
        initialSettings={settings}
        isDemoMode={isDemoMode}
        backendError={backendError}
        onFinishOnboarding={handleFinishOnboarding}
      />
    );
  }

  return (
    <>
      <DashboardLayout
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        settings={settings}
        isDemoMode={isDemoMode}
        unreadCount={unreadCount}
        onOpenAddModal={handleOpenAddModal}
        onOpenNotifications={() => setNotificationsOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onRevisitOnboarding={() => setView('onboarding')}
      >
        {backendError && (
          <div
            role="alert"
            style={{
              marginBottom: '20px',
              padding: '14px 16px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-warning-container)',
              color: 'var(--color-on-warning-container)',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
            }}
          >
            <span className="text-body-md">{backendError}</span>
            <button
              type="button"
              onClick={() => handleToggleDemoMode(true)}
              className="btn btn-primary btn-sm"
            >
              Switch to Demo Mode
            </button>
          </div>
        )}

        {activeTab === 'overview' && (
          <Overview
            prediction={prediction}
            settings={settings}
            trends={trends}
            usageLogs={usageLogs}
            onNavigateTab={setActiveTab}
            onOpenAddModal={handleOpenAddModal}
            onInspectDevice={setInspectedDevice}
            onAskAiPreset={handleAskAiPreset}
            onOpenManualUsage={() => setManualUsageOpen(true)}
          />
        )}

        {activeTab === 'devices' && (
          <MyDevices
            appliances={prediction.appliances}
            onOpenAddModal={handleOpenAddModal}
            onInspectDevice={setInspectedDevice}
          />
        )}

        {activeTab === 'ai' && (
          <WattAI
            messages={chatMessages}
            weather={weather}
            isSending={isSendingAi}
            isDemoMode={isDemoMode}
            settings={settings}
            potentialSavingsRm={prediction.potentialSavingsRm}
            appliances={prediction.appliances}
            onChangeWeather={handleChangeWeather}
            onSendMessage={handleSendChatMessage}
            onConfirmUsage={handleConfirmChatUsage}
            onNavigateInsights={() => setActiveTab('insights')}
            onOpenManualUsage={() => setManualUsageOpen(true)}
          />
        )}

        {activeTab === 'insights' && (
          <Insights
            prediction={prediction}
            settings={settings}
            historicalSpending={historicalSpending}
            isDemoMode={isDemoMode}
            currentMonth={currentMonth}
            onRunSimulation={runSimulation}
            onExportReport={handleExportReport}
          />
        )}
      </DashboardLayout>

      {/* Supporting Drawers & Modals */}
      <NotificationDrawer
        isOpen={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={notifications}
        unreadCount={unreadCount}
        onMarkAllRead={() => {
          setNotificationsRead(true);
          setNotificationsOpen(false);
          showToast('All notifications marked as read');
        }}
      />

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        isDemoMode={isDemoMode}
        onSaveSettings={handleSaveSettings}
        onToggleDemoMode={handleToggleDemoMode}
      />

      <ApplianceForm
        isOpen={deviceModalOpen}
        initialAppliance={editingDevice}
        onClose={() => setDeviceModalOpen(false)}
        onSave={handleSaveDevice}
      />

      <ApplianceDetails
        appliance={inspectedDevice}
        ratePerKwh={settings.ratePerKwh}
        onClose={() => setInspectedDevice(null)}
        onEdit={handleOpenEditModal}
        onRequestDelete={(device) => setDeleteTarget(device)}
      />

      <DeleteConfirmDialog
        isOpen={Boolean(deleteTarget)}
        appliance={deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <ManualUsageModal
        isOpen={manualUsageOpen}
        appliances={prediction.appliances}
        ratePerKwh={settings.ratePerKwh}
        onClose={() => setManualUsageOpen(false)}
        onSaveUsage={handleSaveManualUsage}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div role="status" className="toast">
          <Icon name="check_circle" size={18} />
          <span>{toastMessage}</span>
        </div>
      )}
    </>
  );
}

export default App;
