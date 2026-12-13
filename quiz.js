import {questions} from './questions.js?v=mc8';
const $ = (id) => document.getElementById(id);
const byId = Object.fromEntries(questions.map(q => [q.id, q]));
const key = 'svt5-muscles-cellules.v1';
const freshStats = () => ({done:false, missed:false, streak:0});
const el = (name, text, cls) => {
  const node = document.createElement(name);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const MAX_ATTEMPTS = 3;
const CORRECTION_DELAY_MS = 3000;
let unlockAt = 0, unlockTimer;
const expected = q => q.zoneLabel ? q.zoneLabel : (q.choices ? q.choices[0] : q.accepted[0]);
const kindOf = q => q.zone ? 'Zone à toucher' : (q.choices ? 'QCM' : 'Texte à trous');
let tiles = [], selected = [], hotspotPoint = null;
function mixedTiles(answer) {
  let chars = shuffle([...answer]);
  if (chars.join('') === answer && new Set(chars).size > 1) {
    const j = chars.findIndex(ch => ch !== chars[0]);
    [chars[0], chars[j]] = [chars[j], chars[0]];
  }
  return chars;
}
function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
let record = null;
let shouldSave = true;
let storageLoaded = false;
function save() {
  try { localStorage.setItem(key, JSON.stringify(record)); } catch { shouldSave = false; }
  storageNote();
}
function storageNote() {
  $('storage-note').textContent = shouldSave ? 'Progression enregistrée dans ce navigateur, sans compte.' : 'Enregistrement indisponible. Garde la page ouverte pour ne pas perdre ta progression.';
}
function load() {
  try {
    const candidate = JSON.parse(localStorage.getItem(key));
    if (candidate && Array.isArray(candidate.queue) && candidate.stats &&
        Object.keys(candidate.stats).length === questions.length &&
        questions.every(({id}) => candidate.stats[id] && typeof candidate.stats[id].done === 'boolean' &&
          typeof candidate.stats[id].missed === 'boolean' && Number.isInteger(candidate.stats[id].streak)) &&
        candidate.queue.every(id => byId[id] && !candidate.stats[id].done) &&
        candidate.queue.length === new Set(candidate.queue).size &&
        candidate.queue.length === questions.filter(q => !candidate.stats[q.id].done).length) {
      record = candidate;
      if (!Number.isInteger(record.tries) || record.tries < 0 || record.tries >= MAX_ATTEMPTS) record.tries = 0;
      if (record.pending && (!byId[record.pending.id] || typeof record.pending.correct !== 'boolean' || typeof record.pending.submitted !== 'string')) delete record.pending;
      storageLoaded = true;
    }
  } catch { /* Start a new session if nothing valid can be restored. */ }
}
function begin() {
  const queue = storageLoaded ? shuffle(questions.map(q => q.id)) : questions.map(q => q.id);
  record = {queue, tries:0, stats: Object.fromEntries(questions.map(q => [q.id, freshStats()]))};
  storageLoaded = true;
  save();
  openSession();
}
const visuals = {
  randonnee: ['randonnee.png', 'Quatre randonneurs avec des sacs à dos marchant sur un sentier'],
  exao: ['exao-photo.png', 'Dispositif EXAO : une enceinte transparente reliée à un capteur et à un ordinateur portable'],
  'graphe-o2': ['graphe-o2.png', 'Graphique de la teneur en dioxygène dans l’enceinte en fonction du temps'],
  'graphe-glucose': ['graphe-glucose.png', 'Graphique de la teneur musculaire en glucose de réserve en fonction du temps'],
  'cellules-complet': ['cellules-avant-apres.png', 'Cellules musculaires observées au microscope optique : photo 1 avant l’effort, photo 2 après l’effort'],
  schema: ['schema-respiration.svg', 'Schéma : la respiration cellulaire utilise nutriments et O₂ pour fabriquer de l’énergie et rejette du CO₂ éliminé par les poumons ; séparément, l’urée vient des protides et est éliminée par les reins.']
};
function showVisual(name) {
  const root = $('visual');
  root.replaceChildren();
  if (visuals[name]) {
    const [src, alt] = visuals[name];
    const fig = el('figure', '', 'quiz-photo');
    const pic = el('img'); pic.src = `assets/${src}`; pic.alt = alt;
    fig.append(pic); root.append(fig);
  }
}
function focusOn(node) {
  node.focus({preventScroll:true});
  node.scrollIntoView({block:'nearest', behavior:'instant'});
}
function render() {
  clearTimeout(unlockTimer);
  const total = questions.length, mastered = total - record.queue.length;
  $('progress-label').textContent = `${mastered} sur ${total} validées`;
  $('remaining').textContent = `${record.queue.length} à faire`;
  $('progress').max = total; $('progress').value = mastered;
  $('summary').hidden = true;
  $('card').hidden = false;
  $('feedback').replaceChildren(); $('feedback').hidden = true; $('next').hidden = true;
  $('next').textContent = 'Continuer';
  $('validation').textContent = ''; $('answer').hidden = false; $('fields').replaceChildren();
  if (!record.queue.length && !record.pending) {
    $('card').hidden = true;
    const errors = questions.filter(q => record.stats[q.id].missed);
    const heading = el('h3', 'Parcours terminé !'); heading.tabIndex = -1;
    $('summary').replaceChildren(heading,
      el('p', `Tu as validé les ${total} questions. Chaque question ratée a ensuite été réussie deux fois de suite.`),
      el('p', `Questions avec une erreur au premier essai : ${errors.length} sur ${total}.`, 'first-score'),
      el('p', 'Pour vérifier que tu maîtrises le cours, raconte sans aide ce que la cellule musculaire reçoit, ce qu’elle fabrique et comment les déchets sont éliminés.'));
    $('summary').hidden = false; focusOn(heading); return;
  }
  const q = byId[record.pending?.id || record.queue[0]];
  $('topic').textContent = q.topic;
  $('kind').textContent = (record.stats[q.id].missed ? 'À revoir · ' : '') + kindOf(q);
  $('prompt').textContent = q.prompt;
  showVisual(q.visual);
  if (record.pending) { showFeedback(); return; }
  updateAttempt();
  if (q.zone) {
    renderHotspot(q);
  } else if (q.choices) {
    const fieldset = el('fieldset'); fieldset.append(el('legend', 'Choisis une réponse.'));
    for (const i of shuffle(q.choices.map((_, i) => i))) {
      const label = el('label', '', 'choice');
      const radio = el('input'); radio.type = 'radio'; radio.name = 'choice'; radio.value = String(i);
      label.append(radio, el('span', q.choices[i])); fieldset.append(label);
    }
    $('fields').append(fieldset);
  } else {
    renderTiles(q);
  }
  focusOn($('prompt'));
}
function openSession() {
  $('quiz-intro').hidden = true; $('session').hidden = false;
  storageNote(); render();
}
function updateAttempt() {
  $('attempt').textContent = `Essai ${record.tries + 1} sur ${MAX_ATTEMPTS}`;
}
function renderHotspot(q) {
  hotspotPoint = null;
  const wrap = el('div', '', 'hotspot');
  const img = el('img'); img.src = `assets/${q.image}`; img.alt = q.alt; img.draggable = false;
  wrap.append(img);
  let marker = null;
  wrap.addEventListener('click', (e) => {
    const rect = wrap.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    hotspotPoint = {x, y};
    if (!marker) { marker = el('div', '', 'tap-marker'); wrap.append(marker); }
    marker.style.left = (x * 100) + '%';
    marker.style.top = (y * 100) + '%';
    $('validation').textContent = '';
  });
  $('fields').append(
    el('p', 'Touche l’image à l’endroit qui répond à la question. Touche à nouveau pour déplacer le repère.', 'tile-instruction'),
    wrap);
}
function revealZone(q) {
  const z = q.zone;
  const reveal = el('div', '', 'zone-reveal');
  reveal.style.left = (z.x * 100) + '%';
  reveal.style.top = (z.y * 100) + '%';
  reveal.style.width = (z.w * 100) + '%';
  reveal.style.height = (z.h * 100) + '%';
  const wrap = el('div', '', 'hotspot is-static');
  const img = el('img'); img.src = `assets/${q.image}`; img.alt = q.alt;
  wrap.append(img, reveal);
  const fig = el('figure', '', 'quiz-photo');
  fig.append(wrap);
  $('visual').replaceChildren(fig);
}
function renderTiles(q) {
  tiles = mixedTiles(expected(q)); selected = [];
  const instruction = el('p', /[^a-zà-ÿ]/i.test(expected(q)) ? 'Clique sur les tuiles dans le bon ordre.' : 'Clique sur les lettres dans le bon ordre.', 'tile-instruction');
  const output = el('div', '', 'tile-output'); output.setAttribute('aria-live', 'polite');
  const bank = el('div', '', 'tile-bank'); bank.setAttribute('role', 'group'); bank.setAttribute('aria-label', 'Tuiles mélangées');
  const actions = el('div', '', 'tile-actions');
  const undo = el('button', 'Effacer la dernière', 'text-button'); undo.type = 'button';
  const clear = el('button', 'Tout effacer', 'text-button'); clear.type = 'button';
  const buttons = tiles.map((char, i) => {
    const button = el('button', char === ' ' ? '␣' : char, 'tile'); button.type = 'button';
    if (char === ' ' || char === '.') button.setAttribute('aria-label', char === ' ' ? 'Espace' : 'Point');
    button.addEventListener('click', () => {
      if (selected.includes(i)) return;
      selected.push(i); update();
      $('validation').textContent = '';
      (buttons.find((_, j) => !selected.includes(j)) || $('submit')).focus({preventScroll:true});
    });
    bank.append(button); return button;
  });
  function update() {
    output.textContent = selected.length ? selected.map(i => tiles[i]).join('') : 'Ta réponse apparaîtra ici';
    output.classList.toggle('is-empty', !selected.length);
    buttons.forEach((button, i) => button.disabled = selected.includes(i));
    undo.setAttribute('aria-disabled', String(!selected.length));
    clear.setAttribute('aria-disabled', String(!selected.length));
  }
  undo.addEventListener('click', () => { selected.pop(); update(); $('validation').textContent = ''; });
  clear.addEventListener('click', () => { selected = []; update(); $('validation').textContent = ''; });
  actions.append(undo, clear);
  $('fields').append(instruction, output, bank, actions); update();
}
function showFeedback() {
  const {id, correct, submitted} = record.pending;
  const q = byId[id], stats = record.stats[id];
  const fb = $('feedback'); fb.className = correct ? 'feedback is-right' : 'feedback is-wrong';
  const message = correct ? (stats.done ? 'Bonne réponse. Question validée !' : 'Bonne réponse. Encore une réussite la prochaine fois pour valider.') : '3 essais terminés. Cette question reviendra.';
  const answer = el('p', '', 'correction-answer');
  answer.append(el('span', 'Réponse correcte', 'correction-label'), el('strong', expected(q)));
  const why = el('p'); why.append(el('strong', 'Pourquoi ? '), document.createTextNode(q.why));
  fb.replaceChildren(el('strong', message), answer, why);
  if (!correct) fb.append(el('p', `Ta dernière réponse : ${submitted}`, 'previous-answer'));
  if (q.zone) revealZone(q);
  $('answer').hidden = true; fb.hidden = false; $('next').hidden = false;
  if (record.queue.length === 1 && record.queue[0] === id) {
    $('next').textContent = 'Masquer le corrigé et réessayer';
    fb.append(el('p', 'C’est la dernière question à reprendre. Masque le corrigé et réponds de mémoire, quand tu es prêt.'));
  } else if (!record.queue.length) $('next').textContent = 'Voir mon bilan';
  else $('next').textContent = 'Question suivante';
  const next = $('next');
  const nextLabel = next.textContent;
  next.disabled = true;
  unlockAt = performance.now() + CORRECTION_DELAY_MS;
  function updateLock() {
    const remaining = unlockAt - performance.now();
    next.disabled = remaining > 0;
    next.textContent = remaining > 0 ? `Attends ${Math.ceil(remaining / 1000)} s` : nextLabel;
    if (remaining > 0) unlockTimer = setTimeout(updateLock, remaining % 1000 || 1000);
  }
  updateLock();
  focusOn(fb);
}
$('answer').addEventListener('submit', (e) => {
  e.preventDefault();
  if ($('answer').hidden || record?.pending || !record?.queue.length) return;
  const id = record.queue[0], q = byId[id];
  let submitted, correct;
  if (q.zone) {
    if (!hotspotPoint) {
      $('validation').textContent = 'Touche l’image pour placer ton repère avant de valider.';
      return;
    }
    const z = q.zone;
    correct = hotspotPoint.x >= z.x && hotspotPoint.x <= z.x + z.w && hotspotPoint.y >= z.y && hotspotPoint.y <= z.y + z.h;
    submitted = correct ? q.zoneLabel : 'un point en dehors de la bonne zone';
  } else if (q.choices) {
    submitted = new FormData(e.currentTarget).get('choice');
    if (submitted === null) {
      $('validation').textContent = 'Choisis une réponse avant de valider.';
      return;
    }
    correct = submitted === '0';
    submitted = q.choices[Number(submitted)];
  } else {
    if (selected.length !== tiles.length) {
      $('validation').textContent = 'Place toutes les tuiles avant de valider.';
      return;
    }
    submitted = selected.map(i => tiles[i]).join('');
    correct = submitted === expected(q);
  }
  const stats = record.stats[id];
  if (!correct) {
    stats.missed = true; stats.streak = 0;
    record.tries++;
    if (record.tries < MAX_ATTEMPTS) {
      save(); updateAttempt();
      if (q.zone) { $('fields').replaceChildren(); renderHotspot(q); }
      else if (q.choices) $('fields').querySelectorAll('input').forEach(input => { input.checked = false; });
      else renderTiles(q);
      const left = MAX_ATTEMPTS - record.tries;
      $('validation').textContent = `Pas encore. Il te reste ${left} essai${left === 1 ? '' : 's'}.`;
      focusOn($('validation')); return;
    }
  } else {
    stats.streak++;
    stats.done = !stats.missed || stats.streak >= 2;
  }
  record.queue.shift();
  if (!stats.done) record.queue.push(id);
  record.tries = 0;
  record.pending = {id, correct, submitted};
  save(); showFeedback();
});
$('next').addEventListener('click', () => {
  if (!record?.pending || $('next').disabled || performance.now() < unlockAt) return;
  delete record.pending; save(); render();
});
$('start').addEventListener('click', () => record ? openSession() : begin());
$('restart').addEventListener('click', () => {
  if (window.confirm('Recommencer effacera ta progression sur cet appareil. Continuer ?')) begin();
});
load();
if (record) $('start').textContent = (record.queue.length || record.pending) ? 'Reprendre le quiz' : 'Voir mon bilan';
$('start').hidden = false;
