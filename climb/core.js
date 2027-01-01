// Climb the Ranks: shared config and helpers (board, scan and demo pages)
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getFirestore, doc, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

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
// Ranks, thresholds and default prizes. Rookie, Grinder and Crusher prizes are the same at every studio;
// the others (id in EDITABLE) can be renamed per studio on admin.html and load from studios/{s}/config/public.
export const RANKS = [
  { id: 'rookie', n: 'Rookie', at: 0, p: 'F45 towel', c: '#9aa3b5', k: NAVY },
  { id: 'regular', n: 'Regular', at: 5, p: '', c: '#2e9bd6', k: NAVY },
  { id: 'grinder', n: 'Grinder', at: 10, p: 'F45 sticker', c: '#1fb58f', k: NAVY },
  { id: 'crusher', n: 'Crusher', at: 15, p: 'Buddy pass', c: '#f2c230', k: NAVY },
  { id: 'beast', n: 'Beast', at: 20, p: 'Reset drop-in', c: '#f28a1c', k: NAVY },
  { id: 'elite', n: 'Elite', at: 25, p: 'FS8 3-class pack', c: '#a776ee', k: NAVY },
  { id: 'changer', n: 'Life Changer', at: 30, p: 'Personal nutrition guidance from custom coaches', c: '#d6001c', k: '#fff' }
];
export const EDITABLE = ['regular', 'beast', 'elite', 'changer'];
export const DEFAULT_PRIZES = Object.fromEntries(RANKS.filter(r => EDITABLE.includes(r.id)).map(r => [r.id, r.p]));

// Studio settings. schedule: weekday (0 = Sunday) -> class start times in studio local time.
// 'HH:MM' uses classMins; 'HH:MM/60' sets that class's length in minutes.
// Class times, class length, goal and prizes are set per studio on admin.html (studios/{s}/config/public);
// the values here are only the fallback until a studio saves its own.
// West Highland fallback: regular weekly pattern from Mindbody (week of Dec 14, 2026), HYROX included.
const WH_MWF = ['05:15', '06:15', '07:15', '08:15', '12:00', '15:30', '16:30'];
// Season: sign-ups open now (coaches can test), points count Jan 1-31 2027 (Phoenix and Denver are both UTC-7 in January). Mirrored in firestore.rules.
const SEASON = { signup: 0, start: 1798786800000, end: 1801465200000 };
// Parker's season was moved to Jan 15 - Feb 14 2027 (Dec 28, 2026). Mirrored in firestore.rules.
const PARKER_SEASON = { signup: 0, start: 1799996400000, end: 1802674800000 };
// Instagram handles printed on the share card
const IG = {
  'Uptown Phoenix': 'f45_training_uptownphoenix',
  'Santan Village': 'f45_training_santanvillage',
  'Chandler North': 'f45_training_chandlernorth',
  'Pecans of Queen Creek': 'f45training_pecansofqueencreek',
  'Belmar': 'f45_training_belmar',
  'Golden Triangle': 'f45_training_goldentri',
  'North Thornton': 'f45_training_norththornton',
  'Parker': 'f45_training_parker',
  'Uptown Denver': 'f45_training_uptowndenver',
  'West Highland': 'f45_training_westhighland'
};
const studio = (name, tz, extra) => ({ name, tz, goal: 1000, classMins: 45, season: SEASON, fee: 10, photos: true, ig: IG[name], ...extra });
export const STUDIOS = {
  // tvSound: the lobby TV plays the laser when someone joins and the fanfare on a rank-up. Uptown Phoenix only while Heath tests it.
  // tvTest: until this time (Jan 1 2027 midnight Phoenix) the board also answers the test buttons on tvtest.html.
  'uptown-phoenix': studio('Uptown Phoenix', 'America/Phoenix', { tvSound: true, tvTest: 1798786800000 }),
  'santan-village': studio('Santan Village', 'America/Phoenix'),
  'chandler-north': studio('Chandler North', 'America/Phoenix'),
  'pecans': studio('Pecans of Queen Creek', 'America/Phoenix'),
  'belmar': studio('Belmar', 'America/Denver'),
  'golden-triangle': studio('Golden Triangle', 'America/Denver'),
  'north-thornton': studio('North Thornton', 'America/Denver'),
  'parker': studio('Parker', 'America/Denver', { season: PARKER_SEASON }),
  'uptown-denver': studio('Uptown Denver', 'America/Denver'),
  'west-highland': studio('West Highland', 'America/Denver', { schedule: {
    0: ['07:00/60', '09:00', '10:00'],
    1: [...WH_MWF, '17:30', '18:30'],
    2: [...WH_MWF, '17:45/60'],
    3: [...WH_MWF, '17:30', '18:30'],
    4: [...WH_MWF, '17:30'],
    5: ['05:15', '06:15', '07:15', '08:15', '12:00', '14:00/60', '16:30'],
    6: ['08:30/60', '09:45/60']
  } }),
  // photos: true turns on member photos and the share card (photo-share.js). Set photos to false in studio() above to switch it off everywhere; writes are checked by firestore.rules.
  'demo': { name: 'Demo Studio', tz: 'America/Denver', goal: 1000, classMins: 45, demo: true, photos: true }
};

// One-day schedules (holidays): local date -> studio -> class times for that date only, same format as schedule.
// They replace that weekday's regular times for the date, then the regular schedule resumes on its own.
const HOLIDAY_AZ = ['08:00', '09:00'];
const GT_WED = ['06:15', '07:15', '12:00', '16:30', '17:30', '19:00'];
const CN_THU = ['05:00', '06:00', '12:00', '17:00', '18:00'];
export const SPECIAL_DAYS = {
  '20270101': {
    'uptown-phoenix': HOLIDAY_AZ, 'santan-village': HOLIDAY_AZ, 'chandler-north': HOLIDAY_AZ, 'pecans': HOLIDAY_AZ,
    // Colorado: from each studio's Mindbody schedule, read Jan 1 2027. Parker is closed.
    'belmar': ['08:00', '09:00'], 'golden-triangle': ['10:00'], 'north-thornton': ['08:00', '09:00'],
    'uptown-denver': ['09:00', '12:00'], 'west-highland': ['08:15', '09:15'], 'parker': []
  },
  // Weekly classes added after the saved schedules were loaded (Heath, Jan 1): GT Flow Wed 7:00 PM, CN Thu 6:00 PM.
  '20270106': { 'golden-triangle': GT_WED },
  '20270107': { 'chandler-north': CN_THU },
  '20270113': { 'golden-triangle': GT_WED },
  '20270114': { 'chandler-north': CN_THU },
  '20270120': { 'golden-triangle': GT_WED },
  '20270121': { 'chandler-north': CN_THU },
  '20270127': { 'golden-triangle': GT_WED },
  '20270128': { 'chandler-north': CN_THU }
};
function timesFor(cfg, p) {
  const day = SPECIAL_DAYS[p.year + p.month + p.day];
  const id = day && Object.keys(STUDIOS).find(k => STUDIOS[k] === cfg);
  return (id && day[id]) || cfg.schedule[DAYS.indexOf(p.weekday)] || [];
}

// Load the studio's saved settings (prizes, class times, class length, goal) and keep them live.
// Calls onChange after each update. The demo studio keeps the defaults. Returns a function that stops listening.
export function loadConfig(S, cfg, onChange) {
  if (!cfg || cfg.demo) { onChange && onChange(); return () => {}; }
  return onSnapshot(doc(db, 'studios', S, 'config', 'public'), d => {
    const v = d.data();
    if (v) {
      RANKS.forEach(r => { if (EDITABLE.includes(r.id) && v.prizes && typeof v.prizes[r.id] === 'string') r.p = v.prizes[r.id]; });
      if (v.schedule && typeof v.schedule === 'object') {
        const sch = {};
        for (let i = 0; i < 7; i++) sch[i] = (Array.isArray(v.schedule[i]) ? v.schedule[i] : []).filter(e => typeof e === 'string' && /^\d{2}:\d{2}(\/\d{2,3})?$/.test(e));
        cfg.schedule = sch;
      }
      if (v.classMins) cfg.classMins = v.classMins;
      if (v.goal) cfg.goal = v.goal;
    }
    onChange && onChange();
  }, () => { onChange && onChange(); });
}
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
  const times = timesFor(cfg, p);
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
  const today = timesFor(cfg, p).map(e => e.split('/')[0]);
  const hhmm = p.hour + ':' + p.minute;
  const t = today.find(x => x > hhmm);
  return t ? 'Next class ' + fmtTime(t) : 'See you tomorrow';
}
export function monthLabel(cfg) { return new Intl.DateTimeFormat('en-US', { timeZone: cfg.tz, month: 'long' }).format(new Date()); }
