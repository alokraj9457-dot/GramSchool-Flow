import React, { useState, useEffect, createContext, useContext } from 'react';

const translations = {
  en: {
    app_title: "GramSchool Flow",
    weekly_schedule: "Weekly Lesson Schedule",
    class_label: "Class",
    teacher_label: "Teacher",
    week_of: "Week of",
    day: "Day",
    subject: "Subject",
    instructions: "Instructions",
    status: "Status",
    sync_status: "Sync Status",
    connected: "Connected (Synced)",
    offline: "Offline Mode (Local Cache)",
    sync_now: "Sync Now",
    language: "Language",
    
    // Days of the week
    monday: "Monday",
    tuesday: "Tuesday",
    wednesday: "Wednesday",
    thursday: "Thursday",
    friday: "Friday",
    saturday: "Saturday",
    sunday: "Sunday",
    
    // Statuses
    status_pending: "Pending",
    status_in_progress: "In Progress",
    status_completed: "Completed",
    status_skipped: "Skipped",
    
    // Buttons & Actions
    btn_complete: "Mark Completed",
    btn_skip: "Skip Lesson",
    btn_view_details: "View Details",
    btn_back_to_dashboard: "Back to Dashboard",
    
    // Metrics & Statistics
    stats_completed: "Completed Lessons",
    stats_total: "Total Scheduled",
    stats_progress: "Curriculum Progress",
    stats_sync_rate: "Local Sync Rate",
    
    // Messages
    no_lessons: "No lessons scheduled for this day.",
    alert_offline_msg: "You are offline. Changes will save locally and sync when online.",
    alert_synced_msg: "All data successfully synced to GramSchool servers!",
    last_sync: "Last synced",
    never_synced: "Never synced",
    
    // Subject localizations
    subj_math: "Mathematics",
    subj_science: "Science",
    subj_english: "English Literature",
    subj_social: "Social Studies",
    subj_hindi: "Hindi Grammar",
    
    // Instructions (dynamic content templates)
    inst_math_1: "Teach double digit addition using local materials (marbles, sticks). Complete Workbook Page 12.",
    inst_science_1: "Demonstrate evaporation using a small water bowl in the sun. Students to draw water cycle.",
    inst_english_1: "Read Chapter 3 aloud. Focus on pronunciation of vocabulary words: 'jungle', 'village'.",
    inst_social_1: "Discuss map symbols. Draw a map of the school compound on the blackboard.",
    inst_hindi_1: "Introduce noun forms (संज्ञा). Ask students to list 5 naming words from the classroom.",

    // Attendance labels
    attendance_title: "Student Attendance Roster",
    roll_no: "Roll No.",
    present: "Present",
    absent: "Absent",
    present_abbr: "P",
    absent_abbr: "A",
    save_btn: "Save Attendance",
    toast_attendance_saved: "Attendance saved locally!",
    stats_present: "Present",
    stats_absent: "Absent",
    stats_rate: "Attendance Rate",
    lessons_tab: "Lesson Schedule",
    attendance_tab: "Mark Attendance",
    config_tab: "Classes & Subjects",
    config_title: "Configure Classes & Subjects",
    config_desc: "Select the classes you teach and map the respective subjects to generate your weekly schedules automatically.",
    btn_save_config: "Save Configuration",
    loading_config: "Loading configuration data...",
    validation_select_subject: "Please select at least one subject for any class before saving.",
    selected: "selected",
    no_students: "No students enrolled in this class."
  },
  hi: {
    app_title: "ग्रामस्कूल फ्लो",
    weekly_schedule: "साप्ताहिक पाठ अनुसूची",
    class_label: "कक्षा",
    teacher_label: "शिक्षक",
    week_of: "सप्ताह",
    day: "दिन",
    subject: "विषय",
    instructions: "निर्देश",
    status: "स्थिति",
    sync_status: "सिंक स्थिति",
    connected: "कनेक्टेड (सिंक किया गया)",
    offline: "ऑफ़लाइन मोड (स्थानीय कैश)",
    sync_now: "अभी सिंक करें",
    language: "भाषा",
    
    // Days of the week
    monday: "सोमवार",
    tuesday: "मंगलवार",
    wednesday: "बुधवार",
    thursday: "गुरुवार",
    friday: "शुक्रवार",
    saturday: "शनिवार",
    sunday: "रविवार",
    
    // Statuses
    status_pending: "लंबित",
    status_in_progress: "प्रगति पर",
    status_completed: "पूरा हुआ",
    status_skipped: "छोड़ा गया",
    
    // Buttons & Actions
    btn_complete: "पूरा हुआ चिह्नित करें",
    btn_skip: "पाठ छोड़ें",
    btn_view_details: "विवरण देखें",
    btn_back_to_dashboard: "डैशबोर्ड पर वापस जाएं",
    
    // Metrics & Statistics
    stats_completed: "पूरे हुए पाठ",
    stats_total: "कुल निर्धारित पाठ",
    stats_progress: "पाठ्यक्रम प्रगति",
    stats_sync_rate: "स्थानीय सिंक दर",
    
    // Messages
    no_lessons: "इस दिन के लिए कोई पाठ निर्धारित नहीं है।",
    alert_offline_msg: "आप ऑफ़लाइन हैं। बदलाव स्थानीय रूप से सहेजे जाएंगे और ऑनलाइन होने पर सिंक होंगे।",
    alert_synced_msg: "सभी डेटा ग्रामस्कूल सर्वर पर सफलतापूर्वक सिंक हो गए हैं!",
    last_sync: "अंतिम सिंक",
    never_synced: "कभी सिंक नहीं किया गया",
    
    // Subject localizations
    subj_math: "गणित",
    subj_science: "विज्ञान",
    subj_english: "अंग्रेजी साहित्य",
    subj_social: "सामाजिक अध्ययन",
    subj_hindi: "हिंदी व्याकरण",
    
    // Instructions (dynamic content templates)
    inst_math_1: "स्थानीय सामग्री (कंकड़, डंडियों) का उपयोग करके दो अंकों का जोड़ सिखाएं। कार्यपुस्तिका पृष्ठ 12 पूरा करें।",
    inst_science_1: "धूप में पानी की कटोरी रखकर वाष्पीकरण का प्रदर्शन करें। छात्र जल चक्र का चित्र बनाएंगे।",
    inst_english_1: "अध्याय 3 को जोर से पढ़ें। कठिन शब्दों के उच्चारण पर ध्यान दें: 'जंगल', 'गांव'।",
    inst_social_1: "मानचित्र चिह्नों पर चर्चा करें। ब्लैकबोर्ड पर स्कूल परिसर का मानचित्र बनाएं।",
    inst_hindi_1: "संज्ञा रूपों का परिचय दें। छात्रों को कक्षा से 5 नाम वाले शब्द लिखने के लिए कहें।",
 
    // Attendance labels
    attendance_title: "छात्र उपस्थिति रजिस्टर",
    roll_no: "अनुक्रमांक",
    present: "उपस्थित",
    absent: "अनुपस्थित",
    present_abbr: "उ",
    absent_abbr: "अ",
    save_btn: "उपस्थिति सहेजें",
    toast_attendance_saved: "उपस्थिति स्थानीय रूप से सहेजी गई!",
    stats_present: "उपस्थित",
    stats_absent: "अनुपस्थित",
    stats_rate: "उपस्थिति दर",
    select_date: "तिथि चुनें",
    lessons_tab: "पाठ अनुसूची",
    attendance_tab: "उपस्थिति दर्ज करें",
    config_tab: "कक्षा और विषय",
    config_title: "कक्षा और विषय विन्यास",
    config_desc: "सप्ताहिक समय सारिणी स्वचालित रूप से उत्पन्न करने के लिए आपके द्वारा पढ़ाए जाने वाले वर्गों और विषयों का चयन करें।",
    btn_save_config: "विन्यास सहेजें",
    loading_config: "विन्यास डेटा लोड हो रहा है...",
    validation_select_subject: "कृपया सहेजने से पहले किसी भी कक्षा के लिए कम से कम एक विषय चुनें।",
    selected: "चयनित",
    no_students: "इस कक्षा में कोई छात्र नामांकित नहीं है।"
  },
  mr: {
    app_title: "ग्रामस्कूल फ्लो",
    weekly_schedule: "साप्ताहिक अभ्यासक्रम नियोजन",
    class_label: "इयत्ता",
    teacher_label: "शिक्षक",
    week_of: "सप्ताह",
    day: "दिवस",
    subject: "विषय",
    instructions: "सूचना",
    status: "स्थिती",
    sync_status: "सिंक स्थिती",
    connected: "कनेक्टेड (सिंक झाले)",
    offline: "ऑफलाईन मोड (स्थानिक कॅश)",
    sync_now: "आता सिंक करा",
    language: "भाषा",
    
    // Days of the week
    monday: "सोमवार",
    tuesday: "मंगळवार",
    wednesday: "बुधवार",
    thursday: "गुरुवार",
    friday: "शुक्रवार",
    saturday: "शनिवार",
    sunday: "रविवार",
    
    // Statuses
    status_pending: "प्रलंबित",
    status_in_progress: "प्रगतीपथावर",
    status_completed: "पूर्ण झाले",
    status_skipped: "वगळले",
    
    // Buttons & Actions
    btn_complete: "पूर्ण झाले म्हणून नोंदवा",
    btn_skip: "पाठ वगळा",
    btn_view_details: "तपशील पहा",
    btn_back_to_dashboard: "मुख्यपृष्ठावर जा",
    
    // Metrics & Statistics
    stats_completed: "पूर्ण झालेले पाठ",
    stats_total: "एकूण नियोजित पाठ",
    stats_progress: "अभ्यासक्रम प्रगती",
    stats_sync_rate: "स्थानिक सिंक दर",
    
    // Messages
    no_lessons: "या दिवशी कोणताही पाठ नियोजित नाही.",
    alert_offline_msg: "तुम्ही ऑफलाईन आहात. बदल स्थानिकरित्या सेव्ह होतील आणि ऑनलाईन आल्यावर सिंक होतील.",
    alert_synced_msg: "सर्व डेटा ग्रामस्कूल सर्व्हरवर यशस्वीरित्या सिंक झाला आहे!",
    last_sync: "शेवटचा सिंक",
    never_synced: "कधीही सिंक नाही",
    
    // Subject localizations
    subj_math: "गणित",
    subj_science: "विज्ञान",
    subj_english: "इंग्रजी साहित्य",
    subj_social: "सामाजिक अभ्यास",
    subj_hindi: "हिंदी व्याकरण",
    
    // Instructions (dynamic content templates)
    inst_math_1: "स्थानिक साहित्य (दगड, काठ्या) वापरून दोन अंकी बेरीज शिकवा. कार्यपुस्तिका पृष्ठ १२ पूर्ण करा.",
    inst_science_1: "उन्हात पाण्याचे भांडे ठेवून बाष्पीभवनाचे प्रात्यक्षिक दाखवा. विद्यार्थ्यांनी जलचक्राचे चित्र काढावे.",
    inst_english_1: "धडा ३ मोठ्याने वाचा. कठीण शब्दांच्या उच्चारावर लक्ष केंद्रित करा: 'जंगल', 'गाव'.",
    inst_social_1: "नकाशा चिन्हांवर चर्चा करा. फळ्यावर शाळेच्या परिसराचा नकाशा काढा.",
    inst_hindi_1: "संज्ञा प्रकारांची ओळख करून द्या. विद्यार्थ्यांनी वर्गातील ५ नामांची यादी तयार करण्यास सांगा.",
 
    // Attendance labels
    attendance_title: "विद्यार्थी उपस्थिती पत्रक",
    roll_no: "हजेरी क्र.",
    present: "हजर",
    absent: "गैरहजर",
    present_abbr: "ह",
    absent_abbr: "ग",
    save_btn: "उपस्थिती जतन करा",
    toast_attendance_saved: "उपस्थिती स्थानिकरित्या जतन केली!",
    stats_present: "हजर",
    stats_absent: "गैरहजर",
    stats_rate: "उपस्थिती दर",
    select_date: "तारीख निवडा",
    lessons_tab: "नियोजन पत्रक",
    attendance_tab: "उपस्थिती नोंदवा",
    config_tab: "वर्ग आणि विषय",
    config_title: "वर्ग आणि विषय रचना",
    config_desc: "तुमचे साप्ताहिक वेळापत्रक स्वयंचलितपणे तयार करण्यासाठी तुम्ही शिकवत असलेले वर्ग आणि संबंधित विषय निवडा.",
    btn_save_config: "रचना जतन करा",
    loading_config: "रचना डेटा लोड होत आहे...",
    validation_select_subject: "कृपया जतन करण्यापूर्वी कोणत्याही वर्गासाठी किमान एक विषय निवडा.",
    selected: "निवडले",
    no_students: "या वर्गात कोणतेही विद्यार्थी नामांकित नाहीत."
  }
};

const LanguageContext = createContext();

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem("gramschool_lang") || "en");

  const changeLanguage = (newLang) => {
    if (translations[newLang]) {
      setLang(newLang);
      localStorage.setItem("gramschool_lang", newLang);
    }
  };

  const t = (key) => {
    const dict = translations[lang] || translations["en"];
    return dict[key] !== undefined ? dict[key] : key;
  };

  const formatLocalDate = (date, includeWeekday = true) => {
    const d = typeof date === "string" ? new Date(date) : date;
    let locale = "en-IN";
    if (lang === "hi") locale = "hi-IN";
    else if (lang === "mr") locale = "mr-IN";

    const options = {
      day: "numeric",
      month: "long",
      year: "numeric"
    };
    if (includeWeekday) {
      options.weekday = "long";
    }
    return new Intl.DateTimeFormat(locale, options).format(d);
  };

  const formatLocalTimeRange = (startTime, endTime) => {
    if (!startTime) return "";
    const formatSingleTime = (timeStr) => {
      const [hours, minutes] = timeStr.split(":").map(Number);
      const date = new Date(2000, 0, 1, hours, minutes);
      let locale = "en-IN";
      if (lang === "hi") locale = "hi-IN";
      else if (lang === "mr") locale = "mr-IN";
      
      return new Intl.DateTimeFormat(locale, {
        hour: "numeric",
        minute: "2-digit",
        hour12: true
      }).format(date);
    };

    const start = formatSingleTime(startTime);
    if (!endTime) return start;
    const end = formatSingleTime(endTime);

    let separator = " to ";
    if (lang === "hi") separator = " से ";
    else if (lang === "mr") separator = " ते ";
    
    return `${start}${separator}${end}`;
  };

  useEffect(() => {
    document.documentElement.setAttribute("lang", lang);
  }, [lang]);

  return (
    <LanguageContext.Provider value={{ lang, changeLanguage, t, formatLocalDate, formatLocalTimeRange, translations }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useTranslation() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useTranslation must be used within a LanguageProvider");
  }
  return context;
}
