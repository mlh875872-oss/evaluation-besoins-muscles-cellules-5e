0;
const src = await (await fetch('quiz.js?v=mc5', {cache:'no-store'})).text();
const i = src.indexOf('function load()');
return JSON.stringify({loadBody: src.slice(i, i + 1100), tail: src.slice(-260)});
