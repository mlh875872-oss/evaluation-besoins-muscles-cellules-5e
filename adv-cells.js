const v = document.querySelector('script').src.match(/v=(mc\d)/)[1];
const {questions} = await import('./questions.js?v=' + v);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const $ = id => document.getElementById(id);
async function waitFor(fn, timeout=12000, step=150){const t0=Date.now();while(Date.now()-t0<timeout){const v=fn();if(v)return v;await sleep(step);}throw new Error('timeout');}
const TARGET = 'cellules-conclusion';
function currentQ(){return questions.find(x=>x.prompt===$('prompt').textContent);}
function answer(q){
  if (q.choices){[...document.querySelectorAll('#fields label.choice')].find(l=>l.querySelector('span').textContent===q.choices[0]).querySelector('input').click();}
  else if (q.zone){const wrap=document.querySelector('#fields .hotspot');const r=wrap.getBoundingClientRect();wrap.dispatchEvent(new MouseEvent('click',{clientX:r.left+(q.zone.x+q.zone.w/2)*r.width,clientY:r.top+(q.zone.y+q.zone.h/2)*r.height,bubbles:true}));}
  else {const buttons=[...document.querySelectorAll('#fields .tile')];const used=new Set();for(const ch of q.accepted[0]){const idx=buttons.findIndex((b,i)=>!used.has(i)&&b.textContent===(ch===' '?'␣':ch));used.add(idx);buttons[idx].click();}}
}
if (!$('start').hidden) $('start').click();
if (!$('feedback').hidden) { await waitFor(()=>!$('next').disabled, 9000); $('next').click(); await sleep(300); }
let guard=0;
while(guard++<30){
  await waitFor(()=>!$('card').hidden&&!$('answer').hidden);
  const q=currentQ();
  const kind=q.zone?'zone':q.choices?'qcm':'fill';
  if(q.id===TARGET||kind===TARGET){
    if(kind==='zone'&&'plain'==='marker'){answer(q);}
    return {id:q.id,kind,progress:$('progress-label').textContent};
  }
  answer(q);
  $('submit').click();
  await waitFor(()=>!$('feedback').hidden);
  await waitFor(()=>!$('next').disabled,9000);
  $('next').click();await sleep(300);
}
return {error:'target not found'};
