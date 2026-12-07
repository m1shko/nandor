// Boolean algebra: parsing equations, truth tables, finding shorter forms.
// Plain script in the interface, require() in the tests.
//
// An expression is one of:
//   { op: 'const', value }            0 or 1
//   { op: 'var', name, neg }          a variable, inverted when neg is true
//   { op: 'and'|'or'|'xor', args, neg }  a gate, with an inverted output when neg
(function (root) {
  const MAX_INPUTS = 8; // simplification and truth tables stop there
  const NAME = /^\p{L}+(?:\d+|_[\p{L}\d]+)?$/u;
  const KEYWORDS = { NOT: 'not', AND: 'and', OR: 'or', XOR: 'xor', NAND: 'nand', NOR: 'nor', XNOR: 'xnor' };
  const SYMBOLS = {
    '/': 'not', '!': 'not', '~': 'not', '¬': 'not',
    '.': 'and', '·': 'and', '*': 'and', '&': 'and', '∧': 'and', '×': 'and', '⋅': 'and',
    '+': 'or', '|': 'or', '∨': 'or',
    '^': 'xor', '⊕': 'xor',
    '(': '(', ')': ')', "'": 'prime', '’': 'prime', '′': 'prime',
  };

  // Messages are looked up in i18n.js, so they keep their values apart.
  class LogicError extends Error {
    constructor(message, values = {}) {
      super(message);
      this.values = values;
    }
  }

  const isName = (text) => NAME.test(text) && !(text.toUpperCase() in KEYWORDS);

  const constant = (value) => ({ op: 'const', value: value ? 1 : 0 });
  const variable = (name, neg = false) => ({ op: 'var', name, neg });
  const negate = (node) => (node.op === 'const' ? constant(!node.value) : { ...node, neg: !node.neg });

  // Builds a gate, dropping constants: a·1 is a, a+1 is 1.
  function gate(op, args) {
    const kept = args.filter((arg) => arg.op !== 'const');
    const ones = args.filter((arg) => arg.op === 'const' && arg.value).length;
    const zeros = args.length - kept.length - ones;
    if (op === 'and' && zeros) return constant(0);
    if (op === 'or' && ones) return constant(1);
    const flip = op === 'xor' && ones % 2 === 1;
    let node;
    if (!kept.length) node = constant(op === 'and');
    else node = kept.length === 1 ? kept[0] : { op, args: kept, neg: false };
    return flip ? negate(node) : node;
  }

  // `known` holds names that stay whole. Any other run of capitals is a
  // product, the way textbooks write it: AB means A·B.
  function tokenize(text, known) {
    const tokens = [];
    let i = 0;
    while (i < text.length) {
      const rest = text.slice(i);
      const space = /^\s+/.exec(rest);
      if (space) {
        i += space[0].length;
        continue;
      }
      const word = /^\p{L}+(?:\d+|_[\p{L}\d]+)?/u.exec(rest);
      if (word) {
        const name = word[0];
        i += name.length;
        const letters = /^\p{Lu}{2,}/u.exec(name);
        if (known.has(name)) tokens.push({ type: 'name', text: name });
        else if (name.toUpperCase() in KEYWORDS) tokens.push({ type: KEYWORDS[name.toUpperCase()], text: name });
        else if (letters && /^\p{Lu}+(\d|_|$)/u.test(name)) {
          // ABC → A B C, AB1 → A B1
          const run = letters[0];
          for (const letter of run.slice(0, -1)) tokens.push({ type: 'name', text: letter });
          tokens.push({ type: 'name', text: run.at(-1) + name.slice(run.length) });
        } else tokens.push({ type: 'name', text: name });
        continue;
      }
      const digits = /^\d+/.exec(rest);
      if (digits) {
        if (digits[0] !== '0' && digits[0] !== '1') throw new LogicError('“{text}” is not a value: use 0 or 1.', { text: digits[0] });
        tokens.push({ type: 'const', text: digits[0] });
        i += digits[0].length;
        continue;
      }
      const char = String.fromCodePoint(rest.codePointAt(0));
      if (!SYMBOLS[char]) throw new LogicError('“{text}” is not recognized.', { text: char });
      tokens.push({ type: SYMBOLS[char], text: char });
      i += char.length;
      if ((char === '&' || char === '|') && text[i] === char) i += 1; // && and ||
    }
    return tokens;
  }

  // From loosest to tightest: OR, XOR, AND, NOT.
  function parseExpression(text, known = new Set()) {
    const tokens = tokenize(text, known);
    let pos = 0;
    const peek = () => tokens[pos]?.type;

    const startsFactor = () => ['name', 'const', '(', 'not'].includes(peek());

    function chain(next, op, inverted, implicit) {
      let left = next();
      let open = null; // operands of the gate being collected
      const close = () => {
        if (open) left = gate(op, open);
        open = null;
      };
      for (;;) {
        if (peek() === op || (implicit && startsFactor())) {
          if (peek() === op) pos += 1;
          // XOR gates are drawn with two inputs: beyond that, the meaning of
          // the symbol is not the same everywhere.
          if (op === 'xor') close();
          open = open || [left];
          open.push(next());
        } else if (peek() === inverted) {
          close();
          pos += 1;
          left = negate(gate(op, [left, next()]));
        } else {
          close();
          return left;
        }
      }
    }

    const or = () => chain(xor, 'or', 'nor');
    const xor = () => chain(and, 'xor', 'xnor');
    const and = () => chain(factor, 'and', 'nand', true);

    function factor() {
      const token = tokens[pos];
      if (!token) throw new LogicError('Something is missing at the end.');
      pos += 1;
      let node;
      if (token.type === 'not') return negate(factor());
      if (token.type === 'name') node = variable(token.text);
      else if (token.type === 'const') node = constant(token.text === '1');
      else if (token.type === '(') {
        node = or();
        if (peek() !== ')') throw new LogicError('A “)” is missing.');
        pos += 1;
      } else throw new LogicError('Something is missing before “{text}”.', { text: token.text });
      while (peek() === 'prime') {
        pos += 1;
        node = negate(node);
      }
      return node;
    }

    if (!tokens.length) throw new LogicError('Write something after the “=”.');
    const result = or();
    if (pos < tokens.length) throw new LogicError('There is an extra “{text}”.', { text: tokens[pos].text });
    return result;
  }

  function substitute(node, replace) {
    if (node.op === 'const') return node;
    if (node.op === 'var') {
      const other = replace(node.name);
      if (!other) return node;
      return node.neg ? negate(other) : other;
    }
    const built = gate(node.op, node.args.map((arg) => substitute(arg, replace)));
    return node.neg ? negate(built) : built;
  }

  // One equation per line. Returns the outputs that make sense, and an error
  // for each line that does not. `names` are input names to keep whole.
  function parse(text, names = []) {
    const lines = [];
    const errors = [];
    text.split('\n').forEach((raw, line) => {
      if (!raw.trim()) return;
      const cut = raw.indexOf('=');
      lines.push({ line, name: cut < 0 ? null : raw.slice(0, cut).trim(), body: cut < 0 ? raw : raw.slice(cut + 1) });
    });

    const known = new Set([...names, ...lines.map((entry) => entry.name).filter((name) => name && isName(name))]);
    const byName = new Map();
    for (const entry of lines) {
      try {
        if (entry.name === null) {
          let n = 0;
          entry.name = 'S';
          while (known.has(entry.name)) entry.name = `S${(n += 1)}`;
          known.add(entry.name);
        }
        if (!isName(entry.name)) throw new LogicError('“{text}” cannot be an output name. Try S or s0.', { text: entry.name });
        if (byName.has(entry.name)) throw new LogicError('{text} is already defined above.', { text: entry.name });
        byName.set(entry.name, entry);
        entry.expr = parseExpression(entry.body, known);
      } catch (error) {
        if (!(error instanceof LogicError)) throw error;
        errors.push({ line: entry.line, message: error.message, values: error.values });
      }
    }

    // An output used in another equation is replaced by its own equation.
    const outputs = [];
    const resolve = (entry, path) => {
      if (path.includes(entry)) throw new LogicError('{text} depends on itself: that needs memory, which a combinational circuit has not.', { text: entry.name });
      return substitute(entry.expr, (name) => {
        const other = byName.get(name);
        if (!other) return null;
        if (!other.expr) throw new LogicError('{text} has an error.', { text: name });
        return resolve(other, [...path, entry]);
      });
    };
    for (const entry of byName.values()) {
      if (!entry.expr) continue;
      try {
        outputs.push({ name: entry.name, line: entry.line, expr: resolve(entry, []) });
      } catch (error) {
        if (!(error instanceof LogicError)) throw error;
        errors.push({ line: entry.line, message: error.message, values: error.values });
      }
    }
    errors.sort((a, b) => a.line - b.line);
    return { outputs, errors };
  }

  function variables(node, found = new Set()) {
    if (node.op === 'var') found.add(node.name);
    else if (node.args) node.args.forEach((arg) => variables(arg, found));
    return found;
  }

  // a, b, c in alphabetical order, e2, e1, e0 from the highest bit down.
  // A custom order wins when it covers every name.
  function sortInputs(names, order = []) {
    const list = [...new Set(names)];
    if (list.every((name) => order.includes(name))) return list.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    const parts = (name) => /^(.*?)_?(\d*)$/.exec(name);
    return list.sort((a, b) => {
      const [, stemA, numberA] = parts(a);
      const [, stemB, numberB] = parts(b);
      return stemA.localeCompare(stemB, 'en') || Number(numberB || -1) - Number(numberA || -1) || (a < b ? -1 : 1);
    });
  }

  function evaluate(node, values) {
    if (node.op === 'const') return node.value;
    let result;
    if (node.op === 'var') result = values[node.name];
    else {
      const args = node.args.map((arg) => evaluate(arg, values));
      if (node.op === 'and') result = args.every(Boolean);
      else if (node.op === 'or') result = args.some(Boolean);
      else result = args.filter(Boolean).length % 2 === 1;
    }
    return Boolean(result) !== Boolean(node.neg) ? 1 : 0;
  }

  // The first input is the highest bit of the row number.
  const bit = (row, index, count) => (row >> (count - 1 - index)) & 1;

  function truthTable(node, inputs) {
    return Array.from({ length: 2 ** inputs.length }, (_, row) =>
      evaluate(node, Object.fromEntries(inputs.map((name, i) => [name, bit(row, i, inputs.length)]))));
  }

  // Quine–McCluskey: the biggest groups of rows that are all 1 (or X).
  // A group is { value, mask }, where mask holds the inputs that don't matter.
  function primeImplicants(rows, count) {
    let current = new Map([[0, new Set(rows)]]);
    const primes = [];
    while (current.size) {
      const next = new Map();
      for (const [mask, values] of current) {
        const merged = new Set();
        for (let b = 1; b < 2 ** count; b *= 2) {
          if (mask & b) continue;
          for (const value of values) {
            if (value & b || !values.has(value | b)) continue;
            merged.add(value).add(value | b);
            if (!next.has(mask | b)) next.set(mask | b, new Set());
            next.get(mask | b).add(value);
          }
        }
        for (const value of values) if (!merged.has(value)) primes.push({ value, mask });
      }
      current = next;
    }
    return primes;
  }

  // The cheapest set of groups covering every row. Exact for usual circuits;
  // on huge ones the search stops early and keeps the best cover so far.
  function cheapestCover(rows, primes, count) {
    const literals = (prime) => {
      let n = count;
      for (let m = prime.mask; m; m &= m - 1) n -= 1;
      return n;
    };
    const options = primes.map((prime) => ({
      ...prime,
      literals: literals(prime),
      rows: rows.filter((row) => (row & ~prime.mask) === prime.value),
    })).filter((option) => option.rows.length);
    const price = (option) => option.literals + 1;
    let best = null;
    let bestPrice = Infinity;
    let budget = 20000;

    (function search(left, chosen, total) {
      if (total >= bestPrice) return;
      if (!left.size) {
        best = chosen;
        bestPrice = total;
        return;
      }
      if (best && (budget -= 1) < 0) return;
      let tightest = null;
      for (const row of left) {
        const covering = options.filter((option) => (row & ~option.mask) === option.value);
        if (!tightest || covering.length < tightest.length) tightest = covering;
        if (tightest.length === 1) break;
      }
      const gain = new Map(tightest.map((option) => [option, option.rows.filter((row) => left.has(row)).length / price(option)]));
      for (const option of [...tightest].sort((a, b) => gain.get(b) - gain.get(a))) {
        const rest = new Set(left);
        option.rows.forEach((row) => rest.delete(row));
        search(rest, [...chosen, option], total + price(option));
      }
    })(new Set(rows), [], 0);

    return best.sort((a, b) => a.literals - b.literals || a.value - b.value);
  }

  // Shortest sum of products for a truth table. `table` holds 0, 1 or 'X'
  // (don't care) for each row.
  function sumOfProducts(table, inputs) {
    const ones = [];
    const allowed = [];
    table.forEach((value, row) => {
      if (value === 1) ones.push(row);
      if (value !== 0) allowed.push(row);
    });
    if (!ones.length) return constant(0);
    if (allowed.length === table.length) return constant(1);
    const count = inputs.length;
    const terms = cheapestCover(ones, primeImplicants(allowed, count), count).map(({ value, mask }) =>
      gate('and', inputs.flatMap((name, i) => (bit(mask, i, count) ? [] : [variable(name, !bit(value, i, count))]))));
    return gate('or', terms);
  }

  // Shortest product of sums: the opposite function, turned around (De Morgan).
  function productOfSums(table, inputs) {
    const opposite = sumOfProducts(table.map((value) => (value === 'X' ? 'X' : 1 - value)), inputs);
    const turn = (node) => {
      if (!node.args) return negate(node);
      return gate(node.op === 'and' ? 'or' : 'and', node.args.map(turn));
    };
    return turn(opposite);
  }

  // a⊕b⊕c, when the function is exactly that (or its opposite).
  function parity(table, inputs) {
    const count = inputs.length;
    const used = inputs.filter((_, i) => table.some((value, row) => value !== table[row ^ (1 << (count - 1 - i))]));
    if (used.length < 2) return null;
    const chain = used.map((name) => variable(name)).reduce((left, right) => gate('xor', [left, right]));
    const values = truthTable(chain, inputs);
    if (values.every((value, row) => value === table[row])) return chain;
    if (values.every((value, row) => value !== table[row])) return negate(chain);
    return null;
  }

  // Variables written + gates to wire. Inverters are free.
  function cost(node) {
    if (node.op === 'const') return 0;
    if (node.op === 'var') return 1;
    return node.args.reduce((sum, arg) => sum + cost(arg), 1);
  }

  // A shorter equation for the same function, or null.
  function shorter(node) {
    const inputs = sortInputs(variables(node));
    if (!inputs.length || inputs.length > MAX_INPUTS) return null;
    const table = truthTable(node, inputs);
    const candidates = [sumOfProducts(table, inputs), productOfSums(table, inputs), parity(table, inputs)].filter(Boolean);
    const best = candidates.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    return cost(best) < cost(node) ? best : null;
  }

  // Does `child` need brackets inside a `parent` gate?
  const LEVEL = { or: 1, xor: 2, and: 3 };
  function needsBrackets(child, parent) {
    if (!child.args || child.neg) return false;
    // Same gate inside itself: the brackets keep the two gates apart.
    return LEVEL[child.op] < LEVEL[parent.op] || (child.op === parent.op && child !== parent.args[0]) || (child.op === parent.op && child.op !== 'xor');
  }

  function toText(node) {
    if (node.op === 'const') return String(node.value);
    if (node.op === 'var') return (node.neg ? '/' : '') + node.name;
    const sign = { and: '·', or: ' + ', xor: ' ⊕ ' }[node.op];
    const body = node.args.map((arg) => (needsBrackets(arg, node) ? `(${toText(arg)})` : toText(arg))).join(sign);
    return node.neg ? `/(${body})` : body;
  }

  const api = {
    MAX_INPUTS, isName, parse, parseExpression, variables, sortInputs, evaluate, truthTable, bit,
    sumOfProducts, productOfSums, shorter, cost, needsBrackets, toText,
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Logic = api;
})(globalThis);
