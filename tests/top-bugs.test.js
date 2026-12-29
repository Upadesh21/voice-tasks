/* Regression tests for dates, time ranges, snooze, counts and book chapters. No installs needed:
     node tests/top-bugs.test.js            (or add a path to another assets folder to compare versions) */
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = process.argv[2] || path.join(__dirname, '../app/src/main/assets');
let pass = 0, fail = 0;
const pad = n => ('0' + n).slice(-2);
const show = v => v == null ? 'none' : (d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`)(new Date(v));
function eq(name, got, want) { if (got === want) pass++; else { fail++; console.log(`FAIL ${name}\n     got ${got}, want ${want}`); } }

const NOW = new Date(2026, 11, 29, 13, 0);   // Tuesday 29 December 2026, 1 PM
const P = (() => { const m = { exports: {} }; vm.runInNewContext(fs.readFileSync(path.join(dir, 'parser.js'), 'utf8'), { module: m, window: {}, Date, console }); return m.exports; })();
const SET = { defaultTime: '09:00' };

// ---- the parser on its own ----
const local = (t, want) => eq('parser: ' + t, show(P.parseTask(t, NOW, SET).due), want);
local('meeting 3-4pm tomorrow', '2026-12-30 15:00');
local('meeting 3-4 pm', '2026-12-29 15:00');
local('call Sam from 11 to 1pm on Friday', '2027-01-01 11:00');
local('meeting 10am - 12pm Friday', '2027-01-01 10:00');
local('demo Thursday 2:00-3:30', '2026-12-31 14:00');
local('lunch between 12 and 1pm tomorrow', '2026-12-30 12:00');
local('night shift 10-2am tomorrow', '2026-12-30 22:00');
local('order 2-3 chairs tomorrow', '2026-12-30 09:00');
local('move meeting from 3 to 4pm', '2026-12-29 16:00');
local('call Bishwa next Wednesday', '2027-01-06 09:00');
local('send menu next week Friday', '2027-01-08 09:00');
local('pay rent 8 January 11am', '2027-01-08 11:00');
local('visit bank Friday 4pm', '2027-01-01 16:00');
eq('range leaves the title clean', P.parseTask('meeting 3-4pm tomorrow', NOW, SET).title, 'Meeting');

// ---- after the AI: what it answered, and what must be saved ----
const answer = o => JSON.stringify({ choices: [{ message: { content: JSON.stringify(o) } }] });
function ai(text, tasks, want, src) {
  const res = P.parseGemini(answer({ action: 'add', transcript: text, tasks: tasks.map(t => Object.assign({ title: 'x' }, t)) }), NOW, SET, src === undefined ? { text } : src);
  eq('ai: ' + text, res.tasks.map(t => show(t.due)).join(' | '), want);
}
ai('submit tax papers by Friday 4pm', [{ due: '2026-12-30T16:00', has_time: true }], '2027-01-01 16:00');
ai('submit tax papers by Friday 4pm', [{ due: '2026-12-30T16:00', has_time: true, when: 'by Friday 4pm' }], '2027-01-01 16:00');
ai('visit bank on Thursday 2pm', [{ due: '2027-01-07T14:00', has_time: true }], '2026-12-31 14:00');
ai('call plumber Saturday 5pm', [{ due: '2027-01-02T17:00', has_time: true }], '2027-01-02 17:00');
ai('meeting 3-4pm tomorrow', [{ due: '2026-12-30T16:00', has_time: true }], '2026-12-30 15:00');
ai('call Ram tomorrow 10am and email Sita on Friday', [{ title: 'Call Ram', due: '2026-12-30T10:00', has_time: true, when: 'tomorrow 10am' }, { title: 'Email Sita', due: '2026-12-31T09:00', when: 'on Friday' }], '2026-12-30 10:00 | 2027-01-01 09:00');
ai('call plumber on Friday\norder chairs on Monday 10am', [{ title: 'Order chairs', due: '2027-01-05T10:00', has_time: true }, { title: 'Call plumber', due: '2026-12-31T09:00' }], '2027-01-04 10:00 | 2027-01-01 09:00');
ai('file the report every Friday 4pm', [{ due: '2026-12-30T16:00', has_time: true, repeat: { freq: 'weekly', days: [5] } }], '2027-01-01 16:00');
// voice and handwriting: no typed text, so the AI's transcript is used
ai('submit papers by Friday 4pm', [{ due: '2026-12-30T16:00', has_time: true, when: 'by Friday 4pm' }], '2027-01-01 16:00', {});
// the AI must still win here
ai('call Sam next Wednesday', [{ due: '2027-01-06T09:00' }], '2027-01-06 09:00');
ai('pay the bill next Wednesday at 11am', [{ due: '2026-12-30T11:00', has_time: true }], '2027-01-06 11:00');   // the real AI said tomorrow
ai('pay the bill next Thursday at 11am', [{ due: '2027-01-07T11:00', has_time: true }], '2027-01-07 11:00');
ai('call Sam next Friday', [{ due: '2027-01-08T09:00' }], '2027-01-08 09:00');
ai('call Sam next Friday', [{ due: '2027-01-01T09:00' }], '2027-01-01 09:00');
ai('call Sam the day after Friday', [{ due: '2027-01-02T09:00' }], '2027-01-02 09:00');
ai('finish it next week', [{ due: '2027-01-06T09:00' }], '2027-01-06 09:00');
ai('design Taco Tuesday menu', [{ due: null }], 'none');
ai('Taco Tuesday menu by Friday', [{ due: '2027-01-01T09:00' }], '2027-01-01 09:00');
ai('reduce price by 5', [{ due: null }], 'none');
ai('reduce price by 5 on Friday', [{ due: '2027-01-01T09:00' }], '2027-01-01 09:00');
ai('call after lunch on Friday', [{ due: '2027-01-01T14:00', has_time: true }], '2027-01-01 14:00');
ai('call London client Friday 3pm UK time', [{ due: '2027-01-01T20:45', has_time: true }], '2027-01-01 20:45');
ai('bholi bihana Ram lai call garne', [{ due: '2026-12-30T09:00', has_time: true, when: 'bholi bihana' }], '2026-12-30 09:00');
// a shared message can be days old: never re-date it
ai('Ram: please fix by tomorrow', [{ due: '2026-12-29T09:00' }], '2026-12-29 09:00', null);

function edit(text, e, want) {
  const res = P.parseGemini(answer({ action: 'edit', edits: [Object.assign({ id: 'a' }, e)] }), NOW, SET, { text });
  eq('edit: ' + text, show(res.edits[0].due), want);
}
edit('move the kiosk check to Saturday 5pm', { due: '2026-12-31T17:00', has_time: true }, '2027-01-02 17:00');
edit('move the Friday report to Monday', { due: '2027-01-05T09:00', when: 'Monday' }, '2027-01-04 09:00');
edit('move it to the day after Friday', { due: '2027-01-02T09:00' }, '2027-01-02 09:00');
edit('move everything to next week', { due: '2027-01-07T09:00' }, '2027-01-07 09:00');
edit('move the report 2 days later', { due: '2027-01-03T09:00' }, '2027-01-03 09:00');
eq('prompt has the calendar', /Fri 2027-01-01/.test(P.geminiPrompt('x', 'text', NOW, SET, [])), true);

// ---- chapters (reading.js, only the splitting functions) ----
const rd = fs.readFileSync(path.join(dir, 'reading.js'), 'utf8');
const cut = rd.slice(rd.indexOf('  function parseText('), rd.indexOf('  function bookText(')).replace(/\r/g, '');
const ctx = { O: { rd: () => ({ hl: [], ink: [] }) }, R: () => ({ hl: [], ink: [] }) }; vm.runInNewContext(cut + ';this.parseText=parseText;this.resplit=typeof resplit==="function"?resplit:null;', ctx);
const roman = ['I', 'II', 'III', 'IV', 'V'], names = ['Introduction', 'The Machine', 'The Time Traveller Returns', 'Time Travelling', 'In the Golden Age'];
const para = (c, i) => `Paragraph ${i} of part ${c} said that the Time Traveller was here.`;
const book = '*** START OF THE PROJECT GUTENBERG EBOOK X ***\n\nThe Time Machine\n\nCONTENTS\n\n' + roman.map((r, i) => ` ${r} ${names[i]}`).join('\n') + '\n\n' +
  roman.map((r, c) => `${r}.\n${names[c]}\n\n` + Array.from({ length: c === 1 ? 2 : 100 }, (_, i) => para(c, i)).join('\n\n')).join('\n\n') + '\n\n*** END OF THE PROJECT GUTENBERG EBOOK X ***';
const chs = ctx.parseText(book);
eq('chapters: numbered headings', roman.map((r, i) => `${r}. ${names[i]}`).filter(t => chs.some(c => c.t === t)).length, 5);
eq('chapters: no text lost', chs.reduce((n, c) => n + c.ps.filter(p => /^Paragraph/.test(p)).length, 0), 402);
const prose = ctx.parseText(Array.from({ length: 30 }, (_, i) => i === 9 ? 'I. No, I said.' : para(0, i)).join('\n\n'));
eq('chapters: one stray "I." is not a chapter', prose.length, 1);
const classic = ctx.parseText(['CHAPTER I', 'CHAPTER II', 'CHAPTER III'].map((h, c) => h + '\n\n' + Array.from({ length: 6 }, (_, i) => para(c, i)).join('\n\n')).join('\n\n'));
eq('chapters: "CHAPTER I" still works', classic.map(c => c.t).join('|'), 'CHAPTER I|CHAPTER II|CHAPTER III');
if (ctx.resplit) {   // a book cached by an older version keeps your place
  const old = ctx.parseText(book, true), b = { id: 'x', pos: { ch: old.length - 1, p: 7 } }, here = old[b.pos.ch].ps[7];
  const neu = ctx.resplit(b, old);
  eq('chapters: old copy gets chapters', neu.filter(c => /^(I|II|III|IV|V)\. /.test(c.t) && !/cont/.test(c.t)).length, 5);
  eq('chapters: place kept', neu[b.pos.ch].ps[b.pos.p], here);
} else fail += 2;

console.log(`${pass} passed, ${fail} failed  (${dir})`);
process.exitCode = fail ? 1 : 0;
