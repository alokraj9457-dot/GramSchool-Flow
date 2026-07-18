/**
 * GramSchool Flow — Twilio Notification Delivery Tester (Config-Driven)
 * -----------------------------------------------------------------------
 * Reads all settings from workflow_config.json (same source as n8n Load Config node).
 * Validates the config, builds localized payloads, and sends mock or live SMS/WhatsApp.
 *
 * Usage:
 *   node test_notification.js              → mock mode (no real SMS)
 *   MODE=live node test_notification.js    → live mode (bills Twilio account)
 *
 * Required env vars for live mode (.env file or system exports):
 *   TWILIO_ACCOUNT_SID   — Account SID from console.twilio.com
 *   TWILIO_AUTH_TOKEN    — Auth Token from console.twilio.com
 *   TWILIO_FROM_NUMBER   — Purchased Twilio number e.g. +12345678900
 *   TWILIO_TEST_TO       — Recipient number for test e.g. +919876543210
 */

import { readFileSync, existsSync } from 'fs';
import { resolve, dirname }        from 'path';
import { fileURLToPath }           from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// ─── Load .env (ESM-compatible) ────────────────────────────────────────────────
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

// ─── Load Admin Config ─────────────────────────────────────────────────────────
const configPath = resolve(__dirname, 'workflow_config.json');
if (!existsSync(configPath)) {
  console.error('❌ workflow_config.json not found. Run from the n8n/ directory.');
  process.exit(1);
}
const CONFIG = JSON.parse(readFileSync(configPath, 'utf8'));

// ─── Config Validation ────────────────────────────────────────────────────────
function validateConfig(cfg) {
  const errors = [];
  const wd = cfg.schedule?.weekday;
  if (wd === undefined || wd < 0 || wd > 6)
    errors.push(`schedule.weekday must be 0–6 (got: ${wd})`);

  const hr = cfg.schedule?.hour;
  if (hr === undefined || hr < 0 || hr > 23)
    errors.push(`schedule.hour must be 0–23 (got: ${hr})`);

  const days = cfg.lookback?.days;
  if (!days || days < 1 || days > 90)
    errors.push(`lookback.days must be 1–90 (got: ${days})`);

  const ch = cfg.notification?.channel;
  if (!['sms', 'whatsapp'].includes(ch))
    errors.push(`notification.channel must be 'sms' or 'whatsapp' (got: ${ch})`);

  const min = cfg.thresholds?.min_missing_to_notify;
  if (min === undefined || min < 1)
    errors.push(`thresholds.min_missing_to_notify must be >= 1 (got: ${min})`);

  const tmpl = cfg.message_templates;
  for (const lang of ['en', 'hi', 'mr']) {
    if (!tmpl?.[lang]) errors.push(`message_templates.${lang} is missing`);
    else {
      if (!tmpl[lang].includes('{name}'))  errors.push(`message_templates.${lang} missing {name} placeholder`);
      if (!tmpl[lang].includes('{count}')) errors.push(`message_templates.${lang} missing {count} placeholder`);
    }
  }
  return errors;
}

// ─── Mock teacher payloads ─────────────────────────────────────────────────────
// Mirrors what the n8n Filter & Deduplicate node outputs.
const MOCK_TEACHERS = [
  { teacherId: 't-101', teacherName: 'Ramesh Kumar', phone: '+919876543210', language: 'hi', missingCount: 2 },
  { teacherId: 't-102', teacherName: 'Anjali Patil',  phone: '+919876543211', language: 'mr', missingCount: 1 },
  { teacherId: 't-103', teacherName: 'Sarah John',    phone: '+919876543212', language: 'en', missingCount: 3 },
  { teacherId: 't-104', teacherName: 'Priya Nair',    phone: '+919876543213', language: 'en', missingCount: 0 } // below threshold
];

// ─── Build payload (applies threshold, channel prefix, localization) ───────────
function buildPayloads(teachers, cfg) {
  const minMissing = cfg.thresholds.min_missing_to_notify;
  const channel    = cfg.notification.channel;
  const waPrefix   = cfg.notification.whatsapp_prefix || 'whatsapp:';
  const templates  = cfg.message_templates;

  return teachers
    .filter(t => t.missingCount >= minMissing)
    .map(t => {
      const template = templates[t.language] || templates['en'];
      const message  = template
        .replace('{name}',  t.teacherName)
        .replace('{count}', t.missingCount);
      const phone = channel === 'whatsapp' ? `${waPrefix}${t.phone}` : t.phone;
      return { ...t, phoneNumber: phone, messageText: message, channel };
    });
}

// ─── Mock delivery ────────────────────────────────────────────────────────────
function mockDeliver(payload) {
  return Promise.resolve({
    sid:         `MOCK_SM_${Date.now()}_${payload.teacherId}`,
    status:      'queued',
    to:          payload.phoneNumber,
    from:        'MOCK_SENDER',
    body:        payload.messageText,
    dateCreated: new Date().toISOString()
  });
}

// ─── Live Twilio delivery ─────────────────────────────────────────────────────
async function liveDeliver(client, fromNumber, payload) {
  return client.messages.create({
    from: payload.channel === 'whatsapp' ? `whatsapp:${fromNumber}` : fromNumber,
    to:   payload.phoneNumber,
    body: payload.messageText
  });
}

// ─── Reporters ────────────────────────────────────────────────────────────────
function reportResult(payload, result) {
  console.log(`\n  ✅ ${payload.teacherName} [${payload.language.toUpperCase()}] via ${payload.channel.toUpperCase()}`);
  console.log(`     Phone   : ${result.to}`);
  console.log(`     SID     : ${result.sid}`);
  console.log(`     Status  : ${result.status}`);
  console.log(`     Message : "${result.body}"`);
}

function reportError(payload, err) {
  console.error(`\n  ❌ Failed for ${payload.teacherName} (${payload.phoneNumber})`);
  console.error(`     Error   : ${err.message}`);
  if (err.code) console.error(`     Code    : ${err.code}`);
}

// ─── Main runner ──────────────────────────────────────────────────────────────
async function runTests() {
  const DAYS_OF_WEEK = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const scheduleDay  = DAYS_OF_WEEK[CONFIG.schedule?.weekday] || 'Unknown';
  const scheduleHour = String(CONFIG.schedule?.hour).padStart(2, '0') + ':00';

  console.log('════════════════════════════════════════════════════════════');
  console.log('  GramSchool Flow — Notification Delivery Tester            ');
  console.log('════════════════════════════════════════════════════════════');
  console.log(`\n  Mode         : ${MODE.toUpperCase()}`);
  console.log(`  Config File  : workflow_config.json`);
  console.log(`  Timestamp    : ${new Date().toISOString()}`);

  // ── Config summary ──────────────────────────────────────────────────────────
  console.log('\n  ─── Active Configuration ──────────────────────────────────');
  console.log(`  Schedule     : Every ${scheduleDay} at ${scheduleHour} ${CONFIG.schedule?.timezone}`);
  console.log(`  Lookback     : ${CONFIG.lookback?.days} days`);
  console.log(`  Channel      : ${CONFIG.notification?.channel?.toUpperCase()}`);
  console.log(`  Min Missing  : ${CONFIG.thresholds?.min_missing_to_notify} lesson(s) to trigger`);
  console.log(`  Alert Email  : ${CONFIG.admin_alerts?.failure_alert_email}`);

  // ── Validation ──────────────────────────────────────────────────────────────
  console.log('\n  ─── Config Validation ─────────────────────────────────────');
  const errors = validateConfig(CONFIG);
  if (errors.length > 0) {
    console.error('  ❌ Config validation FAILED:');
    errors.forEach(e => console.error(`     • ${e}`));
    process.exit(1);
  }
  console.log('  ✓ All config values are valid.\n');

  // ── Build payloads ──────────────────────────────────────────────────────────
  const payloads = buildPayloads(MOCK_TEACHERS, CONFIG);
  const skipped  = MOCK_TEACHERS.length - payloads.length;

  console.log(`  ─── Payload Summary ───────────────────────────────────────`);
  console.log(`  Total teachers   : ${MOCK_TEACHERS.length}`);
  console.log(`  Below threshold  : ${skipped} (skipped — < ${CONFIG.thresholds.min_missing_to_notify} missing lesson)`);
  console.log(`  To be notified   : ${payloads.length}`);

  // ── Live mode setup ─────────────────────────────────────────────────────────
  let client = null, fromNumber = null;
  if (MODE === 'live') {
    const sid   = process.env.TWILIO_ACCOUNT_SID;
    const token = process.env.TWILIO_AUTH_TOKEN;
    fromNumber  = process.env.TWILIO_FROM_NUMBER;

    if (!sid || !token || !fromNumber) {
      console.error('\n  ❌ Live mode requires TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER in .env');
      process.exit(1);
    }
    try {
      const { default: twilio } = await import('twilio');
      client = twilio(sid, token);
      // Override all test phone numbers with TWILIO_TEST_TO for safety
      const testTo = process.env.TWILIO_TEST_TO;
      if (testTo) payloads.forEach(p => { p.phoneNumber = testTo; });
      console.log(`\n  Twilio client ready. All messages routed to: ${process.env.TWILIO_TEST_TO || 'original numbers'}`);
    } catch (e) {
      console.error('\n  ❌ Twilio SDK error:', e.message);
      process.exit(1);
    }
  } else {
    console.log('\n  [MOCK] No real SMS will be sent.');
  }

  // ── Send ────────────────────────────────────────────────────────────────────
  console.log('\n  ─── Delivery Results ──────────────────────────────────────');
  const results  = [];
  const failures = [];

  for (const payload of payloads) {
    try {
      const result = MODE === 'live'
        ? await liveDeliver(client, fromNumber, payload)
        : await mockDeliver(payload);

      reportResult(payload, result);
      results.push({ teacherId: payload.teacherId, sid: result.sid, status: result.status, channel: payload.channel });
    } catch (err) {
      reportError(payload, err);
      failures.push({ teacherId: payload.teacherId, error: err.message });
    }
  }

  // ── Summary ─────────────────────────────────────────────────────────────────
  console.log('\n  ─── Summary ───────────────────────────────────────────────');
  console.log(`  Sent     : ${results.length} / ${payloads.length}`);
  console.log(`  Failures : ${failures.length}`);

  if (failures.length > 0) {
    console.log('\n  Failed:');
    failures.forEach(f => console.log(`    • ${f.teacherId}: ${f.error}`));
  }

  console.log('\n  Delivery Log (MongoDB audit entries):');
  results.forEach(r => {
    console.log(`    { teacherId: "${r.teacherId}", sid: "${r.sid}", status: "${r.status}", channel: "${r.channel}" }`);
  });

  console.log('\n════════════════════════════════════════════════════════════\n');
  process.exit(failures.length > 0 ? 1 : 0);
}

runTests().catch(err => { console.error('Unexpected error:', err); process.exit(1); });
