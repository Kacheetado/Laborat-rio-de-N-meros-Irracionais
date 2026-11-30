// MOTOR 2: RESOLVER POLINÔMIOS (Square-Free, Aberth-Ehrlich, Aritmética Exata, Girard e Análise Geométrica)

function carregarExemplo(polyStr) {
  document.getElementById('poly-input').value = polyStr;
  resolverPolinomio();
}

// --- UTILITÁRIOS INTEIROS, FRAÇÕES EXATAS (BigInt) E CORPO QUADRÁTICO Q(√d) ---

function gcdInt(a, b) {
  a = Math.abs(Math.round(a));
  b = Math.abs(Math.round(b));
  while (b !== 0) {
    const t = b;
    b = a % b;
    a = t;
  }
  return a || 1;
}

function lcmInt(a, b) {
  a = Math.abs(Math.round(a));
  b = Math.abs(Math.round(b));
  if (a === 0 || b === 0) return 0;
  return (a / gcdInt(a, b)) * b;
}

function gcdBigInt(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b !== 0n) {
    const t = b;
    b = a % b;
    a = t;
  }
  return a === 0n ? 1n : a;
}

function lcmBigInt(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  if (a === 0n || b === 0n) return 0n;
  return (a / gcdBigInt(a, b)) * b;
}

function fracMake(n, d = 1n) {
  n = BigInt(n);
  d = BigInt(d);
  if (d === 0n) return { n: 0n, d: 1n };
  if (d < 0n) { n = -n; d = -d; }
  if (n === 0n) return { n: 0n, d: 1n };
  const g = gcdBigInt(n, d);
  return { n: n / g, d: d / g };
}

function fracAdd(a, b) {
  return fracMake(a.n * b.d + b.n * a.d, a.d * b.d);
}

function fracMul(a, b) {
  return fracMake(a.n * b.n, a.d * b.d);
}

function fracDiv(a, b) {
  return fracMake(a.n * b.d, a.d * b.n);
}

function fracToNumber(f) {
  return Number(f.n) / Number(f.d);
}

function fracToTeX(f) {
  if (f.d === 1n) return f.n.toString();
  const sign = f.n < 0n ? '-' : '';
  const absN = f.n < 0n ? -f.n : f.n;
  return `${sign}\\frac{${absN.toString()}}{${f.d.toString()}}`;
}

function floatToFraction(val, maxDen = 10000, tol = 1e-8) {
  if (!isFinite(val)) return null;
  if (Math.abs(val) < tol) return { n: 0, d: 1 };
  const sign = val < 0 ? -1 : 1;
  val = Math.abs(val);

  if (Math.abs(val - Math.round(val)) < tol) {
    return { n: sign * Math.round(val), d: 1 };
  }

  let h1 = 1, h2 = 0, k1 = 0, k2 = 1;
  let b = val;
  for (let i = 0; i < 20; i++) {
    const a = Math.floor(b);
    let aux = h1; h1 = a * h1 + h2; h2 = aux;
    aux = k1; k1 = a * k1 + k2; k2 = aux;
    if (k1 > maxDen) return null;
    if (Math.abs(val - h1 / k1) < tol) {
      return { n: sign * h1, d: k1 };
    }
    const rem = b - a;
    if (rem < 1e-12) break;
    b = 1 / rem;
  }
  return null;
}

function coeffsToFracs(coeffs) {
  const res = [];
  for (const c of coeffs) {
    const f = floatToFraction(c);
    if (!f) return null;
    res.push(fracMake(f.n, f.d));
  }
  return res;
}

function evalPolyExactFrac(fracCoeffs, xFrac) {
  let acc = fracMake(0n, 1n);
  for (const c of fracCoeffs) {
    acc = fracAdd(fracMul(acc, xFrac), c);
  }
  return acc;
}

function evalPolyQuadField(fracCoeffs, aFrac, bFrac, d) {
  const dFrac = fracMake(BigInt(d), 1n);
  let resA = fracMake(0n, 1n);
  let resB = fracMake(0n, 1n);

  for (const c of fracCoeffs) {
    const nextA = fracAdd(
      fracAdd(fracMul(resA, aFrac), fracMul(fracMul(resB, bFrac), dFrac)),
      c
    );
    const nextB = fracAdd(fracMul(resA, bFrac), fracMul(resB, aFrac));
    resA = nextA;
    resB = nextB;
  }
  return { a: resA, b: resB };
}

function quadFieldToTeX(aFrac, bFrac, d) {
  if (bFrac.n === 0n) {
    if (aFrac.d > 1000000n) return null;
    return fracToTeX(aFrac);
  }

  const L = lcmBigInt(aFrac.d, bFrac.d);
  let A = aFrac.n * (L / aFrac.d);
  let B = bFrac.n * (L / bFrac.d);
  const g = gcdBigInt(gcdBigInt(A, B), L);
  A /= g; B /= g;
  const den = L / g;

  if (den > 1000000n) return null;

  const absB = B < 0n ? -B : B;
  const radPart = `${absB === 1n ? '' : absB.toString()}\\sqrt{${d}}`;

  if (A === 0n) {
    const sign = B < 0n ? '-' : '';
    if (den === 1n) return `${sign}${radPart}`;
    return `${sign}\\frac{${radPart}}{${den.toString()}}`;
  }

  const signMid = B < 0n ? ' - ' : ' + ';
  if (den === 1n) {
    return `${A.toString()}${signMid}${radPart}`;
  }
  return `\\frac{${A.toString()}${signMid}${radPart}}{${den.toString()}}`;
}

function normalizarParaInteiros(coeffs) {
  const fracs = coeffs.map(c => floatToFraction(c));
  if (fracs.some(f => f === null)) {
    return { isExact: false, coeffs: [...coeffs] };
  }

  let denLcm = 1;
  for (const f of fracs) {
    denLcm = lcmInt(denLcm, f.d);
    if (denLcm > 1e9) return { isExact: false, coeffs: [...coeffs] };
  }

  let intCoeffs = fracs.map(f => Math.round(f.n * (denLcm / f.d)));
  let commonGcd = 0;
  for (const c of intCoeffs) {
    if (c !== 0) commonGcd = commonGcd === 0 ? Math.abs(c) : gcdInt(commonGcd, c);
  }
  if (commonGcd > 1) {
    intCoeffs = intCoeffs.map(c => Math.round(c / commonGcd));
  }
  if (intCoeffs[0] < 0) {
    intCoeffs = intCoeffs.map(c => -c);
  }
  return { isExact: true, coeffs: intCoeffs };
}

function formatarNumeroLimpo(x, decimals = 4) {
  if (Math.abs(x) < 1e-9) return '0';
  if (Math.abs(x - Math.round(x)) < 1e-7) return `${Math.round(x)}`;
  return `${parseFloat(x.toFixed(decimals))}`;
}

function formatarFracaoOuDecimalTeX(num, den) {
  const f = floatToFraction(num / den);
  if (f) {
    const bigF = fracMake(f.n, f.d);
    return {
      tex: fracToTeX(bigF),
      dec: f.n / f.d,
      isInt: bigF.d === 1n
    };
  }
  const val = num / den;
  return { tex: formatarNumeroLimpo(val, 5), dec: val, isInt: true };
}

// --- PARSER DE POLINÔMIOS ---

function parseExpression(str) {
  if (!str || str.trim() === '') return {};
  str = str.replace(/²/g, '^2').replace(/³/g, '^3').replace(/⁴/g, '^4').replace(/⁵/g, '^5')
           .replace(/⁶/g, '^6').replace(/⁷/g, '^7').replace(/⁸/g, '^8').replace(/⁹/g, '^9').replace(/⁰/g, '^0');

  str = str.replace(/\s+/g, '').replace(/(?<![eE])-/g, '+-');
  const terms = str.split('+').filter(t => t.length > 0);
  const polyMap = {};

  for (let term of terms) {
    let coef = 1, deg = 0;
    if (term.includes('x')) {
      const parts = term.split('x');
      if (parts[0] === '' || parts[0] === '+') coef = 1;
      else if (parts[0] === '-') coef = -1;
      else coef = parseFloat(parts[0]);

      if (parts[1] && parts[1].startsWith('^')) deg = parseInt(parts[1].substring(1));
      else deg = 1;
    } else {
      coef = parseFloat(term);
      deg = 0;
    }
    if (!isNaN(coef) && !isNaN(deg)) {
      polyMap[deg] = (polyMap[deg] || 0) + coef;
    }
  }
  return polyMap;
}

function parsePolynomial(str) {
  try {
    let expr = str.toLowerCase();
    expr = sanitizarSintaxeMatematica(expr);

    expr = expr.replace(/²/g, '^2').replace(/³/g, '^3').replace(/⁴/g, '^4').replace(/⁵/g, '^5')
               .replace(/⁶/g, '^6').replace(/⁷/g, '^7').replace(/⁸/g, '^8').replace(/⁹/g, '^9').replace(/⁰/g, '^0');

    expr = expr.replace(/\)\(/g, ')*(');
    expr = expr.replace(/(\d)([a-z\(])/g, '$1*$2');

    const isEquation = expr.includes('=');
    if (isEquation) {
      const sides = expr.split('=');
      expr = `(${sides[0]}) - (${sides[1]})`;
    }

    let originalVar = 'x';
    try {
      const exprVars = nerdamer(expr).variables();
      if (exprVars.length > 0 && exprVars[0] !== 'x') {
        originalVar = exprVars[0];
        expr = nerdamer(expr).sub(originalVar, 'x').text();
      }
    } catch (e) {}

    let simplificado = nerdamer(`simplify(${expr})`).text();
    simplificado = simplificado.replace(/\*\s*\((.*?)\)\^\(-1\)/g, '/($1)');
    simplificado = simplificado.replace(/\*([a-z0-9]+)\^\(-1\)/g, '/$1');

    let numStr = simplificado;
    let denScale = 1;
    let depth = 0;
    let mainSlashIndex = -1;

    for (let i = 0; i < simplificado.length; i++) {
      if (simplificado[i] === '(') depth++;
      else if (simplificado[i] === ')') depth--;
      else if (simplificado[i] === '/' && depth === 0) {
        mainSlashIndex = i;
        break;
      }
    }

    if (mainSlashIndex !== -1) {
      numStr = simplificado.substring(0, mainSlashIndex);
      const denStr = simplificado.substring(mainSlashIndex + 1);
      if (!/[a-z]/i.test(denStr)) {
        try {
          const denVal = parseFloat(nerdamer(denStr).evaluate().text());
          if (!isNaN(denVal) && Math.abs(denVal) > 1e-12) denScale = denVal;
        } catch (e) {}
      }
    }

    const expanded = nerdamer(`expand(${numStr})`).text();
    if (expanded.match(/[^x0-9\+\-\*\^\s\.\(\)]/i)) {
      return null;
    }

    let cleanStr = expanded.replace(/\s+/g, '').replace(/\*/g, '');
    cleanStr = cleanStr.replace(/\(([0-9\.\-]+)\)/g, '$1');

    if (cleanStr.includes('(') || cleanStr.includes(')')) {
      return null;
    }

    const polyMap = parseExpression(cleanStr);
    const finalMap = {};
    let maxDeg = 0;

    for (const degStr in polyMap) {
      const deg = parseInt(degStr);
      const val = polyMap[degStr] / denScale;
      if (Math.abs(val) > 1e-9) {
        finalMap[deg] = val;
        if (deg > maxDeg) maxDeg = deg;
      }
    }

    if (Object.keys(finalMap).length === 0) return { coeffs: [0], degree: 0, varName: originalVar };

    const coeffs = [];
    for (let i = maxDeg; i >= 0; i--) coeffs.push(finalMap[i] || 0);

    return { coeffs, degree: maxDeg, varName: originalVar };
  } catch (e) {
    return null;
  }
}

// --- ÁLGEBRA DE POLINÔMIOS, DERIVADAS E SQUARE-FREE ---

function evalPoly(coeffs, x) {
  let res = 0;
  for (const c of coeffs) res = res * x + c;
  return res;
}

function diffPoly(coeffs) {
  const deg = coeffs.length - 1;
  if (deg <= 0) return [0];
  const res = [];
  for (let i = 0; i < deg; i++) {
    res.push(coeffs[i] * (deg - i));
  }
  return res;
}

function ruffini(coeffs, r) {
  const result = [coeffs[0]];
  for (let i = 1; i < coeffs.length - 1; i++) {
    result.push(coeffs[i] + result[i - 1] * r);
  }
  return result;
}

function trimPoly(coeffs, tol = 1e-9) {
  let i = 0;
  while (i < coeffs.length - 1 && Math.abs(coeffs[i]) < tol) i++;
  return coeffs.slice(i);
}

function normalizeMaxPoly(coeffs) {
  const p = trimPoly(coeffs);
  const maxAbs = Math.max(...p.map(Math.abs));
  if (maxAbs < 1e-12) return [0];
  return p.map(c => c / maxAbs);
}

function makeMonic(coeffs) {
  const p = trimPoly(coeffs);
  if (p.length === 0 || Math.abs(p[0]) < 1e-12) return [0];
  const lead = p[0];
  return p.map(c => c / lead);
}

function polyMul(a, b) {
  const res = new Array(a.length + b.length - 1).fill(0);
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      res[i + j] += a[i] * b[j];
    }
  }
  return trimPoly(res);
}

function polyPow(base, exp) {
  let res = [1];
  for (let i = 0; i < exp; i++) res = polyMul(res, base);
  return res;
}

function polyDiv(dividend, divisor) {
  const a = [...trimPoly(dividend)];
  const b = trimPoly(divisor);
  if (b.length === 1 && Math.abs(b[0]) < 1e-12) return { q: [0], r: a };
  if (a.length < b.length) return { q: [0], r: a };

  const degDiff = a.length - b.length;
  const q = new Array(degDiff + 1).fill(0);

  for (let i = 0; i <= degDiff; i++) {
    const factor = a[i] / b[0];
    q[i] = factor;
    for (let j = 0; j < b.length; j++) {
      a[i + j] -= factor * b[j];
    }
  }
  return { q: trimPoly(q), r: trimPoly(a) };
}

function polyGCD(a, b, tol = 1e-6) {
  let p = normalizeMaxPoly(a);
  let q = normalizeMaxPoly(b);

  for (let guard = 0; guard < 100; guard++) {
    if (q.length === 1 && Math.abs(q[0]) < tol) break;
    const { r } = polyDiv(p, q);
    const maxR = Math.max(...r.map(Math.abs));
    if (maxR < tol) return makeMonic(q);
    p = q;
    q = r.map(c => Math.abs(c) < tol * maxR ? 0 : c / maxR);
    q = trimPoly(q, tol);
  }
  return makeMonic(p);
}

function squareFreeDecomposition(coeffs) {
  const f = makeMonic(coeffs);
  if (f.length <= 2) return [{ coeffs: f, mult: 1 }];

  let g = polyGCD(f, diffPoly(f));
  if (g.length <= 1) return [{ coeffs: f, mult: 1 }];

  const factors = [];
  let w = makeMonic(polyDiv(f, g).q);
  let m = 1;

  while (w.length > 1 && m <= f.length) {
    const y = polyGCD(w, g);
    const z = makeMonic(polyDiv(w, y).q);
    if (z.length > 1) {
      const normZ = normalizarParaInteiros(z);
      factors.push({ coeffs: normZ.isExact ? normZ.coeffs : z, mult: m });
    }
    w = y;
    g = makeMonic(polyDiv(g, y).q);
    m++;
  }

  let reconstructed = [1];
  for (const fac of factors) {
    reconstructed = polyMul(reconstructed, polyPow(makeMonic(fac.coeffs), fac.mult));
  }
  const reconMonic = makeMonic(reconstructed);
  if (reconMonic.length !== f.length) return [{ coeffs, mult: 1 }];

  let maxErr = 0;
  for (let i = 0; i < f.length; i++) {
    maxErr = Math.max(maxErr, Math.abs(reconMonic[i] - f[i]));
  }
  if (maxErr > 1e-4) return [{ coeffs, mult: 1 }];

  return factors;
}

// --- NÚMEROS COMPLEXOS E MÉTODO DE ABERTH-EHRLICH ---

class Complexo {
  constructor(re, im = 0) {
    this.re = re;
    this.im = im;
  }
  add(c) { return new Complexo(this.re + c.re, this.im + c.im); }
  sub(c) { return new Complexo(this.re - c.re, this.im - c.im); }
  mul(c) { return new Complexo(this.re * c.re - this.im * c.im, this.re * c.im + this.im * c.re); }
  div(c) {
    const den = c.re * c.re + c.im * c.im;
    if (den < 1e-30) return new Complexo(0, 0);
    return new Complexo((this.re * c.re + this.im * c.im) / den, (this.im * c.re - this.re * c.im) / den);
  }
  abs() { return Math.hypot(this.re, this.im); }
  arg() { return Math.atan2(this.im, this.re); }
  toTeX() {
    if (Math.abs(this.im) < 1e-7) return `${parseFloat(this.re.toFixed(5))}`;
    const absIm = parseFloat(Math.abs(this.im).toFixed(5));
    if (Math.abs(this.re) < 1e-7) return `${this.im < 0 ? '-' : ''}${absIm}i`;
    const reStr = parseFloat(this.re.toFixed(5));
    return `${reStr} ${this.im > 0 ? '+' : '-'} ${absIm}i`;
  }
}

function evalPolyComplex(coeffs, z) {
  let res = new Complexo(coeffs[0], 0);
  for (let i = 1; i < coeffs.length; i++) {
    res = res.mul(z).add(new Complexo(coeffs[i], 0));
  }
  return res;
}

function evalPolyAndDerivComplex(coeffs, z) {
  let p = new Complexo(coeffs[0], 0);
  let dp = new Complexo(0, 0);
  for (let i = 1; i < coeffs.length; i++) {
    dp = dp.mul(z).add(p);
    p = p.mul(z).add(new Complexo(coeffs[i], 0));
  }
  return { p, dp };
}

function aberthEhrlich(coeffs, maxIter = 250) {
  const c = trimPoly(coeffs);
  const degree = c.length - 1;
  if (degree <= 0) return [];
  if (degree === 1) return [new Complexo(-c[1] / c[0], 0)];

  const an = c[0];
  const monic = c.map(v => v / an);

  const mu = -monic[1] / degree;
  let radius = 0;
  for (let k = 1; k <= degree; k++) {
    const val = Math.pow(Math.abs(monic[k]), 1 / k);
    if (val > radius) radius = val;
  }
  radius = Math.max(2 * radius, 0.5);

  const roots = [];
  for (let k = 0; k < degree; k++) {
    const angle = (2 * Math.PI * k) / degree + 0.1234567;
    roots.push(new Complexo(mu + radius * Math.cos(angle), radius * Math.sin(angle)));
  }

  for (let iter = 0; iter < maxIter; iter++) {
    let maxStep = 0;

    for (let k = 0; k < degree; k++) {
      const zk = roots[k];
      const { p, dp } = evalPolyAndDerivComplex(monic, zk);
      if (p.abs() < 1e-14) continue;

      if (dp.abs() < 1e-15) {
        roots[k] = zk.add(new Complexo(1e-4 * Math.cos(k + 1), 1e-4 * Math.sin(k + 1)));
        continue;
      }

      const newton = p.div(dp);
      let sumRepulsion = new Complexo(0, 0);
      for (let j = 0; j < degree; j++) {
        if (j === k) continue;
        const diff = zk.sub(roots[j]);
        if (diff.abs() > 1e-15) {
          sumRepulsion = sumRepulsion.add(new Complexo(1, 0).div(diff));
        }
      }

      const denom = new Complexo(1, 0).sub(newton.mul(sumRepulsion));
      const offset = denom.abs() > 1e-15 ? newton.div(denom) : newton;

      roots[k] = zk.sub(offset);
      maxStep = Math.max(maxStep, offset.abs());
    }

    if (maxStep < 1e-12) break;
  }

  const dMonic = diffPoly(monic);
  return roots.map(z => {
    if (Math.abs(z.im) < 1e-6) {
      let x = z.re;
      for (let i = 0; i < 4; i++) {
        const fx = evalPoly(monic, x);
        const dfx = evalPoly(dMonic, x);
        if (Math.abs(dfx) < 1e-14) break;
        x -= fx / dfx;
      }
      if (Math.abs(evalPoly(monic, x)) < 1e-6) {
        return new Complexo(Math.abs(x) < 1e-10 ? 0 : x, 0);
      }
    }
    const re = Math.abs(z.re) < 1e-10 ? 0 : z.re;
    const im = Math.abs(z.im) < 1e-10 ? 0 : z.im;
    return new Complexo(re, im);
  });
}

function durandKerner(coeffs) {
  return aberthEhrlich(coeffs);
}

// --- SIMPLIFICAÇÃO DE RADICAIS E FORMATAÇÃO ---

function simplificarRaiz(n) {
  let out = 1, inside = Math.abs(Math.round(n));
  for (let i = 2; i * i <= inside; i++) {
    while (inside % (i * i) === 0) {
      out *= i;
      inside /= (i * i);
    }
  }
  return { out, inside };
}

function simplificarRaizEnesima(num, den, n) {
  const g = gcdInt(num, den);
  let p = Math.abs(Math.round(num / g));
  let q = Math.abs(Math.round(den / g));

  const extrairPotencia = (val) => {
    let out = 1, inside = val;
    for (let base = 2; Math.pow(base, n) <= inside; base++) {
      const pot = Math.pow(base, n);
      while (inside % pot === 0) {
        out *= base;
        inside /= pot;
      }
    }
    return { out, inside };
  };

  const pRes = extrairPotencia(p);
  const qRes = extrairPotencia(q);

  if (pRes.inside === 1 && qRes.inside === 1) {
    if (qRes.out === 1) return `${pRes.out}`;
    return `\\frac{${pRes.out}}{${qRes.out}}`;
  }

  const radPrefix = n === 2 ? '\\sqrt' : `\\sqrt[${n}]`;
  const innerTex = qRes.inside === 1 ? `${pRes.inside}` : `\\frac{${pRes.inside}}{${qRes.inside}}`;
  const radTex = `${radPrefix}{${innerTex}}`;

  if (pRes.out === 1 && qRes.out === 1) return radTex;
  if (qRes.out === 1) return `${pRes.out}${radTex}`;
  const coefNum = pRes.out === 1 ? '' : `${pRes.out}`;
  return `\\frac{${coefNum}${radTex}}{${qRes.out}}`;
}

function formatarRaizQuadratica(A, B, delta, isMinus) {
  A = Math.round(A);
  B = Math.round(B);
  delta = Math.round(delta);

  if (A < 0) {
    A = -A;
    B = -B;
  }

  const isComplex = delta < 0;
  const absDelta = Math.abs(delta);
  const { out, inside } = simplificarRaiz(absDelta);

  let den = 2 * A;
  let re = -B;
  let im = out;

  const g = gcdInt(gcdInt(Math.abs(re), im), Math.abs(den));
  re /= g; im /= g; den /= g;

  let imStr = '';
  if (inside === 1) {
    imStr = (im === 1 ? '' : im) + (isComplex ? 'i' : '');
  } else {
    imStr = (im === 1 ? '' : im) + '\\sqrt{' + inside + '}' + (isComplex ? 'i' : '');
  }
  if (imStr === '') imStr = '1';

  const sign = isMinus ? '-' : '+';

  if (den === 1) {
    if (re === 0) return isMinus ? `-${imStr}` : imStr;
    return `${re} ${sign} ${imStr}`;
  } else {
    if (re === 0) return `${isMinus ? '-' : ''}\\frac{${imStr}}{${den}}`;
    return `\\frac{${re} ${sign} ${imStr}}{${den}}`;
  }
}

function formatPolynomial(coeffs, v = 'x') {
  const degree = coeffs.length - 1;
  const terms = [];

  for (let i = 0; i <= degree; i++) {
    const c = coeffs[i];
    if (Math.abs(c) < 1e-9) continue;

    const deg = degree - i;
    let term = '';

    if (c < 0) {
      term += terms.length === 0 ? '-' : ' - ';
    } else if (terms.length > 0) {
      term += ' + ';
    }

    const absC = Math.abs(c);
    const frac = floatToFraction(absC);
    let coefStr = '';
    const isOne = Math.abs(absC - 1) < 1e-8;

    if (frac && frac.d > 1 && frac.d <= 1000) {
      coefStr = `\\frac{${frac.n}}{${frac.d}}`;
    } else {
      coefStr = formatarNumeroLimpo(absC, 4);
    }

    if (deg === 0) {
      term += coefStr;
    } else if (deg === 1) {
      term += (isOne ? '' : coefStr) + v;
    } else {
      term += (isOne ? '' : coefStr) + v + '^' + deg;
    }

    terms.push(term);
  }

  return terms.length > 0 ? terms.join('') : '0';
}

// --- RESOLUÇÃO DE FATORES LIVRES DE QUADRADOS ---

function resolverFatorLivreDeQuadrados(rawCoeffs, mult, v, steps) {
  const norm = normalizarParaInteiros(rawCoeffs);
  const coeffs = norm.isExact ? norm.coeffs : rawCoeffs;
  const fracCoeffs = coeffsToFracs(coeffs);

  const raizes = [];
  const deg = coeffs.length - 1;
  const polyStr = formatPolynomial(coeffs, v);
  const multLabel = mult > 1 ? ` (multiplicidade ${mult})` : '';

  if (deg === 1) {
    const a = coeffs[0], b = coeffs[1];
    const r = -b / a;
    if (norm.isExact) {
      const fExact = fracMake(-b, a);
      raizes.push({
        tex: fracToTeX(fExact),
        val: r,
        reNum: r,
        imNum: 0,
        isComplex: false,
        isApproxOnly: false,
        mult
      });
    } else {
      const f = formatarFracaoOuDecimalTeX(-b, a);
      raizes.push({
        tex: f.tex,
        val: r,
        reNum: r,
        imNum: 0,
        isComplex: false,
        isApproxOnly: !floatToFraction(r),
        mult
      });
    }
    return raizes;
  }

  if (deg === 2) {
    let A = coeffs[0], B = coeffs[1], C = coeffs[2];
    if (A < 0) { A = -A; B = -B; C = -C; }
    const delta = B * B - 4 * A * C;
    const isIntPoly = norm.isExact && Number.isInteger(A) && Number.isInteger(B) && Number.isInteger(C);

    steps.push(`${t('solver_quadratic_rem')}${multLabel}<br>
                <div class="math-step notranslate">\\(Q(${v}) = ${polyStr} = 0\\)</div>
                ${t('solver_disc')} \\(\\Delta = (${formatarNumeroLimpo(B)})^2 - 4(${formatarNumeroLimpo(A)})(${formatarNumeroLimpo(C)}) = ${formatarNumeroLimpo(delta)}\\)`);

    if (delta > 1e-9) {
      const sqrtDelta = Math.sqrt(delta);
      const sInt = Math.round(sqrtDelta);
      const isPerfectSquare = isIntPoly && (sInt * sInt === Math.round(delta));
      const r1 = (-B + sqrtDelta) / (2 * A);
      const r2 = (-B - sqrtDelta) / (2 * A);

      if (isPerfectSquare) {
        const f1 = fracMake(-B + sInt, 2 * A);
        const f2 = fracMake(-B - sInt, 2 * A);
        raizes.push({ tex: fracToTeX(f1), val: r1, isComplex: false, isApproxOnly: false, reNum: r1, imNum: 0, mult });
        raizes.push({ tex: fracToTeX(f2), val: r2, isComplex: false, isApproxOnly: false, reNum: r2, imNum: 0, mult });
      } else if (isIntPoly) {
        const r1Tex = formatarRaizQuadratica(A, B, delta, false);
        const r2Tex = formatarRaizQuadratica(A, B, delta, true);
        raizes.push({ tex: r1Tex, val: r1, isComplex: false, isApproxOnly: false, reNum: r1, imNum: 0, mult });
        raizes.push({ tex: r2Tex, val: r2, isComplex: false, isApproxOnly: false, reNum: r2, imNum: 0, mult });
        steps.push(t('solver_irrat_delta', { delta }));
      } else {
        const f1 = formatarFracaoOuDecimalTeX(-B + sqrtDelta, 2 * A);
        const f2 = formatarFracaoOuDecimalTeX(-B - sqrtDelta, 2 * A);
        raizes.push({ tex: f1.tex, val: r1, isComplex: false, isApproxOnly: true, reNum: r1, imNum: 0, mult });
        raizes.push({ tex: f2.tex, val: r2, isComplex: false, isApproxOnly: true, reNum: r2, imNum: 0, mult });
        steps.push(t('solver_irrat_delta', { delta: formatarNumeroLimpo(delta) }));
      }
    } else if (delta < -1e-9) {
      steps.push(t('solver_complex_roots'));
      const absDelta = Math.abs(delta);
      const re = -B / (2 * A);
      const im = Math.sqrt(absDelta) / (2 * A);
      const reStr = Math.abs(re) < 1e-7 ? '' : formatarNumeroLimpo(re, 4);
      const sign1 = reStr === '' ? '' : ' + ';
      const sign2 = reStr === '' ? '-' : ' - ';
      const valStr1 = `${reStr}${sign1}${formatarNumeroLimpo(Math.abs(im), 4)}i`;
      const valStr2 = `${reStr}${sign2}${formatarNumeroLimpo(Math.abs(im), 4)}i`;

      if (!isIntPoly) {
        raizes.push({ tex: '', valStr: valStr1, isComplex: true, isApproxOnly: true, reNum: re, imNum: im, mult });
        raizes.push({ tex: '', valStr: valStr2, isComplex: true, isApproxOnly: true, reNum: re, imNum: -im, mult });
      } else {
        const r1Tex = formatarRaizQuadratica(A, B, delta, false);
        const r2Tex = formatarRaizQuadratica(A, B, delta, true);
        raizes.push({ tex: r1Tex, valStr: valStr1, isComplex: true, isApproxOnly: false, reNum: re, imNum: im, mult });
        raizes.push({ tex: r2Tex, valStr: valStr2, isComplex: true, isApproxOnly: false, reNum: re, imNum: -im, mult });
      }
    } else {
      const r = -B / (2 * A);
      const tex = isIntPoly ? fracToTeX(fracMake(-B, 2 * A)) : formatarFracaoOuDecimalTeX(-B, 2 * A).tex;
      raizes.push({ tex, val: r, isComplex: false, isApproxOnly: !isIntPoly, reNum: r, imNum: 0, mult: mult * 2 });
    }
    return raizes;
  }

  let isBinomial = deg >= 3;
  for (let i = 1; i < deg; i++) {
    if (Math.abs(coeffs[i]) > 1e-7) { isBinomial = false; break; }
  }

  let biquadraticExata = false;
  if (deg === 4 && norm.isExact && Math.abs(coeffs[1]) < 1e-7 && Math.abs(coeffs[3]) < 1e-7) {
    const A_bq = coeffs[0], B_bq = coeffs[2], C_bq = coeffs[4];
    const delta_bq = B_bq * B_bq - 4 * A_bq * C_bq;
    if (delta_bq >= 0) {
      const sBq = Math.round(Math.sqrt(delta_bq));
      if (sBq * sBq === Math.round(delta_bq)) biquadraticExata = true;
    }
  }

  if (biquadraticExata) {
    const A = coeffs[0], B = coeffs[2], C = coeffs[4];
    const delta = B * B - 4 * A * C;
    const sqrtDelta = Math.round(Math.sqrt(delta));

    steps.push(`O fator reduzido é uma equação biquadrada${multLabel}: \\(${polyStr} = 0\\).<br>Substituindo \\(y = ${v}^2\\), obtemos raízes racionais em \\(y\\) e extraímos \\(${v} = \\pm\\sqrt{y}\\).`);

    const processY = (num, den) => {
      const g = gcdInt(num, den);
      let n = Math.round(num / g);
      let d = Math.round(den / g);
      if (d < 0) { n = -n; d = -d; }
      const valY = n / d;

      if (valY === 0) {
        raizes.push({ tex: '0', val: 0, isComplex: false, reNum: 0, imNum: 0, mult: mult * 2 });
      } else if (valY > 0) {
        let texStr = '';
        if (d === 1) {
          const { out, inside } = simplificarRaiz(n);
          texStr = inside === 1 ? `${out}` : (out === 1 ? '' : out) + `\\sqrt{${inside}}`;
        } else {
          const { out, inside } = simplificarRaiz(n * d);
          let finalNum = out, finalDen = d;
          const g2 = gcdInt(finalNum, finalDen);
          finalNum /= g2; finalDen /= g2;
          const numTex = inside === 1 ? `${finalNum}` : ((finalNum === 1 ? '' : finalNum) + `\\sqrt{${inside}}`);
          texStr = finalDen === 1 ? numTex : `\\frac{${numTex}}{${finalDen}}`;
        }
        const rv = Math.sqrt(valY);
        raizes.push({ tex: texStr, val: rv, isComplex: false, reNum: rv, imNum: 0, mult });
        raizes.push({ tex: `-${texStr}`, val: -rv, isComplex: false, reNum: -rv, imNum: 0, mult });
      } else {
        const absN = Math.abs(n);
        let texStr = '';
        if (d === 1) {
          const { out, inside } = simplificarRaiz(absN);
          texStr = inside === 1 ? `${out}i` : (out === 1 ? '' : out) + `\\sqrt{${inside}}i`;
        } else {
          const { out, inside } = simplificarRaiz(absN * d);
          let finalNum = out, finalDen = d;
          const g2 = gcdInt(finalNum, finalDen);
          finalNum /= g2; finalDen /= g2;
          const numTex = inside === 1 ? `${finalNum}i` : ((finalNum === 1 ? '' : finalNum) + `\\sqrt{${inside}}i`);
          texStr = finalDen === 1 ? numTex : `\\frac{${numTex}}{${finalDen}}`;
        }
        const imVal = Math.sqrt(Math.abs(valY));
        const valStrApp = imVal.toFixed(5);
        raizes.push({ tex: texStr, valStr: `${valStrApp}i`, isComplex: true, reNum: 0, imNum: imVal, mult });
        raizes.push({ tex: `-${texStr}`, valStr: `-${valStrApp}i`, isComplex: true, reNum: 0, imNum: -imVal, mult });
      }
    };

    processY(-B + sqrtDelta, 2 * A);
    if (sqrtDelta !== 0) processY(-B - sqrtDelta, 2 * A);
    else raizes.forEach(r => { r.mult *= 2; });
    return raizes;
  }

  if (isBinomial && norm.isExact) {
    const A = coeffs[0];
    const C = coeffs[deg];
    const valK = -C / A;
    const absK = Math.abs(valK);

    steps.push(`O fator reduzido é um binômio puro${multLabel}: \\(${polyStr} = 0\\). Extraindo raízes algébricas exatas via Radiciação e Fórmula de Euler.`);

    const rDec = Math.pow(absK, 1 / deg);
    const isNegative = valK < 0;
    const radBaseTex = simplificarRaizEnesima(Math.abs(C), Math.abs(A), deg);

    for (let k = 0; k < deg; k++) {
      const theta = isNegative ? Math.PI : 0;
      const angle = (theta + 2 * Math.PI * k) / deg;
      const re = rDec * Math.cos(angle);
      const im = rDec * Math.sin(angle);

      if (Math.abs(im) < 1e-6) {
        const signReal = re < 0 ? '-' : '';
        raizes.push({ tex: `${signReal}${radBaseTex}`, val: re, isComplex: false, reNum: re, imNum: 0, mult });
      } else {
        const angleFactor = isNegative ? (1 + 2 * k) : (2 * k);
        const g = gcdInt(angleFactor, deg);
        const num = angleFactor / g;
        const den = deg / g;

        let angleTex = '';
        if (num === 1 && den === 1) angleTex = '\\pi';
        else if (den === 1) angleTex = `${num}\\pi`;
        else if (num === 1) angleTex = `\\frac{\\pi}{${den}}`;
        else angleTex = `\\frac{${num}\\pi}{${den}}`;

        const eulerTex = `e^{i ${angleTex}}`;
        const fullTex = radBaseTex === '1' ? eulerTex : `${radBaseTex} \\cdot ${eulerTex}`;

        const reStr = Math.abs(re) < 1e-7 ? '' : re.toFixed(4);
        const imAbs = Math.abs(im).toFixed(4);
        const sign1 = reStr === '' ? '' : (im > 0 ? ' + ' : ' - ');
        const sign2 = reStr === '' ? (im > 0 ? '' : '-') : '';

        raizes.push({
          tex: fullTex,
          valStr: `${reStr}${sign1}${sign2}${imAbs}i`,
          isComplex: true,
          reNum: re,
          imNum: im,
          mult
        });
      }
    }
    return raizes;
  }

  // Fallback numérico de alta precisão: Aberth-Ehrlich + verificação de racionalidade
  steps.push(`O fator reduzido \\(${polyStr} = 0\\) tem grau ${deg}${multLabel}. Extraindo raízes restantes via método numérico de Aberth-Ehrlich (convergência cúbica).`);

  const numRoots = aberthEhrlich(coeffs);
  numRoots.forEach(z => {
    if (Math.abs(z.im) < 1e-6) {
      const f = floatToFraction(z.re, 5000, 1e-6);
      if (f && fracCoeffs && evalPolyExactFrac(fracCoeffs, fracMake(f.n, f.d)).n === 0n) {
        const exactVal = f.n / f.d;
        raizes.push({
          tex: fracToTeX(fracMake(f.n, f.d)),
          val: exactVal,
          isComplex: false,
          isApproxOnly: false,
          reNum: exactVal,
          imNum: 0,
          mult
        });
      } else {
        raizes.push({ tex: '', val: z.re, isComplex: false, isApproxOnly: true, reNum: z.re, imNum: 0, mult });
      }
    } else {
      // Verifica se é racional gaussiano exato (a/b + c/d * i)
      const fRe = floatToFraction(z.re, 1000, 1e-6);
      const fIm = floatToFraction(z.im, 1000, 1e-6);
      if (fRe && fIm) {
        const candZ = new Complexo(fRe.n / fRe.d, fIm.n / fIm.d);
        if (evalPolyComplex(coeffs, candZ).abs() < 1e-6) {
          const bRe = fracMake(fRe.n, fRe.d);
          const bImAbs = fracMake(Math.abs(fIm.n), fIm.d);
          const imTex = bImAbs.n === 1n && bImAbs.d === 1n ? 'i' : `${fracToTeX(bImAbs)}i`;
          let exactComplexTex = '';
          if (bRe.n === 0n) {
            exactComplexTex = `${fIm.n < 0 ? '-' : ''}${imTex}`;
          } else {
            exactComplexTex = `${fracToTeX(bRe)} ${fIm.n < 0 ? '-' : '+'} ${imTex}`;
          }
          raizes.push({
            tex: exactComplexTex,
            valStr: candZ.toTeX(),
            isComplex: true,
            isApproxOnly: false,
            reNum: candZ.re,
            imNum: candZ.im,
            mult
          });
          return;
        }
      }
      raizes.push({ tex: '', valStr: z.toTeX(), isComplex: true, isApproxOnly: true, reNum: z.re, imNum: z.im, mult });
    }
  });
  return raizes;
}

// --- PONTOS CRÍTICOS, EXTREMOS E INFLEXÃO COM FRAÇÕES E RADICAIS EXATOS ---

function encontrarRaizesReaisExatas(coeffs) {
  const clean = trimPoly(coeffs);
  const deg = clean.length - 1;
  if (deg <= 0) return [];

  const norm = normalizarParaInteiros(clean);
  let cur = norm.isExact ? [...norm.coeffs] : [...clean];
  const encontradas = [];

  // Raiz x = 0
  let teveZero = false;
  while (cur.length > 1 && Math.abs(cur[cur.length - 1]) < 1e-9) {
    teveZero = true;
    cur.pop();
  }
  if (teveZero) {
    encontradas.push({ kind: 'frac', frac: fracMake(0n, 1n), val: 0 });
  }

  // Raízes racionais via TRR se coeficientes forem inteiros exatos
  if (cur.length > 1 && norm.isExact) {
    const an = cur[0];
    const a0 = cur[cur.length - 1];
    const pDivs = getDivisors(Math.abs(Math.round(a0)));
    const qDivs = getDivisors(Math.abs(Math.round(an)));
    const testados = new Set();

    for (const p of pDivs) {
      for (const q of qDivs) {
        const g = gcdInt(p, q);
        const sp = p / g, sq = q / g;
        for (const sgn of [1, -1]) {
          const key = `${sgn * sp}/${sq}`;
          if (testados.has(key)) continue;
          testados.add(key);

          const candVal = (sgn * sp) / sq;
          let achou = false;
          while (cur.length > 1 && Math.abs(evalPoly(cur, candVal)) < 1e-7) {
            achou = true;
            cur = ruffini(cur, candVal);
            const renorm = normalizarParaInteiros(cur);
            if (renorm.isExact) cur = renorm.coeffs;
          }
          if (achou) {
            encontradas.push({ kind: 'frac', frac: fracMake(sgn * sp, sq), val: candVal });
          }
        }
      }
    }
  }

  // Fatores remanescentes via Square-Free
  if (cur.length > 1) {
    const fatores = cur.length - 1 >= 3 ? squareFreeDecomposition(cur) : [{ coeffs: cur, mult: 1 }];
    for (const fac of fatores) {
      const fNorm = normalizarParaInteiros(fac.coeffs);
      const fc = fNorm.isExact ? fNorm.coeffs : fac.coeffs;
      const fDeg = fc.length - 1;

      if (fDeg === 1) {
        const r = -fc[1] / fc[0];
        if (fNorm.isExact) {
          encontradas.push({ kind: 'frac', frac: fracMake(-fc[1], fc[0]), val: r });
        } else {
          encontradas.push({ kind: 'approx', val: r });
        }
      } else if (fDeg === 2 && fNorm.isExact) {
        let A = fc[0], B = fc[1], C = fc[2];
        if (A < 0) { A = -A; B = -B; C = -C; }
        const delta = B * B - 4 * A * C;
        if (delta > 0) {
          const sInt = Math.round(Math.sqrt(delta));
          if (sInt * sInt === Math.round(delta)) {
            encontradas.push({ kind: 'frac', frac: fracMake(-B + sInt, 2 * A), val: (-B + sInt) / (2 * A) });
            encontradas.push({ kind: 'frac', frac: fracMake(-B - sInt, 2 * A), val: (-B - sInt) / (2 * A) });
          } else {
            const { out, inside } = simplificarRaiz(delta);
            const aFrac = fracMake(-B, 2 * A);
            const bPos = fracMake(out, 2 * A);
            const bNeg = fracMake(-out, 2 * A);
            encontradas.push({ kind: 'quad', a: aFrac, b: bPos, d: inside, val: (-B + Math.sqrt(delta)) / (2 * A) });
            encontradas.push({ kind: 'quad', a: aFrac, b: bNeg, d: inside, val: (-B - Math.sqrt(delta)) / (2 * A) });
          }
        } else if (delta === 0) {
          encontradas.push({ kind: 'frac', frac: fracMake(-B, 2 * A), val: -B / (2 * A) });
        }
      } else {
        const fFracs = coeffsToFracs(fc);
        const roots = aberthEhrlich(fc);
        for (const z of roots) {
          if (Math.abs(z.im) < 1e-5) {
            const rf = floatToFraction(z.re, 5000, 1e-6);
            if (rf && fFracs && evalPolyExactFrac(fFracs, fracMake(rf.n, rf.d)).n === 0n) {
              encontradas.push({ kind: 'frac', frac: fracMake(rf.n, rf.d), val: rf.n / rf.d });
            } else {
              encontradas.push({ kind: 'approx', val: Math.abs(z.re) < 1e-9 ? 0 : z.re });
            }
          }
        }
      }
    }
  }

  encontradas.sort((a, b) => a.val - b.val);
  const unicas = [];
  for (const r of encontradas) {
    const prev = unicas[unicas.length - 1];
    if (!prev || Math.abs(r.val - prev.val) > 1e-4) {
      unicas.push(r);
    } else if (prev.kind === 'approx' && r.kind !== 'approx') {
      unicas[unicas.length - 1] = r;
    }
  }
  return unicas;
}

function avaliarPontoExato(originalCoeffs, fracCoeffs, xRoot) {
  const xVal = xRoot.val;
  const yVal = evalPoly(originalCoeffs, xVal);

  let xTex = null, yTex = null;
  let xNeedsApprox = false, yNeedsApprox = false;

  if (xRoot.kind === 'frac' && xRoot.frac.d <= 1000000n) {
    xTex = fracToTeX(xRoot.frac);
    xNeedsApprox = xRoot.frac.d > 1n;

    if (fracCoeffs) {
      const yFrac = evalPolyExactFrac(fracCoeffs, xRoot.frac);
      if (yFrac.d <= 1000000n) {
        yTex = fracToTeX(yFrac);
        yNeedsApprox = yFrac.d > 1n;
      }
    }
  } else if (xRoot.kind === 'quad') {
    xTex = quadFieldToTeX(xRoot.a, xRoot.b, xRoot.d);
    xNeedsApprox = true;

    if (xTex && fracCoeffs) {
      const yQuad = evalPolyQuadField(fracCoeffs, xRoot.a, xRoot.b, xRoot.d);
      yTex = quadFieldToTeX(yQuad.a, yQuad.b, xRoot.d);
      yNeedsApprox = yQuad.b.n !== 0n || yQuad.a.d > 1n;
    }
  }

  const isExact = Boolean(xTex && yTex);
  const xDec = formatarNumeroLimpo(xVal, 4);
  const yDec = formatarNumeroLimpo(yVal, 4);

  let coordTeX = '';
  if (isExact) {
    coordTeX = `\\left(${xTex},\\; ${yTex}\\right)`;
    if (xNeedsApprox || yNeedsApprox) {
      coordTeX += ` \\approx (${xDec},\\; ${yDec})`;
    }
  } else {
    const xPart = xTex || xDec;
    const yPart = yTex || yDec;
    coordTeX = `\\approx \\left(${xPart},\\; ${yPart}\\right)`;
  }

  return { x: xVal, y: yVal, coordTeX };
}

function analisarPontosNotaveis(coeffs) {
  const degree = coeffs.length - 1;
  if (degree < 2) return { criticos: [], inflexoes: [] };

  const fracCoeffs = coeffsToFracs(coeffs);
  const derivs = [coeffs];
  for (let k = 1; k <= degree; k++) {
    derivs.push(diffPoly(derivs[k - 1]));
  }

  const criticos = [];
  const xCriticos = encontrarRaizesReaisExatas(derivs[1]);
  for (const xRoot of xCriticos) {
    const pt = avaliarPontoExato(coeffs, fracCoeffs, xRoot);
    let tipo = 'Ponto de sela (inflexão horizontal)';
    let key = 'saddle';

    for (let k = 2; k <= degree; k++) {
      const dkVal = evalPoly(derivs[k], pt.x);
      if (Math.abs(dkVal) > 1e-6) {
        if (k % 2 === 0) {
          tipo = dkVal > 0
            ? (degree === 2 ? 'Mínimo global' : 'Mínimo local')
            : (degree === 2 ? 'Máximo global' : 'Máximo local');
          key = dkVal > 0 ? 'min' : 'max';
        }
        break;
      }
    }
    criticos.push({ ...pt, tipo, key });
  }

  const inflexoes = [];
  if (degree >= 3) {
    const xInf = encontrarRaizesReaisExatas(derivs[2]);
    for (const xRoot of xInf) {
      let isInflexao = false;
      for (let k = 3; k <= degree; k++) {
        const dkVal = evalPoly(derivs[k], xRoot.val);
        if (Math.abs(dkVal) > 1e-6) {
          isInflexao = (k % 2 === 1);
          break;
        }
      }
      if (isInflexao) {
        inflexoes.push(avaliarPontoExato(coeffs, fracCoeffs, xRoot));
      }
    }
  }

  return { criticos, inflexoes };
}

// --- RELAÇÕES DE GIRARD EM KATEX ---

function construirGirardHtml(originalCoeffs, degree) {
  const fracCoeffs = coeffsToFracs(originalCoeffs);
  const an = originalCoeffs[0];
  const linhas = [];

  for (let k = 1; k <= degree; k++) {
    const sign = (k % 2 === 1) ? -1 : 1;
    const signTeX = sign < 0 ? '-' : '';
    const subIdx = degree - k;

    let label = '';
    let lhsTeX = '';

    if (degree === 1) {
      label = 'Raiz única';
      lhsTeX = 'r_1';
    } else if (k === 1) {
      label = 'Soma das raízes';
      if (degree === 2) lhsTeX = 'r_1 + r_2';
      else if (degree === 3) lhsTeX = 'r_1 + r_2 + r_3';
      else lhsTeX = `\\sum_{i=1}^{${degree}} r_i`;
    } else if (k === degree) {
      label = 'Produto das raízes';
      if (degree === 2) lhsTeX = 'r_1 r_2';
      else if (degree === 3) lhsTeX = 'r_1 r_2 r_3';
      else lhsTeX = `\\prod_{i=1}^{${degree}} r_i`;
    } else {
      label = `Soma dos produtos ${k} a ${k}`;
      if (degree === 3 && k === 2) {
        lhsTeX = 'r_1 r_2 + r_1 r_3 + r_2 r_3';
      } else if (k === 2) {
        lhsTeX = `\\sum_{1 \\le i < j \\le ${degree}} r_i r_j`;
      } else if (k === 3) {
        lhsTeX = `\\sum_{1 \\le i < j < l \\le ${degree}} r_i r_j r_l`;
      } else {
        lhsTeX = `\\sigma_{${k}}`;
      }
    }

    const formulaTeX = `${signTeX}\\frac{a_{${subIdx}}}{a_{${degree}}}`;

    let valTeX = '';
    if (fracCoeffs) {
      const exactFrac = fracDiv(fracMul(fracMake(sign, 1), fracCoeffs[k]), fracCoeffs[0]);
      valTeX = fracToTeX(exactFrac);
      if (exactFrac.d > 1n) {
        valTeX += ` \\approx ${formatarNumeroLimpo(fracToNumber(exactFrac), 4)}`;
      }
    } else {
      const info = formatarFracaoOuDecimalTeX(sign * originalCoeffs[k], an);
      valTeX = info.isInt ? info.tex : `${info.tex} \\approx ${formatarNumeroLimpo(info.dec, 4)}`;
    }

    linhas.push(`
      <li class="overflow-x-auto pb-1">
        <strong>${label}:</strong>
        <span class="notranslate ml-1">\\(${lhsTeX} = ${formulaTeX} = ${valTeX}\\)</span>
      </li>
    `);
  }

  return `
    <div class="mt-4 p-4 bg-indigo-50 dark:bg-indigo-900/20 border-l-4 border-indigo-500 rounded">
      <h4 class="font-bold text-indigo-900 dark:text-indigo-300 mb-2" data-i18n="solver_girard_title">${t('solver_girard_title') || 'Relações de Girard (Viète)'}</h4>
      <ul class="list-disc list-inside text-indigo-800 dark:text-indigo-300 text-sm space-y-2">
        ${linhas.join('')}
      </ul>
    </div>
  `;
}

// --- AGRUPAMENTO DE RAÍZES E FORMA FATORADA EM R[x] ---

function agruparRaizes(lista) {
  const agrupadas = [];
  for (const item of lista) {
    const re = item.reNum !== undefined ? item.reNum : item.val;
    const im = item.imNum || 0;
    const mult = item.mult || 1;

    const existing = agrupadas.find(g => Math.hypot(g.reNum - re, g.imNum - im) < 1e-5);
    if (existing) {
      existing.mult += mult;
      if (existing.isApproxOnly && !item.isApproxOnly && item.tex) {
        existing.tex = item.tex;
        existing.isApproxOnly = false;
      }
    } else {
      agrupadas.push({ ...item, reNum: re, imNum: im, mult });
    }
  }

  return agrupadas.sort((a, b) => {
    if (a.isComplex !== b.isComplex) return a.isComplex ? 1 : -1;
    if (Math.abs(a.reNum - b.reNum) > 1e-5) return a.reNum - b.reNum;
    return b.imNum - a.imNum;
  });
}

function construirFormaFatoradaTeX(originalCoeffs, raizesAgrupadas, v) {
  const lead = originalCoeffs[0];
  let prefix = '';
  if (Math.abs(lead + 1) < 1e-8) {
    prefix = '-';
  } else if (Math.abs(lead - 1) > 1e-8) {
    prefix = formatarFracaoOuDecimalTeX(lead, 1).tex;
  }

  const fatoresTeX = [];

  const reais = raizesAgrupadas.filter(r => !r.isComplex);
  for (const r of reais) {
    const exp = r.mult > 1 ? `^{${r.mult}}` : '';
    if (Math.abs(r.reNum) < 1e-8) {
      fatoresTeX.push(`${v}${exp}`);
      continue;
    }

    let fatorStr = '';
    const isSimpleTerm = r.tex && !r.isApproxOnly && /^-?(\\frac\{[^+-]+\}\{[^+-]+\}|[0-9]*\\sqrt(\[\d+\])?\{[^+-]+\}|[0-9.]+)$/.test(r.tex.trim());

    if (isSimpleTerm) {
      if (r.tex.startsWith('-')) {
        fatorStr = `\\left(${v} + ${r.tex.slice(1)}\\right)`;
      } else {
        fatorStr = `\\left(${v} - ${r.tex}\\right)`;
      }
    } else if (r.tex && !r.isApproxOnly) {
      if (r.tex.startsWith('\\frac')) {
        fatorStr = `\\left(${v} - ${r.tex}\\right)`;
      } else {
        fatorStr = `\\left(${v} - \\left(${r.tex}\\right)\\right)`;
      }
    } else {
      const sign = r.reNum > 0 ? '-' : '+';
      fatorStr = `(${v} ${sign} ${formatarNumeroLimpo(Math.abs(r.reNum), 4)})`;
    }
    fatoresTeX.push(`${fatorStr}${exp}`);
  }

  const complexPos = raizesAgrupadas.filter(r => r.isComplex && r.imNum > 0);
  for (const r of complexPos) {
    const exp = r.mult > 1 ? `^{${r.mult}}` : '';
    const b = -2 * r.reNum;
    const c = r.reNum * r.reNum + r.imNum * r.imNum;

    let quadStr = `${v}^2`;
    if (Math.abs(b) > 1e-6) {
      const bSign = b > 0 ? ' + ' : ' - ';
      const bAbs = Math.abs(b);
      const bTxt = Math.abs(bAbs - 1) < 1e-6 ? '' : formatarFracaoOuDecimalTeX(bAbs, 1).tex;
      quadStr += `${bSign}${bTxt}${v}`;
    }
    if (Math.abs(c) > 1e-6) {
      quadStr += ` + ${formatarFracaoOuDecimalTeX(c, 1).tex}`;
    }
    fatoresTeX.push(`\\left(${quadStr}\\right)${exp}`);
  }

  if (fatoresTeX.length === 0) return formatPolynomial(originalCoeffs, v);
  return `${prefix}${fatoresTeX.join(' \\cdot ')}`;
}

// --- GERADOR DE POLINÔMIO POR RADICAL ---

function gerarEEnviarPolinomio() {
  let A = parseFloat(document.getElementById('gen-a').value);
  if (isNaN(A)) A = 1;

  let N = parseInt(document.getElementById('gen-n').value);
  if (isNaN(N) || N < 2) N = 2;

  let K = parseFloat(document.getElementById('gen-k').value);
  let B = parseFloat(document.getElementById('gen-b').value);
  if (isNaN(B)) B = 0;

  let C = parseFloat(document.getElementById('gen-c').value);
  const stepsDiv = document.getElementById('gen-steps');

  if (isNaN(K) || K < 0 || isNaN(C) || C === 0) {
    stepsDiv.innerHTML = `<span class="text-red-600 dark:text-red-400 font-medium">${t('gen_error') || 'Erro: K deve ser ≥ 0 e C não pode ser 0.'}</span>`;
    stepsDiv.classList.remove('hidden');
    return;
  }

  const aPowK = Math.pow(A, N) * K;
  const exprStr = `expand((${C}*x - (${B}))^${N} - ${aPowK})`;

  let polyStr = '';
  try {
    polyStr = nerdamer(exprStr).text();
  } catch (e) {
    stepsDiv.innerHTML = `<span class="text-red-600 dark:text-red-400 font-medium">Erro ao expandir polinômio. Verifique os valores inseridos.</span>`;
    stepsDiv.classList.remove('hidden');
    return;
  }

  const A_str = A !== 1 ? (A === -1 ? '-' : A) : '';
  const raiz_str = N === 2 ? `\\sqrt{${K}}` : `\\sqrt[${N}]{${K}}`;
  const B_str = B !== 0 ? (B > 0 ? `+${B}` : `${B}`) : '';

  const step1 = `x = \\frac{${A_str}${raiz_str} ${B_str}}{${C}}`;
  const cx_term = `${C}x`;
  const b_inv_term = B !== 0 ? (B > 0 ? `-${B}` : `+${Math.abs(B)}`) : '';
  const step2 = `${cx_term} ${b_inv_term} = ${A_str}${raiz_str}`;
  const step3 = `(${cx_term} ${b_inv_term})^{${N}} = (${A_str}${raiz_str})^{${N}}`;

  const cleanPolyForTex = polyStr.replace(/\*/g, '');

  stepsDiv.innerHTML = `
    <div class="p-3 bg-white dark:bg-slate-800 border border-blue-200 dark:border-slate-600 rounded mt-2">
      <p class="font-semibold text-blue-800 dark:text-blue-300 mb-1" data-i18n="gen_deduction">${t('gen_deduction') || 'Dedução Algébrica (Isolamento):'}</p>
      <div class="math-step notranslate overflow-x-auto pb-2 text-sm whitespace-nowrap">
        \\( ${step1} \\implies ${step2} \\implies ${step3} \\implies \\) <strong>\\( ${cleanPolyForTex} = 0 \\)</strong>
      </div>
    </div>
  `;
  stepsDiv.classList.remove('hidden');

  if (window.renderMathInElement) renderMathInElement(stepsDiv);

  document.getElementById('poly-input').value = polyStr;
  resolverPolinomio();
}

// --- ORQUESTRADOR PRINCIPAL ---

function resolverPolinomio() {
  const inputStr = document.getElementById('poly-input').value;
  const outDiv = document.getElementById('solver-output');
  outDiv.classList.remove('hidden');

  const parsed = parsePolynomial(inputStr);

  if (!parsed || parsed.degree < 1) {
    return analisarExpressaoSimbolica(inputStr, outDiv);
  }

  const originalCoeffs = parsed.coeffs;
  const originalFracCoeffs = coeffsToFracs(originalCoeffs);
  const degree = parsed.degree;
  const v = parsed.varName || 'x';

  const steps = [];
  steps.push(`<strong>${t('solver_poly_lbl')}</strong> \\(P(${v}) = ${formatPolynomial(originalCoeffs, v)} = 0\\) (${t('solver_deg_lbl')} ${degree})`);

  const norm = normalizarParaInteiros(originalCoeffs);
  let currentCoeffs = [...norm.coeffs];

  const mudouEscala = norm.isExact && currentCoeffs.some((c, idx) => Math.abs(c - originalCoeffs[idx]) > 1e-8);
  if (mudouEscala) {
    steps.push(`Normalizando os coeficientes para forma inteira primitiva (preservando as mesmas raízes): <div class="math-step notranslate">\\(\\tilde{P}(${v}) = ${formatPolynomial(currentCoeffs, v)} = 0\\)</div>`);
  }

  const raizesRacionaisRaw = [];
  let multiplicidadeZero = 0;

  while (currentCoeffs.length > 1 && Math.abs(currentCoeffs[currentCoeffs.length - 1]) < 1e-9) {
    multiplicidadeZero++;
    currentCoeffs.pop();
  }

  if (multiplicidadeZero > 0) {
    raizesRacionaisRaw.push({ val: 0, reNum: 0, imNum: 0, tex: '0', isComplex: false, mult: multiplicidadeZero });
    if (currentCoeffs.length === 1) {
      steps.push(`O polinômio é um monômio. Logo, a única raiz é \\(${v} = 0\\) (com multiplicidade ${multiplicidadeZero}).`);
    } else {
      steps.push(`O termo independente é 0. Logo, \\(${v} = 0\\) é raiz racional evidente (multiplicidade ${multiplicidadeZero}).`);
      steps.push(`Polinômio reduzido para análise do TRR: <div class="math-step notranslate">\\(Q(${v}) = ${formatPolynomial(currentCoeffs, v)} = 0\\)</div>`);
    }
  }

  if (currentCoeffs.length > 1 && norm.isExact) {
    const an = currentCoeffs[0];
    const a0 = currentCoeffs[currentCoeffs.length - 1];

    const pDivs = getDivisors(Math.abs(Math.round(a0)));
    const qDivs = getDivisors(Math.abs(Math.round(an)));
    const candidatosMap = new Map();

    for (const p of pDivs) {
      for (const q of qDivs) {
        const g = gcdInt(p, q);
        const sp = p / g, sq = q / g;
        candidatosMap.set(`${sp}/${sq}`, { val: sp / sq, p: sp, q: sq });
        candidatosMap.set(`-${sp}/${sq}`, { val: -sp / sq, p: -sp, q: sq });
      }
    }

    const candList = Array.from(candidatosMap.values()).sort((a, b) => a.val - b.val);
    const maxExibir = 36;
    const candTeX = candList.slice(0, maxExibir)
      .map(c => c.q === 1 ? `${c.p}` : `${c.p < 0 ? '-' : ''}\\frac{${Math.abs(c.p)}}{${c.q}}`)
      .join(', ') + (candList.length > maxExibir ? ', \\dots' : '');

    steps.push(`${t('solver_cand_intro', { a0, an })}<br>
                <div class="math-step notranslate overflow-x-auto pb-2">\\(\\mathcal{C} = \\left\\{ ${candTeX} \\right\\}\\) <span class="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap ml-2">(${candList.length} ${t('solver_cand_tested')})</span></div>`);

    for (const cand of candList) {
      let multCand = 0;
      while (currentCoeffs.length > 1) {
        const val = evalPoly(currentCoeffs, cand.val);
        if (Math.abs(val) < 1e-7) {
          multCand++;
          currentCoeffs = ruffini(currentCoeffs, cand.val);
          const renorm = normalizarParaInteiros(currentCoeffs);
          if (renorm.isExact) currentCoeffs = renorm.coeffs;
        } else {
          break;
        }
      }
      if (multCand > 0) {
        const fracStr = fracToTeX(fracMake(cand.p, cand.q));
        raizesRacionaisRaw.push({
          val: cand.val,
          reNum: cand.val,
          imNum: 0,
          tex: fracStr,
          isComplex: false,
          mult: multCand
        });
      }
    }
  }

  const raizesRestantesRaw = [];
  const degRem = currentCoeffs.length - 1;

  if (degRem >= 1) {
    const fatoresSqFree = degRem >= 3 ? squareFreeDecomposition(currentCoeffs) : [{ coeffs: currentCoeffs, mult: 1 }];

    if (fatoresSqFree.length > 1 || (fatoresSqFree.length === 1 && fatoresSqFree[0].mult > 1)) {
      const decompTeX = fatoresSqFree
        .map(f => `\\left(${formatPolynomial(f.coeffs, v)}\\right)${f.mult > 1 ? `^{${f.mult}}` : ''}`)
        .join(' \\cdot ');
      steps.push(`Decomposição livre de quadrados via \\(\\gcd(Q, Q')\\) detectou fatores repetidos:<div class="math-step notranslate">\\(Q(${v}) \\propto ${decompTeX}\\)</div>`);
    }

    for (const fac of fatoresSqFree) {
      const raizesFac = resolverFatorLivreDeQuadrados(fac.coeffs, fac.mult, v, steps);
      raizesRestantesRaw.push(...raizesFac);
    }
  }

  const raizesRacionais = agruparRaizes(raizesRacionaisRaw);
  const raizesIrracionais = agruparRaizes(raizesRestantesRaw);
  const todasAgrupadas = agruparRaizes([...raizesRacionais, ...raizesIrracionais]);

  const realRoots = [];
  const allRoots = [];

  for (const r of todasAgrupadas) {
    for (let k = 0; k < r.mult; k++) {
      if (!r.isComplex) realRoots.push(r.reNum);
      allRoots.push({ re: r.reNum, im: r.imNum });
    }
  }

  const hasComplex = todasAgrupadas.some(r => r.isComplex);
  const hasIrrat = raizesIrracionais.length > 0 && !hasComplex;

  const svgGrafico = gerarSvgGraficoPolinomio(originalCoeffs, realRoots, v);
  const svgPlanoComplexo = hasComplex ? gerarSvgPlanoComplexo(allRoots) : '';

  const visualizacoesHtml = hasComplex
    ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-4">${svgGrafico}${svgPlanoComplexo}</div>`
    : svgGrafico;

  let badgeHtml = `<span class="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 font-semibold px-3 py-1 rounded text-xs">${t('solver_badge_only_rat')}</span>`;
  if (hasComplex) {
    badgeHtml = `<span class="bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300 font-semibold px-3 py-1 rounded text-xs">Contém Raízes Complexas</span>`;
  } else if (hasIrrat) {
    badgeHtml = `<span class="bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 font-semibold px-3 py-1 rounded text-xs">${t('solver_badge_has_irrat')}</span>`;
  }

  const formatMultBadge = (m) => m > 1
    ? ` <span class="text-xs px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-600 text-slate-700 dark:text-slate-200 ml-1">mult. ${m}</span>`
    : '';

  let resumoRaizes = '';
  if (raizesRacionais.length > 0) {
    resumoRaizes += `<p><strong>${t('solver_rat_roots_found')}</strong></p>
      <ul class="list-disc list-inside text-slate-800 dark:text-slate-200 space-y-1 mt-1 pl-1">` +
      raizesRacionais.map(r => {
        const approx = r.tex.includes('\\frac') ? ` \\approx ${formatarNumeroLimpo(r.reNum, 5)}` : '';
        return `<li>\\(${v} = ${r.tex}${approx}\\)${formatMultBadge(r.mult)}</li>`;
      }).join('') + `</ul>`;
  }

  if (raizesIrracionais.length > 0) {
    const labelText = hasComplex ? t('solver_rem_complex_roots') : t('solver_irrat_roots_found');
    const labelKey = hasComplex ? 'solver_rem_complex_roots' : 'solver_irrat_roots_found';
    const label = `<strong><span data-i18n="${labelKey}">${labelText}</span></strong>`;

    resumoRaizes += `<div class="mt-4 text-blue-900 dark:text-blue-300 font-medium">${label}</div>
      <ul class="list-disc list-inside text-blue-900 dark:text-blue-300 font-medium space-y-1 mt-1 pl-1">` +
      raizesIrracionais.map(r => {
        const valDisplay = r.valStr ? r.valStr : formatarNumeroLimpo(r.reNum, 5);
        if (r.isApproxOnly || !r.tex) {
          return `<li>\\(${v} \\approx ${valDisplay}\\)${formatMultBadge(r.mult)}</li>`;
        }
        const precisaApprox = r.tex.includes('\\frac') || r.tex.includes('\\sqrt') || r.tex.includes('e^{');
        const approxPart = precisaApprox ? ` \\approx ${valDisplay}` : '';
        return `<li>\\(${v} = ${r.tex}${approxPart}\\)${formatMultBadge(r.mult)}</li>`;
      }).join('') + `</ul>`;
  }

  // Forma Fatorada sobre R
  const fatoradaTeX = construirFormaFatoradaTeX(originalCoeffs, todasAgrupadas, v);
  const fatoradaHtml = `
    <div class="mt-4 p-4 bg-emerald-50 dark:bg-emerald-900/20 border-l-4 border-emerald-500 rounded">
      <h4 class="font-bold text-emerald-900 dark:text-emerald-300 mb-1">Forma Fatorada sobre \\(\\mathbb{R}\\)</h4>
      <div class="math-step notranslate overflow-x-auto pb-1 text-sm text-emerald-900 dark:text-emerald-200">
        \\(P(${v}) = ${fatoradaTeX}\\)
      </div>
    </div>
  `;

  // Análise Geométrica Geral (Título dinâmico + Intercepto em y + Extremos + Inflexão)
  let geomHtml = '';
  if (degree >= 2) {
    const { criticos, inflexoes } = analisarPontosNotaveis(originalCoeffs);
    const itensGeom = [];

    // Intercepto em y: (0, P(0))
    const a0Val = originalCoeffs[originalCoeffs.length - 1];
    let yIntTeX = '';
    if (originalFracCoeffs) {
      const a0Frac = originalFracCoeffs[originalFracCoeffs.length - 1];
      yIntTeX = `\\left(0,\\; ${fracToTeX(a0Frac)}\\right)`;
      if (a0Frac.d > 1n) yIntTeX += ` \\approx (0,\\; ${formatarNumeroLimpo(a0Val, 4)})`;
    } else {
      yIntTeX = `(0,\\; ${formatarNumeroLimpo(a0Val, 4)})`;
    }
    itensGeom.push(`<li><strong>Intercepto em \\(y\\) (corte no eixo \\(y\\)):</strong> \\(${yIntTeX}\\)</li>`);

    if (degree === 2) {
      const a = originalCoeffs[0];
      const concavKey = a > 0 ? 'solver_geom_up' : 'solver_geom_down';
      const concavText = a > 0 ? t('solver_geom_up') : t('solver_geom_down');
      itensGeom.push(`<li><strong><span data-i18n="solver_geom_concav">${t('solver_geom_concav')}</span></strong> <span data-i18n="${concavKey}">${concavText}</span></li>`);
    }

    if (criticos.length > 0) {
      criticos.forEach((pt, idx) => {
        const rotulo = degree === 2
          ? `Vértice (${pt.tipo})`
          : `${pt.tipo}${criticos.length > 1 ? ` #${idx + 1}` : ''}`;
        itensGeom.push(`<li class="overflow-x-auto"><strong>${rotulo}:</strong> \\(${pt.coordTeX}\\)</li>`);
      });
    } else {
      itensGeom.push(`<li><strong>Pontos Críticos (\\(P'(${v}) = 0\\)):</strong> Nenhum ponto crítico real (função estritamente monótona).</li>`);
    }

    if (degree >= 3) {
      if (inflexoes.length > 0) {
        inflexoes.forEach((pt, idx) => {
          itensGeom.push(`<li class="overflow-x-auto"><strong>Ponto de Inflexão${inflexoes.length > 1 ? ` #${idx + 1}` : ''} (mudança de concavidade):</strong> \\(${pt.coordTeX}\\)</li>`);
        });
      } else {
        itensGeom.push(`<li><strong>Pontos de Inflexão (\\(P''(${v}) = 0\\)):</strong> Nenhum ponto de inflexão real.</li>`);
      }
    }

    const geomTitleHtml = degree === 2
      ? `<h4 class="font-bold text-amber-900 dark:text-amber-300 mb-1" data-i18n="solver_geom_title">${t('solver_geom_title') || 'Geometria da Parábola (Grau 2)'}</h4>`
      : `<h4 class="font-bold text-amber-900 dark:text-amber-300 mb-1">Análise Geométrica (Grau ${degree})</h4>`;

    geomHtml = `
      <div class="mt-4 p-4 bg-amber-50 dark:bg-amber-900/20 border-l-4 border-amber-500 rounded">
        ${geomTitleHtml}
        <ul class="list-disc list-inside text-amber-800 dark:text-amber-400 text-sm space-y-1.5">
          ${itensGeom.join('')}
        </ul>
      </div>
    `;
  }

  // Relações de Girard completas em KaTeX
  const vietaHtml = construirGirardHtml(originalCoeffs, degree);

  // Cálculo Diferencial e Integral
  let calcHtml = '';
  try {
    let nerdStr = originalCoeffs.map((c, i) => {
      const deg = originalCoeffs.length - 1 - i;
      if (Math.abs(c) < 1e-9) return '';
      const frac = floatToFraction(c);
      const cStr = frac ? (frac.d === 1 ? `${frac.n}` : `(${frac.n}/${frac.d})`) : `${c}`;
      return `${c >= 0 ? '+' : ''}${cStr}*${v}^${deg}`;
    }).join('');
    if (!nerdStr) nerdStr = '0';

    const resultDiff = nerdamer(`diff(${nerdStr}, ${v})`).toTeX();
    const resultInt = nerdamer(`integrate(${nerdStr}, ${v})`).toTeX();

    calcHtml = `
      <div class="mt-4 p-4 bg-slate-50 dark:bg-slate-800/80 border-l-4 border-slate-500 rounded">
        <h4 class="font-bold text-slate-800 dark:text-slate-200 mb-2" data-i18n="solver_calc_title">${t('solver_calc_title')}</h4>
        <div class="space-y-2 text-slate-700 dark:text-slate-300">
          <div class="math-step notranslate text-sm">\\( \\frac{d}{d${v}}[P(${v})] = ${resultDiff} \\)</div>
          <div class="math-step notranslate text-sm">\\( \\int P(${v}) \\, d${v} = ${resultInt} + C \\)</div>
        </div>
      </div>
    `;
  } catch (e) {
    console.error('Erro ao gerar cálculo diferencial e integral.', e);
  }

  const html = `
    <div class="border-b border-slate-200 dark:border-slate-700 pb-3 mb-4 flex items-center justify-between">
      <h3 class="font-bold text-slate-800 dark:text-slate-100 text-lg">${t('solver_res_title')}</h3>
      ${badgeHtml}
    </div>
    <div class="space-y-4 text-sm text-slate-700 dark:text-slate-300">
      ${visualizacoesHtml}
      ${steps.map(s => `<div class="step-box">${s}</div>`).join('')}
      <div class="p-4 bg-slate-100 dark:bg-slate-700/50 border-l-4 border-blue-600 rounded">
        ${resumoRaizes || `<p>${t('solver_no_real_roots')}</p>`}
      </div>
      ${fatoradaHtml}
      ${geomHtml}
      ${vietaHtml}
      ${calcHtml}
    </div>
  `;

  outDiv.innerHTML = html;
  if (window.renderMathInElement) renderMathInElement(outDiv);
}