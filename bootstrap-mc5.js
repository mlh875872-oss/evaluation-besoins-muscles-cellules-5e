const sleep = ms => new Promise(r => setTimeout(r, ms));
const r = await fetch('index.html?x=' + Date.now(), {cache:'no-store'});
let t = await r.text();
if (!t.includes('v=mc2')) return {error:'unexpected index version', v:(t.match(/v=(mc\d)/)||[])[1]};
t = t.replaceAll('v=mc2','v=mc5');
// Seed a crafted in-progress record: QCM photo first, hotspot second.
const q = await (await fetch('questions.js?v=mc5', {cache:'no-store'})).text();
const ids = [...q.matchAll(/^(?:fill|pick|hot)\('([^']+)'/gm)].map(m=>m[1]);
const first = ['cellules-conclusion','cellules-avant'];
const queue = [...first, ...ids.filter(id=>!first.includes(id))];
const record = {queue, tries:0, stats:Object.fromEntries(ids.map(id=>[id,{done:false,missed:false,streak:0}]))};
localStorage.setItem('svt5-muscles-cellules.v1', JSON.stringify(record));
document.open(); document.write(t); document.close();
const t0 = Date.now();
while (document.getElementById('start')?.hidden && Date.now()-t0 < 10000) await sleep(150);
return {seeded: ids.length, startLabel: document.getElementById('start')?.textContent, script: document.querySelector('script').src};
