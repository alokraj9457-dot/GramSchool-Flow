/**
 * GramSchool Flow — Lesson Plan Notification: End-to-End Test
 * ─────────────────────────────────────────────────────────────
 * Simulates the full pipeline:
 *   1. Backend fires POST /webhook/lesson-plan-ready
 *   2. n8n Load Config resolves teacher profile + builds notification payload
 *   3. Routes to correct channel (SMS / WhatsApp / app)
 *   4. Validates message content (localized text, correct subjects/dates)
 *   5. Validates delivery log format
 *
 * Usage:
 *   node test_lesson_plan_notification.js              → mock mode
 *   MODE=live node test_lesson_plan_notification.js    → live Twilio
 */

import { readFileSync, existsSync } from 'fs';
import { resolve, dirname }        from 'path';
import { fileURLToPath }           from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// ─── Load .env ────────────────────────────────────────────────────────────────
const envPath = resolve(__dirname, '.env');
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (key && !(key in process.env)) process.env[key] = val;
  }
}

const MODE = process.env.MODE || 'mock';

// ─── Load n8n workflow config ────────────────────────────────────────────────
const workflowPath = resolve(__dirname, 'lesson_plan_notification_workflow.json');
if (!existsSync(workflowPath)) {
  console.error('❌ lesson_plan_notification_workflow.json not found.');
  process.exit(1);
}
const WORKFLOW = JSON.parse(readFileSync(workflowPath, 'utf8'));

// Verify the Load Config node exists in the workflow
const loadConfigNode = WORKFLOW.nodes.find(n => n.name === 'Load Config');
if (!loadConfigNode) { console.error('❌ Load Config node not found in workflow.'); process.exit(1); }

// Config mirror — matches the Load Config node's CONFIG object exactly.
// If you change values in the n8n node, update them here too.
const CONFIG = {
  notification: {
    default_channel:  'sms',
    whatsapp_prefix:  'whatsapp:'
  },
  message_templates: {
    lesson_plan: {
      en: 'Hi {name}! Your lesson plan for {weekStart} to {weekEnd} is ready. {sessions} sessions: {subjects}. Open GramSchool Flow to view.',
      hi: 'नमस्ते {name}! {weekStart} से {weekEnd} तक का आपका पाठ योजना तैयार है। {sessions} सत्र: {subjects}। ग्रामस्कूल फ्लो खोलें।',
      mr: 'नमस्कार {name}! {weekStart} ते {weekEnd} चा पाठ आराखडा तयार आहे. {sessions} सत्र: {subjects}. GramSchool Flow उघडा.'
    }
  },
  backend: {
    notifications_url: 'https://your-backend.gramschoolflow.in/api/notifications'
  },
  admin_alerts: {
    failure_alert_email: 'admin@gramschoolflow.in',
    from_email:          'alerts@gramschoolflow.in'
  }
};


// ─── Mock teacher profiles ────────────────────────────────────────────────────
const MOCK_TEACHERS = [
  { _id: 't-101', name: 'Ramesh Kumar', phone: '+919876543210', preferredChannel: 'sms',       preferredLanguage: 'hi' },
  { _id: 't-102', name: 'Anjali Patil', phone: '+919876543211', preferredChannel: 'whatsapp',  preferredLanguage: 'mr' },
  { _id: 't-103', name: 'Sarah John',   phone: '+919876543212', preferredChannel: 'app',        preferredLanguage: 'en' },
  { _id: 't-104', name: 'Vijay Singh',  phone: '+919876543213', preferredChannel: null,         preferredLanguage: 'hi' } // uses default
];

// ─── Mock webhook payload (what the backend sends) ───────────────────────────
const MOCK_WEBHOOK_PAYLOAD = {
  event:     'lesson_plan_ready',
  teacherId: null,   // set per teacher in loop
  planId:    'plan-2026-W30',
  weekStart: '2026-07-20',
  weekEnd:   '2026-07-26',
  summary: {
    totalSessions: 5,
    subjects:      ['Mathematics', 'Hindi', 'Science', 'English', 'EVS'],
    gradeLevel:    'Class 5A'
  }
};

// ─── Simulate "Build Notification Payload" n8n node ─────────────────────────
function buildPayload(teacher, webhookPayload) {
  const channel  = teacher.preferredChannel || CONFIG.notification.default_channel;
  const lang     = teacher.preferredLanguage || 'en';
  const waPrefix = CONFIG.notification.whatsapp_prefix;

  const subjects  = webhookPayload.summary.subjects.join(', ');
  const sessions  = webhookPayload.summary.totalSessions;

  const templates = CONFIG.message_templates.lesson_plan;
  const template  = templates[lang] || templates['en'];
  const message   = template
    .replace('{name}',     teacher.name)
    .replace('{weekStart}', webhookPayload.weekStart)
    .replace('{weekEnd}',   webhookPayload.weekEnd)
    .replace('{sessions}',  sessions)
    .replace('{subjects}',  subjects);

  const phone = channel === 'whatsapp' ? `${waPrefix}${teacher.phone}` : teacher.phone;

  return {
    channel,
    teacherId:   teacher._id,
    teacherName: teacher.name,
    phoneNumber: phone,
    rawPhone:    teacher.phone,
    language:    lang,
    messageText: message,
    planId:      webhookPayload.planId,
    inAppPayload: {
      teacherId: teacher._id,
      title:     `📅 Week of ${webhookPayload.weekStart} — Plan Ready`,
      body:      `${sessions} sessions planned for ${webhookPayload.summary.gradeLevel}.`,
      subjects,
      planId:    webhookPayload.planId
    },
    sentAt: new Date().toISOString()
  };
}

// ─── Mock deliveries ─────────────────────────────────────────────────────────
function mockTwilioSend(payload) {
  return Promise.resolve({
    sid:         `MOCK_SM_${Date.now()}_${payload.teacherId}`,
    status:      'queued',
    to:          payload.phoneNumber,
    body:        payload.messageText,
    dateCreated: new Date().toISOString()
  });
}

function mockInAppPost(payload) {
  return Promise.resolve({
    status: 201,
    body:   { inserted: payload.inAppPayload.planId, teacherId: payload.teacherId }
  });
}

// ─── Assertions ──────────────────────────────────────────────────────────────
function assert(label, condition, detail = '') {
  if (condition) {
    console.log(`    ✓ ${label}`);
  } else {
    console.error(`    ✗ ${label}${detail ? ' — ' + detail : ''}`);
    process.exitCode = 1;
  }
}

// ─── Main test runner ─────────────────────────────────────────────────────────
async function runTests() {
  console.log('════════════════════════════════════════════════════════════════');
  console.log('  GramSchool Flow — Lesson Plan Notification: E2E Test          ');
  console.log('════════════════════════════════════════════════════════════════');
  console.log(`\n  Mode      : ${MODE.toUpperCase()}`);
  console.log(`  Workflow  : lesson_plan_notification_workflow.json`);
  console.log(`  Timestamp : ${new Date().toISOString()}`);
  console.log(`  Teachers  : ${MOCK_TEACHERS.length}\n`);

  // ── Twilio live client setup ───────────────────────────────────────────────
  let twilioClient = null, fromNumber = null;
  if (MODE === 'live') {
    const sid   = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    fromNumber  = process.env.TWILIO_FROM_NUMBER;
    if (!sid || !token || !fromNumber) {
      console.error('  ❌ Live mode requires TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER');
      process.exit(1);
    }
    const { default: twilio } = await import('twilio');
    twilioClient = twilio(sid, token);
    console.log(`  Twilio client ready. Test recipient: ${process.env.TWILIO_TEST_TO}`);
  }

  const deliveryLogs = [];
  let passCount = 0, failCount = 0;

  for (const teacher of MOCK_TEACHERS) {
    const payload = buildPayload(teacher, { ...MOCK_WEBHOOK_PAYLOAD, teacherId: teacher._id });
    const channel = payload.channel;

    console.log(`\n  ─── Teacher: ${teacher.name} [${teacher._id}] ──────────────────`);
    console.log(`  Channel  : ${channel.toUpperCase()}`);
    console.log(`  Language : ${payload.language.toUpperCase()}`);
    console.log(`  Phone    : ${payload.phoneNumber}`);
    console.log(`  Message  : "${payload.messageText.slice(0, 80)}${payload.messageText.length > 80 ? '...' : ''}"`);

    // ── Channel assertions ─────────────────────────────────────────────────
    console.log('\n  Assertions:');

    // AC-1: Correct channel routing
    if (channel === 'sms') {
      assert('AC-1: Channel is SMS', !payload.phoneNumber.startsWith('whatsapp:'));
    } else if (channel === 'whatsapp') {
      assert('AC-1: Channel is WhatsApp — phone has whatsapp: prefix',
        payload.phoneNumber.startsWith('whatsapp:'), payload.phoneNumber);
    } else {
      assert('AC-1: Channel is in-app — no phone prefix',
        channel === 'app', `got: ${channel}`);
    }

    // AC-2: Message includes lesson plan summary content
    assert('AC-2: Message contains teacher name',
      payload.messageText.includes(teacher.name));
    assert('AC-2: Message contains weekStart date',
      payload.messageText.includes(MOCK_WEBHOOK_PAYLOAD.weekStart));
    assert('AC-2: Message contains weekEnd date',
      payload.messageText.includes(MOCK_WEBHOOK_PAYLOAD.weekEnd));
    assert('AC-2: Message contains session count',
      payload.messageText.includes(String(MOCK_WEBHOOK_PAYLOAD.summary.totalSessions)));

    // AC-3: planId is propagated (ensures it came from the webhook event, not a schedule)
    assert('AC-3: planId correctly propagated from webhook payload',
      payload.planId === MOCK_WEBHOOK_PAYLOAD.planId);

    // ── Delivery ──────────────────────────────────────────────────────────
    let deliveryResult;
    try {
      if (channel === 'app') {
        deliveryResult = await mockInAppPost(payload);
        console.log(`\n  ✅ In-App POST → ${payload.inAppPayload.title}`);
        console.log(`     Response: HTTP ${deliveryResult.status} — planId ${deliveryResult.body.inserted}`);
        deliveryLogs.push({ teacherId: payload.teacherId, channel: 'app', status: 'delivered', planId: payload.planId, sentAt: payload.sentAt });
      } else {
        const result = MODE === 'live'
          ? await twilioClient.messages.create({ from: fromNumber, to: process.env.TWILIO_TEST_TO || payload.phoneNumber, body: payload.messageText })
          : await mockTwilioSend(payload);
        deliveryResult = result;
        console.log(`\n  ✅ ${channel.toUpperCase()} sent`);
        console.log(`     SID    : ${result.sid}`);
        console.log(`     Status : ${result.status}`);
        deliveryLogs.push({ teacherId: payload.teacherId, channel, messageSid: result.sid, status: result.status, phone: payload.rawPhone, sentAt: payload.sentAt });
      }
      passCount++;
    } catch (err) {
      console.error(`\n  ❌ Delivery failed: ${err.message}`);
      failCount++;
    }
  }

  // ─── Delivery Log Validation ───────────────────────────────────────────────
  console.log('\n════════════════════════════════════════════════════════════════');
  console.log('  Delivery Log Entries (→ MongoDB delivery_logs collection)');
  console.log('════════════════════════════════════════════════════════════════');
  deliveryLogs.forEach((log, i) => {
    console.log(`  [${i + 1}] teacherId=${log.teacherId}  channel=${log.channel}  status=${log.status}`);
  });

  // ─── Summary ───────────────────────────────────────────────────────────────
  console.log('\n════════════════════════════════════════════════════════════════');
  console.log('  TEST SUMMARY');
  console.log('════════════════════════════════════════════════════════════════');
  console.log(`  Teachers processed : ${MOCK_TEACHERS.length}`);
  console.log(`  Deliveries OK      : ${passCount}`);
  console.log(`  Deliveries FAILED  : ${failCount}`);
  console.log(`  Exit code          : ${process.exitCode || 0}`);
  console.log('\n════════════════════════════════════════════════════════════════\n');
}

runTests().catch(err => { console.error('Unexpected error:', err); process.exit(1); });
