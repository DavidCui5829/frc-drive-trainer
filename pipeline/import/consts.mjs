// Robot-code constants: a small evaluator for the numeric constants and lookup tables in Java / C++ / Python robot code.
// It does not compile anything. It reads `NAME = <expr>` declarations (Java/C++ `double`, `final`, `constexpr`, WPILib
// units types, Python assignments), evaluates the arithmetic, WPILib unit constructors and conversions, and records the
// file and line of every value so the importer can say where each number came from.
// Quantities are kept in SI (metres, radians, rad/s, seconds) with a dimension tag; `.in(Unit)` / table conversion turns
// them back into the unit the team code reads them in.
import fs from 'fs';
import path from 'path';

const IN = 0.0254, DEG = Math.PI / 180, RPM = 2 * Math.PI / 60;
// unit name -> [dimension, SI factor]
const UNITS = { Meters: ['len', 1], Meter: ['len', 1], Centimeters: ['len', 0.01], Millimeters: ['len', 0.001], Inches: ['len', IN], Inch: ['len', IN], Feet: ['len', 0.3048], Foot: ['len', 0.3048],
  Radians: ['ang', 1], Degrees: ['ang', DEG], Degree: ['ang', DEG], Rotations: ['ang', 2 * Math.PI], Revolutions: ['ang', 2 * Math.PI],
  RadiansPerSecond: ['angvel', 1], DegreesPerSecond: ['angvel', DEG], RotationsPerSecond: ['angvel', 2 * Math.PI], RPM: ['angvel', RPM], RevolutionsPerMinute: ['angvel', RPM],
  MetersPerSecond: ['vel', 1], FeetPerSecond: ['vel', 0.3048], InchesPerSecond: ['vel', IN],
  Seconds: ['time', 1], Second: ['time', 1], Milliseconds: ['time', 0.001],
  Kilograms: ['mass', 1], Pounds: ['mass', 0.45359237], KilogramSquareMeters: ['moi', 1], Volts: ['volt', 1], Amps: ['amp', 1] };
// C++ unit literals (units::inch_t{3} or 3_in)
const CPP_UNITS = { m: 'Meters', cm: 'Centimeters', mm: 'Millimeters', in: 'Inches', ft: 'Feet', deg: 'Degrees', rad: 'Radians', tr: 'Rotations', turn: 'Rotations', rpm: 'RPM', tps: 'RotationsPerSecond', mps: 'MetersPerSecond', fps: 'FeetPerSecond', s: 'Seconds', ms: 'Milliseconds', kg: 'Kilograms', lb: 'Pounds', V: 'Volts', A: 'Amps' };
const CPP_T = { meter_t: 'Meters', inch_t: 'Inches', foot_t: 'Feet', degree_t: 'Degrees', radian_t: 'Radians', turn_t: 'Rotations', meters_per_second_t: 'MetersPerSecond', feet_per_second_t: 'FeetPerSecond', second_t: 'Seconds', kilogram_t: 'Kilograms', pound_t: 'Pounds', volt_t: 'Volts', ampere_t: 'Amps' };
const FN = { // static helpers: Units.inchesToMeters etc., Math.*
  inchesToMeters: x => x * IN, metersToInches: x => x / IN, feetToMeters: x => x * 0.3048, metersToFeet: x => x / 0.3048, degreesToRadians: x => x * DEG, radiansToDegrees: x => x / DEG,
  rotationsToRadians: x => x * 2 * Math.PI, radiansToRotations: x => x / (2 * Math.PI), rotationsPerMinuteToRadiansPerSecond: x => x * RPM, radiansPerSecondToRotationsPerMinute: x => x / RPM,
  lbsToKilograms: x => x * 0.45359237, kilogramsToLbs: x => x / 0.45359237, toRadians: x => x * DEG, toDegrees: x => x / DEG,
  sqrt: Math.sqrt, abs: Math.abs, sin: Math.sin, cos: Math.cos, tan: Math.tan, atan: Math.atan, atan2: Math.atan2, hypot: Math.hypot, pow: Math.pow, min: Math.min, max: Math.max, radians: x => x * DEG, degrees: x => x / DEG };

const Q = (v, dim = null) => ({ v, dim });

function tokenize(s) {
  const T = [], re = /\s*(?:(\d+\.?\d*(?:[eE][-+]?\d+)?|\.\d+(?:[eE][-+]?\d+)?)([fFdDlL]|_[A-Za-z]+)?|([A-Za-z_$][\w$]*)|(::|->|[-+*/%(),.{}<>]))/y;
  let m; re.lastIndex = 0;
  while (re.lastIndex < s.length && (m = re.exec(s))) {
    if (m[1] !== undefined) { const u = m[2] && m[2][0] === '_' ? CPP_UNITS[m[2].slice(1)] : null; T.push({ t: 'n', v: +m[1], u }); }
    else if (m[3] !== undefined) T.push({ t: 'id', v: m[3] });
    else if (m[4] !== undefined) T.push({ t: 'p', v: m[4] });
    else break;
  }
  if (s.slice(re.lastIndex).trim()) throw new Error('cannot read: ' + s.slice(re.lastIndex, re.lastIndex + 20));
  return T;
}

// expression evaluator. lookup(name) -> quantity | undefined
export function evaluate(src, lookup) {
  const T = tokenize(src); let i = 0;
  const peek = v => T[i] && T[i].v === v, eat = v => { if (!peek(v)) throw new Error('expected ' + v + ' in ' + src); i++; };
  const num = q => { if (!q || typeof q.v !== 'number' || !isFinite(q.v)) throw new Error('not a number in ' + src); return q; };
  function args() { const a = []; eat('('); if (!peek(')')) { a.push(expr()); while (peek(',')) { i++; a.push(expr()); } } eat(')'); return a; }
  function method(q, name, a) {
    if (name === 'in' || name === 'to' || name === 'value') { const u = a[0] && a[0].unit; if (!u) return q; return Q(q.v / UNITS[u][1]); }
    if (name === 'plus') return Q(q.v + a[0].v, q.dim); if (name === 'minus') return Q(q.v - a[0].v, q.dim);
    if (name === 'times') return Q(q.v * a[0].v, q.dim); if (name === 'div' || name === 'divide') return Q(q.v / a[0].v, q.dim);
    if (name === 'unaryMinus' || name === 'negate') return Q(-q.v, q.dim);
    if (name === 'getX' || name === 'X') return q.xy ? q.xy[0] : num(null); if (name === 'getY' || name === 'Y') return q.xy ? q.xy[1] : num(null);
    if (name === 'getNorm' || name === 'Norm') return Q(Math.hypot(q.xy[0].v, q.xy[1].v), 'len');
    if (/^(getRadians|getDegrees|getRotations)$/.test(name)) return Q(name === 'getRadians' ? q.v : name === 'getDegrees' ? q.v / DEG : q.v / (2 * Math.PI));
    if (/^(in[A-Z]\w*|to[A-Z]\w*)$/.test(name)) { const u = name.slice(2); if (UNITS[u]) return Q(q.v / UNITS[u][1]); }
    throw new Error('unknown method .' + name);
  }
  function primary() {
    const t = T[i++]; if (!t) throw new Error('unexpected end in ' + src);
    let q;
    if (t.t === 'n') q = t.u ? Q(t.v * UNITS[t.u][1], UNITS[t.u][0]) : Q(t.v);
    else if (t.v === '(') { q = expr(); eat(')'); }
    else if (t.v === '-') return Q(-num(primary()).v, null);
    else if (t.v === '+') return primary();
    else if (t.v === 'new') { const nm = T[i++].v; while (peek('<')) { while (!peek('>')) i++; i++; } const a = args(); q = ctor(nm, a); }
    else if (t.t === 'id') {
      // qualified name: Foo.Bar.BAZ / units::inch_t / Units.inchesToMeters(...)
      let parts = [t.v];
      while ((peek('.') || peek('::')) && T[i + 1] && T[i + 1].t === 'id') { i++; parts.push(T[i++].v); if (peek('(')) break; }
      if (peek('(')) {
        const nm = parts[parts.length - 1], a = args(), cu = CPP_T[nm], obj = parts.length > 1 && !FN[nm] && nm !== 'of' ? lookup(parts.slice(0, -1).join('.')) : undefined;
        if (obj !== undefined) q = method(obj, nm, a);  // CONSTANT.times(2)
        else if (nm === 'of' && UNITS[parts[parts.length - 2]]) { const [d, f] = UNITS[parts[parts.length - 2]]; q = Q(num(a[0]).v * f, d); }
        else if (FN[nm]) q = Q(FN[nm](...a.map(x => num(x).v)));
        else if (cu) q = Q(num(a[0]).v * UNITS[cu][1], UNITS[cu][0]);  // units::inch_t{3} written as a call
        else q = ctor(nm, a);
      } else if (UNITS[parts[parts.length - 1]] && parts.length <= 2) q = { unit: parts[parts.length - 1], v: NaN };
      else if (parts[0] === 'Math' && parts[1] === 'PI' || parts.join('.') === 'math.pi') q = Q(Math.PI);
      else { q = lookup(parts.join('.')); if (q === undefined) throw new Error('unknown name ' + parts.join('.')); }
      // a chain like X.of(1).plus(...) where the first name was a constant
    } else throw new Error('unexpected ' + t.v + ' in ' + src);
    while (peek('.') && T[i + 1] && T[i + 1].t === 'id') { i++; const nm = T[i++].v; const a = peek('(') ? args() : []; q = method(q, nm, a); }
    return q;
  }
  function ctor(nm, a) {
    if (/^Translation2d|Translation2d$/.test(nm)) return { v: NaN, xy: [Q(num(a[0]).v, 'len'), Q(num(a[1]).v, 'len')] };
    if (/^Rotation2d$/.test(nm)) return Q(num(a[0]).v, 'ang');
    if (nm === 'float' || nm === 'int' || nm === 'double') return Q(num(a[0]).v, a[0].dim);
    throw new Error('unknown call ' + nm);
  }
  function term() { let q = primary(); while (peek('*') || peek('/') || peek('%')) { const op = T[i++].v, r = primary(); num(q); num(r); q = Q(op === '*' ? q.v * r.v : op === '/' ? q.v / r.v : q.v % r.v, q.dim || r.dim); } return q; }
  function expr() { let q = term(); while (peek('+') || peek('-')) { const op = T[i++].v, r = term(); num(q); num(r); q = Q(op === '+' ? q.v + r.v : q.v - r.v, q.dim || r.dim); } return q; }
  // casts: (double) x
  const q = expr(); if (i < T.length) throw new Error('trailing ' + T[i].v + ' in ' + src); return q;
}

// strip comments but keep line numbers
function stripComments(s, py) {
  if (py) return s.replace(/#[^\n]*/g, '');
  return s.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/\/\/[^\n]*/g, '');
}
const lineOf = (s, idx) => s.slice(0, idx).split('\n').length;

// every `NAME = expr` declaration in one file, qualified by the enclosing classes (Java/C++) -> raw entries
function declarations(text, file) {
  const py = /\.py$/.test(file), s = stripComments(text, py), out = [];
  if (py) {
    // Python: class nesting by indentation
    const lines = s.split('\n'), stack = [];
    lines.forEach((ln, k) => {
      const ind = ln.match(/^\s*/)[0].length; while (stack.length && stack[stack.length - 1].ind >= ind && ln.trim()) stack.pop();
      const c = ln.match(/^\s*class\s+(\w+)/); if (c) { stack.push({ ind, name: c[1] }); return; }
      const m = ln.match(/^\s*([A-Za-z_]\w*)\s*(?::\s*[\w.\[\]]+)?\s*=\s*([^=].*)$/); if (m) out.push({ name: m[1], scope: stack.map(x => x.name), expr: m[2].trim(), file, line: k + 1 });
    });
    return out;
  }
  // Java / C++: walk braces, remember class / struct / namespace names
  const scope = []; let depth = 0;
  const re = /\b(?:class|struct|namespace|interface|enum)\s+(\w+)[^;{]*\{|\{|\}|(?:\b(?:static|final|public|private|protected|constexpr|const|inline)\s+)*(?:\b(?:double|float|int|long|auto|var|Distance|Angle|AngularVelocity|LinearVelocity|Time|Mass|MomentOfInertia|Voltage|Current|Translation2d|Rotation2d|units::[\w:]+|[A-Z]\w*_t)\s+)([A-Za-z_]\w*)\s*(?:=\s*|\{)([^;]*?)\s*\}?\s*;/g;
  let m;
  while ((m = re.exec(s))) {
    if (m[1]) { scope.push({ name: m[1], depth }); depth++; continue; }
    if (m[0] === '{') { depth++; continue; }
    if (m[0] === '}') { depth--; while (scope.length && scope[scope.length - 1].depth >= depth) scope.pop(); continue; }
    if (m[2]) out.push({ name: m[2], scope: scope.map(x => x.name), expr: m[3], file, line: lineOf(s, m.index + m[0].indexOf(m[2])) });
  }
  return out;
}

const SRC_EXT = /\.(java|cpp|h|hpp|py)$/;
export function listCode(dir) {
  const out = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (/^(\.|build|bin|node_modules|vendordeps|__pycache__)/.test(e.name)) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (SRC_EXT.test(e.name)) out.push(p); } })(dir);
  return out;
}

// Read all constants from a code tree. Returns {get(name) -> {v, dim, src}, all: Map, errors}
// Names resolve like Java: a bare name first in the declaring scope chain, then globally by suffix (Outer.Inner.NAME).
export function readConstants(dir, files = listCode(dir)) {
  const decl = [];
  for (const f of files) { const text = fs.readFileSync(f, 'utf8'); decl.push(...declarations(text, path.relative(dir, f).replace(/\\/g, '/'))); }
  const byFull = new Map(), byName = new Map();
  for (const d of decl) { d.full = [...d.scope, d.name].join('.'); byFull.set(d.full, d); (byName.get(d.name) || byName.set(d.name, []).get(d.name)).push(d); }
  const cache = new Map(), errors = [];
  function resolve(name, from) {
    const parts = name.split('.'), last = parts[parts.length - 1];
    const cands = (byName.get(last) || []).filter(d => d.full.endsWith(name));
    if (!cands.length) return undefined;
    // prefer the candidate that shares the longest scope prefix with the reference, then the same file
    const score = d => { let k = 0; if (from) { while (k < from.scope.length && d.scope[k] === from.scope[k]) k++; if (d.file === from.file) k += 0.5; } return k; };
    cands.sort((a, b) => score(b) - score(a));
    return value(cands[0]);
  }
  function value(d) {
    if (cache.has(d)) { const c = cache.get(d); if (c === 'busy') throw new Error('circular ' + d.full); return c; }
    cache.set(d, 'busy');
    let q; try { q = evaluate(d.expr, n => resolve(n, d)); } catch (e) { cache.set(d, null); throw e; }
    const r = { ...q, src: d.file + ':' + d.line, name: d.full }; cache.set(d, r); return r;
  }
  return {
    decl,
    // get('HoodConstants.HOOD_MIN_DEGREES') or a bare name; null if missing or not evaluable
    get(name) { try { const r = resolve(name); return r && isFinite(r.v) ? r : r && r.xy ? r : null; } catch (e) { errors.push(name + ': ' + e.message); return null; } },
    find(re) { return decl.filter(d => re.test(d.full)).map(d => { try { return value(d); } catch (e) { return null; } }).filter(r => r && (isFinite(r.v) || r.xy)); },
    errors,
  };
}

// Lookup tables: InterpolatingDoubleTreeMap / InterpolatingTreeMap filled with `NAME.put(x, y)` calls, either directly or
// in a `for (var e : List.of(Pair.of(a, b), ...)) NAME.put(e.getFirst().in(U), e.getSecond().in(V))` loop; Python
// `NAME.put(x, y)` / `NAME.insert(x, y)`, C++ `NAME.insert(x, y)` / `NAME.Insert(x, y)`.
// Returns [{name, pts:[[x,y]...], src}] with x and y in the units the code reads them in.
export function readTables(dir, C, files = listCode(dir)) {
  const out = [];
  for (const f of files) {
    const rel = path.relative(dir, f).replace(/\\/g, '/'), py = /\.py$/.test(f), s = stripComments(fs.readFileSync(f, 'utf8'), py);
    const decls = declarations(fs.readFileSync(f, 'utf8'), rel);
    const at = idx => { const ln = lineOf(s, idx); let best = null; for (const d of decls) if (d.line <= ln) best = d; return best || { scope: [], file: rel }; };
    const look = from => n => { const d = decls.find(x => x.name === n && x.line <= lineOf(s, from)); if (d) { try { return evaluate(d.expr, look(from)); } catch (e) { } } const r = C.get(n); return r || undefined; };
    const conv = (q, u) => u && UNITS[u] ? q.v / UNITS[u][1] : q.v;
    const tables = new Map();
    const add = (name, pt, idx) => { let t = tables.get(name); if (!t) { t = { name, pts: [], src: rel + ':' + lineOf(s, idx) }; tables.set(name, t); } t.pts.push(pt); };
    // loops over Pair lists
    const loopRe = /for\s*\(\s*(?:final\s+)?[\w<>, ]+\s+(\w+)\s*:\s*(?:List|Arrays|Set)\.(?:of|asList)\s*\(([\s\S]*?)\)\s*\)\s*\{?\s*([\w.]+)\.put\s*\(\s*\1\.getFirst\(\)(?:\.in\((\w+)\))?\s*,\s*\1\.getSecond\(\)(?:\.in\((\w+)\))?\s*\)/g;
    let m;
    while ((m = loopRe.exec(s))) {
      const name = m[3].split('.').pop(), body = m[2], pr = /Pair\.of\s*\(/g; let p;
      while ((p = pr.exec(body))) {
        // split the two arguments at the top-level comma
        let d = 0, k = p.index + p[0].length, start = k, parts = [];
        for (; k < body.length; k++) { const ch = body[k]; if (ch === '(') d++; else if (ch === ')') { if (d === 0) break; d--; } else if (ch === ',' && d === 0) { parts.push(body.slice(start, k)); start = k + 1; } }
        parts.push(body.slice(start, k));
        try { const L = look(m.index); const a = evaluate(parts[0], L), b = evaluate(parts[1], L); add(name, [conv(a, m[4]), conv(b, m[5])], m.index); } catch (e) { C.errors.push(rel + ': table ' + name + ': ' + e.message); }
      }
    }
    // direct puts
    const putRe = /([A-Za-z_][\w.]*)\s*\.\s*(?:put|insert|Insert)\s*\(\s*([^,()]+(?:\([^()]*\))?[^,()]*)\s*,\s*([^;]+?)\s*\)\s*;?\s*(?:\n|$)/g;
    while ((m = putRe.exec(s))) {
      const name = m[1].split('.').pop(); if (/getFirst|getSecond/.test(m[2])) continue;
      try { const L = look(m.index); add(name, [evaluate(m[2], L).v, evaluate(m[3], L).v], m.index); } catch (e) { /* not a numeric table */ }
    }
    for (const t of tables.values()) { t.pts.sort((a, b) => a[0] - b[0]); out.push(t); }
  }
  return out;
}
