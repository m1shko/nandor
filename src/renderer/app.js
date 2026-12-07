/* global Logic, Draw, t, translatePage, nandor */
const $ = (id) => document.getElementById(id);
const TABLE_INPUTS = 6; // 64 rows: more would not be readable

const EXAMPLES = [
  ['3-bit converter', 's2 = /e2·e1 + e2·/e1·/e0\ns1 = e1·/e0 + e2·/e1·e0\ns0 = e2·/e0 + e2·e1'],
  ['Half adder', 'S = A ⊕ B\nC = A·B'],
  ['Full adder', 'S = A ⊕ B ⊕ Cin\nCout = A·B + Cin·(A ⊕ B)'],
  ['Multiplexer', 'Y = /s·a + s·b'],
  ['2-to-4 decoder', 'y0 = /a1·/a0\ny1 = /a1·a0\ny2 = a1·/a0\ny3 = a1·a0'],
  ['Majority vote', 'V = a·b + a·c + b·c'],
];

// The equations are the reference. The table is worked out from them, and
// writes them back when edited. It is kept as its own object because it can
// hold more: X values, and inputs that no equation uses.
const state = {
  source: EXAMPLES[0][1],
  table: null, // { inputs: [], outputs: [{ name, values }] }
  tab: 'equations',
  together: false,
  symbols: 'american',
  dismissed: [], // equations whose shorter form was turned down
  withEquations: true,
  withTable: false,
  transparent: false,
};

try {
  const saved = JSON.parse(localStorage.getItem('nandor'));
  for (const key of Object.keys(state)) if (saved && key in saved) state[key] = saved[key];
} catch {
  // Unreadable state: start from the example.
}

const save = () => localStorage.setItem('nandor', JSON.stringify(state));

const context = document.createElement('canvas').getContext('2d');
const measure = (text, size, bold) => {
  context.font = `${bold ? '700 ' : ''}${size}px ${Draw.FONT}`;
  return context.measureText(text).width;
};

let parsed = { outputs: [], errors: [] };

// ---- Truth table ----

function tableFromEquations() {
  const names = parsed.outputs.flatMap((output) => [...Logic.variables(output.expr)]);
  const inputs = Logic.sortInputs(names, state.table?.inputs);
  if (inputs.length > TABLE_INPUTS) return { inputs, outputs: null };
  return { inputs, outputs: parsed.outputs.map(({ name, expr }) => ({ name, values: Logic.truthTable(expr, inputs) })) };
}

const writeLine = (name, expr) => `${name} = ${Logic.toText(expr)}`;

// Rewrites the equations from the table: every one, or only `changed`.
function equationsFromTable(changed) {
  const current = new Map(parsed.outputs.map((output) => [output.name, output.expr]));
  const lines = state.table.outputs.map(({ name, values }) => {
    const keep = changed !== undefined && name !== changed && current.get(name);
    return writeLine(name, keep || Logic.sumOfProducts(values, state.table.inputs));
  });
  state.source = lines.join('\n');
  $('source').value = state.source;
  update({ keepTable: true });
}

// Same names in another order: reorder. As many names: rename. Otherwise
// inputs are added (the outputs ignore them) or removed (read as 0).
function changeInputs(names) {
  const old = state.table.inputs;
  const rename = names.length === old.length && !names.every((name) => old.includes(name));
  const from = old.map((name, i) => (rename ? i : names.indexOf(name)));
  const rows = Array.from({ length: 2 ** names.length }, (_, row) =>
    from.reduce((sum, index) => sum * 2 + (index < 0 ? 0 : Logic.bit(row, index, names.length)), 0));
  state.table = {
    inputs: names,
    outputs: state.table.outputs.map(({ name, values }) => ({ name, values: rows.map((row) => values[row]) })),
  };
}

function changeOutputs(names) {
  const old = state.table.outputs;
  const rename = names.length === old.length && !names.every((name) => old.some((output) => output.name === name));
  const blank = () => Array(2 ** state.table.inputs.length).fill(0);
  state.table.outputs = names.map((name, i) => ({
    name,
    values: (rename ? old[i] : old.find((output) => output.name === name))?.values || blank(),
  }));
}

function editNames(field) {
  const names = $(field).value.split(/[\s,;]+/).filter(Boolean);
  const others = field === 'inputs' ? state.table.outputs.map((output) => output.name) : state.table.inputs;
  const bad = names.find((name) => !Logic.isName(name));
  const twice = names.find((name, i) => names.indexOf(name) !== i || others.includes(name));
  let error = '';
  if (bad) error = t('“{text}” cannot be a name. Use letters, then a number if needed: a, e2, Cin.', { text: bad });
  else if (twice) error = t('{text} is used twice.', { text: twice });
  else if (field === 'inputs' && names.length > TABLE_INPUTS) error = t('The truth table takes up to {n} inputs.', { n: TABLE_INPUTS });
  $('table-error').textContent = error;
  if (error) return;
  if (field === 'inputs') changeInputs(names);
  else changeOutputs(names);
  equationsFromTable();
}

function showTable() {
  const { inputs, outputs } = state.table;
  const locked = parsed.errors.length > 0 || !outputs;
  $('inputs').disabled = locked;
  $('outputs').disabled = locked;
  $('inputs').value = inputs.join(', ');
  $('outputs').value = parsed.outputs.map((output) => output.name).join(', ');
  $('table-error').textContent = '';
  if (parsed.errors.length) $('table-error').textContent = t('Fix the equations first: one of them has an error.');
  else if (!outputs) $('table-error').textContent = t('The truth table takes up to {n} inputs.', { n: TABLE_INPUTS });
  $('grid').replaceChildren();
  if (locked || !outputs.length) return;

  const table = document.createElement('table');
  const head = table.createTHead().insertRow();
  [...inputs, ...outputs.map((output) => output.name)].forEach((name, i) => {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = name;
    cell.classList.toggle('first', i === inputs.length && i > 0);
    head.append(cell);
  });
  const body = table.createTBody();
  for (let row = 0; row < 2 ** inputs.length; row += 1) {
    const line = body.insertRow();
    inputs.forEach((_, i) => (line.insertCell().textContent = Logic.bit(row, i, inputs.length)));
    outputs.forEach((output, i) => {
      const cell = line.insertCell();
      cell.className = i || !inputs.length ? 'out' : 'out first';
      const button = document.createElement('button');
      const value = output.values[row];
      button.textContent = value;
      button.dataset.value = value;
      button.dataset.row = row;
      button.dataset.output = i;
      button.setAttribute('aria-label', t('{name}, row {row}: {value}', { name: output.name, row, value }));
      cell.append(button);
    });
  }
  $('grid').append(table);
}

// ---- Drawing ----

function picture(extra = {}) {
  return Draw.draw(parsed.outputs, {
    measure,
    european: state.symbols === 'european',
    together: state.together,
    order: state.table?.inputs,
    equations: true,
    transparent: true,
    ...extra,
  });
}

function equationSvg(output) {
  const color = getComputedStyle(document.body).color;
  const text = Draw.equation(output, measure, { size: 15, color, bold: false, maxWidth: 290 });
  const width = Math.ceil(text.width + 2);
  const height = Math.ceil(text.height + 6);
  return `<svg width="${width}" height="${height}" font-family="${Draw.FONT}" role="img" aria-label="${Logic.toText(output.expr)}">${text.draw(0, 4)}</svg>`;
}

// Working out a shorter form takes a moment on big equations, so it waits for
// a pause in typing and remembers what it already found.
const found = new Map();
function showSuggestions() {
  const box = $('suggestions');
  box.replaceChildren();
  for (const output of parsed.outputs) {
    const line = writeLine(output.name, output.expr);
    if (state.dismissed.includes(line)) continue;
    if (!found.has(line)) found.set(line, Logic.shorter(output.expr));
    const expr = found.get(line);
    if (!expr) continue;
    const card = document.createElement('article');
    card.className = 'suggestion';
    card.innerHTML = `<h2></h2><dl><div><dt></dt><dd>${equationSvg(output)}</dd></div><div><dt></dt><dd>${equationSvg({ name: output.name, expr })}</dd></div></dl><div class="actions"><button class="primary"></button><button></button></div>`;
    card.querySelector('h2').textContent = t('{name} can be shorter', { name: output.name });
    const [current, shorter] = card.querySelectorAll('dt');
    current.textContent = t('Yours');
    shorter.textContent = t('Shorter');
    const [use, keep] = card.querySelectorAll('button');
    use.textContent = t('Use it');
    keep.textContent = t('Keep mine');
    use.addEventListener('click', () => {
      const lines = state.source.split('\n');
      lines[output.line] = writeLine(output.name, expr);
      replaceSource(lines.join('\n'), { keepTable: true });
    });
    keep.addEventListener('click', () => {
      state.dismissed = [...state.dismissed, line].slice(-200);
      save();
      showSuggestions();
    });
    box.append(card);
  }
}

// Goes through the editor when it is visible, so that undo works.
function replaceSource(text, options) {
  const source = $('source');
  if (state.tab === 'equations') {
    source.focus();
    source.select();
    updateOptions = options;
    document.execCommand('insertText', false, text);
    updateOptions = undefined;
  }
  if (source.value !== text || state.source !== text) {
    source.value = text;
    state.source = text;
    update(options);
  }
}
let updateOptions;

let pause;
function update({ keepTable = false } = {}) {
  parsed = Logic.parse(state.source, state.table?.inputs);
  if (!keepTable || !state.table) state.table = tableFromEquations();
  $('errors').replaceChildren(...parsed.errors.map(({ line, message, values }) => {
    const item = document.createElement('li');
    item.textContent = t('Line {n}: {message}', { n: line + 1, message: t(message, values) });
    return item;
  }));
  const empty = !parsed.outputs.length;
  $('empty').hidden = !empty;
  $('open-export').disabled = empty;
  $('drawing').innerHTML = empty ? '' : picture().svg;
  if (state.tab === 'table') showTable();
  clearTimeout(pause);
  $('suggestions').replaceChildren();
  pause = setTimeout(showSuggestions, 350);
  save();
}

// ---- Export ----

function exportPicture() {
  const table = state.withTable && state.table?.outputs ? state.table : null;
  return picture({ equations: state.withEquations, table, transparent: state.transparent });
}

const svgUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

async function toPng({ svg, width, height }) {
  const image = new Image();
  image.src = svgUrl(svg);
  await image.decode();
  // Three times the size on screen stays sharp in print. Huge drawings go
  // lower: a canvas has a maximum size.
  const scale = Math.min(3, 16000 / Math.max(width, height), Math.sqrt(2e8 / (width * height)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  return new Uint8Array(await blob.arrayBuffer());
}

function showPreview() {
  const image = new Image();
  image.alt = t('Preview');
  image.src = svgUrl(exportPicture().svg);
  $('preview').replaceChildren(image);
  setStatus('');
}

function setStatus(text, failed = false) {
  $('export-status').textContent = text;
  $('export-status').classList.toggle('error', failed);
}

async function run(action) {
  try {
    const message = await action();
    if (message) setStatus(message);
  } catch (error) {
    console.error(error);
    setStatus(t('That did not work. Try again, or pick another folder.'), true);
  }
}

async function saveAs(extension) {
  const name = parsed.outputs.length === 1 ? parsed.outputs[0].name : 'circuit';
  const image = exportPicture();
  const data = extension === 'svg' ? image.svg : await toPng(image);
  const file = await nandor.saveImage({ name, extension, data });
  return file && t('Saved to {file}', { file });
}

// ---- Events ----

function showTab(tab) {
  state.tab = tab;
  for (const name of ['equations', 'table']) {
    $(name).hidden = name !== tab;
    $(`tab-${name}`).setAttribute('aria-selected', name === tab);
  }
  if (tab === 'table') showTable();
  save();
}

function showLayout() {
  for (const button of $('layout').children) button.setAttribute('aria-pressed', Boolean(button.dataset.together) === state.together);
}

function openExport() {
  if (!parsed.outputs.length || document.querySelector('dialog[open]')) return;
  $('with-equations').checked = state.withEquations;
  $('with-table').checked = state.withTable && Boolean(state.table?.outputs);
  $('with-table').disabled = !state.table?.outputs;
  $('transparent').checked = state.transparent;
  showPreview();
  $('export').showModal();
}

function openSettings() {
  if (document.querySelector('dialog[open]')) return;
  document.querySelector(`[name=symbols][value=${state.symbols}]`).checked = true;
  $('settings').showModal();
}

$('source').addEventListener('input', () => {
  state.source = $('source').value;
  update(updateOptions);
});

for (const button of document.querySelectorAll('[data-insert]')) {
  button.addEventListener('mousedown', (event) => event.preventDefault()); // keep the cursor where it is
  button.addEventListener('click', () => {
    const source = $('source');
    source.focus();
    const picked = source.value.slice(source.selectionStart, source.selectionEnd);
    const brackets = button.dataset.insert === '()';
    document.execCommand('insertText', false, brackets ? `(${picked})` : button.dataset.insert);
    if (brackets && !picked) source.selectionStart = source.selectionEnd -= 1;
  });
}

$('examples').append(new Option(t('Examples'), ''), ...EXAMPLES.map(([name], i) => new Option(t(name), i)));
$('examples').addEventListener('change', () => {
  const example = EXAMPLES[$('examples').value];
  $('examples').value = '';
  if (!example) return;
  showTab('equations');
  replaceSource(example[1]);
});

$('tab-equations').addEventListener('click', () => showTab('equations'));
$('tab-table').addEventListener('click', () => showTab('table'));
for (const field of ['inputs', 'outputs']) $(field).addEventListener('change', () => editNames(field));
for (const field of ['inputs', 'outputs']) $(field).addEventListener('keydown', (event) => event.key === 'Enter' && $(field).blur());

$('grid').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const { row, output: index } = button.dataset;
  const output = state.table.outputs[index];
  output.values[row] = { 0: 1, 1: 'X', X: 0 }[output.values[row]];
  equationsFromTable(output.name);
  document.querySelector(`#grid [data-row="${row}"][data-output="${index}"]`).focus();
});

$('layout').addEventListener('click', (event) => {
  if (!event.target.matches('button')) return;
  state.together = Boolean(event.target.dataset.together);
  showLayout();
  update({ keepTable: true });
});

$('open-settings').addEventListener('click', openSettings);
for (const input of document.querySelectorAll('[name=symbols]')) {
  input.addEventListener('change', () => {
    state.symbols = input.value;
    update({ keepTable: true });
  });
}
for (const sample of document.querySelectorAll('[data-sample]')) sample.innerHTML = Draw.sample(sample.dataset.sample === 'european');

$('open-export').addEventListener('click', openExport);
for (const [id, key] of [['with-equations', 'withEquations'], ['with-table', 'withTable'], ['transparent', 'transparent']]) {
  $(id).addEventListener('change', () => {
    state[key] = $(id).checked;
    save();
    showPreview();
  });
}
$('save-png').addEventListener('click', () => run(() => saveAs('png')));
$('save-svg').addEventListener('click', () => run(() => saveAs('svg')));
$('copy').addEventListener('click', () => run(async () => {
  await nandor.copyImage(await toPng(exportPicture()));
  return t('Copied. Paste it in your document.');
}));

for (const button of document.querySelectorAll('[data-close]')) button.addEventListener('click', () => button.closest('dialog').close());

document.addEventListener('keydown', (event) => {
  if (!(nandor.platform === 'darwin' ? event.metaKey : event.ctrlKey)) return;
  if (event.key === 'e') openExport();
  else if (event.key === ',') openSettings();
  else return;
  event.preventDefault();
});

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', showSuggestions);

translatePage();
document.body.classList.toggle('mac', nandor.platform === 'darwin');
$('source').value = state.source;
showLayout();
update({ keepTable: true });
showTab(state.tab);
