/**
 * Puppy Potty shared log. Lets the Android app read and change the Log tab of this spreadsheet.
 * Setup steps are in the README, under "Share One Log". Works only on the spreadsheet it's added to.
 * @OnlyCurrentDoc
 */

// Your private code: at least 16 letters and numbers. Anyone with it and the link can change the log.
const CODE = '';

// Optional: tabs you already log in. New rows in them are copied to Log. They're never changed.
// Example: [{ tab: 'Accident Log', where: 'Inside' }, { tab: 'Outings Log', where: 'Outside' }]
const OLD_TABS = [];

const HEADERS = ['Date', 'Time', 'Result', 'Where', 'Room', 'Trigger', 'Notes', 'ID'];
const RESULTS = ['Pee', 'Poop', 'Both', 'Nothing'];
const TRIGGERS = { 'after wakeup': 'After waking', 'after eating/drinking': 'After eating or drinking', 'after play': 'After play', 'excited/greeting': 'Excited', 'left alone': 'Left alone', 'missed cue': 'Missed signal', 'dog signaled': 'Asked to go out', 'scheduled': 'Scheduled trip', 'unknown': 'Unknown' };

function doGet() {
  return ContentService.createTextOutput('The shared log is on. Paste this page\'s link into Puppy Potty, under Settings.');
}

function doPost(e) {
  let answer;
  const lock = LockService.getScriptLock();
  try {
    const ask = JSON.parse(e.postData.contents);
    if (CODE.length < 16 || ask.code !== CODE) answer = { error: 'code' };
    else {
      lock.waitLock(20000); // one phone at a time
      answer = { rows: sync(ask.changes || {}) };
      SpreadsheetApp.flush();
    }
  } catch (err) {
    answer = { error: 'script', detail: String(err).slice(0, 200) };
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput(JSON.stringify(answer)).setMimeType(ContentService.MimeType.JSON);
}

// Applies one phone's changes ({id: entry, or null for deleted}), then returns the whole log.
function sync(changes) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  let log = book.getSheetByName('Log');
  if (!log) {
    log = book.insertSheet('Log', book.getNumSheets());
    log.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
    log.setFrozenRows(1);
  }
  const top = log.getRange(1, 1, 1, HEADERS.length).getDisplayValues()[0];
  if (HEADERS.slice(0, 7).some((h, i) => top[i].trim() !== h)) throw new Error('The Log tab needs these headers in row 1: ' + HEADERS.join(', '));
  if (top[7].trim() !== 'ID') log.getRange(1, 8).setValue('ID');

  let rows = read(log);
  // Rows typed into the Sheet by hand, or copied, need their own ID.
  const seen = new Set();
  rows.forEach(r => {
    if (!r.id || seen.has(r.id)) { r.id = newId(); log.getRange(r.line, 8).setValue("'" + r.id); }
    seen.add(r.id);
  });

  const add = copyOldTabs(book, rows), gone = [];
  Object.keys(changes).forEach(id => {
    if (!/^[a-z0-9]{4,40}$/i.test(id)) return;
    const have = rows.find(r => r.id === id), c = changes[id];
    if (c === null) { if (have) gone.push(have.line); return; }
    const entry = valid(c);
    if (!entry) return;
    entry.id = id;
    if (have) write(log, have.line, [entry]); else add.push(entry);
  });
  if (add.length) write(log, log.getLastRow() + 1, add);
  gone.sort((a, b) => b - a).forEach(line => log.deleteRow(line));
  if (add.length || gone.length || Object.keys(changes).length) rows = read(log);
  return rows.map(({ line, ...entry }) => entry);
}

function read(log) {
  const last = log.getLastRow();
  if (last < 2) return [];
  const range = log.getRange(2, 1, last - 1, HEADERS.length), shown = range.getDisplayValues(), real = range.getValues();
  return shown.map((s, i) => {
    const entry = valid({ d: day(real[i][0], s[0]), t: time(s[1]), r: s[2], w: s[3], room: s[4], trig: s[5], n: s[6] });
    return entry && { ...entry, id: s[7].trim(), line: i + 2 };
  }).filter(Boolean);
}

function write(log, line, entries) {
  const text = s => s ? "'" + s : ''; // the quote keeps Sheets from running a note as a formula
  if (line + entries.length - 1 > log.getMaxRows()) log.insertRowsAfter(log.getMaxRows(), entries.length);
  log.getRange(line, 1, entries.length, 1).setNumberFormat('yyyy-mm-dd');
  log.getRange(line, 2, entries.length, 1).setNumberFormat('h:mm am/pm');
  log.getRange(line, 1, entries.length, HEADERS.length).setValues(entries.map(e => [e.d, e.t, text(e.r), text(e.w), text(e.room), text(e.trig), text(e.n), text(e.id)]));
}

// Copies rows added since last time. Remembers how far it got, so deleting a copy from Log sticks.
function copyOldTabs(book, rows) {
  const store = PropertiesService.getScriptProperties(), add = [], key = e => [e.d, e.t, e.r, e.w].join('|'), have = {};
  rows.forEach(e => { have[key(e)] = (have[key(e)] || 0) + 1; });
  OLD_TABS.forEach(({ tab, where }) => {
    const sheet = book.getSheetByName(tab);
    if (!sheet) return;
    const range = sheet.getDataRange(), shown = range.getDisplayValues(), real = range.getValues();
    const head = shown.findIndex(r => r.some(c => c.trim() === 'Date'));
    if (head < 0) return;
    const col = names => shown[head].findIndex(h => names.some(n => h.trim().toLowerCase().indexOf(n) === 0));
    const c = { d: col(['date']), t: col(['time']), r: col(['result', 'type']), room: col(['location', 'room']), trig: col(['likely trigger', 'trigger', 'initiated by']), n: col(['notes']) };
    let done = Math.max(head, Number(store.getProperty('copied ' + tab)) || 0);
    const start = done;
    for (let i = start + 1; i < shown.length; i++) {
      const get = k => c[k] < 0 ? '' : shown[i][c[k]].trim();
      if (!get('d') && !get('r')) continue;
      const t = time(get('t')), trig = get('trig'), room = get('room');
      const entry = valid({ d: day(real[i][c.d], get('d')), t, r: get('r'), w: where, room: room && room[0] + room.slice(1).toLowerCase(), trig: TRIGGERS[trig.toLowerCase()] || trig,
        n: [!t && get('t') ? 'Time: ' + get('t') : '', get('n')].filter(Boolean).join('. ') });
      if (!entry) break; // still being typed: try this row again next time
      done = i;
      if (have[key(entry)]) have[key(entry)]--; else add.push({ ...entry, id: newId() });
    }
    if (done !== start) store.setProperty('copied ' + tab, String(done));
  });
  return add;
}

function valid(e) {
  const s = (v, n) => String(v == null ? '' : v).trim().slice(0, n), entry = { d: s(e.d, 10), t: s(e.t, 5), r: s(e.r, 10), w: s(e.w, 10), room: s(e.room, 40), trig: s(e.trig, 60), n: s(e.n, 500) };
  const ok = /^\d{4}-\d\d-\d\d$/.test(entry.d) && /^(\d\d:\d\d)?$/.test(entry.t) && RESULTS.includes(entry.r) && ['Inside', 'Outside'].includes(entry.w) && !(entry.r === 'Nothing' && entry.w === 'Inside');
  return ok ? entry : null;
}
const day = (real, shown) => Object.prototype.toString.call(real) === '[object Date]' ? Utilities.formatDate(real, SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(), 'yyyy-MM-dd') : shown;
function time(shown) {
  const m = shown.trim().match(/^(\d{1,2}):(\d\d)(?::\d\d)?\s*([ap])?/i);
  if (!m || +m[1] > 23 || +m[2] > 59) return '';
  const h = m[3] ? m[1] % 12 + (/p/i.test(m[3]) ? 12 : 0) : +m[1];
  return ('0' + h).slice(-2) + ':' + m[2];
}
const newId = () => 's' + Utilities.getUuid().replace(/-/g, '').slice(0, 14);
