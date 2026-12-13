const v = document.querySelector('script').src.match(/v=(mc\d)/)[1];
const {questions} = await import('./questions.js?v=' + v);
const log = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const $ = id => document.getElementById(id);
async function waitFor(fn, timeout=12000, step=150) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { const v = fn(); if (v) return v; await sleep(step); }
  throw new Error('timeout waiting');
}
localStorage.clear();
$('start').click();
let wrongTested = false;
let guard = 0;
const seen = {};
while (guard++ < 90) {
  await waitFor(() => (!$('card').hidden && !$('answer').hidden) || !$('summary').hidden);
  if (!$('summary').hidden) break;
  const promptText = $('prompt').textContent;
  const q = questions.find(x => x.prompt === promptText);
  if (!q) { log.push({error:'unknown prompt', promptText}); break; }
  seen[q.id] = (seen[q.id]||0)+1;
  const makeWrong = !wrongTested;
  const tries = makeWrong ? 3 : 1;
  const rec = {id:q.id, kind: q.zone?'zone':(q.choices?'qcm':'fill'), wrongTest: makeWrong, nth: seen[q.id]};
  for (let a = 0; a < tries; a++) {
    const wrong = makeWrong;
    if (q.choices) {
      const labels = [...document.querySelectorAll('#fields label.choice')];
      const target = labels.find(l => l.querySelector('span').textContent === q.choices[0]);
      const other = labels.find(l => l.querySelector('span').textContent !== q.choices[0]);
      (wrong ? other : target).querySelector('input').click();
    } else if (q.zone) {
      const wrap = document.querySelector('#fields .hotspot');
      const r = wrap.getBoundingClientRect();
      const fx = wrong ? 0.01 : q.zone.x + q.zone.w/2;
      const fy = wrong ? 0.01 : q.zone.y + q.zone.h/2;
      wrap.dispatchEvent(new MouseEvent('click', {clientX: r.left + fx*r.width, clientY: r.top + fy*r.height, bubbles:true}));
    } else {
      const answer = wrong ? [...q.accepted[0]].reverse().join('') : q.accepted[0];
      const buttons = [...document.querySelectorAll('#fields .tile')];
      const used = new Set();
      for (const ch of answer) {
        const idx = buttons.findIndex((b,i) => !used.has(i) && b.textContent === (ch === ' ' ? '␣' : ch));
        if (idx === -1) { log.push({error:'tile missing', id:q.id, ch}); break; }
        used.add(idx); buttons[idx].click();
      }
    }
    $('submit').click();
    if (makeWrong && a < 2) {
      await waitFor(() => $('validation').textContent.includes('Pas encore'));
      (rec.attempts = rec.attempts || []).push($('validation').textContent);
    } else {
      await waitFor(() => !$('feedback').hidden);
    }
  }
  const fb = $('feedback');
  rec.feedback = fb.className.includes('is-right') ? 'right' : 'wrong';
  rec.correction = fb.querySelector('.correction-answer strong')?.textContent;
  rec.hasWhy = fb.textContent.includes('Pourquoi ?');
  rec.lockedDisabled = $('next').disabled;
  rec.lockedLabel = $('next').textContent;
  const t0 = Date.now();
  await waitFor(() => !$('next').disabled, 9000);
  rec.unlockMs = Date.now() - t0;
  if (q.zone) rec.zoneRevealed = !!document.querySelector('#fields .zone-reveal');
  if (makeWrong) wrongTested = true;
  log.push(rec);
  $('next').click();
  await sleep(250);
}
await waitFor(() => !$('summary').hidden, 15000);
const stored = JSON.parse(localStorage.getItem('svt5-muscles-cellules.v1'));
return {summary: $('summary').innerText.slice(0, 300), questionsSeen: seen, log,
  statsOk: questions.every(q => stored.stats[q.id].done === true),
  missedFlags: questions.filter(q => stored.stats[q.id].missed).map(q => q.id),
  queueEmpty: stored.queue.length === 0};
