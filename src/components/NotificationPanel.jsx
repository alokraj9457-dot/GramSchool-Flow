import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  getNotifications,
  saveNotification,
  markNotificationRead,
  markAllNotificationsRead,
  getUnreadCount,
  clearNotifications
} from '../services/offlineStorage';

/**
 * Seed mock lesson plan notifications for demo/testing.
 * In production these arrive via POST /api/notifications from the backend,
 * which is triggered by the n8n lesson_plan_notification_workflow.
 */
const DEMO_NOTIFICATIONS = [
  {
    id:        'notif-001',
    planId:    'plan-2026-W30',
    title:     '📅 Week of Jul 20 — Plan Ready',
    body:      '5 sessions planned for Class 5A (Jul 20 – Jul 26).',
    subjects:  'Mathematics, Hindi, Science, English, EVS',
    weekStart: '2026-07-20',
    weekEnd:   '2026-07-26',
    action:    { type: 'navigate', screen: 'Schedule', planId: 'plan-2026-W30' },
    read:      false,
    createdAt: new Date(Date.now() - 2 * 60 * 1000).toISOString()  // 2 min ago
  },
  {
    id:        'notif-002',
    planId:    'plan-2026-W29',
    title:     '📅 Week of Jul 13 — Plan Ready',
    body:      '4 sessions planned for Class 5A (Jul 13 – Jul 19).',
    subjects:  'Mathematics, Science, Hindi, EVS',
    weekStart: '2026-07-13',
    weekEnd:   '2026-07-19',
    action:    { type: 'navigate', screen: 'Schedule', planId: 'plan-2026-W29' },
    read:      true,
    createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString() // 1 week ago
  }
];

/** Seed notifications into localStorage on first load (demo only) */
function seedDemoNotifications() {
  const stored = getNotifications();
  if (stored.length === 0) {
    DEMO_NOTIFICATIONS.forEach(n => saveNotification(n));
  }
}

/** Format a relative time string from an ISO timestamp */
function relativeTime(isoString) {
  const diffMs  = Date.now() - new Date(isoString).getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1)   return 'Just now';
  if (diffMin < 60)  return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24)   return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

/**
 * NotificationBell — header icon with unread badge
 * Props:
 *   unreadCount   {number}
 *   onClick       {function}
 */
export function NotificationBell({ unreadCount, onClick }) {
  return (
    <button
      id="notification-bell-btn"
      className="notif-bell-btn"
      onClick={onClick}
      aria-label={`Notifications (${unreadCount} unread)`}
      title="Lesson Plan Notifications"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        width="20"
        height="20"
        aria-hidden="true"
      >
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
      {unreadCount > 0 && (
        <span className="notif-badge" aria-live="polite">
          {unreadCount > 9 ? '9+' : unreadCount}
        </span>
      )}
    </button>
  );
}

/**
 * NotificationPanel — slide-in drawer showing notification list
 * Props:
 *   isOpen        {boolean}
 *   onClose       {function}
 *   onNavigate    {function(screen)}  — called when "View Schedule" is clicked
 */
export default function NotificationPanel({ isOpen, onClose, onNavigate }) {
  const [notifications, setNotifications] = useState([]);
  const [expandedId, setExpandedId]       = useState(null);
  const panelRef = useRef(null);

  // Load + seed on mount
  useEffect(() => {
    seedDemoNotifications();
    setNotifications(getNotifications());
  }, [isOpen]);

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        // Don't close if the click was the bell button itself
        if (!e.target.closest('#notification-bell-btn')) onClose();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen, onClose]);

  const handleMarkRead = useCallback((id) => {
    markNotificationRead(id);
    setNotifications(getNotifications());
  }, []);

  const handleMarkAllRead = useCallback(() => {
    markAllNotificationsRead();
    setNotifications(getNotifications());
  }, []);

  const handleClear = useCallback(() => {
    clearNotifications();
    setNotifications([]);
  }, []);

  const handleExpand = useCallback((id) => {
    setExpandedId(prev => prev === id ? null : id);
    handleMarkRead(id);
  }, [handleMarkRead]);

  const handleNavigate = useCallback((notification) => {
    handleMarkRead(notification.id);
    onClose();
    if (onNavigate) onNavigate(notification.action?.screen || 'lessons');
  }, [handleMarkRead, onClose, onNavigate]);

  const unread = notifications.filter(n => !n.read).length;

  return (
    <>
      {/* Backdrop */}
      {isOpen && <div className="notif-backdrop" onClick={onClose} aria-hidden="true" />}

      {/* Slide-in Panel */}
      <aside
        ref={panelRef}
        className={`notif-panel ${isOpen ? 'notif-panel-open' : ''}`}
        role="complementary"
        aria-label="Notifications panel"
      >
        {/* Panel Header */}
        <div className="notif-panel-header">
          <div className="notif-panel-title">
            <span>🔔</span>
            <h2>Notifications</h2>
            {unread > 0 && (
              <span className="notif-header-count">{unread} new</span>
            )}
          </div>
          <div className="notif-header-actions">
            {unread > 0 && (
              <button
                className="notif-text-btn"
                onClick={handleMarkAllRead}
                title="Mark all as read"
              >
                Mark all read
              </button>
            )}
            {notifications.length > 0 && (
              <button
                className="notif-text-btn notif-clear-btn"
                onClick={handleClear}
                title="Clear all notifications"
              >
                Clear all
              </button>
            )}
            <button
              className="notif-close-btn"
              onClick={onClose}
              aria-label="Close notifications"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Notification List */}
        <div className="notif-list">
          {notifications.length === 0 ? (
            <div className="notif-empty">
              <span className="notif-empty-icon">🎉</span>
              <p>You're all caught up!</p>
              <span className="notif-empty-sub">New lesson plan notifications will appear here.</span>
            </div>
          ) : (
            notifications.map(notif => (
              <div
                key={notif.id}
                className={`notif-item ${notif.read ? 'notif-read' : 'notif-unread'} ${expandedId === notif.id ? 'notif-expanded' : ''}`}
                role="article"
              >
                {/* Unread dot */}
                {!notif.read && <span className="notif-unread-dot" aria-label="Unread" />}

                {/* Main content row */}
                <button
                  className="notif-item-btn"
                  onClick={() => handleExpand(notif.id)}
                  aria-expanded={expandedId === notif.id}
                >
                  <div className="notif-item-icon">📅</div>
                  <div className="notif-item-content">
                    <div className="notif-item-title">{notif.title}</div>
                    <div className="notif-item-body">{notif.body}</div>
                    <div className="notif-item-time">{relativeTime(notif.createdAt)}</div>
                  </div>
                  <div className="notif-chevron">{expandedId === notif.id ? '▲' : '▼'}</div>
                </button>

                {/* Expanded detail */}
                {expandedId === notif.id && (
                  <div className="notif-detail" role="region" aria-label="Notification detail">
                    <div className="notif-detail-row">
                      <span className="notif-detail-label">📚 Subjects</span>
                      <span className="notif-detail-value">{notif.subjects}</span>
                    </div>
                    <div className="notif-detail-row">
                      <span className="notif-detail-label">📆 Week</span>
                      <span className="notif-detail-value">{notif.weekStart} → {notif.weekEnd}</span>
                    </div>
                    <div className="notif-detail-row">
                      <span className="notif-detail-label">📋 Plan ID</span>
                      <span className="notif-detail-value notif-plan-id">{notif.planId}</span>
                    </div>
                    <button
                      className="btn btn-primary btn-sm notif-view-btn"
                      onClick={() => handleNavigate(notif)}
                    >
                      View Schedule →
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Panel Footer */}
        {notifications.length > 0 && (
          <div className="notif-panel-footer">
            <span>{notifications.length} notification{notifications.length !== 1 ? 's' : ''} total</span>
          </div>
        )}
      </aside>
    </>
  );
}

/** Hook to get reactive unread count (re-reads from storage on panel open/close) */
export function useNotificationCount() {
  const [count, setCount] = useState(() => getUnreadCount());

  const refresh = useCallback(() => {
    seedDemoNotifications();
    setCount(getUnreadCount());
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { count, refresh };
}
