// Climb the Ladder: shared config and helpers (board, scan and demo pages)
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

// Firebase web config. The API key is public by design; access is controlled by firestore.rules.
export const db = getFirestore(initializeApp({
  apiKey: 'AIzaSyAYMQ1mt1BgHaiQP8TasLitzqHGtbDoJLA',
  authDomain: 'plu-climb-the-ladder.firebaseapp.com',
  projectId: 'plu-climb-the-ladder',
  storageBucket: 'plu-climb-the-ladder.firebasestorage.app',
  messagingSenderId: '1063473512008',
  appId: '1:1063473512008:web:b41c4f204ee8961dd6227d'
}));

export const NAVY = '#211551';
// Ranks, thresholds and prizes (West Highland, Plan A prizes)
export const RANKS = [
  { n: 'Rookie', at: 0, p: 'F45 towel', c: '#9aa3b5', k: NAVY },
  { n: 'Regular', at: 5, p: '', c: '#2e9bd6', k: NAVY },
  { n: 'Grinder', at: 10, p: 'F45 sticker', c: '#1fb58f', k: NAVY },
  { n: 'Crusher', at: 15, p: 'Buddy pass', c: '#f2c230', k: NAVY },
  { n: 'Beast', at: 20, p: 'Reset drop-in', c: '#f28a1c', k: NAVY },
  { n: 'Elite', at: 25, p: 'FS8 3-class pack', c: '#a776ee', k: NAVY },
  { n: 'Life Changer', at: 30, p: 'One month of custom coaching', c: '#d6001c', k: '#fff' }
];

// Studio settings. schedule: weekday (0 = Sunday) -> class start times in studio local time.
// 'HH:MM' uses classMins; 'HH:MM/60' sets that class's length in minutes.
// West Highland: regular weekly pattern from Mindbody (week of Dec 14, 2026), HYROX included.
// January 2027 classes were not in Mindbody yet on Dec 16: refresh once they are loaded.
const WH_MWF = ['05:15', '06:15', '07:15', '08:15', '12:00', '15:30', '16:30'];
export const STUDIOS = {
  // season: sign-ups open now (coaches can test), points count Jan 1-31 (studio time). Mirrored in firestore.rules.
  'west-highland': { name: 'West Highland', tz: 'America/Denver', goal: 1000, classMins: 45,
    season: { signup: 0, start: 1798786800000, end: 1801465200000 }, fee: 10, schedule: {
    0: ['07:00/60', '09:00', '10:00'],
    1: [...WH_MWF, '17:30', '18:30'],
    2: [...WH_MWF, '17:45/60'],
    3: [...WH_MWF, '17:30', '18:30'],
    4: [...WH_MWF, '17:30'],
    5: ['05:15', '06:15', '07:15', '08:15', '12:00', '14:00/60', '16:30'],
    6: ['08:30/60', '09:45/60']
  } },
  'demo': { name: 'West Highland', tz: 'America/Denver', goal: 1000, classMins: 45, demo: true }
};
export const OPEN_BEFORE = 5;   // code goes live this many minutes before class
export const OPEN_AFTER = 10;   // and stays live this many minutes after class ends

// 'before' sign-ups open, 'signup' join only (no points), 'live' points count, 'over' final standings
export function phase(cfg, now = Date.now()) {
  const s = cfg.season; if (!s) return 'live';
  return now < s.signup ? 'before' : now < s.start ? 'signup' : now < s.end ? 'live' : 'over';
}
export const dayLabel = (cfg, ts) => new Intl.DateTimeFormat('en-US', { timeZone: cfg.tz, month: 'long', day: 'numeric' }).format(new Date(ts));

export const rankIndex = c => { let i = 0; RANKS.forEach((r, j) => { if (c >= r.at) i = j; }); return i; };
export function nextInfo(c) {
  const i = rankIndex(c);
  if (i === RANKS.length - 1) return null;
  const n = RANKS[i + 1];
  return { n, left: n.at - c, pct: Math.round((c - RANKS[i].at) / (n.at - RANKS[i].at) * 100) };
}
export const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
export const stripe = () => 'linear-gradient(90deg,' + RANKS.map((q, k) => q.c + ' ' + (k * 100 / 7) + '% ' + ((k + 1) * 100 / 7) + '%').join(',') + ')';
export const params = () => Object.fromEntries(new URLSearchParams(location.search));

// Member id = hash of studio + mobile digits, so a member can re-link on a new phone
export async function memberId(studio, phone) {
  const digits = String(phone).replace(/\D/g, '').slice(-10);
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ctl:' + studio + ':' + digits));
  return [...new Uint8Array(buf)].slice(0, 10).map(b => b.toString(16).padStart(2, '0')).join('');
}
export const randomCode = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');

// ---- time zone helpers ----
function parts(ts, tz) {
  const o = {};
  new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' })
    .formatToParts(new Date(ts)).forEach(p => { o[p.type] = p.value; });
  return o;
}
function zonedToUtc(y, mo, d, h, mi, tz) {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const p = parts(guess, tz);
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return guess - (asUtc - guess);
}
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function fmtTime(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return ((h + 11) % 12 + 1) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' AM' : ' PM');
}
// The class the lobby TV should show right now: the latest class that has started,
// or the next one once its code is live. Null when nothing is open.
export function currentClass(cfg, now = Date.now()) {
  if (!cfg.schedule) return null;
  const p = parts(now, cfg.tz);
  const times = cfg.schedule[DAYS.indexOf(p.weekday)] || [];
  const list = times.map(entry => {
    const [t, len] = entry.split('/'); const mins = len ? Number(len) : cfg.classMins;
    const [h, m] = t.split(':').map(Number);
    const start = zonedToUtc(+p.year, +p.month, +p.day, h, m, cfg.tz);
    return { id: p.year + p.month + p.day + '-' + t.replace(':', ''), label: fmtTime(t) + ' class', start,
      opens: start - OPEN_BEFORE * 60000, closes: start + (mins + OPEN_AFTER) * 60000 };
  }).filter(c => now >= c.opens && now <= c.closes);
  if (!list.length) return null;
  const started = list.filter(c => c.start <= now);
  return started.length ? started[started.length - 1] : list[0];
}
export function nextClassLabel(cfg, now = Date.now()) {
  if (!cfg.schedule) return '';
  const p = parts(now, cfg.tz);
  const today = (cfg.schedule[DAYS.indexOf(p.weekday)] || []).map(e => e.split('/')[0]);
  const hhmm = p.hour + ':' + p.minute;
  const t = today.find(x => x > hhmm);
  return t ? 'Next class ' + fmtTime(t) : 'See you tomorrow';
}
export function monthLabel(cfg) { return new Intl.DateTimeFormat('en-US', { timeZone: cfg.tz, month: 'long' }).format(new Date()); }
