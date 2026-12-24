// A small stand-in for Google Sheets, so Code.gs can be tested without a Google account.
const fs = require('fs'), vm = require('vm'), path = require('path');
const pad = n => String(n).padStart(2, '0');
const parse = v => typeof v !== 'string' ? v : v[0] === "'" ? v.slice(1) : /^=/.test(v) ? { formula: v } : /^\d{4}-\d\d-\d\d$/.test(v) ? new Date(v + 'T00:00:00Z') : /^\d\d:\d\d$/.test(v) ? { time: v } : v;
const show = v => v instanceof Date ? v.toISOString().slice(0, 10) : v && v.time ? `${v.time.slice(0, 2) % 12 || 12}:${v.time.slice(3)} ${v.time.slice(0, 2) < 12 ? 'AM' : 'PM'}` : v && v.formula ? '#FORMULA' : String(v ?? '');
class Sheet {
  constructor(rows = []) { this.rows = rows.map(r => r.map(parse)); }
  getLastRow() { let n = this.rows.length; while (n && !this.rows[n - 1].some(c => show(c))) n--; return n; }
  getMaxRows() { return 1000; } insertRowsAfter() {} setFrozenRows() {}
  deleteRow(n) { this.rows.splice(n - 1, 1); }
  getDataRange() { return this.getRange(1, 1, this.getLastRow(), Math.max(...this.rows.map(r => r.length))); }
  getRange(r, c, h = 1, w = 1) {
    const each = f => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => f(this.rows[r - 1 + i]?.[c - 1 + j]))), sheet = this;
    return { getDisplayValues: () => each(show), getValues: () => each(v => v ?? ''), setNumberFormat() { return this; }, setFontWeight() { return this; },
      setValue(v) { return this.setValues([[v]]); },
      setValues(vals) { vals.forEach((row, i) => { const to = sheet.rows[r - 1 + i] ||= []; row.forEach((v, j) => { to[c - 1 + j] = parse(v); }); }); return this; } };
  }
}
module.exports = function makeSheet(tabs = {}, { code = 'testcode12345678', old = [] } = {}) {
  const sheets = Object.fromEntries(Object.entries(tabs).map(([n, r]) => [n, new Sheet(r)])), props = {}; let ids = 0;
  const book = { getSheetByName: n => sheets[n] || null, insertSheet: n => sheets[n] = new Sheet(), getNumSheets: () => Object.keys(sheets).length, getSpreadsheetTimeZone: () => 'Etc/GMT' };
  const text = t => ({ text: t, setMimeType() { return this; } });
  const box = { SpreadsheetApp: { getActiveSpreadsheet: () => book, flush() {} }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, ContentService: { createTextOutput: text, MimeType: {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty(k, v) { props[k] = v; } }) }, Utilities: { formatDate: d => d.toISOString().slice(0, 10), getUuid: () => (++ids).toString(16).padStart(32, '0').split('').reverse().join('') } };
  const src = fs.readFileSync(path.join(__dirname, 'Code.gs'), 'utf8').replace("const CODE = '';", `const CODE = ${JSON.stringify(code)};`).replace('const OLD_TABS = [];', `const OLD_TABS = ${JSON.stringify(old)};`);
  vm.runInNewContext(src + ';this.doPost=doPost', box);
  return { sheets, post: body => JSON.parse(box.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify({ code, ...body }) } }).text) };
};
