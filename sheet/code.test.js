// Run: node --test sheet/code.test.js
const test = require('node:test'), assert = require('node:assert'), makeSheet = require('./mock.js');
const e = (o = {}) => ({ d: '2026-01-30', t: '07:15', r: 'Pee', w: 'Outside', room: '', trig: '', n: '', ...o });
const H = ['Date', 'Time', 'Result', 'Where', 'Room', 'Trigger', 'Notes', 'ID'];
const OLD = [{ tab: 'Outings Log', where: 'Outside' }, { tab: 'Accident Log', where: 'Inside' }];
const old = () => ({
  'Outings Log': [[], ['', 'Title'], [], ['', 'Total Outings'], ['', '2'], [], [], ['', 'Date', 'Time', 'Result', 'Initiated By / Cue', 'Time Since Last Outing', 'Notes'], ['', '2026-01-08', '15:00', 'Pee', '', '—', ''], ['', '2026-01-09', 'Overnight', 'Poop', 'Dog Signaled', '', 'soft']],
  'Accident Log': [['Date', 'Time', 'Type', 'Location', 'Likely Trigger', 'Notes / Clean-up', 'Days Since Previous Accident'], ['2026-01-22', '16:26', 'Pee', 'Living Room', 'Missed Cue', 'x', '4']] });
test('refuses a wrong, missing or unset code, and bad messages', () => {
  assert.equal(makeSheet().post({ code: 'nope' }).error, 'code'); assert.equal(makeSheet({}, { code: '' }).post({ code: '' }).error, 'code'); assert.equal(makeSheet().post('{').error, 'script');
});
test('adds, edits and deletes; sending twice changes nothing more', () => {
  const s = makeSheet(); s.post({ changes: { aaaa1: e(), aaaa2: e({ t: '', n: '=1+1' }) } });
  assert.equal(s.post({ changes: { aaaa1: e() } }).rows.length, 2);
  const r = s.post({ changes: { aaaa1: e({ t: '19:05', r: 'Both' }) } }).rows; assert.deepEqual(r, [{ ...e({ t: '19:05', r: 'Both' }), id: 'aaaa1' }, { ...e({ t: '', n: '=1+1' }), id: 'aaaa2' }]);
  assert.deepEqual(s.post({ changes: { aaaa1: null, zzzz9: null, aaaa3: e({ d: '2026-01-31' }) } }).rows.map(x => x.id), ['aaaa2', 'aaaa3']);
});
test('skips rows that make no sense', () => assert.equal(makeSheet().post({ changes: { aaaa1: e({ r: 'Bark' }), aaaa2: e({ r: 'Nothing', w: 'Inside' }), 'bad id': e() } }).rows.length, 0));
test('rows typed or copied in the Sheet get their own ID', () => {
  const s = makeSheet({ Log: [H, ['2026-01-30', '07:15', 'Pee', 'Outside'], ['2026-01-30', '08:15', 'Pee', 'Outside', '', '', '', 'same1'], ['2026-01-30', '09:15', 'Pee', 'Outside', '', '', '', 'same1'], ['2026-01-30']] });
  const ids = s.post({}).rows.map(r => r.id); assert.equal(new Set(ids).size, 3); assert.deepEqual(s.post({}).rows.map(r => r.id), ids);
});
test('won\'t write to a Log tab with other headers', () => assert.equal(makeSheet({ Log: [['Date', 'Type']] }).post({}).error, 'script'));
test('starts from the old tabs, follows new rows, and never changes them', () => {
  const s = makeSheet(old(), { old: OLD }), rows = s.post({}).rows, before = JSON.stringify(s.sheets['Outings Log']);
  assert.deepEqual(rows.map(({ id, ...r }) => r), [e({ d: '2026-01-08', t: '15:00' }), e({ d: '2026-01-09', t: '', r: 'Poop', trig: 'Asked to go out', n: 'Time: Overnight. soft' }), e({ d: '2026-01-22', t: '16:26', w: 'Inside', room: 'Living room', trig: 'Missed signal', n: 'x' })]);
  assert.equal(s.post({ changes: { [rows[0].id]: null } }).rows.length, 2); assert.equal(s.post({}).rows.length, 2); assert.equal(JSON.stringify(s.sheets['Outings Log']), before);
  s.sheets['Outings Log'].rows.push(['', new Date('2026-01-23')]); assert.equal(s.post({}).rows.length, 2);
  s.sheets['Outings Log'].rows.at(-1).push({ time: '08:00' }, 'Pee'); assert.equal(s.post({}).rows.length, 3); assert.equal(s.post({}).rows.length, 3);
});
