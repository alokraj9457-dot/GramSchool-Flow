import React, { useState, useEffect } from 'react';
import { useTranslation } from '../i18n';
import { getAttendanceByDate, saveAttendanceByDate } from '../services/offlineStorage';

// Roster lists for different classes
const studentRosters = {
  class_1: [
    { id: 101, name: "Amit Sharma", rollNo: "01", avatar: "AS" },
    { id: 102, name: "Priya Patel", rollNo: "02", avatar: "PP" }
  ],
  class_2: [
    { id: 201, name: "Rajesh Kumar", rollNo: "01", avatar: "RK" },
    { id: 202, name: "Sneha Reddy", rollNo: "02", avatar: "SR" }
  ],
  class_3: [
    { id: 301, name: "Vijay Singh", rollNo: "01", avatar: "VS" },
    { id: 302, name: "Kajal Jadhav", rollNo: "02", avatar: "KJ" }
  ],
  class_4: [
    { id: 401, name: "Anil Deshmukh", rollNo: "01", avatar: "AD" },
    { id: 402, name: "Sunita Ghorpade", rollNo: "02", avatar: "SG" }
  ],
  class_5: [
    { id: 501, name: "Rohan Sawant", rollNo: "01", avatar: "RS" },
    { id: 502, name: "Jyoti Verma", rollNo: "02", avatar: "JV" },
    { id: 503, name: "Deepak Rao", rollNo: "03", avatar: "DR" },
    { id: 504, name: "Nisha Patil", rollNo: "04", avatar: "NP" }
  ]
};

// Default fallback list of classes
const defaultClasses = [
  { id: 'class_5', name: 'Class 5' }
];

export default function Attendance({ isOnline, triggerToast }) {
  const { t } = useTranslation();
  
  // State variables
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });

  const [availableClasses, setAvailableClasses] = useState(defaultClasses);
  const [activeClassId, setActiveClassId] = useState('class_5');
  const [currentDayAttendance, setCurrentDayAttendance] = useState({});

  // 1. Fetch configured classes on load
  useEffect(() => {
    const teacherId = 't-101';
    const cachedConfig = localStorage.getItem(`gramschool_teacher_config_${teacherId}`);
    if (cachedConfig) {
      try {
        const selections = JSON.parse(cachedConfig);
        const mappedClasses = Object.keys(selections)
          .filter(classId => selections[classId].length > 0)
          .map(classId => ({
            id: classId,
            name: `Class ${classId.split('_')[1]}`
          }));
        
        if (mappedClasses.length > 0) {
          setAvailableClasses(mappedClasses);
          setActiveClassId(mappedClasses[0].id);
        }
      } catch (err) {
        console.error("Failed to parse local teacher config:", err);
      }
    }
  }, []);

  // 2. Load attendance data whenever active date or class changes
  useEffect(() => {
    const storageKey = `${selectedDate}_${activeClassId}`;
    const data = getAttendanceByDate(storageKey);
    setCurrentDayAttendance(data);
  }, [selectedDate, activeClassId]);

  const activeRoster = studentRosters[activeClassId] || [];

  /**
   * Set attendance value for a student
   */
  const handleToggle = (studentId, status) => {
    const updated = {
      ...currentDayAttendance,
      [studentId]: status
    };
    
    setCurrentDayAttendance(updated);
    const storageKey = `${selectedDate}_${activeClassId}`;
    saveAttendanceByDate(storageKey, updated);

    // Show temporary save toast
    triggerToast(
      isOnline ? "toast_attendance_saved" : "alert_offline_msg",
      isOnline ? "success" : "warning"
    );
  };

  /**
   * Mark all students as present
   */
  const markAllPresent = () => {
    const updated = {};
    activeRoster.forEach(s => {
      updated[s.id] = 'present';
    });
    
    setCurrentDayAttendance(updated);
    const storageKey = `${selectedDate}_${activeClassId}`;
    saveAttendanceByDate(storageKey, updated);
    triggerToast("toast_attendance_saved", "success");
  };

  // Calculate statistics for active class session
  const totalStudents = activeRoster.length;
  const presentCount = activeRoster.filter(s => currentDayAttendance[s.id] === 'present').length;
  const absentCount = activeRoster.filter(s => currentDayAttendance[s.id] === 'absent').length;
  const attendanceRate = totalStudents > 0 ? Math.round((presentCount / totalStudents) * 100) : 0;

  return (
    <div className="attendance-container animate-fade-in">
      
      {/* Date and Class Selector Header */}
      <section className="overview-section">
        <div className="overview-card info-card">
          <h2>{t("attendance_title")}</h2>
          <div className="meta-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginTop: '12px' }}>
            <div className="meta-item">
              <span className="meta-label">{t("class_label")}</span>
              <select 
                value={activeClassId} 
                onChange={(e) => setActiveClassId(e.target.value)}
                className="language-select"
                style={{ width: '100%', padding: '8px', background: 'var(--bg-app)', border: '1px solid var(--border-glass)', borderRadius: 'var(--radius-sm)', color: 'var(--text-primary)' }}
              >
                {availableClasses.map(cls => (
                  <option key={cls.id} value={cls.id}>{cls.name}</option>
                ))}
              </select>
            </div>
            
            <div className="meta-item">
              <span className="meta-label">{t("select_date")}</span>
              <input 
                type="date" 
                value={selectedDate} 
                max={new Date().toISOString().split('T')[0]}
                onChange={(e) => setSelectedDate(e.target.value)} 
                className="date-input-field"
                style={{ width: '100%' }}
              />
            </div>
          </div>
          
          <div className="meta-item flex-center-y" style={{ justifyContent: 'flex-start', marginTop: '16px' }}>
            <button onClick={markAllPresent} className="btn btn-secondary btn-sm" style={{ width: 'fit-content' }}>
              ✓ {t("present")} (All)
            </button>
          </div>
        </div>

        {/* Live Attendance statistics */}
        <div className="overview-card stats-card">
          <div className="stats-grid">
            <div className="stat-box">
              <span className="stat-number text-success">{presentCount}</span>
              <span className="stat-label">{t("stats_present")}</span>
            </div>
            <div className="stat-box">
              <span className="stat-number text-danger">{absentCount}</span>
              <span className="stat-label">{t("stats_absent")}</span>
            </div>
          </div>
          <div className="progress-container">
            <div className="progress-header">
              <span>{t("stats_rate")}</span>
              <span>{attendanceRate}%</span>
            </div>
            <div className="progress-bar-bg">
              <div 
                className="progress-bar-fill" 
                style={{ 
                  width: `${attendanceRate}%`, 
                  background: 'linear-gradient(90deg, #3b82f6 0%, #10b981 100%)' 
                }}
              ></div>
            </div>
          </div>
        </div>
      </section>

      {/* Roster Listing */}
      <section className="roster-section" style={{ marginTop: '20px' }}>
        {activeRoster.length === 0 ? (
          <div className="empty-state">
            <span className="empty-state-icon">👥</span>
            <p>{t('no_students')}</p>
          </div>
        ) : (
          <div className="roster-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '16px' }}>
            {activeRoster.map((student) => {
              const status = currentDayAttendance[student.id];
              const isPresent = status === 'present';
              const isAbsent = status === 'absent';
              
              let cardStatusClass = '';
              if (isPresent) cardStatusClass = 'roster-card-present';
              else if (isAbsent) cardStatusClass = 'roster-card-absent';

              return (
                <div key={student.id} className={`roster-item-card ${cardStatusClass}`}>
                  <div className="student-profile">
                    <div className={`student-avatar ${isPresent ? 'avatar-present' : isAbsent ? 'avatar-absent' : ''}`}>
                      {student.avatar}
                    </div>
                    <div className="student-details">
                      <span className="student-name">{student.name}</span>
                      <span className="student-roll">{t("roll_no")} {student.rollNo}</span>
                    </div>
                  </div>
                  
                  {/* Attendance Toggles */}
                  <div className="attendance-controls-group">
                    <button 
                      onClick={() => handleToggle(student.id, 'present')} 
                      className={`btn-toggle present-toggle ${isPresent ? 'active' : ''}`}
                      title={t("present")}
                    >
                      {t("present_abbr")}
                    </button>
                    <button 
                      onClick={() => handleToggle(student.id, 'absent')} 
                      className={`btn-toggle absent-toggle ${isAbsent ? 'active' : ''}`}
                      title={t("absent")}
                    >
                      {t("absent_abbr")}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

    </div>
  );
}
