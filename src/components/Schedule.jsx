import React, { useState, useEffect } from 'react';
import { useTranslation } from '../i18n';
import { getCachedSchedule, saveCachedSchedule } from '../services/offlineStorage';

// Static initial schedule data
const initialLessons = [
  {
    id: "lesson-1",
    day: "monday",
    date: "2026-07-20",
    startTime: "09:00",
    endTime: "10:00",
    subjectKey: "subj_math",
    instructionKey: "inst_math_1",
    status: "pending"
  },
  {
    id: "lesson-2",
    day: "monday",
    date: "2026-07-20",
    startTime: "10:15",
    endTime: "11:15",
    subjectKey: "subj_science",
    instructionKey: "inst_science_1",
    status: "completed"
  },
  {
    id: "lesson-3",
    day: "tuesday",
    date: "2026-07-21",
    startTime: "11:30",
    endTime: "12:30",
    subjectKey: "subj_english",
    instructionKey: "inst_english_1",
    status: "in-progress"
  },
  {
    id: "lesson-4",
    day: "wednesday",
    date: "2026-07-22",
    startTime: "13:30",
    endTime: "14:30",
    subjectKey: "subj_social",
    instructionKey: "inst_social_1",
    status: "pending"
  },
  {
    id: "lesson-5",
    day: "thursday",
    date: "2026-07-23",
    startTime: "09:00",
    endTime: "10:00",
    subjectKey: "subj_hindi",
    instructionKey: "inst_hindi_1",
    status: "pending"
  },
  {
    id: "lesson-6",
    day: "friday",
    date: "2026-07-24",
    startTime: "10:15",
    endTime: "11:15",
    subjectKey: "subj_math",
    instructionKey: "inst_math_1",
    status: "skipped"
  }
];

export default function Schedule({ isOnline, triggerToast, statsUpdated }) {
  const { t, formatLocalDate, formatLocalTimeRange } = useTranslation();
  const [activeDayFilter, setActiveDayFilter] = useState("all");
  
  const [lessons, setLessons] = useState(() => {
    const cached = getCachedSchedule();
    return cached || initialLessons;
  });

  useEffect(() => {
    saveCachedSchedule(lessons);
    if (statsUpdated) {
      const completed = lessons.filter(l => l.status === "completed").length;
      statsUpdated(completed, lessons.length);
    }
  }, [lessons]);

  const updateLessonStatus = (id, newStatus) => {
    setLessons(prev => prev.map(lesson => {
      if (lesson.id === id) {
        return { ...lesson, status: newStatus };
      }
      return lesson;
    }));

    if (!isOnline) {
      triggerToast("alert_offline_msg", "warning");
    } else {
      triggerToast("alert_synced_msg", "success");
    }
  };

  const filteredLessons = lessons.filter(lesson => {
    return activeDayFilter === "all" || lesson.day === activeDayFilter;
  });

  // Unique days list for navigation
  const dayTabs = [
    { key: "all", label: "All Days" },
    { key: "monday", label: "Monday", dataKey: "monday" },
    { key: "tuesday", label: "Tuesday", dataKey: "tuesday" },
    { key: "wednesday", label: "Wednesday", dataKey: "wednesday" },
    { key: "thursday", label: "Thursday", dataKey: "thursday" },
    { key: "friday", label: "Friday", dataKey: "friday" },
    { key: "saturday", label: "Saturday", dataKey: "saturday" }
  ];

  return (
    <div className="schedule-container animate-fade-in">
      
      {/* Days navigation tabs */}
      <nav className="days-nav">
        {dayTabs.map(tab => (
          <button 
            key={tab.key}
            onClick={() => setActiveDayFilter(tab.key)} 
            className={`day-tab ${activeDayFilter === tab.key ? 'active' : ''}`}
          >
            {tab.dataKey ? t(tab.dataKey) : tab.label}
          </button>
        ))}
      </nav>

      {/* Roster Listing */}
      <section className="schedule-section" style={{ marginTop: '20px' }}>
        <div className="schedule-timeline">
          {filteredLessons.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state-icon">🗓️</span>
              <p>{t("no_lessons")}</p>
            </div>
          ) : (
            filteredLessons.map(lesson => {
              const formattedDate = formatLocalDate(lesson.date, false);
              const formattedTimeRange = formatLocalTimeRange(lesson.startTime, lesson.endTime);
              const statusTextKey = `status_${lesson.status.replace('-', '_')}`;
              
              const isCompleted = lesson.status === "completed";
              const isSkipped = lesson.status === "skipped";

              return (
                <div key={lesson.id} className="lesson-card">
                  <div className="lesson-date-badge">
                    <span className="lesson-day-name">{t(lesson.day)}</span>
                    <span className="lesson-day-date">{formattedDate}</span>
                    <span className="lesson-time-slot">{formattedTimeRange}</span>
                  </div>
                  
                  <div className="lesson-body">
                    <div className="lesson-header">
                      <h3 className="lesson-title">{t(lesson.subjectKey)}</h3>
                      <span className={`lesson-badge ${lesson.status}`}>
                        {t(statusTextKey)}
                      </span>
                    </div>
                    
                    <h4 className="lesson-instructions-title">{t("instructions")}</h4>
                    <p className="lesson-instructions-text">{t(lesson.instructionKey)}</p>
                  </div>
                  
                  <div className="lesson-actions">
                    <button 
                      onClick={() => updateLessonStatus(lesson.id, "completed")}
                      disabled={isCompleted}
                      className="btn btn-success action-complete" 
                      style={{ opacity: isCompleted ? 0.5 : 1 }}
                    >
                      {t("btn_complete")}
                    </button>
                    <button 
                      onClick={() => updateLessonStatus(lesson.id, "skipped")}
                      disabled={isSkipped}
                      className="btn btn-danger action-skip" 
                      style={{ opacity: isSkipped ? 0.5 : 1 }}
                    >
                      {t("btn_skip")}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

    </div>
  );
}
