// Climb the Ranks: points added by hand (admin.html with the studio passcode, master.html with Heath's sign-in).
// One transaction writes the log entry adjust/{id}, the member's new count, and a rank-up event when they cross a rank,
// so the board, phone, prizes and TV behave as if they had scanned. firestore.rules checks that all of it agrees.
// member.adj = points added by hand so far. Only those can be taken back, never classes the member scanned.
import { db, RANKS, STUDIOS, rankIndex, esc, phase, dayLabel } from './core.js';
import { doc, runTransaction, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

export const MAX = 10;
export const REASONS = ['Phone or scan problem', 'Forgot to scan', 'Code wasn\'t on the TV', 'Studio bonus', 'Correction', 'Other'];
const GRACE = 3 * 86400000;   // fixes stay possible for 3 days after the last day. Mirrored in firestore.rules.
const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
const limit = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
const store = { get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const pts = n => n + (Math.abs(n) === 1 ? ' point' : ' points');

// Why points can't be changed right now, or '' when they can.
export function closed(cfg, now = Date.now()) {
  const s = cfg.season; if (!s) return '';
  if (now < s.start) return 'Points start ' + dayLabel(cfg, s.start) + '.';
  return now >= s.end + GRACE ? 'The challenge is over, so points are final.' : '';
}
// The same id is reused until it goes through, so trying again after a dropped connection can't add points twice.
export async function changePoints(S, member, n, { by, reason, key }, id) {
  const base = 'studios/' + S, mref = doc(db, base, 'members', member);
  return limit(runTransaction(db, async tx => {
    const d = await tx.get(mref); if (!d.exists()) throw new Error('gone');
    const m = d.data(), before = m.count || 0, adj = m.adj || 0;
    if (m.lastAdj === id) return { before, count: before, adj };
    const count = before + n;
    if (adj + n < 0 || count < 0) throw new Error('toomany');
    tx.set(doc(db, base, 'adjust', id), { member, points: n, by, reason, ...(key ? { key } : {}), at: serverTimestamp() });
    tx.update(mref, { count, adj: adj + n, lastAdj: id });
    if (rankIndex(count) > rankIndex(before)) tx.set(doc(db, base, 'events', id), { type: 'rankup', member, name: m.name, count, rank: rankIndex(count), at: serverTimestamp() });
    return { before, count, adj: adj + n };
  }), 15000);
}

export const CSS = `.pt{border:3px solid var(--navy);background:#fff;padding:14px;margin-top:8px;display:grid;gap:12px}
.pt label{display:block;font-weight:700;font-size:15px;letter-spacing:0;text-transform:none;margin:0}
.pt input,.pt select{display:block;font:inherit;font-size:17px;width:100%;min-height:48px;margin-top:4px;padding:0 12px;border:2px solid var(--navy);border-radius:0;background:#fff;color:var(--navy)}
.pt .g{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}
.pt .step{display:grid;grid-template-columns:48px minmax(50px,1fr) 48px;margin-top:4px}
.pt .step input{margin:0;text-align:center;font-weight:900;font-size:22px;border-left:0;border-right:0;padding:0}
.pt .step button{padding:0;min-height:48px;font-size:24px}
.pt .b{display:flex;flex-wrap:wrap;gap:8px}
.pt p{margin:0}`;

// Opens the form inside el. opt: { S, id, name, adj, key() -> passcode or null, by (fixed name), say(text, kind), done(result), cancel() }
export function form(el, opt) {
  const cfg = STUDIOS[opt.S], no = closed(cfg); let id = newId();
  if (no) { el.innerHTML = '<div class="pt"><p>' + esc(no) + '</p><div class="b"><button type="button" class="alt" data-pt="x">Close</button></div></div>'; el.querySelector('[data-pt=x]').onclick = opt.cancel; return; }
  el.innerHTML = '<div class="pt"><p><b>Change points for ' + esc(opt.name) + '</b></p><div class="g"><label>Points<span class="step"><button type="button" data-pt="-" aria-label="Fewer points">−</button><input type="number" data-pt="n" inputmode="numeric" min="1" max="' + MAX + '" value="1"><button type="button" data-pt="+" aria-label="More points">+</button></span></label>' +
    '<label>Reason<select data-pt="r"><option value="">Choose a reason</option>' + REASONS.map(r => '<option>' + esc(r) + '</option>').join('') + '</select></label>' +
    (opt.by ? '' : '<label>Your name<input data-pt="by" maxlength="30" autocomplete="name" value="' + esc(store.get('ctr:by')) + '"></label>') + '</div>' +
    '<div class="b"><button type="button" data-pt="add"></button>' + (opt.adj > 0 ? '<button type="button" class="alt" data-pt="back"></button>' : '') + '<button type="button" class="alt" data-pt="x">Cancel</button></div>' +
    (opt.adj > 0 ? '<p class="hint">' + pts(opt.adj) + ' added by hand so far. You can take back up to that many. Scanned classes can\'t be removed.</p>' : '') + '</div>';
  const q = k => el.querySelector('[data-pt="' + k + '"]'), n = () => Math.round(+q('n').value);
  const label = () => { const k = n(), ok = k >= 1 && k <= MAX; q('add').textContent = ok ? 'Add ' + pts(k) : 'Add points'; if (q('back')) { q('back').textContent = ok ? 'Take back ' + k : 'Take back'; q('back').disabled = !(ok && k <= opt.adj); } };
  const step = d => { q('n').value = Math.min(MAX, Math.max(1, (n() || 1) + d)); label(); };
  q('-').onclick = () => step(-1); q('+').onclick = () => step(1); q('n').oninput = label; q('x').onclick = opt.cancel; label();
  const go = async sign => {
    const k = n(), key = opt.key ? opt.key() : null, by = opt.by || q('by').value.replace(/\s+/g, ' ').trim(), reason = q('r').value;
    if (opt.key && !key) return;   // the page has already asked for the passcode
    if (!(k >= 1 && k <= MAX)) { q('n').focus(); return opt.say('Enter a number from 1 to ' + MAX + '.', 'err'); }
    if (!reason) { q('r').focus(); return opt.say('Choose a reason.', 'err'); }
    if (!by) { q('by').focus(); return opt.say('Enter your name, so Heath can see who made the change.', 'err'); }
    if (!opt.by) store.set('ctr:by', by);
    const all = [...el.querySelectorAll('button,input,select')]; all.forEach(b => { b.disabled = true; }); opt.say('Saving…');
    try {
      const r = await changePoints(opt.S, opt.id, sign * k, { by, reason, key }, id), rk = RANKS[rankIndex(r.count)];
      id = newId();
      opt.say((sign > 0 ? 'Added ' + pts(k) + ' for ' : 'Took back ' + pts(k) + ' from ') + opt.name.replace(/\.$/, '') + '. They now have ' + r.count + (r.count === 1 ? ' class' : ' classes') + ' (' + rk.n + ').' + (rankIndex(r.count) > rankIndex(r.before) && rk.p ? ' They unlocked: ' + rk.p + '.' : ''), 'ok');
      opt.done({ ...r, points: sign * k, by, reason });
    } catch (e) {
      all.forEach(b => { b.disabled = false; }); label();
      const t = (e.code || '') + ' ' + e.message;
      opt.say(/permission/i.test(t) ? (opt.key ? 'That passcode isn\'t right for ' + cfg.name + '. Nothing was changed.' : 'This account can\'t change points.') : e.message === 'gone' ? opt.name + ' is no longer in the challenge.' : e.message === 'toomany' ? 'Only points added by hand can be taken back.' : 'No answer yet. Check your connection and tap the same button again. It won\'t count twice.', 'err');
    }
  };
  q('add').onclick = () => go(1); if (q('back')) q('back').onclick = () => go(-1);
}
