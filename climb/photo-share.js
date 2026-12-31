// Climb the Ranks: optional member photo + shareable rank card.
// Loaded only where a studio has photos: true in core.js.
// photoAuth/{member} proves the change is allowed: the member's own mobile number, or the studio passcode (admin.html).
// Nobody can read it. All three docs are written together with the same nonce; removing a photo writes empty strings.
// photos/{member} = { th }     small square for the board
// photosFull/{member} = { img } 4:5 picture for the rank-up takeover and the share card
import { db, RANKS, NAVY, rankIndex, stripe, esc } from './core.js';
import { doc, getDoc, writeBatch, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

export const PHOTO_TEXT = 'By adding a photo, you agree it can appear with your board name on the studio TV, the web page that shows the board, and the studio\'s social media. Anyone with the link to that page can see it.';
const W = 720, H = 900, TH = 96;

export async function getPhoto(base, id) {
  try { const d = await getDoc(doc(db, base, 'photosFull', id)); return d.exists() ? d.data().img : null; } catch (e) { return null; }
}
const nonce = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
// proof = { phone } from the member or { key } from a leader
async function write(base, id, th, img, proof) {
  const b = writeBatch(db), n = nonce(), at = serverTimestamp();
  b.set(doc(db, base, 'photoAuth', id), { ...proof, nonce: n, at });
  b.set(doc(db, base, 'photos', id), { th, nonce: n, at });
  b.set(doc(db, base, 'photosFull', id), { img, nonce: n, at });
  await b.commit();
}
export async function savePhoto(base, id, full, proof) {
  const t = document.createElement('canvas'); t.width = t.height = TH;
  t.getContext('2d').drawImage(full, W * .15, H * .06, W * .7, W * .7, 0, 0, TH, TH);
  await write(base, id, t.toDataURL('image/jpeg', .8), full.toDataURL('image/jpeg', .82), proof);
}
export const removePhoto = (base, id, proof) => limit(write(base, id, '', '', proof), 15000);
// Firestore writes wait forever offline, so give up after ms and let the member retry.
const limit = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
export const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

// Positioning screen: drag to move, slider to zoom. Calls done(canvas) or cancel().
export async function cropper(el, file, done, cancel) {
  const url = URL.createObjectURL(file);
  let im; try { im = await loadImg(url); } catch (e) { URL.revokeObjectURL(url); throw e; }
  URL.revokeObjectURL(url);
  el.innerHTML = '<div class="big" style="font-size:44px">Line it up</div><p>Drag to move. Keep your face near the top middle.</p>' +
    '<canvas id="cv" width="' + W + '" height="' + H + '" style="width:min(100%,240px);align-self:center;touch-action:none;cursor:grab;background:#000" aria-label="Your photo"></canvas>' +
    '<label for="zm">Zoom<input id="zm" type="range" min="1" max="4" step="0.01" value="1" style="padding:0;height:36px;background:none;accent-color:#f2c230"></label><div class="err" id="perr" role="alert"></div>' +
    '<p style="font-size:15px">' + esc(PHOTO_TEXT) + '</p><button class="btn" type="button" id="use"><span>Use this photo</span><span aria-hidden="true">→</span></button><button class="btn alt" type="button" id="cx"><span>Cancel</span></button>';
  window.scrollTo(0, 0);
  const cv = el.querySelector('#cv'), g = cv.getContext('2d'), fit = Math.max(W / im.naturalWidth, H / im.naturalHeight);
  let z = 1, x = (W - im.naturalWidth * fit) / 2, y = 0;
  const draw = () => {
    const w = im.naturalWidth * fit * z, h = im.naturalHeight * fit * z;
    x = Math.min(0, Math.max(W - w, x)); y = Math.min(0, Math.max(H - h, y));
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.drawImage(im, x, y, w, h);
  };
  draw();
  let p = null;
  cv.onpointerdown = e => { p = [e.clientX, e.clientY]; try { cv.setPointerCapture(e.pointerId); } catch (_) {} };
  cv.onpointermove = e => { if (!p) return; const k = W / cv.clientWidth; x += (e.clientX - p[0]) * k; y += (e.clientY - p[1]) * k; p = [e.clientX, e.clientY]; draw(); };
  cv.onpointerup = cv.onpointercancel = () => { p = null; };
  el.querySelector('#zm').oninput = e => { const n = +e.target.value; x = W / 2 - (W / 2 - x) * n / z; y = H / 3 - (H / 3 - y) * n / z; z = n; draw(); };
  el.querySelector('#cx').onclick = cancel;
  el.querySelector('#use').onclick = async e => {
    const b = e.currentTarget; b.disabled = true;
    try { await limit(done(cv), 15000); } catch (x) { el.querySelector('#perr').textContent = x.code === 'permission-denied' ? 'This photo can\'t be added. Check with your coach.' : 'That photo did not save. Try again.'; b.disabled = false; }
  };
}

// 1080x1920 Story card. Text stays out of the top 250 px and bottom 340 px that Instagram covers.
export async function drawCard({ name, count, studio, handle, photo }) {
  await Promise.all(['900 100px', '700 40px', '400 40px'].map(f => document.fonts.load(f + ' "Gotham Narrow"', 'A'))).catch(() => {});
  const i = rankIndex(count), r = RANKS[i], F = '"Gotham Narrow","Arial Narrow",Arial,sans-serif';
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const g = c.getContext('2d');
  const fitText = (t, max, size, w = 900) => { do { g.font = w + ' ' + size + 'px ' + F; if (g.measureText(t).width <= max) break; size -= 2; } while (size > 20); return size; };
  const spaced = (t, x, y) => { try { g.letterSpacing = '8px'; } catch (e) {} g.fillText(t, x, y); try { g.letterSpacing = '0px'; } catch (e) {} };
  g.fillStyle = r.c; g.fillRect(0, 0, 1080, 1920); g.textBaseline = 'alphabetic';
  const im = photo ? await loadImg(photo).catch(() => null) : null;
  const logo = await loadImg('/ig-shared/f45-logo-white.png').catch(() => null);
  const X = 80, M = 920, top = 1090;
  if (im) {
    const s = Math.max(1080 / im.width, top / im.height), w = im.width * s, h = im.height * s;
    g.save(); g.beginPath(); g.rect(0, 0, 1080, top); g.clip(); g.drawImage(im, (1080 - w) / 2, Math.min(0, (top - h) * .3), w, h);
    const sh = g.createLinearGradient(0, 0, 0, 420); sh.addColorStop(0, 'rgba(33,21,81,.7)'); sh.addColorStop(1, 'rgba(33,21,81,0)'); g.fillStyle = sh; g.fillRect(0, 0, 1080, 420); g.restore();
  } else {
    g.fillStyle = NAVY; g.fillRect(0, 0, 1080, top);
    g.fillStyle = r.id === 'changer' ? '#fff' : r.c; const big = fitText(String(count), M, 620); g.textAlign = 'center'; g.fillText(String(count), 540, 870);
    g.font = '700 56px ' + F; g.fillStyle = '#fff'; g.textAlign = 'center'; spaced(count === 1 ? 'CLASS' : 'CLASSES', 540, 980); g.textAlign = 'left';
  }
  RANKS.forEach((q, k) => { g.fillStyle = q.c; g.fillRect(k * 1080 / 7, 0, 1080 / 7 + 1, 24); });
  if (logo && im) { g.fillStyle = NAVY; g.fillRect(X - 24, 240, 248, 44 + 200 * logo.height / logo.width); }
  if (logo) g.drawImage(logo, X, 262, 200, 200 * logo.height / logo.width);
  g.fillStyle = r.k; g.font = '700 40px ' + F;
  const N = String(name).toUpperCase();
  let y = top + 78; g.font = '700 ' + fitText(N + ' JUST HIT', M - 8 * (N.length + 9), 48, 700) + 'px ' + F; spaced(N + ' JUST HIT', X, y);
  const big = fitText(r.n.toUpperCase(), M, 230); y += 34 + big * .74; g.fillText(r.n.toUpperCase(), X - 4, y);
  y += 72; g.font = '700 46px ' + F; g.fillText((count + (count === 1 ? ' class' : ' classes') + ' · Rank ' + (i + 1) + ' of 7').toUpperCase(), X, y);
  y += 34; for (let k = 0; k < 7; k++) { g.globalAlpha = k <= i ? 1 : .25; g.fillRect(X + k * 132, y, 120, 16); } g.globalAlpha = 1;
  y += 72; const foot = 'Climb the Ranks · F45 ' + studio; g.font = '700 ' + fitText(foot, M, 40, 700) + 'px ' + F; g.fillText(foot, X, y);
  if (handle) { g.font = '400 36px ' + F; g.fillText('@' + handle, X, y + 50); }
  return c;
}
const toBlob = c => new Promise(ok => c.toBlob(ok, 'image/jpeg', .92));

// Share screen. The picture is ready before the tap, because phones only open the share menu straight from a tap.
export async function shareScreen(el, info, back) {
  el.innerHTML = '<p>Making your card…</p>';
  const c = await drawCard(info), blob = await toBlob(c);
  const file = new File([blob], 'climb-the-ranks.jpg', { type: 'image/jpeg' }), url = URL.createObjectURL(blob);
  let can = false; try { can = !!(navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) {}
  el.innerHTML = '<div class="big" style="font-size:44px">Show it off</div><img src="' + url + '" alt="Your rank card" style="width:min(74%,46dvh * 9 / 16);min-width:200px;align-self:center;display:block">' +
    (can ? '<button class="btn" type="button" id="sh"><span class="igl"><i class="ig" aria-hidden="true"></i>Share my rank</span><span aria-hidden="true">→</span></button>' : '') +
    '<a class="btn' + (can ? ' alt' : '') + '" download="climb-the-ranks.jpg" href="' + url + '"><span>Save the image</span><span aria-hidden="true">↓</span></a>' +
    '<p style="font-size:16px">' + (info.handle ? 'Tag <b>@' + esc(info.handle) + '</b> so we can reshare it. <button type="button" id="cpy" style="font:inherit;font-weight:700;min-height:44px;padding:0 14px;margin-left:4px;color:inherit;background:none;border:2px solid rgba(255,255,255,.6)">Copy tag</button>' : 'Tag your studio so we can reshare it.') + '</p><div class="err" id="serr" role="alert"></div><div class="small"><a href="#" id="bk">Back</a></div>';
  window.scrollTo(0, 0);
  const sh = el.querySelector('#sh');
  if (sh) sh.onclick = async () => { try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') el.querySelector('#serr').textContent = 'Sharing didn\'t open. Save the image and post it from your photos.'; } };
  const cp = el.querySelector('#cpy');
  if (cp) cp.onclick = async () => { try { await navigator.clipboard.writeText('@' + info.handle); cp.textContent = 'Copied'; } catch (e) { cp.textContent = 'Hold the tag to copy'; } };
  el.querySelector('#bk').onclick = e => { e.preventDefault(); URL.revokeObjectURL(url); back(); };
}
