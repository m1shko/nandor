// Turns parsed equations into an SVG drawing. Nothing here touches the page:
// the caller gives `measure(text, size, bold)`, the width of a text.
//
// How a circuit is laid out: the inputs run down on the left, with their
// inverted copy next to them. Each gate then takes its own horizontal band, in
// the column right after its deepest input, so wires never go through a gate.
(function (root) {
  const Logic = typeof module !== 'undefined' ? require('./logic.js') : root.Logic;

  const INK = '#161A26';
  const BLUE = '#1F3FA8';
  const PAPER = '#FFFFFF';
  const RULE = '#C9CDD8';
  const FONT = "Verdana, 'DejaVu Sans', sans-serif";

  const GATE_WIDTH = 86; // the widest gate, without its bubble
  const BUBBLE = 6;
  const TOP = 142; // where gates start, below the input names and inverters
  const TOP_PLAIN = 58; // the same without inverters
  const ROW = 26; // height of a lone wire
  const GAP = 18; // between two inputs of a gate that has gates behind it
  const JOG = 11; // between two vertical wires side by side
  const EQUATION_SIZE = 20;
  const EQUATION_WIDTH = 400; // longer equations go on several lines

  const escape = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const r = (n) => Math.round(n * 100) / 100;
  const pinStep = (count) => (count === 2 ? 31 : 22);
  const gateHeight = (count) => Math.max(62, (count - 1) * pinStep(count) + 26);

  // ---- Text: names with their index, equations with their bars ----

  // e2 → e and ₂, A_in → A and ᵢₙ
  function splitName(name) {
    const match = /^(\p{L}+)(?:_?(\d+)|_(.+))?$/u.exec(name);
    return match ? [match[1], match[2] || match[3] || ''] : [name, ''];
  }

  // Each piece knows its width `w`, its height above the line `up`, and how to
  // draw itself at (x, y).
  function pieces(measure, size, color, bold) {
    const weight = bold ? ' font-weight="700"' : '';
    const label = (text, fontSize, dy = 0) => ({
      w: measure(text, fontSize, bold),
      up: size * 0.76,
      draw: (x, y) => `<text x="${r(x)}" y="${r(y + dy)}" font-size="${fontSize}"${weight} fill="${color}" xml:space="preserve">${escape(text)}</text>`,
    });
    const row = (items) => ({
      w: items.reduce((sum, item) => sum + item.w, 0),
      up: Math.max(0, ...items.map((item) => item.up)),
      draw: (x, y) => {
        let at = x;
        return items.map((item) => {
          const svg = item.draw(at, y);
          at += item.w;
          return svg;
        }).join('');
      },
    });
    const bar = (item) => ({
      w: item.w + 2,
      up: item.up + size * 0.3,
      draw: (x, y) => {
        const top = r(y - item.up - size * 0.16);
        return `${item.draw(x + 1, y)}<path d="M${r(x + 1)} ${top}H${r(x + item.w + 1)}" stroke="${color}" stroke-width="${r(size * 0.085)}" fill="none"/>`;
      },
    });
    const text = (value) => label(value, size);
    const name = (value) => {
      const [stem, index] = splitName(value);
      return index ? row([text(stem), label(index, r(size * 0.68), size * 0.24)]) : text(stem);
    };
    const expression = (node) => {
      if (node.op === 'const') return text(String(node.value));
      if (node.op === 'var') return node.neg ? bar(name(node.name)) : name(node.name);
      const body = row(terms(node));
      return node.neg ? bar(body) : body;
    };
    const SIGN = { and: '·', or: ' + ', xor: ' ⊕ ' };
    // One piece per operand, each but the first starting with its sign.
    const terms = (node) => node.args.map((arg, i) => {
      const inner = expression(arg);
      const shown = Logic.needsBrackets(arg, node) ? row([text('('), inner, text(')')]) : inner;
      return i ? row([text(SIGN[node.op]), shown]) : shown;
    });
    return { text, name, row, expression, terms };
  }

  function equation(output, measure, { size = EQUATION_SIZE, color = BLUE, maxWidth = EQUATION_WIDTH, bold = true, label = true } = {}) {
    const make = pieces(measure, size, color, bold);
    const head = label ? make.row([make.name(output.name), make.text(' = ')]) : make.row([]);
    const parts = output.expr.args && !output.expr.neg ? make.terms(output.expr) : [make.expression(output.expr)];
    const lines = [[]];
    let used = head.w;
    for (const part of parts) {
      if (lines.at(-1).length && used + part.w > maxWidth) {
        lines.push([]);
        used = head.w;
      }
      lines.at(-1).push(part);
      used += part.w;
    }
    const rows = lines.map((items) => make.row(items));
    const width = head.w + Math.max(...rows.map((item) => item.w));
    const tops = [];
    let height = 0;
    rows.forEach((item, i) => {
      height += Math.max(item.up, i ? 0 : head.up) + (i ? size * 0.75 : 0);
      tops.push(height);
    });
    return {
      width,
      height: height + size * 0.32,
      draw: (x, y) => head.draw(x, y + tops[0]) + rows.map((item, i) => item.draw(x + head.w, y + tops[i])).join(''),
    };
  }

  // ---- Gates ----

  // Where the back of an OR gate is, at height y: its wires end on the curve.
  const backCurve = (y, height) => 60 * (y / height) * (1 - y / height);

  // Returns the drawing, where each wire ends, and where the output starts.
  function drawGate(node, x, y, height, european) {
    const path = (d) => `<path d="${d}"/>`;
    const middle = y + height / 2;
    let svg;
    let width;
    let pin = () => x;
    if (european) {
      width = 58;
      const sign = { and: '&', or: '≥1', xor: '=1' }[node.op];
      svg = `${path(`M${r(x)} ${r(y)}h${width}v${r(height)}h-${width}Z`)}<text x="${r(x + width / 2)}" y="${r(y + 24)}" font-size="17" text-anchor="middle" fill="${INK}" stroke="none">${escape(sign)}</text>`;
    } else if (node.op === 'and') {
      width = 77;
      svg = path(`M${r(x)} ${r(y)}h46a31 ${r(height / 2)} 0 0 1 0 ${r(height)}h-46Z`);
    } else {
      width = GATE_WIDTH;
      const h = height;
      svg = path(`M${r(x)} ${r(y)}h12q50 0 ${width - 12} ${r(h / 2)}q-${width - 62} ${r(h / 2)} -${width - 12} ${r(h / 2)}h-12q30 -${r(h / 2)} 0 -${r(h)}Z`);
      let shift = 0;
      if (node.op === 'xor') {
        shift = -10;
        svg += path(`M${r(x + shift)} ${r(y)}q30 ${r(h / 2)} 0 ${r(h)}`);
      }
      pin = (at) => x + shift + backCurve(at - y, h);
    }
    let out = x + width;
    if (node.neg) {
      svg += `<circle cx="${r(out + BUBBLE)}" cy="${r(middle)}" r="${BUBBLE}"/>`;
      out += BUBBLE * 2;
    }
    return { svg, pin, out };
  }

  function drawInverter(x, y, european) {
    if (european) {
      return `<path d="M${x - 15} ${y}h30v32h-30Z"/><text x="${x}" y="${y + 22}" font-size="15" text-anchor="middle" fill="${INK}" stroke="none">1</text><circle cx="${x}" cy="${y + 32 + BUBBLE}" r="${BUBBLE}"/>`;
    }
    return `<path d="M${x - 18} ${y}h36l-18 32Z"/><circle cx="${x}" cy="${y + 32 + BUBBLE}" r="${BUBBLE}"/>`;
  }

  // ---- Layout ----

  // Gives each wire and gate its height on the page, starting from `top`.
  function place(node, top) {
    if (!node.args) return { node, top, height: ROW, y: top + ROW / 2, column: 0 };
    const count = node.args.length;
    const body = gateHeight(count);
    const pins = (middle) => node.args.map((_, i) => middle + (i - (count - 1) / 2) * pinStep(count));
    if (node.args.every((arg) => !arg.args)) {
      const y = top + body / 2;
      const ends = pins(y);
      const children = node.args.map((arg, i) => ({ node: arg, y: ends[i], column: 0 }));
      return { node, top, height: body, body, y, column: 1, children, pins: ends };
    }
    const lay = (from) => {
      let at = from;
      return node.args.map((arg) => {
        const child = place(arg, at);
        at += child.height + GAP;
        return child;
      });
    };
    let children = lay(top);
    const inner = children.at(-1).top + children.at(-1).height - top;
    const height = Math.max(inner, body);
    if (height > inner) children = lay(top + (height - inner) / 2);
    const wanted = (children[0].y + children.at(-1).y) / 2;
    const y = Math.min(Math.max(wanted, top + body / 2), top + height - body / 2);
    return { node, top, height, body, y, column: 1 + Math.max(...children.map((child) => child.column)), children, pins: pins(y) };
  }

  // Wires that change height before a gate each get their own lane, ordered so
  // that they never cross each other.
  function lanes(spot) {
    const moves = spot.children.map((child, i) => {
      const distance = spot.pins[i] - child.y;
      return Math.abs(distance) < 0.5 ? 0 : Math.sign(distance);
    });
    const down = moves.filter((move) => move > 0).length;
    let seenDown = 0;
    let seenUp = 0;
    const up = moves.filter((move) => move < 0).length;
    return moves.map((move) => {
      if (move > 0) return (seenDown += 1); // the highest is closest to the gate
      if (move < 0) return up - (seenUp += 1) + 1; // the lowest is closest
      return 0;
    }).concat(Math.max(down, up));
  }

  const walk = (spot, visit) => {
    visit(spot);
    (spot.children || []).forEach((child) => walk(child, visit));
  };

  function invertedNames(node, found = new Set()) {
    if (node.op === 'var' && node.neg) found.add(node.name);
    (node.args || []).forEach((arg) => invertedNames(arg, found));
    return found;
  }

  // One set of inputs with one or more outputs. Returns { width, height, svg }.
  function circuit(outputs, options) {
    const { measure, european, order, equations, inverted: withInverter } = options;
    const texts = outputs.map((output) => (equations ? equation(output, measure) : null));
    const constants = outputs.some((output) => output.expr.op === 'const');

    // Heights first: every output gets its own band.
    const anyInput = outputs.some((output) => Logic.variables(output.expr).size);
    let top = 20;
    if (anyInput) top = outputs.some((output) => invertedNames(output.expr).size) ? TOP : TOP_PLAIN;
    const spots = outputs.map((output, i) => {
      const spot = place(output.expr, top);
      // A tall equation pushes the bands apart instead of overlapping.
      const needed = Math.max(40, texts[i] ? texts[i].height : 0);
      const missing = needed - spot.height;
      if (missing > 0) {
        walk(spot, (item) => {
          item.y += missing / 2;
          if (item.top !== undefined) item.top += missing / 2;
          if (item.pins) item.pins = item.pins.map((pin) => pin + missing / 2);
        });
      }
      top += Math.max(spot.height, needed) + 34;
      return spot;
    });
    const height = top - 34 + 16;

    // Which inputs are used straight, inverted, and at what heights.
    const taps = new Map();
    spots.forEach((spot) => walk(spot, ({ node, y }) => {
      if (node.op !== 'var') return;
      if (!taps.has(node.name)) taps.set(node.name, { plain: [], inverted: [] });
      taps.get(node.name)[node.neg ? 'inverted' : 'plain'].push(y);
    }));

    const wires = [];
    const shapes = [];
    const dots = [];
    const labels = [];
    const names = pieces(measure, 19, INK, true);
    const small = pieces(measure, 16, BLUE, false);
    const railX = new Map();
    let x = 8;
    for (const name of Logic.sortInputs(taps.keys(), order)) {
      const { plain, inverted } = taps.get(name);
      const title = names.name(name);
      const rail = x + Math.max(title.w / 2, 10);
      let right = rail + title.w / 2;
      labels.push(title.draw(rail - title.w / 2, 19));
      const drop = (at, from, ys) => {
        const sorted = [...new Set(ys)].sort((a, b) => a - b);
        wires.push(`M${r(at)} ${from}V${r(sorted.at(-1))}`);
        sorted.slice(0, -1).forEach((y) => dots.push([at, y]));
      };
      if (plain.length) drop(rail, 31, plain);
      const entry = { plain: rail };
      if (inverted.length) {
        const at = Math.round(rail) + 56;
        entry.inverted = at;
        wires.push(plain.length ? `M${r(rail)} 54H${at}` : `M${r(rail)} 31V54H${at}`);
        if (plain.length) dots.push([rail, 54]);
        shapes.push(drawInverter(at, 54, european));
        drop(at, 54 + 32 + BUBBLE * 2, inverted);
        const note = small.expression({ op: 'var', name, neg: true });
        labels.push(note.draw(at + 9, 124));
      }
      // Leave room for the inverter even when only another circuit of the
      // picture has it, so that the inputs line up from one to the next.
      if (withInverter.has(name)) right = Math.round(rail) + 65 + small.expression({ op: 'var', name, neg: true }).w;
      railX.set(name, entry);
      x = right + 30;
    }

    // Then columns, each as wide as its busiest gate needs.
    const columns = Math.max(0, ...spots.map((spot) => spot.column));
    const room = Array.from({ length: columns + 1 }, () => 0);
    spots.forEach((spot) => walk(spot, (item) => {
      if (item.children) room[item.column] = Math.max(room[item.column], lanes(item).at(-1));
    }));
    const left = [0];
    let edge = anyInput ? x - 6 : 8;
    for (let column = 1; column <= columns; column += 1) {
      left[column] = edge + 26 + room[column] * JOG + (column === 1 ? 10 : 0);
      edge = left[column] + GATE_WIDTH + BUBBLE * 2;
    }
    const tagX = edge + (constants && !anyInput ? 40 : 36);

    // Draws what feeds a wire, and returns where that wire starts.
    const source = (spot) => {
      const { node, y } = spot;
      if (node.op === 'const') {
        const value = names.text(String(node.value));
        const at = tagX - 40;
        labels.push(value.draw(at - value.w - 6, y + 7));
        return at;
      }
      if (node.op === 'var') return railX.get(node.name)[node.neg ? 'inverted' : 'plain'];
      const gateX = left[spot.column];
      const gate = drawGate(node, gateX, spot.y - spot.body / 2, spot.body, european);
      shapes.push(gate.svg);
      const lane = lanes(spot);
      spot.children.forEach((child, i) => {
        const from = source(child);
        const pin = spot.pins[i];
        const end = r(gate.pin(pin));
        if (!lane[i]) wires.push(`M${r(from)} ${r(pin)}H${end}`);
        else wires.push(`M${r(from)} ${r(child.y)}H${r(gateX - 12 - lane[i] * JOG)}V${r(pin)}H${end}`);
      });
      return gate.out;
    };

    const tagNames = pieces(measure, 16, INK, true);
    const tagWidth = Math.max(...outputs.map((output) => tagNames.name(output.name).w)) + 26;
    let width = tagX + tagWidth + 18;
    spots.forEach((spot, i) => {
      const from = source(spot);
      const { y } = spot;
      wires.push(`M${r(from)} ${r(y)}H${r(tagX)}`);
      shapes.push(`<path d="M${r(tagX)} ${r(y - 16)}h${r(tagWidth)}l18 16l-18 16h-${r(tagWidth)}Z"/>`);
      const name = tagNames.name(outputs[i].name);
      labels.push(name.draw(tagX + (tagWidth - name.w) / 2 + 3, y + 5));
      if (texts[i]) labels.push(texts[i].draw(tagX + tagWidth + 48, y - texts[i].height / 2));
      if (texts[i]) width = Math.max(width, tagX + tagWidth + 48 + texts[i].width);
    });

    const svg = `<g fill="none" stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${wires.join('')}"/>${shapes.join('')}</g>`
      + `<g fill="${INK}">${dots.map(([cx, cy]) => `<circle cx="${r(cx)}" cy="${r(cy)}" r="4.5"/>`).join('')}</g>${labels.join('')}`;
    return { width: width + 8, height, svg };
  }

  function truthTable({ inputs, outputs }, measure) {
    const head = pieces(measure, 16, INK, true);
    const cell = pieces(measure, 15, INK, false);
    const columns = [...inputs, ...outputs.map((output) => output.name)].map((name) => {
      const title = head.name(name);
      return { title, w: Math.max(34, title.w + 16) };
    });
    const width = columns.reduce((sum, column) => sum + column.w, 0);
    const rows = 2 ** inputs.length;
    const row = 24;
    let svg = '';
    let x = 0;
    columns.forEach((column, c) => {
      svg += column.title.draw(x + (column.w - column.title.w) / 2, 20);
      for (let i = 0; i < rows; i += 1) {
        const value = cell.text(String(c < inputs.length ? Logic.bit(i, c, inputs.length) : outputs[c - inputs.length].values[i]));
        svg += value.draw(x + (column.w - value.w) / 2, 32 + i * row + 18);
      }
      x += column.w;
      if (c === inputs.length - 1) svg += `<path d="M${r(x)} 2V${32 + rows * row}" stroke="${INK}" stroke-width="1.5"/>`;
    });
    svg += `<path d="M0 31H${r(width)}" stroke="${INK}" stroke-width="1.5"/>`;
    return { width, height: 34 + rows * row, svg };
  }

  // The whole picture.
  //   outputs       [{ name, expr }]
  //   european      rectangles (&, ≥1, =1) instead of the American shapes
  //   together      one circuit for all the outputs instead of one each
  //   equations     write each equation next to its output
  //   table         { inputs, outputs: [{ name, values }] } to add a truth table
  //   transparent   no white background
  //   order         input names, in the order to draw them
  function draw(outputs, options) {
    const groups = options.together ? [outputs] : outputs.map((output) => [output]);
    const inverted = new Set(outputs.flatMap((output) => [...invertedNames(output.expr)]));
    const blocks = groups.filter((group) => group.length).map((group) => circuit(group, { ...options, inverted }));
    const margin = 24;
    const space = 30;
    const width = Math.max(0, ...blocks.map((block) => block.width));
    let y = margin;
    let body = '';
    blocks.forEach((block, i) => {
      if (i) {
        body += `<path d="M${margin} ${r(y + space / 2)}H${r(margin + width)}" stroke="${RULE}" stroke-width="1.5"/>`;
        y += space;
      }
      body += `<g transform="translate(${margin} ${r(y)})">${block.svg}</g>`;
      y += block.height;
    });
    let totalWidth = width + margin * 2;
    let totalHeight = y + margin;
    if (options.table) {
      const table = truthTable(options.table, options.measure);
      body += `<g transform="translate(${r(totalWidth + 16)} ${margin})">${table.svg}</g>`;
      totalWidth += 16 + table.width + margin;
      totalHeight = Math.max(totalHeight, table.height + margin * 2);
    }
    const w = Math.ceil(totalWidth);
    const h = Math.ceil(totalHeight);
    const background = options.transparent ? '' : `<rect width="${w}" height="${h}" fill="${PAPER}"/>`;
    return {
      width: w,
      height: h,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${FONT}">${background}${body}</svg>`,
    };
  }

  // A small AND and OR, to show a style in the settings.
  function sample(european) {
    const gates = ['and', 'or'].map((op, i) => drawGate({ op }, 4 + i * 110, 4, 62, european).svg).join('');
    return `<svg width="84" height="30" viewBox="0 0 204 70" font-family="${FONT}" aria-hidden="true"><g fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round">${gates}</g></svg>`;
  }

  const api = { draw, equation, sample, FONT, _layout: { place, lanes, walk } };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Draw = api;
})(globalThis);
