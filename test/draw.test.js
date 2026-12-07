const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/renderer/logic.js');
const D = require('../src/renderer/draw.js');

const measure = (text, size) => text.length * size * 0.65;

// A random nested expression, to try layouts nobody would think of.
function randomExpression(random, depth) {
  if (!depth || random() < 0.3) return (random() < 0.4 ? '/' : '') + 'abcd'[Math.floor(random() * 4)];
  const count = 2 + Math.floor(random() * 3);
  const sign = random() < 0.15 ? '^' : random() < 0.5 ? '+' : '·';
  return `${random() < 0.2 ? '/' : ''}(${Array.from({ length: count }, () => randomExpression(random, depth - 1)).join(sign)})`;
}

test('gates never overlap and wires before a gate never cross', () => {
  let seed = 11;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let round = 0; round < 500; round += 1) {
    const spot = D._layout.place(L.parseExpression(randomExpression(random, 4)), 0);
    const gates = [];
    D._layout.walk(spot, (item) => {
      if (!item.children) return;
      gates.push(item);
      assert.ok(item.y - item.body / 2 >= item.top - 0.01 && item.y + item.body / 2 <= item.top + item.height + 0.01);
      const lane = D._layout.lanes(item);
      item.children.forEach((a, i) => item.children.forEach((b, j) => {
        if (i === j || !lane[i]) return;
        const low = Math.min(a.y, item.pins[i]);
        const high = Math.max(a.y, item.pins[i]);
        const inside = (y) => y > low + 0.01 && y < high - 0.01;
        // b comes in at its own height until its lane, then at its pin's height.
        if (inside(b.y)) assert.ok(lane[b === a ? i : j] > lane[i], 'crosses an incoming wire');
        if (inside(item.pins[j])) assert.ok(lane[j] && lane[j] < lane[i], 'crosses an outgoing wire');
      }));
    });
    for (const a of gates) for (const b of gates) {
      if (a === b || a.column !== b.column) continue;
      assert.ok(Math.abs(a.y - b.y) >= (a.body + b.body) / 2, 'gates overlap');
    }
  }
});

test('draws every kind of output, in both styles', () => {
  const { outputs } = L.parse('s2 = /e2·e1 + e2·/e1·/e0\nP = a ^ b nor c\nN = /a\nOne = 1\nB = a');
  for (const european of [false, true]) for (const together of [false, true]) {
    const { svg, width, height } = D.draw(outputs, { measure, european, together, equations: true });
    assert.ok(width > 0 && height > 0);
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
  }
  assert.doesNotMatch(D.draw(outputs, { measure, transparent: true }).svg, /<rect/);
});
