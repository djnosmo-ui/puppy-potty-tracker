// Keeping this phone's copy and the shared log in step. The Sheet has the final say,
// except for changes made on this phone that it hasn't received yet ("pending").
const sameEntry = (a, b) => ['d', 't', 'r', 'w', 'room', 'trig', 'n'].every(k => (a[k] || '') === (b[k] || ''));

// Works out what changed on this phone: {id: entry}, or {id: null} for a deleted one.
function queueChanges(before, after, pending) {
  const old = new Map(before.map(e => [e.id, e])), now = new Set(after.map(e => e.id)), out = { ...pending };
  after.forEach(e => { if (!old.has(e.id) || !sameEntry(old.get(e.id), e)) out[e.id] = { ...e }; });
  before.forEach(e => { if (!now.has(e.id)) out[e.id] = null; });
  return out;
}
// Takes in the Sheet's rows. Changes made while waiting for the answer stay on top and are sent next.
function takeRows(mine, rows, pending, sent, accept) {
  const left = Object.fromEntries(Object.entries(pending).filter(([id, e]) => !(id in sent) || JSON.stringify(e) !== JSON.stringify(sent[id])));
  const theirs = new Set(rows.map(r => r.id)), known = mine.filter(e => !(e.id in pending)), lost = known.filter(e => !theirs.has(e.id)).length;
  // A cleared tab shouldn't quietly wipe every phone.
  if (!accept && lost > 10 && lost * 2 > known.length) return { paused: true, lost };
  const all = new Map(rows.map(r => [r.id, r]));
  Object.entries(left).forEach(([id, e]) => e ? all.set(id, e) : all.delete(id));
  return { paused: false, entries: [...all.values()], pending: left };
}
function readInvite(text) {
  const m = text.trim().match(/https:\/\/script\.google\.com\/[\w.\/-]+\/exec(?:#([A-Za-z0-9]{16,}))?/);
  return m ? { url: m[0].split('#')[0], code: m[1] || '' } : { url: '', code: '' };
}
if (typeof module !== 'undefined') module.exports = { queueChanges, takeRows, readInvite };
