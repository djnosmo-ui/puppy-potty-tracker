// Everything that doesn't touch the screen: dates, reading messages, CSV and progress.
const RESULTS = ['Pee', 'Poop', 'Both', 'Nothing'];
const ROOMS = ['Living room', 'Kitchen', 'Bedroom', 'Hallway', 'Entryway', 'Bathroom', 'Crate', 'Other'];
const TRIGGERS = ['After waking', 'After eating or drinking', 'After play', 'Excited', 'Left alone', 'Missed signal', 'Asked to go out', 'Scheduled trip', 'Unknown'];
const HEADERS = ['Date', 'Time', 'Result', 'Where', 'Room', 'Trigger', 'Notes'];

const pad = n => String(n).padStart(2, '0');
const isoDay = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hhmm = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const toDate = (day, time) => { const [y, m, d] = day.split('-').map(Number), [h, n] = (time || '0:0').split(':').map(Number); return new Date(y, m - 1, d, h, n); };
const addDays = (day, n) => { const d = toDate(day); d.setDate(d.getDate() + n); return isoDay(d); };
const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
const clock = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`; };
const order = (a, b) => (a.d + (a.t || '00:00')).localeCompare(b.d + (b.t || '00:00'));
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* ---- Reading a typed message such as "peed outside 7:15 am" ---- */
const TIME = /\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s?m\b\.?|\b(\d{1,2}):(\d{2})\b|\bat\s+(\d{1,2})\b(?!:|\s*(?:min|hour|hr))|\b(noon|midnight)\b/i;
const AGO = /\b(\d+|an?|half an)\s*(minutes?|mins?|hours?|hrs?)\s+ago\b/i;
const ROOM_WORDS = [[/living ?room|couch|sofa/i, 'Living room'], [/kitchen/i, 'Kitchen'], [/bedroom|\bbed\b/i, 'Bedroom'], [/hall(way)?\b/i, 'Hallway'], [/entry(way)?|front door|foyer/i, 'Entryway'], [/bathroom/i, 'Bathroom'], [/\bcrate\b/i, 'Crate']];
const TRIGGER_WORDS = [[/wak(e|ing)|woke|\bnap/i, 'After waking'], [/after (eating|drinking|food|dinner|breakfast|lunch|a meal|water)/i, 'After eating or drinking'], [/after play|playing/i, 'After play'], [/excited|greeting/i, 'Excited'], [/left alone|home alone/i, 'Left alone'], [/missed (the |her |his |their )?(signal|cue|sign)/i, 'Missed signal'], [/asked( to go)?|rang the bell/i, 'Asked to go out'], [/scheduled/i, 'Scheduled trip']];

function readTime(text, day, now) {
  const m = text.match(TIME);
  if (!m) return null;
  if (m[7]) return /noon/i.test(m[7]) ? '12:00' : '00:00';
  let h = Number(m[1] || m[4] || m[6]); const min = Number(m[2] || m[5] || 0);
  if (h > 23 || min > 59) return null;
  if (m[3]) { if (h < 1 || h > 12) return null; h = h % 12 + (/p/i.test(m[3]) ? 12 : 0); }
  else if (h >= 1 && h <= 12) {
    const am = h % 12, pm = am + 12;
    if (/morning/i.test(text)) h = am;
    else if (/afternoon|evening|tonight|last night/i.test(text)) h = pm;
    // No AM or PM: today, take the most recent one that has already happened.
    else if (day === isoDay(now)) h = toDate(day, `${pm}:${min}`) <= now ? pm : am;
    else h = am >= 6 ? am : pm;
  }
  return `${pad(h)}:${pad(min)}`;
}

function readMessage(text, now = new Date()) {
  const today = isoDay(now), wholeDay = /yesterday|last night/i.test(text) ? addDays(today, -1) : today;
  const groups = [];
  for (const part of text.split(/[,;\n]+|\bthen\b/i).map(s => s.trim()).filter(Boolean)) {
    const last = groups[groups.length - 1], timed = s => TIME.test(s) || AGO.test(s);
    if (last && !(timed(part) && timed(last))) groups[groups.length - 1] += ', ' + part; else groups.push(part);
  }
  const rows = groups.map(g => {
    const pee = /\b(pee[ds]?|peeing|wee|urinat\w*|wet)\b/i.test(g), poop = /\b(poo|poop(ed|s|ing)?|pooed|number two)\b/i.test(g);
    const none = /\bnothing\b|no luck|didn'?t go/i.test(g), ago = g.match(AGO);
    const room = (ROOM_WORDS.find(([re]) => re.test(g)) || [])[1] || '';
    let d = wholeDay, t;
    if (ago) {
      const n = /half/i.test(ago[1]) ? .5 : Number(ago[1]) || 1, at = new Date(now - n * (/^h/i.test(ago[2]) ? 60 : 1) * 6e4);
      d = isoDay(at); t = hhmm(at);
    } else t = readTime(g, d, now) ?? (d === today && !/morning|earlier|afternoon|tonight/i.test(g) ? hhmm(now) : '');
    const inside = /accident|\binside\b|indoors/i.test(g), outside = /outside|went out|\bwalk\b|\byard\b|outdoors|garden/i.test(g);
    const r = pee && poop ? 'Both' : pee ? 'Pee' : poop ? 'Poop' : none ? 'Nothing' : /\bboth\b/i.test(g) ? 'Both' : '';
    const w = inside ? 'Inside' : outside || r === 'Nothing' ? 'Outside' : room ? 'Inside' : '';
    return { d, t, r, w, room: w === 'Inside' ? room : '', trig: (TRIGGER_WORDS.find(([re]) => re.test(g)) || [])[1] || '', n: '' };
  });
  // "Pee at 6, pee and poop at 8:30, both outside": the place covers every event.
  const places = new Set(rows.map(r => r.w).filter(Boolean));
  if (places.size === 1) rows.forEach(r => { r.w = r.w || [...places][0]; });
  return rows;
}

/* ---- Spreadsheet files ---- */
function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  const head = text.split('\n')[0], sep = head.includes('\t') ? '\t' : head.includes(';') && !head.includes(',') ? ';' : ',';
  const rows = [[]]; let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === sep) { rows[rows.length - 1].push(cell); cell = ''; }
    else if (c === '\n') { rows[rows.length - 1].push(cell); cell = ''; rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  rows[rows.length - 1].push(cell);
  return rows.filter(r => r.some(c => c.trim()));
}
function cleanDay(s) {
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/), y, mo, d;
  if (m) [, y, mo, d] = m; else if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})$/))) { [, mo, d, y] = m; if (y.length === 2) y = '20' + y; } else return '';
  const day = `${y}-${pad(mo)}-${pad(d)}`;
  return isoDay(toDate(day)) === day ? day : '';
}
function cleanTime(s) {
  const m = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AP])?\.?\s*M?\.?$/i);
  if (!m || +m[1] > 23 || +m[2] > 59) return '';
  return `${pad(m[3] ? m[1] % 12 + (/p/i.test(m[3]) ? 12 : 0) : +m[1])}:${m[2]}`;
}
// Reads the tracker's Log tab, or an accidents-only sheet (Date, Time, Type, Location, Likely Trigger, Notes).
function readLog(text) {
  const rows = parseCSV(text), names = (rows.shift() || []).map(h => h.trim().toLowerCase());
  const col = (...options) => names.findIndex(h => options.some(o => h === o || h.startsWith(o + ' ')));
  const c = { d: col('date'), t: col('time'), r: col('result', 'type'), w: col('where'), room: col('room', 'location'), trig: col('trigger', 'likely trigger'), n: col('notes') };
  if (c.d < 0 || c.r < 0) return { rows: [], bad: 0, wrong: true };
  let bad = 0; const good = [];
  for (const row of rows) {
    const get = k => (c[k] < 0 ? '' : row[c[k]] || '').trim();
    const d = cleanDay(get('d')), r = RESULTS.find(x => x.toLowerCase() === get('r').toLowerCase());
    const w = c.w < 0 ? 'Inside' : /^in/i.test(get('w')) ? 'Inside' : /^out/i.test(get('w')) ? 'Outside' : '';
    if (!d || !r || !w || (r === 'Nothing' && w === 'Inside')) { bad++; continue; }
    const t = cleanTime(get('t')), trig = get('trig');
    good.push({ d, t, r, w, room: w === 'Inside' ? ROOMS.find(x => x.toLowerCase() === get('room').toLowerCase()) || get('room') : '',
      trig: TRIGGERS.find(x => x.toLowerCase() === trig.toLowerCase()) || ({ 'after wakeup': 'After waking', 'after eating/drinking': 'After eating or drinking', 'excited/greeting': 'Excited', 'missed cue': 'Missed signal' })[trig.toLowerCase()] || trig,
      n: [!t && get('t') ? 'Time: ' + get('t') : '', get('n')].filter(Boolean).join('. ') });
  }
  return { rows: good, bad };
}
// Adds only what isn't there yet, so bringing in the same file twice changes nothing.
function mergeRows(have, incoming) {
  const key = e => [e.d, e.t, e.r, e.w].join('|'), left = new Map(), add = [];
  have.forEach(e => left.set(key(e), (left.get(key(e)) || 0) + 1));
  for (const e of incoming) { const n = left.get(key(e)) || 0; if (n) left.set(key(e), n - 1); else add.push({ ...e, id: newId() }); }
  return add;
}
const toCSV = list => [HEADERS, ...[...list].sort(order).map(e => [e.d, clock(e.t), e.r, e.w, e.room, e.trig, e.n])]
  .map(r => r.map(v => /[",\n\r]/.test(v || '') ? `"${v.replace(/"/g, '""')}"` : v || '').join(',')).join('\r\n') + '\r\n';

/* ---- Progress: the same measures as the spreadsheet's Progress tab ---- */
const PARTS = [['Morning (5 AM to noon)', 5, 12], ['Afternoon (noon to 5 PM)', 12, 17], ['Evening (5 PM to 10 PM)', 17, 22], ['Overnight (10 PM to 5 AM)', 22, 29]];
function progress(list, goal, today) {
  const acc = list.filter(e => e.w === 'Inside'), trips = list.filter(e => e.w === 'Outside'), good = trips.filter(e => e.r !== 'Nothing');
  const max = a => a.reduce((m, e) => e.d > m ? e.d : m, ''), first = list.reduce((m, e) => !m || e.d < m ? e.d : m, '');
  const last = max(acc), free = list.length ? daysBetween(last || first, today) : 0, left = Math.max(0, goal - free);
  const between = (from, to) => acc.filter(e => { const n = daysBetween(e.d, today); return n >= from && n < to; }).length;
  const count = (items, f) => { const m = new Map(); items.forEach(e => { const k = f(e); if (k) m.set(k, (m.get(k) || 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1]); };
  const timed = acc.filter(e => e.t), byTime = PARTS.map(([name, a, b]) => [name, timed.filter(e => { const h = +e.t.slice(0, 2); return (h >= a && h < b) || (h + 24 >= a && h + 24 < b); }).length]);
  const gaps = timed.map(e => { const at = toDate(e.d, e.t), before = trips.filter(o => o.t).map(o => at - toDate(o.d, o.t)).filter(g => g >= 0 && g < 432e5); return before.length ? Math.min(...before) / 6e4 : null; }).filter(g => g !== null).sort((a, b) => a - b);
  return { first, last, free, left, goalDate: list.length ? addDays(today, left) : '', trips: trips.length, good: good.length, rate: trips.length ? good.length / trips.length : null,
    accidents: acc.length, week: between(0, 7), before: between(7, 14), byTime, timed: timed.length, rooms: count(acc, e => e.room), triggers: count(acc, e => e.trig),
    gap: gaps.length >= 5 ? gaps[Math.floor(gaps.length / 2)] : null, gapCount: gaps.length };
}
const vetWorry = n => /blood|strain|diarrh|vomit/i.test(n || '');
if (typeof module !== 'undefined') module.exports = { readMessage, readLog, mergeRows, toCSV, progress, clock, vetWorry };
