const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/renderer/logic.js');

const expr = (text) => L.parseExpression(text);
const text = (source) => L.toText(expr(source));
const table = (source, inputs) => L.truthTable(expr(source), inputs).join('');

test('every way to write an operator gives the same circuit', () => {
  const expected = text('/a·b + c');
  for (const source of ["a'b + c", 'a’ b + c', '!a & b | c', '!a && b || c', '~a*b+c', 'NOT a AND b OR c', '¬a∧b∨c', '/a.b+c']) {
    assert.equal(text(source), expected, source);
  }
  assert.equal(text('a nand b'), '/(a·b)');
  assert.equal(text('a nor b'), '/(a + b)');
  assert.equal(text('a xnor b'), '/(a ⊕ b)');
});

test('precedence is NOT, AND, XOR, OR', () => {
  const abc = ['a', 'b', 'c'];
  assert.equal(table('a + b·c', abc), table('a + (b·c)', abc));
  assert.equal(table('a ^ b·c', abc), table('a ^ (b·c)', abc));
  assert.equal(table('a + b ^ c', abc), table('a + (b ^ c)', abc));
});

test('names: e2e1 and AB are products, Cin is one name, known names stay whole', () => {
  assert.equal(text('e2e1'), 'e2·e1');
  assert.equal(text('AB + C'), 'A·B + C');
  assert.equal(text("AB'"), 'A·/B');
  assert.equal(text('Cin·a'), 'Cin·a');
  assert.deepEqual([...L.variables(L.parse('S = EN·a', ['EN']).outputs[0].expr)], ['EN', 'a']);
});

test('mistakes are reported on their line, the rest still works', () => {
  const { outputs, errors } = L.parse('S = a +\nT = a·b\n3x = a\nT = b\nU = (a\nV = a)\nW = a $ b\nY = 2');
  assert.deepEqual(outputs.map((o) => o.name), ['T']);
  assert.deepEqual(errors.map((e) => e.line), [0, 2, 3, 4, 5, 6, 7]);
});

test('an output can use another one, but not itself', () => {
  const { outputs } = L.parse('P = a ^ b\nS = P ^ c');
  assert.equal(L.toText(outputs[1].expr), 'a ⊕ b ⊕ c');
  assert.equal(L.parse('Q = /R\nR = /Q').errors.length, 2);
});

test('inputs go from the highest bit down', () => {
  assert.deepEqual(L.sortInputs(['e0', 'e2', 'e1']), ['e2', 'e1', 'e0']);
  assert.deepEqual(L.sortInputs(['Cin', 'B', 'A']), ['A', 'B', 'Cin']);
  assert.deepEqual(L.sortInputs(['a', 'b'], ['b', 'a']), ['b', 'a']);
});

test('shorter forms', () => {
  const shorter = (source) => {
    const found = L.shorter(expr(source));
    return found && L.toText(found);
  };
  assert.equal(shorter('a·b + a·/b·c'), 'a·(b + c)');
  assert.equal(shorter('a·/b + /a·b'), 'a ⊕ b');
  assert.equal(shorter('a + /a'), '1');
  assert.equal(shorter('a·b + a·/b'), 'a');
  assert.equal(shorter('/e2·e1 + e2·/e1·/e0'), null);
  assert.equal(shorter('a ^ b'), null);
  assert.equal(shorter('a'), null);
});

test('X rows are used when they help', () => {
  assert.equal(L.toText(L.sumOfProducts([0, 1, 'X', 1], ['a', 'b'])), 'b');
  assert.equal(L.toText(L.sumOfProducts([0, 0, 'X', 1], ['a', 'b'])), 'a');
});

test('random functions: simplified forms and their text keep the same table', () => {
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let round = 0; round < 400; round += 1) {
    const inputs = ['a', 'b', 'c', 'd', 'e'].slice(0, 1 + (round % 5));
    const values = Array.from({ length: 2 ** inputs.length }, () => (random() < 0.5 ? 1 : 0));
    for (const form of [L.sumOfProducts(values, inputs), L.productOfSums(values, inputs)]) {
      assert.deepEqual(L.truthTable(form, inputs), values);
      assert.deepEqual(L.truthTable(expr(L.toText(form)), inputs), values);
      const found = L.shorter(form);
      if (found) assert.deepEqual(L.truthTable(found, inputs), values);
    }
  }
});

test('eight inputs stay fast', () => {
  let seed = 3;
  const inputs = 'abcdefgh'.split('');
  const values = Array.from({ length: 256 }, () => ((seed = (seed * 48271) % 2147483647) % 2));
  const start = performance.now();
  assert.deepEqual(L.truthTable(L.sumOfProducts(values, inputs), inputs), values);
  const took = performance.now() - start;
  console.log(`8 random inputs: ${Math.round(took)} ms`);
  assert.ok(took < 3000);
});
