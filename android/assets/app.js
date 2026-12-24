// The screens. Data is one JSON file, saved by the Android side (or localStorage in a browser).
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = window.Native || { load: () => localStorage.getItem('potty') || '', save: s => { localStorage.setItem('potty', s); return true; }, setAside() {}, takeImport: () => '', sync() {}, takeSync: () => '', pickImport() {}, exportFile() {}, share() {} };
let data = { v: 1, name: '', goal: 30, setup: false, entries: [] }, tab = 'log', editing = null, preview = [], shownDays = 14, damaged = false;
try { const raw = store.load(); if (raw) { const d = JSON.parse(raw); if (!Array.isArray(d.entries)) throw 0; data = { ...data, ...d }; } } catch { store.setAside(); damaged = true; }

const today = () => isoDay(new Date()), sorted = () => [...data.entries].sort(order);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const niceDay = d => d === today() ? 'Today' : d === addDays(today(), -1) ? 'Yesterday' : toDate(d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
const span = m => m < 1 ? 'just now' : m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : plural(Math.floor(m / 1440), 'day');
const title = e => e.w === 'Inside' ? `${e.r === 'Both' ? 'Pee and poop' : e.r} accident` : e.r === 'Nothing' ? 'Went out, nothing' : `${e.r === 'Both' ? 'Pee and poop' : e.r} outside`;

let toastTimer;
function toast(msg, ...actions) {
  const t = $('toast'); t.replaceChildren(Object.assign(document.createElement('span'), { textContent: msg }));
  actions.forEach(([label, fn]) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { t.hidden = true; fn(); }; t.append(b); });
  t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => t.hidden = true, 7000);
}
// Makes a change, and takes it back if the phone couldn't save it.
function change(fn, fromSheet) {
  const before = JSON.stringify(data); fn();
  if (data.share && !fromSheet) data.pending = queueChanges(JSON.parse(before).entries, data.entries, data.pending || {});
  let ok = false; try { ok = store.save(JSON.stringify(data)) !== false; } catch {}
  if (!ok) { data = JSON.parse(before); toast("That didn't save. Check your phone's free space and try again."); }
  if (fromSheet) refresh(); else { render(); syncSoon(1500); }
  return ok;
}
function add(rows, msg) {
  rows = rows.map(r => ({ ...r, id: newId() }));
  if (!change(() => data.entries.push(...rows))) return;
  const ids = new Set(rows.map(r => r.id)), undo = ['Undo', () => change(() => data.entries = data.entries.filter(e => !ids.has(e.id)))];
  if (rows.some(r => vetWorry(r.n))) toast('Logged. That can need a vet, so please call yours.', undo);
  else toast(msg || `Logged: ${title(rows[0])}${rows[0].t ? ', ' + clock(rows[0].t) : ''}`, ...(rows.length === 1 ? [['Edit', () => openEdit(data.entries.find(e => e.id === rows[0].id))]] : []), undo);
}

const rowHTML = (e, attr) => `<button class="row" ${attr}><time>${clock(e.t) || 'No time'}</time><span><b class="${e.w === 'Inside' ? 'in' : e.r === 'Nothing' ? 'no' : ''}">${esc(e.w && e.r ? title(e) : [e.r || 'What happened?', e.w || 'Where?'].join(' '))}</b>${[e.room, e.trig, e.n].filter(Boolean).length ? `<small>${esc([e.room, e.trig, e.n].filter(Boolean).join(' · '))}</small>` : ''}</span></button>`;
const PUP = `<svg viewBox="0 0 142 128" aria-hidden="true"><path d="M30 128c0-26 16-38 41-38s41 12 41 38z" fill="#161a12"/><path d="M55 128c0-20 5-32 16-32s16 12 16 32z" fill="#fff"/><path d="M33 34C16 20 6 34 10 56c3 17 14 24 24 16zM109 34c17-14 27 0 23 22-3 17-14 24-24 16z" fill="#161a12"/><path d="M71 14c-28 0-42 18-42 43 0 26 18 44 42 44s42-18 42-44c0-25-14-43-42-43z" fill="#161a12"/><path d="M71 14c-6 12-7 24-10 33-10 5-17 14-17 26 0 17 12 28 27 28s27-11 27-28c0-12-7-21-17-26-3-9-4-21-10-33z" fill="#fff"/><circle cx="49" cy="50" r="5.500" fill="#fff"/><circle cx="93" cy="50" r="5.500" fill="#fff"/><circle cx="50" cy="50" r="3.500" fill="#161a12"/><circle cx="92" cy="50" r="3.500" fill="#161a12"/><path d="M61 63q10-6 20 0-2 10-10 10t-10-10z" fill="#161a12"/><circle cx="71" cy="90" r="15" fill="#5fae00" stroke="#161a12" stroke-width="3"/><path d="M59 84q12 7 24 0" fill="none" stroke="#fff" stroke-width="2.500"/></svg>`;

const views = {
  log() {
    const p = progress(data.entries, data.goal, today()), list = sorted(), now = new Date();
    const went = list.filter(e => e.r !== 'Nothing' && e.t && toDate(e.d, e.t) <= now).pop(), mine = list.filter(e => e.d === today()).reverse();
    const ago = went && Math.floor((now - toDate(went.d, went.t)) / 6e4);
    return `<header class="hero"><div><div class="top"><h1>${esc(data.name || 'My puppy')}</h1><button data-act="settings">Settings</button></div>
<div class="big">${p.free}</div><p>${p.free === 1 ? 'day' : 'days'} accident-free, goal ${data.goal}</p><p class="last">${went ? `Last potty: ${ago < 1 ? 'just now' : span(ago) + ' ago'}` : 'Log the first potty break below'}</p>${PUP}</div></header>${data.share ? `<main><p class="hint" id="shareLine">${esc(shareStatus())}</p></main>` : ''}
<main><h2>Went outside just now</h2><div class="trips"><button data-quick="Pee">Pee</button><button data-quick="Poop">Poop</button><button data-quick="Both">Pee and poop</button><button class="none" data-quick="Nothing">Nothing</button></div>
<button class="acc" data-act="accident">Accident inside</button>
<h2><label for="say" style="all:unset">Or say what happened</label></h2><form class="say" id="sayForm"><input id="say" autocomplete="off" enterkeyhint="done" placeholder="peed outside 7:15 am"><button class="go">Add</button></form><p class="hint">Tap your keyboard's microphone to speak it.</p>
<h2>Today</h2>${mine.map(e => rowHTML(e, `data-id="${esc(e.id)}"`)).join('') || '<p class="hint">Nothing logged yet today.</p>'}</main>`;
  },
  history() {
    const days = new Map(); sorted().reverse().forEach(e => days.set(e.d, [...(days.get(e.d) || []), e]));
    return `<main><h2 style="font-size:28px">History</h2>${days.size ? '<p class="hint">Tap an entry to change or delete it.</p>' : '<p class="hint">Your entries will show up here, day by day.</p>'}${[...days].slice(0, shownDays).map(([d, es]) => {
      const bad = es.filter(e => e.w === 'Inside').length; return `<div class="day"><span>${niceDay(d)}</span><span>${plural(es.length - bad, 'trip')}, ${plural(bad, 'accident')}</span></div>${es.map(e => rowHTML(e, `data-id="${esc(e.id)}"`)).join('')}`; }).join('')}
${days.size > shownDays ? '<button class="plain" style="width:100%;margin-top:18px" data-act="more">Show older days</button>' : ''}<button class="plain" style="width:100%;margin-top:18px" data-act="new">Add an earlier entry</button></main>`;
  },
  progress() {
    const p = progress(data.entries, data.goal, today());
    if (!data.entries.length) return '<main><h2 style="font-size:28px">Progress</h2><p class="hint">Log a few potty breaks and your progress will show up here.</p></main>';
    const days = Array.from({ length: 14 }, (_, i) => { const d = addDays(today(), i - 13), es = data.entries.filter(e => e.d === d); return { d, ok: es.filter(e => e.w === 'Outside' && e.r !== 'Nothing').length, bad: es.filter(e => e.w === 'Inside').length }; });
    const top = Math.max(1, ...days.map(d => d.ok + d.bad)), busiest = [...p.byTime].sort((a, b) => b[1] - a[1])[0];
    const bars = items => items.map(([n, v]) => `<div class="hb"><span>${esc(n)}</span><div class="bar"><i style="width:${100 * v / Math.max(1, ...items.map(x => x[1]))}%"></i></div><b>${v}</b></div>`).join('');
    const notes = [];
    if (p.timed >= 5 && busiest[1] * 2 >= p.timed) notes.push(`${busiest[1]} of ${p.timed} accidents with a time were in one part of the day: ${busiest[0][0].toLowerCase() + busiest[0].slice(1)}. Try an extra trip outside then.`);
    if (p.gap !== null) notes.push(`Accidents usually came about ${span(Math.round(p.gap))} after the last trip outside (middle of ${p.gapCount} accidents).`);
    return `<main><h2 style="font-size:28px">${p.left ? `${plural(p.left, 'day')} to go` : 'Goal reached'}</h2><div class="bar" style="height:20px"><i style="width:${Math.min(100, 100 * p.free / data.goal)}%"></i></div>
<p>${p.free} of ${data.goal} accident-free days. ${p.left ? `With no accidents, you get there ${toDate(p.goalDate).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}.` : 'The goal is a target you picked, not proof that training is finished.'}</p>
<h2>Accidents</h2><div class="nums"><div><b>${p.week}</b><span>last 7 days</span></div><div><b>${p.before}</b><span>7 days before that</span></div><div><b>${p.accidents}</b><span>since ${toDate(p.first).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span></div><div><b>${p.rate === null ? 'None yet' : Math.round(100 * p.rate) + '%'}</b><span>${p.rate === null ? 'trips outside' : `successful trips (${p.good} of ${p.trips})`}</span></div></div>
<h2>Last 14 days</h2><div class="chart" role="img" aria-label="Potty breaks outside and accidents for each of the last 14 days">${days.map(d => `<div>${d.bad ? `<i class="x" style="height:${82 * d.bad / top}%"></i>` : ''}${d.ok ? `<i style="height:${82 * d.ok / top}%"></i>` : ''}<span>${toDate(d.d).getDate()}</span></div>`).join('')}</div><p class="key"><i></i>Outside<i class="x"></i>Accidents</p>
${p.accidents ? `<h2>When accidents happen</h2>${bars(p.byTime)}${notes.map(n => `<p class="note">${esc(n)}</p>`).join('') || '<p class="hint">Too few accidents with a time to see a pattern.</p>'}` : ''}
${p.rooms.length ? `<h2>Where they happen</h2>${bars(p.rooms)}` : ''}${p.triggers.length ? `<h2>What set them off</h2>${bars(p.triggers)}` : ''}
<p class="hint" style="margin:26px 0">This tracks habits and isn't veterinary advice. Call your vet about blood, straining, diarrhea, going far more often than usual, or a sudden run of accidents.</p></main>`;
  },
};
function render() {
  const typed = $('say')?.value, focused = document.activeElement?.id === 'say';
  $('view').innerHTML = views[tab]();
  if (typed && $('say')) $('say').value = typed; if (focused) $('say')?.focus();
  document.querySelectorAll('#nav button').forEach(b => b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
}

/* ---- One log for everyone: the Google Sheet's script keeps it, each phone keeps a copy ---- */
let asking = null, joining = null, syncTimer, shareError = '';
const waiting = () => Object.keys(data.pending || {}).length;
function shareStatus() {
  const n = waiting(), queue = n ? ` ${plural(n, 'change')} waiting to send.` : '';
  if (shareError) return shareError + queue;
  if (n) return `Shared log:${queue}`;
  return data.syncedAt ? `Shared log: updated ${span(Math.max(0, Math.floor((Date.now() - data.syncedAt) / 6e4))).replace(/(min|h|days?)$/, '$1 ago')}` : 'Shared log: updating';
}
function showSharing() {
  $('shareOff').hidden = !!data.share; $('shareOn').hidden = !data.share; $('sstat').textContent = shareStatus(); $('saccept').hidden = !(asking === null && paused);
  $('sjoin').textContent = joining ? 'Connecting' : 'Connect'; $('sjoin').disabled = !!joining;
  $('where').textContent = data.share ? 'Your log is on this phone and in your Google Sheet.' : 'Your log stays on this phone.';
  if ($('shareLine')) $('shareLine').textContent = shareStatus();
}
let paused = false, accept = false;
const syncSoon = ms => { if (!data.share) return; clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, ms); };
function syncNow() {
  const to = joining || data.share;
  if (!to || (asking && Date.now() - asking.at < 9e4)) return;
  asking = { number: newId(), at: Date.now(), sent: joining ? {} : JSON.parse(JSON.stringify(data.pending || {})), join: joining };
  store.sync(asking.number, to.url, JSON.stringify({ code: to.code, changes: asking.sent }));
}
window.onSync = () => {
  const raw = store.takeSync(); if (!raw) return;
  const got = JSON.parse(raw); if (!asking || got.number !== asking.number) return;
  const { sent, join } = asking; asking = null; joining = null;
  let reply = {}, problem = got.error;
  if (!problem) try { reply = JSON.parse(got.text); problem = reply.error || (Array.isArray(reply.rows) ? '' : 'script'); } catch { problem = 'script'; }
  const words = { offline: "Can't reach the shared log.", access: 'The link needs access set to "Anyone". Check the script\'s Deploy settings.', code: "That code doesn't match the one in the script.", script: `The Google Sheet's script had a problem${reply.detail ? ': ' + reply.detail : '. Check that the link ends in /exec.'}` };
  if (problem) { const m = words[problem] || words.script; if (join) $('serr').textContent = m; else shareError = m; return showSharing(); }
  shareError = '';
  if (join) {
    const mine = mergeRows(reply.rows, data.entries);
    if (change(() => { data.share = join; data.setup = true; if ($('settings').open) data.name = $('sname').value.trim(); data.entries = [...reply.rows, ...mine]; data.pending = Object.fromEntries(mine.map(e => [e.id, e])); data.syncedAt = Date.now(); }, true)) {
      closeAndSay(`Connected. ${plural(data.entries.length, 'entry').replace('entrys', 'entries')} in the shared log.`); render(); if (mine.length) syncNow();
    }
    return;
  }
  if (!data.share) return;
  const out = takeRows(data.entries, reply.rows, data.pending || {}, sent, accept); accept = false; paused = out.paused;
  if (paused) { shareError = `The Sheet's Log tab has lost ${out.lost} entries that are on this phone, so nothing was changed here. To get them back, use File > Version history in the Sheet.`; return showSharing(); }
  change(() => { data.entries = out.entries; data.pending = out.pending; data.syncedAt = Date.now(); }, true); showSharing();
  if (waiting()) syncSoon(1500);
};
$('slink').oninput = () => { const v = readInvite($('slink').value); if (v.code) { $('slink').value = v.url; $('scode').value = v.code; } };
$('sjoin').onclick = () => {
  const v = readInvite($('slink').value), code = $('scode').value.trim();
  $('serr').textContent = !v.url ? 'Paste the link that starts with https://script.google.com and ends with /exec.' : !code ? 'Enter the private code.' : ''; if ($('serr').textContent) return;
  asking = null; joining = { url: v.url, code }; syncNow(); showSharing();
};
$('snow').onclick = () => { syncNow(); $('sstat').textContent = 'Updating'; };
$('saccept').onclick = () => { accept = true; syncNow(); };
$('sinvite').onclick = () => store.share(`${data.share.url}#${data.share.code}`);
$('sleave').onclick = () => { const n = waiting(); change(() => { delete data.share; delete data.pending; delete data.syncedAt; }); asking = null; paused = false; shareError = ''; showSharing(); toast(n ? `Sharing is off. ${plural(n, 'change')} hadn't been sent.` : 'Sharing is off. This phone keeps its copy.'); };

/* ---- Adding and editing one entry ---- */
const radios = (box, name, items) => $(box).innerHTML = items.map(x => `<label><input type="radio" name="${name}" value="${x}"><span>${x}</span></label>`).join('');
radios('fw', 'w', ['Outside', 'Inside']); radios('fr', 'r', RESULTS);
const picked = n => document.querySelector(`#ef input[name=${n}]:checked`)?.value || '';
const pick = (n, v) => document.querySelectorAll(`#ef input[name=${n}]`).forEach(i => i.checked = i.value === v);
const options = (id, list, v) => $(id).innerHTML = ['', ...list, ...(v && !list.includes(v) ? [v] : [])].map(x => `<option value="${esc(x)}"${x === (v || '') ? ' selected' : ''}>${esc(x) || 'Not noted'}</option>`).join('');
function whereChanged() {
  const inside = picked('w') === 'Inside'; $('roomBox').hidden = !inside; $('roomBox').style.display = inside ? '' : 'none';
  const nothing = document.querySelector('#ef input[value=Nothing]'); nothing.parentNode.style.display = inside ? 'none' : ''; if (inside && nothing.checked) nothing.checked = false;
}
function openEdit(e, done) {
  if (!e) return;
  editing = { e, done }; $('et').textContent = e.id ? 'Edit entry' : done ? 'Fix this entry' : e.w === 'Inside' ? 'Log an accident' : 'Add an entry';
  pick('w', e.w); pick('r', e.r); $('fd').value = e.d; $('fd').max = today(); $('ft').value = e.t; options('froom', ROOMS, e.room); options('ftrig', TRIGGERS, e.trig); $('fn').value = e.n;
  $('edel').hidden = !e.id && !done; $('eerr').textContent = ''; whereChanged(); $('edit').showModal();
}
$('fw').onchange = whereChanged;
$('ef').onsubmit = ev => {
  ev.preventDefault();
  const w = picked('w'), n = { d: $('fd').value, t: $('ft').value, r: picked('r'), w, room: w === 'Inside' ? $('froom').value : '', trig: $('ftrig').value, n: $('fn').value.trim() };
  const err = !n.w ? 'Choose outside or inside.' : !n.r ? 'Choose what happened.' : !n.d ? 'Choose a date.' : toDate(n.d, n.t) > Date.now() + 6e4 ? "That time hasn't happened yet." : '';
  $('eerr').textContent = err; if (err) return;
  const { e, done } = editing; $('edit').close();
  if (done) done(n); else if (!e.id) add([n]);
  else if (change(() => { const x = data.entries.find(x => x.id === e.id); if (x) Object.assign(x, n); else data.entries.push({ ...n, id: e.id }); })) toast(vetWorry(n.n) ? 'Saved. That can need a vet, so please call yours.' : 'Entry updated');
};
$('edel').onclick = () => {
  const { e, done } = editing; $('edit').close(); if (done) return done(null);
  if (change(() => data.entries = data.entries.filter(x => x.id !== e.id))) toast('Entry deleted', ['Undo', () => change(() => data.entries.push(e))]);
};

/* ---- Typed messages: always shown before they're logged ---- */
function showPreview() {
  if (!preview.length) return $('preview').close();
  $('plist').innerHTML = preview.map((e, i) => `<div class="day"><span>${niceDay(e.d)}</span></div>${rowHTML(e, `data-p="${i}"`)}`).join('');
  $('psave').textContent = preview.some(e => !e.r || !e.w) ? 'Finish the details' : 'Log it'; if (!$('preview').open) $('preview').showModal();
}
const fixPreview = i => openEdit(preview[i], n => { n ? preview[i] = n : preview.splice(i, 1); showPreview(); });
$('psave').onclick = () => {
  const i = preview.findIndex(e => !e.r || !e.w || toDate(e.d, e.t) > Date.now() + 6e4); if (i >= 0) return fixPreview(i);
  $('preview').close(); if ($('say')) $('say').value = ''; add(preview, preview.length > 1 ? `Logged ${preview.length} entries` : '');
};
document.addEventListener('submit', ev => {
  if (ev.target.id !== 'sayForm') return; ev.preventDefault();
  const text = $('say').value.trim(); if (!text) return $('say').focus();
  preview = readMessage(text).map(e => ({ ...e, n: vetWorry(text) ? text.slice(0, 300) : e.n })); $('say').blur(); showPreview();
});

/* ---- Settings, backups and bringing in history ---- */
function openSettings() { $('st').textContent = data.setup ? 'Settings' : 'Welcome! Who are we training?'; $('sname').value = data.name; $('sgoal').value = data.goal; showSharing(); $('settings').showModal(); }
$('sf').onsubmit = ev => { ev.preventDefault(); $('settings').close(); change(() => { data.name = $('sname').value.trim(); data.goal = Math.min(365, Math.max(1, Math.round(+$('sgoal').value) || 30)); data.setup = true; }); };
$('imp').onclick = () => store.pickImport();
$('exp').onclick = () => data.entries.length ? store.exportFile(`potty-log-${today()}.csv`, toCSV(data.entries)) : closeAndSay('There is nothing to back up yet.');
$('shr').onclick = () => { const p = progress(data.entries, data.goal, today()), who = data.name || 'My puppy'; store.share(`${who}: ${plural(p.free, 'accident-free day')}, goal ${data.goal}. Accidents in the last 7 days: ${p.week}. The 7 days before: ${p.before}.`); };
const closeAndSay = m => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); toast(m); };
// Called by the Android side once a file has been picked, saved or has failed.
window.onNative = () => {
  const raw = store.takeImport(); if (!raw) return;
  const got = JSON.parse(raw); if (got.message) return closeAndSay(got.message);
  const { rows, bad, wrong } = readLog(got.text), fresh = mergeRows(data.entries, rows);
  if (wrong) return closeAndSay("That file doesn't look like a potty log. It needs Date and Result columns.");
  const extra = (rows.length > fresh.length ? `, skipped ${rows.length - fresh.length} already here` : '') + (bad ? `, couldn't read ${bad}` : '');
  if (!fresh.length) return closeAndSay(`Nothing new to add${extra}.`);
  const ids = new Set(fresh.map(e => e.id));
  // Keep a name that's typed but not saved yet on the welcome screen.
  if (change(() => { data.entries.push(...fresh); if ($('settings').open) { data.name = $('sname').value.trim(); data.setup = true; } })) { closeAndSay(''); toast(`Added ${plural(fresh.length, 'row')}${extra}.`, ['Undo', () => change(() => data.entries = data.entries.filter(e => !ids.has(e.id)))]); }
};

document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.tab) { tab = d.tab; render(); scrollTo(0, 0); }
  else if (d.quick) { const now = new Date(); add([{ d: isoDay(now), t: hhmm(now), r: d.quick, w: 'Outside', room: '', trig: '', n: '' }]); }
  else if (d.act === 'accident' || d.act === 'new') { const now = new Date(); openEdit({ d: isoDay(now), t: d.act === 'new' ? '' : hhmm(now), r: '', w: d.act === 'new' ? '' : 'Inside', room: '', trig: '', n: '' }); }
  else if (d.act === 'settings') openSettings(); else if (d.act === 'more') { shownDays += 14; render(); }
  else if (d.id) openEdit(data.entries.find(e => e.id === d.id)); else if (d.p) fixPreview(+d.p);
  else if ('close' in d) b.closest('dialog').close();
});
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', ev => { if (ev.target === d) d.close(); }));
// The phone's Back button: close what's open, then go to Log, then leave the app.
window.goBack = () => { const open = [...document.querySelectorAll('dialog[open]')]; if (open.length) { ($('edit').open ? $('edit') : open[0]).close(); return true; } if (tab !== 'log') { tab = 'log'; render(); return true; } return false; };
const refresh = () => { if (!document.hidden && document.activeElement?.id !== 'say') render(); };
const wake = () => { if (document.hidden) return; refresh(); syncNow(); };
document.addEventListener('visibilitychange', wake); setInterval(wake, 60000);
render(); onNative(); syncNow(); if (damaged) toast("Your log couldn't be opened, so a copy was set aside. Bring in your last backup from Settings."); else if (!data.setup) openSettings();
