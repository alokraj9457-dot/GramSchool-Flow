/**
 * GramSchool Flow - Offline Storage Service
 * Abstract utility layer managing local database persistence with capacity safety.
 */

const STORAGE_KEYS = {
  ATTENDANCE:    "gramschool_attendance",
  SCHEDULE:      "gramschool_schedule",
  SYNC_METADATA: "gramschool_sync_metadata",
  NOTIFICATIONS: "gramschool_notifications"
};

/**
 * Safely parse a JSON item from localStorage
 * @param {string} key - LocalStorage key
 * @param {any} defaultValue - Fallback value
 * @returns {any}
 */
const safeGet = (key, defaultValue = {}) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : defaultValue;
  } catch (error) {
    console.error(`Error reading key "${key}" from localStorage:`, error);
    return defaultValue;
  }
};

/**
 * Safely write a JSON item to localStorage
 * @param {string} key - LocalStorage key
 * @param {any} data - Data to stringify and store
 * @returns {boolean} - Success state
 */
const safeSet = (key, data) => {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch (error) {
    console.error(`Error writing key "${key}" to localStorage:`, error);
    // Handle QuotaExceededError or security limitations
    return false;
  }
};

/**
 * Retrieve attendance map for a specific date
 * @param {string} date - ISO Date string (YYYY-MM-DD)
 * @returns {Object} - Map of { studentId: 'present' | 'absent' }
 */
export const getAttendanceByDate = (date) => {
  const db = safeGet(STORAGE_KEYS.ATTENDANCE, {});
  return db[date] || {};
};

/**
 * Save attendance record for a specific date
 * @param {string} date - ISO Date string (YYYY-MM-DD)
 * @param {Object} attendanceMap - Map of student states
 */
export const saveAttendanceByDate = (date, attendanceMap) => {
  const db = safeGet(STORAGE_KEYS.ATTENDANCE, {});
  db[date] = attendanceMap;
  return safeSet(STORAGE_KEYS.ATTENDANCE, db);
};

/**
 * Get entire offline attendance logs
 */
export const getAllAttendance = () => {
  return safeGet(STORAGE_KEYS.ATTENDANCE, {});
};

/**
 * Retrieve cached weekly schedule
 */
export const getCachedSchedule = () => {
  return safeGet(STORAGE_KEYS.SCHEDULE, null);
};

/**
 * Cache weekly schedule offline
 */
export const saveCachedSchedule = (scheduleList) => {
  return safeSet(STORAGE_KEYS.SCHEDULE, scheduleList);
};

/**
 * Save sync metadata metrics
 * @param {Object} metadata - { lastSyncTime, syncRate, isDirty }
 */
export const saveSyncMetadata = (metadata) => {
  const current = safeGet(STORAGE_KEYS.SYNC_METADATA, {
    lastSyncTime: null,
    syncRate: 100,
    isDirty: false
  });
  return safeSet(STORAGE_KEYS.SYNC_METADATA, { ...current, ...metadata });
};

/**
 * Get sync metadata metrics
 */
export const getSyncMetadata = () => {
  return safeGet(STORAGE_KEYS.SYNC_METADATA, {
    lastSyncTime: null,
    syncRate: 100,
    isDirty: false
  });
};

// ─── Notifications ────────────────────────────────────────────────────────────

/**
 * Retrieve all stored in-app notifications (newest first)
 * @returns {Array} - Array of notification objects
 */
export const getNotifications = () => {
  return safeGet(STORAGE_KEYS.NOTIFICATIONS, []);
};

/**
 * Prepend a new notification to the store (newest first, max 50)
 * @param {Object} notification - { id, title, body, subjects, planId, action, read, createdAt }
 */
export const saveNotification = (notification) => {
  const existing = safeGet(STORAGE_KEYS.NOTIFICATIONS, []);
  // Avoid duplicate planIds
  const deduped = existing.filter(n => n.planId !== notification.planId);
  const updated = [notification, ...deduped].slice(0, 50);
  return safeSet(STORAGE_KEYS.NOTIFICATIONS, updated);
};

/**
 * Mark a single notification as read by id
 * @param {string} id
 */
export const markNotificationRead = (id) => {
  const existing = safeGet(STORAGE_KEYS.NOTIFICATIONS, []);
  const updated = existing.map(n => n.id === id ? { ...n, read: true } : n);
  return safeSet(STORAGE_KEYS.NOTIFICATIONS, updated);
};

/**
 * Mark all notifications as read
 */
export const markAllNotificationsRead = () => {
  const existing = safeGet(STORAGE_KEYS.NOTIFICATIONS, []);
  const updated = existing.map(n => ({ ...n, read: true }));
  return safeSet(STORAGE_KEYS.NOTIFICATIONS, updated);
};

/**
 * Count unread notifications
 * @returns {number}
 */
export const getUnreadCount = () => {
  const existing = safeGet(STORAGE_KEYS.NOTIFICATIONS, []);
  return existing.filter(n => !n.read).length;
};

/**
 * Clear all notifications
 */
export const clearNotifications = () => {
  return safeSet(STORAGE_KEYS.NOTIFICATIONS, []);
};
