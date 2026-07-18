import React, { useState, useEffect, useCallback } from 'react';
import { LanguageProvider, useTranslation } from './i18n';
import Schedule from './components/Schedule';
import Attendance from './components/Attendance';
import NotificationPanel, { NotificationBell, useNotificationCount } from './components/NotificationPanel';
import { getSyncMetadata, saveSyncMetadata } from './services/offlineStorage';
import ClassSubjectSelection from './components/ClassSubjectSelection';

function MainAppShell() {
  const { lang, changeLanguage, t, formatLocalDate } = useTranslation();
  
  // App state
  const [activeTab, setActiveTab]         = useState('lessons'); // 'lessons' | 'attendance'
  const [isOnline, setIsOnline]           = useState(navigator.onLine);
  const [toast, setToast]                 = useState({ show: false, messageKey: '', type: 'success' });
  const [lessonsStats, setLessonsStats]   = useState({ completed: 0, total: 0 });
  const [syncMetadata, setSyncMetadata]   = useState(() => getSyncMetadata());
  const [notifPanelOpen, setNotifPanelOpen] = useState(false);
  const { count: unreadCount, refresh: refreshUnread } = useNotificationCount();

  // Watch for real network state changes
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Sync state to local storage when changed
  useEffect(() => {
    saveSyncMetadata(syncMetadata);
  }, [syncMetadata]);

  /**
   * Trigger the dynamic toast confirmation banner
   */
  const triggerToast = (messageKey, type = 'success') => {
    setToast({ show: true, messageKey, type });
  };

  // Auto-hide toast alerts
  useEffect(() => {
    if (toast.show) {
      const timer = setTimeout(() => {
        setToast(prev => ({ ...prev, show: false }));
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [toast.show]);

  /**
   * Simulate manual syncing of local storage data (offline cache) to central database
   */
  const handleManualSync = () => {
    const syncBtn = document.getElementById('sync-action-btn');
    if (syncBtn) {
      syncBtn.disabled = true;
      syncBtn.classList.add('loading');
    }

    setTimeout(() => {
      if (syncBtn) {
        syncBtn.disabled = false;
        syncBtn.classList.remove('loading');
      }

      if (isOnline) {
        const now = new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        setSyncMetadata({
          lastSyncTime: now,
          syncRate: 100,
          isDirty: false
        });
        triggerToast("alert_synced_msg", "success");
      } else {
        triggerToast("alert_offline_msg", "warning");
      }
    }, 1000);
  };

  /**
   * Toggle network status manually for local offline simulation
   */
  const toggleNetworkSimulation = () => {
    setIsOnline(prev => {
      const next = !prev;
      triggerToast(
        next ? "alert_synced_msg" : "alert_offline_msg",
        next ? "success" : "warning"
      );
      return next;
    });
  };

  const handleLessonsStatsUpdate = (completed, total) => {
    setLessonsStats({ completed, total });
  };

  const handleNotifPanelToggle = useCallback(() => {
    setNotifPanelOpen(prev => !prev);
    refreshUnread();
  }, [refreshUnread]);

  const handleNotifPanelClose = useCallback(() => {
    setNotifPanelOpen(false);
    refreshUnread();
  }, [refreshUnread]);

  /** Called when teacher clicks "View Schedule" inside a notification */
  const handleNotifNavigate = useCallback((screen) => {
    setActiveTab(screen === 'Schedule' ? 'lessons' : screen);
  }, []);

  // Date constants for header metadata
  const weekStart = new Date("2026-07-20");
  const weekEnd = new Date("2026-07-25");
  const formattedWeekRange = `${formatLocalDate(weekStart, false)} - ${formatLocalDate(weekEnd, false)}`;

  // Curriculum progress bar metric
  const progressPercentage = lessonsStats.total > 0 
    ? Math.round((lessonsStats.completed / lessonsStats.total) * 100) 
    : 0;

  return (
    <div className="app-container">
      
      {/* Top Glassmorphic Navigation */}
      <header className="main-header">
        <div className="logo-area">
          <div className="logo-icon">🌾</div>
          <h1>{t("app_title")}</h1>
        </div>
        
        <div className="header-actions">
          {/* Connection/Sync Badge (Click to simulate offline toggle) */}
          <div 
            onClick={toggleNetworkSimulation}
            className={`sync-badge ${isOnline ? 'connected' : 'offline'}`}
            style={{ cursor: 'pointer' }}
            title="Click to simulate Online/Offline modes"
          >
            <span className="indicator-dot"></span>
            <span>{isOnline ? t("connected") : t("offline")}</span>
          </div>
          
          {/* Language Switcher Selector */}
          <div className="language-selector-wrapper">
            <span className="lang-label">{t("language")}</span>
            <select 
              value={lang} 
              onChange={(e) => changeLanguage(e.target.value)} 
              className="language-select"
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="mr">मराठी (Marathi)</option>
            </select>
          </div>

          {/* Notification Bell */}
          <NotificationBell
            unreadCount={unreadCount}
            onClick={handleNotifPanelToggle}
          />
          
          <button 
            id="sync-action-btn"
            onClick={handleManualSync} 
            className="btn btn-secondary flex-center"
          >
            {t("sync_now")}
          </button>
        </div>
      </header>

      {/* Notification Slide-In Panel */}
      <NotificationPanel
        isOpen={notifPanelOpen}
        onClose={handleNotifPanelClose}
        onNavigate={handleNotifNavigate}
      />

      {/* Main Workspace Area */}
      <main className="app-content">
        
        {/* Navigation Tabs Bar */}
        <div className="tab-navigation-bar">
          <button 
            onClick={() => setActiveTab('lessons')} 
            className={`tab-btn ${activeTab === 'lessons' ? 'active' : ''}`}
          >
            {t("lessons_tab")}
          </button>
          <button 
            onClick={() => setActiveTab('attendance')} 
            className={`tab-btn ${activeTab === 'attendance' ? 'active' : ''}`}
          >
            {t("attendance_tab")}
          </button>
          <button 
            onClick={() => setActiveTab('config')} 
            className={`tab-btn ${activeTab === 'config' ? 'active' : ''}`}
          >
            {t("config_tab")}
          </button>
        </div>

        {/* Global Confirmation Alert Toast Banner */}
        <div className={`toast-banner ${toast.show ? toast.type : 'hide'}`}>
          <span>{toast.type === "success" ? "✅" : "⚠️"}</span>
          <span>{t(toast.messageKey)}</span>
        </div>

        {/* Render Active Module */}
        {activeTab === 'lessons' ? (
          <Schedule 
            isOnline={isOnline} 
            triggerToast={triggerToast} 
            statsUpdated={handleLessonsStatsUpdate}
          />
        ) : activeTab === 'attendance' ? (
          <Attendance 
            isOnline={isOnline} 
            triggerToast={triggerToast} 
          />
        ) : (
          <ClassSubjectSelection 
            isOnline={isOnline} 
            triggerToast={triggerToast} 
          />
        )}

      </main>

      {/* App Footer / Sync Logs */}
      <footer className="app-footer">
        <div>
          <span>{t("sync_status")}</span>:{" "}
          <span className={isOnline ? 'status-online' : 'status-offline'}>
            {isOnline ? t("connected") : t("offline")}
          </span>
        </div>
        <div>
          <span>{t("last_sync")}</span>:{" "}
          <span>{syncMetadata.lastSyncTime || t("never_synced")}</span>
        </div>
      </footer>

    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <MainAppShell />
    </LanguageProvider>
  );
}
