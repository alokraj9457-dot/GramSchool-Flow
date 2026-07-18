import React, { useState, useEffect } from 'react';
import { useTranslation } from '../i18n';

// Simulated API function to fetch master classes and subjects
const mockFetchClassSubjectData = () => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        classes: [
          { id: 'class_1', name: 'Class 1' },
          { id: 'class_2', name: 'Class 2' },
          { id: 'class_3', name: 'Class 3' },
          { id: 'class_4', name: 'Class 4' },
          { id: 'class_5', name: 'Class 5' }
        ],
        subjects: [
          { id: 'subj_math', nameKey: 'subj_math' },
          { id: 'subj_science', nameKey: 'subj_science' },
          { id: 'subj_english', nameKey: 'subj_english' },
          { id: 'subj_social', nameKey: 'subj_social' },
          { id: 'subj_hindi', nameKey: 'subj_hindi' }
        ]
      });
    }, 800); // simulate network latency
  });
};

export default function ClassSubjectSelection({ isOnline, triggerToast, onSave }) {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [selections, setSelections] = useState({}); // e.g. { class_1: ['subj_math', 'subj_english'] }
  const [validationError, setValidationError] = useState('');
  const teacherId = 't-101'; // Default teacher profile

  // 1. Fetch class, subject, and existing teacher configuration
  useEffect(() => {
    let active = true;

    const loadData = async () => {
      try {
        // Fetch base class/subject definitions
        const metadata = await mockFetchClassSubjectData();
        if (!active) return;
        setClasses(metadata.classes);
        setSubjects(metadata.subjects);

        // Fetch saved selections
        let initialSelections = {};
        if (isOnline) {
          try {
            const res = await fetch(`http://localhost:5000/api/teacher/config/${teacherId}`);
            if (res.ok) {
              const data = await res.json();
              initialSelections = data.selections || {};
              localStorage.setItem(`gramschool_teacher_config_${teacherId}`, JSON.stringify(initialSelections));
            }
          } catch (apiErr) {
            console.warn("Backend unavailable, loading configuration from local storage:", apiErr);
            const cached = localStorage.getItem(`gramschool_teacher_config_${teacherId}`);
            if (cached) initialSelections = JSON.parse(cached);
          }
        } else {
          const cached = localStorage.getItem(`gramschool_teacher_config_${teacherId}`);
          if (cached) initialSelections = JSON.parse(cached);
        }

        if (active) {
          setSelections(initialSelections);
          setLoading(false);
        }
      } catch (err) {
        console.error("Error initializing screen data:", err);
        if (active) setLoading(false);
      }
    };

    loadData();
    return () => { active = false; };
  }, [isOnline]);

  // Toggle subject selection for a specific class
  const handleToggleSubject = (classId, subjectId) => {
    setValidationError('');
    setSelections(prev => {
      const currentSelected = prev[classId] || [];
      const updated = currentSelected.includes(subjectId)
        ? currentSelected.filter(id => id !== subjectId)
        : [...currentSelected, subjectId];
      return {
        ...prev,
        [classId]: updated
      };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    
    // Validation: Check if at least one subject in any class is selected
    const hasSelections = Object.values(selections).some(selectedSubjects => selectedSubjects.length > 0);
    
    if (!hasSelections) {
      setValidationError('Please select at least one subject for any class before saving.');
      if (triggerToast) {
        triggerToast('Please select at least one subject!', 'warning');
      }
      return;
    }

    setValidationError('');
    
    // Cache selections locally
    localStorage.setItem(`gramschool_teacher_config_${teacherId}`, JSON.stringify(selections));

    if (isOnline) {
      try {
        const response = await fetch('http://localhost:5000/api/teacher/config', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ teacherId, selections })
        });
        if (response.ok) {
          if (triggerToast) triggerToast('alert_synced_msg', 'success');
        } else {
          throw new Error('Server responded with an error');
        }
      } catch (err) {
        console.error("Failed to POST selections to API:", err);
        if (triggerToast) triggerToast('alert_offline_msg', 'warning');
      }
    } else {
      if (triggerToast) triggerToast('alert_offline_msg', 'warning');
    }

    if (onSave) {
      onSave(selections);
    }
  };

  if (loading) {
    return (
      <div className="flex-center" style={{ minHeight: '300px', flexDirection: 'column', gap: '15px' }}>
        <div className="loading-spinner"></div>
        <p style={{ color: 'var(--text-secondary)' }}>{t('loading_config')}</p>
      </div>
    );
  }

  return (
    <div className="class-subject-container animate-fade-in">
      <div className="overview-card info-card" style={{ marginBottom: '20px' }}>
        <h2>{t('config_title')}</h2>
        <p style={{ color: 'var(--text-muted)', marginTop: '8px', fontSize: '0.95rem' }}>
          {t('config_desc')}
        </p>
      </div>

      <form onSubmit={handleSave} className="selection-form">
        {validationError && (
          <div 
            className="validation-error-banner"
            style={{ 
              background: 'var(--danger-bg)', 
              color: 'var(--danger)', 
              border: '1px solid var(--danger)', 
              padding: '12px 16px', 
              borderRadius: 'var(--radius-sm)', 
              marginBottom: '16px',
              fontSize: '0.95rem',
              fontWeight: '500'
            }}
          >
            ⚠️ {validationError.startsWith('Please select') ? t('validation_select_subject') : validationError}
          </div>
        )}
        <div className="classes-grid" style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '16px', marginBottom: '24px' }}>
          {classes.map((cls) => {
            const selectedForClass = selections[cls.id] || [];

            return (
              <div 
                key={cls.id} 
                className="overview-card" 
                style={{ 
                  background: 'var(--bg-card)', 
                  border: '1px solid var(--border-glass)', 
                  padding: '20px',
                  borderRadius: 'var(--radius-md)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '8px' }}>
                  <h3 style={{ fontSize: '1.2rem', color: 'var(--text-primary)' }}>{t('class_label')} {cls.name.split(' ')[1]}</h3>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    {selectedForClass.length} {t('selected')}
                  </span>
                </div>

                <div 
                  className="subjects-checkbox-group" 
                  style={{ 
                    display: 'flex', 
                    flexWrap: 'wrap', 
                    gap: '12px' 
                  }}
                >
                  {subjects.map((sub) => {
                    const isChecked = selectedForClass.includes(sub.id);
                    return (
                      <label 
                        key={sub.id} 
                        className={`subject-checkbox-tile ${isChecked ? 'active' : ''}`}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '8px 16px',
                          background: isChecked ? 'rgba(99, 102, 241, 0.15)' : 'rgba(255,255,255,0.02)',
                          border: isChecked ? '1px solid var(--primary)' : '1px solid var(--border-glass)',
                          borderRadius: 'var(--radius-sm)',
                          cursor: 'pointer',
                          userSelect: 'none',
                          transition: 'all 0.2s ease',
                          color: isChecked ? 'var(--text-primary)' : 'var(--text-secondary)'
                        }}
                      >
                        <input 
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleSubject(cls.id, sub.id)}
                          style={{ cursor: 'pointer' }}
                        />
                        <span>{t(sub.nameKey)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
          <button 
            type="submit" 
            className="btn btn-primary"
            style={{ minWidth: '150px' }}
          >
            {t('btn_save_config')}
          </button>
        </div>
      </form>
    </div>
  );
}
