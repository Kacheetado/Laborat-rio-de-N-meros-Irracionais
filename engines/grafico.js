// =========================================================================
// MOTOR GRÁFICO SVG, ANÁLISE POLINOMIAL & PLANO COMPLEXO CANVAS 2D
// VERSÃO 23.1 (MathGraph Engine + ComplexPlaneEngine)
// =========================================================================

// Helper interno de i18n com fallback seguro (compatível com t(key, opts))
function _t(key, defaultText) {
  if (typeof t === 'function') {
    const res = t(key, { default: defaultText });
    if (res && res !== key) return res;
  }
  return defaultText;
}

function _isTouchScreen() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(hover: none), (pointer: coarse)').matches;
}

function _graphHeight() {
  const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
  return w < 640 ? 520 : w < 1024 ? 420 : 300;
}

// =========================================================================
// 1. UTILITÁRIOS MATEMÁTICOS, ABERTH-EHRLICH, PONTOS CRÍTICOS E GIRARD
// =========================================================================

function _evalPoly(coeffs, x) {
  let acc = 0;
  for (let i = 0; i < coeffs.length; i++) {
    acc = acc * x + coeffs[i];
  }
  return acc;
}

/**
 * Avalia um polinômio de coeficientes reais pela sua forma FATORADA (raízes),
 * em vez da forma expandida usada por _evalPoly. Perto de uma raiz, P(x) -> 0
 * é o resultado de termos bem maiores se cancelando quase completamente na
 * forma expandida (cancelamento catastrófico): o erro de arredondamento de
 * ponto flutuante fica proporcional ao tamanho dos termos intermediários, não
 * ao resultado final, então o "zero" amostrado oscila com o ruído — é o que
 * causa o serrilhado/instabilidade em zoom profundo perto de uma raiz.
 * Multiplicar (x - raiz) diretamente evita esse cancelamento: cada fator é
 * bem condicionado, inclusive muito perto da própria raiz.
 * Pares de raízes complexas conjugadas são combinados em (x-re)^2 + im^2,
 * mantendo a aritmética inteiramente real (o polinômio tem coeficientes reais).
 */
function _evalPolyPorRaizes(leadingCoeff, allRoots, x) {
  if (!Array.isArray(allRoots) || allRoots.length === 0) return leadingCoeff;
  let result = leadingCoeff;
  const used = new Array(allRoots.length).fill(false);

  for (let i = 0; i < allRoots.length; i++) {
    if (used[i]) continue;
    const r = allRoots[i];

    if (Math.abs(r.im) < 1e-9) {
      result *= (x - r.re);
      used[i] = true;
      continue;
    }

    let pairIdx = -1;
    for (let j = i + 1; j < allRoots.length; j++) {
      if (used[j]) continue;
      const s = allRoots[j];
      if (Math.abs(s.re - r.re) < 1e-6 && Math.abs(s.im + r.im) < 1e-6) {
        pairIdx = j;
        break;
      }
    }

    if (pairIdx !== -1) {
      used[i] = true;
      used[pairIdx] = true;
      const dx = x - r.re;
      result *= (dx * dx + r.im * r.im);
    } else {
      // Não deveria ocorrer com coeficientes reais, mas evita travar o traçado.
      result *= (x - r.re);
      used[i] = true;
    }
  }

  return result;
}

function _evalPolyAndDerivComplex(coeffs, re, im) {
  let pRe = coeffs[0], pIm = 0;
  let dRe = 0, dIm = 0;
  for (let i = 1; i < coeffs.length; i++) {
    // d = d * z + p
    const ndRe = dRe * re - dIm * im + pRe;
    const ndIm = dRe * im + dIm * re + pIm;
    dRe = ndRe;
    dIm = ndIm;
    // p = p * z + c_i
    const npRe = pRe * re - pIm * im + coeffs[i];
    const npIm = pRe * im + pIm * re;
    pRe = npRe;
    pIm = npIm;
  }
  return { pRe, pIm, dRe, dIm };
}

function derivarPolinomio(coeffs) {
  if (!Array.isArray(coeffs) || coeffs.length <= 1) return [0];
  const deg = coeffs.length - 1;
  const out = [];
  for (let i = 0; i < deg; i++) {
    out.push(coeffs[i] * (deg - i));
  }
  return out;
}

function limparCoeficientes(coeffs) {
  if (!Array.isArray(coeffs)) return [0];
  let start = 0;
  while (start < coeffs.length - 1 && Math.abs(coeffs[start]) < 1e-12) {
    start++;
  }
  return coeffs.slice(start);
}

/**
 * Limite superior de Cauchy para o módulo das raízes de um polinômio:
 * R = 1 + max(|a_k / a_n|) para k = 0..n-1
 */
function cauchyBound(coeffs) {
  const clean = limparCoeficientes(coeffs);
  if (clean.length <= 1) return 1;
  const an = Math.abs(clean[0]);
  if (an < 1e-15) return 1;
  let maxRatio = 0;
  for (let i = 1; i < clean.length; i++) {
    const ratio = Math.abs(clean[i]) / an;
    if (ratio > maxRatio) maxRatio = ratio;
  }
  return 1 + maxRatio;
}

/**
 * Método de Aberth-Ehrlich com estimativa inicial pelo Raio de Cauchy.
 * Convergência cúbica e estável mesmo para raízes grandes ou próximas.
 * Retorna array de raízes no formato [{ re, im }, ...].
 */
function resolverPolinomioAberthEhrlich(rawCoeffs, options = {}) {
  const maxIter = options.maxIter || 200;
  const tol = options.tol || 1e-12;
  const clean = limparCoeficientes(rawCoeffs);
  const roots = [];

  if (clean.length <= 1) return roots;

  // Fatora raízes exatamente nulas (x^k = 0) para estabilidade numérica
  let end = clean.length - 1;
  while (end > 0 && Math.abs(clean[end]) < 1e-14) {
    roots.push({ re: 0, im: 0 });
    end--;
  }

  const reduced = clean.slice(0, end + 1);
  const n = reduced.length - 1;

  if (n === 0) return roots;

  // Grau 1 analítico
  if (n === 1) {
    roots.push({ re: -reduced[1] / reduced[0], im: 0 });
    return ordenarRaizesComplexas(roots);
  }

  // Grau 2 analítico
  if (n === 2) {
    const a = reduced[0], b = reduced[1], c = reduced[2];
    const delta = b * b - 4 * a * c;
    if (delta >= 0) {
      const sq = Math.sqrt(delta);
      roots.push({ re: (-b - sq) / (2 * a), im: 0 });
      roots.push({ re: (-b + sq) / (2 * a), im: 0 });
    } else {
      const sq = Math.sqrt(-delta);
      roots.push({ re: -b / (2 * a), im: sq / (2 * a) });
      roots.push({ re: -b / (2 * a), im: -sq / (2 * a) });
    }
    return ordenarRaizesComplexas(roots);
  }

  // Normaliza para polinômio mônico
  const an = reduced[0];
  const monic = reduced.map(c => c / an);

  // Centro de massa das raízes (-a_{n-1} / n) e raio de Cauchy
  const center = -monic[1] / n;
  const radius = Math.max(0.5, cauchyBound(monic) * 0.85);

  // Inicialização assimétrica no círculo de Cauchy (evita travamentos por simetria)
  const zRe = new Array(n);
  const zIm = new Array(n);
  for (let k = 0; k < n; k++) {
    const angle = (2 * Math.PI * k) / n + 0.1234567;
    const rJitter = radius * (0.9 + 0.2 * ((k % 3) / 2));
    zRe[k] = center + rJitter * Math.cos(angle);
    zIm[k] = rJitter * Math.sin(angle);
  }

  // Iteração de Aberth-Ehrlich (atualização Gauss-Seidel)
  for (let iter = 0; iter < maxIter; iter++) {
    let maxStep = 0;

    for (let k = 0; k < n; k++) {
      const { pRe, pIm, dRe, dIm } = _evalPolyAndDerivComplex(monic, zRe[k], zIm[k]);
      const pMag = Math.hypot(pRe, pIm);
      if (pMag < 1e-15) continue;

      const dDen = dRe * dRe + dIm * dIm;
      if (dDen < 1e-30) {
        zRe[k] += 1e-6 * Math.cos(k + iter);
        zIm[k] += 1e-6 * Math.sin(k + iter);
        continue;
      }

      // Passo de Newton: N = P(z_k) / P'(z_k)
      const nRe = (pRe * dRe + pIm * dIm) / dDen;
      const nIm = (pIm * dRe - pRe * dIm) / dDen;

      // Soma de repulsão de Aberth: S = sum_{j != k} 1 / (z_k - z_j)
      let sRe = 0, sIm = 0;
      for (let j = 0; j < n; j++) {
        if (j === k) continue;
        const diffRe = zRe[k] - zRe[j];
        const diffIm = zIm[k] - zIm[j];
        const diffDen = diffRe * diffRe + diffIm * diffIm;
        if (diffDen > 1e-30) {
          sRe += diffRe / diffDen;
          sIm -= diffIm / diffDen;
        }
      }

      // Denominador de Aberth: 1 - N * S
      const denomRe = 1 - (nRe * sRe - nIm * sIm);
      const denomIm = -(nRe * sIm + nIm * sRe);
      const denomSq = denomRe * denomRe + denomIm * denomIm;
      if (denomSq < 1e-30) continue;

      // Correção: w = N / (1 - N * S)
      const wRe = (nRe * denomRe + nIm * denomIm) / denomSq;
      const wIm = (nIm * denomRe - nRe * denomIm) / denomSq;

      zRe[k] -= wRe;
      zIm[k] -= wIm;

      const stepMag = Math.hypot(wRe, wIm);
      if (stepMag > maxStep) maxStep = stepMag;
    }

    if (maxStep < tol) break;
  }

  for (let k = 0; k < n; k++) {
    const re = Math.abs(zRe[k]) < 1e-9 ? 0 : zRe[k];
    const im = Math.abs(zIm[k]) < 1e-7 ? 0 : zIm[k];
    roots.push({ re, im });
  }

  return ordenarRaizesComplexas(roots);
}

function ordenarRaizesComplexas(roots) {
  return [...roots].sort((a, b) => {
    const aReal = Math.abs(a.im) < 1e-7;
    const bReal = Math.abs(b.im) < 1e-7;
    if (aReal && !bReal) return -1;
    if (!aReal && bReal) return 1;
    if (Math.abs(a.re - b.re) > 1e-6) return a.re - b.re;
    return b.im - a.im;
  });
}

function deduplicarReais(arr, eps = 1e-4) {
  const sorted = [...arr].sort((a, b) => a - b);
  const out = [];
  for (const val of sorted) {
    if (out.length === 0 || Math.abs(val - out[out.length - 1]) > eps) {
      out.push(val);
    }
  }
  return out;
}

// Formatador elegante de radianos em múltiplos e frações de PI
function formatRadian(x) {
  if (Math.abs(x) < 1e-6) return '0';
  const ratio = x / Math.PI;
  let bestA = Math.round(ratio), bestB = 1, minErr = Math.abs(ratio - bestA);

  const dens = [2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64];
  for (const b of dens) {
    const a = Math.round(ratio * b);
    const err = Math.abs(ratio - a / b);
    if (err < minErr - 1e-6) {
      minErr = err;
      bestA = a;
      bestB = b;
    }
  }

  if (minErr > 0.025) {
    const rFmt = parseFloat(ratio.toFixed(3));
    return Math.abs(rFmt) > 0 ? `${rFmt}π` : parseFloat(x.toFixed(3)).toString();
  }

  const sign = bestA < 0 ? '-' : '';
  const absA = Math.abs(bestA);
  if (absA === 0) return '0';
  const numStr = absA === 1 ? 'π' : `${absA}π`;
  if (bestB === 1) return `${sign}${numStr}`;
  return `${sign}${numStr}/${bestB}`;
}

function toFractionText(num, isTrig = false) {
  if (isTrig) return formatRadian(num);
  if (Math.abs(num) < 1e-9) return '0';
  if (Math.abs(num - Math.round(num)) < 1e-6) return Math.round(num).toString();
  for (let den = 2; den <= 100; den++) {
    const numr = num * den;
    if (Math.abs(numr - Math.round(numr)) < 1e-5) {
      return `${Math.round(numr)}/${den}`;
    }
  }
  return parseFloat(num.toFixed(3)).toString().replace('.', ',');
}

function toFractionLatex(num) {
  if (Math.abs(num) < 1e-9) return '0';
  if (Math.abs(num - Math.round(num)) < 1e-6) return Math.round(num).toString();
  for (let den = 2; den <= 60; den++) {
    const numr = num * den;
    if (Math.abs(numr - Math.round(numr)) < 1e-5) {
      const nInt = Math.round(numr);
      const sign = nInt < 0 ? '-' : '';
      return `${sign}\\frac{${Math.abs(nInt)}}{${den}}`;
    }
  }
  return parseFloat(num.toFixed(3)).toString();
}

function formatComplexLatex(r) {
  const reZero = Math.abs(r.re) < 1e-6;
  const imZero = Math.abs(r.im) < 1e-6;
  if (imZero) return toFractionLatex(r.re);

  const absIm = Math.abs(r.im);
  const imPart = Math.abs(absIm - 1) < 1e-6 ? 'i' : `${toFractionLatex(absIm)}i`;
  if (reZero) return r.im < 0 ? `-${imPart}` : imPart;

  const sign = r.im < 0 ? '-' : '+';
  return `${toFractionLatex(r.re)} ${sign} ${imPart}`;
}

/**
 * Monta Forma Fatorada (em C e fatores quadráticos reais quando houver complexos)
 * e Relações de Girard exatas a partir dos coeficientes e raízes.
 */
function gerarFormaFatoradaEGirard(rawCoeffs, allRoots, v = 'x') {
  const coeffs = limparCoeficientes(rawCoeffs);
  const n = coeffs.length - 1;
  if (n < 1) return null;

  const an = coeffs[0];

  // Relações de Girard exatas pelos coeficientes
  const somaVal = -coeffs[1] / an;
  const prodVal = (n % 2 === 0 ? 1 : -1) * (coeffs[n] / an);
  const somaParesVal = n >= 2 ? (coeffs[2] / an) : null;

  const girard = {
    soma: somaVal,
    somaLatex: toFractionLatex(somaVal),
    produto: prodVal,
    produtoLatex: toFractionLatex(prodVal),
    somaPares: somaParesVal,
    somaParesLatex: somaParesVal !== null ? toFractionLatex(somaParesVal) : null
  };

  // Agrupa raízes por multiplicidade
  const grouped = [];
  for (const r of allRoots) {
    const existing = grouped.find(
      g => Math.abs(g.re - r.re) < 1e-4 && Math.abs(g.im - r.im) < 1e-4
    );
    if (existing) {
      existing.mult++;
    } else {
      grouped.push({ re: r.re, im: r.im, mult: 1 });
    }
  }

  let leadStr = '';
  if (Math.abs(an + 1) < 1e-6) {
    leadStr = '-';
  } else if (Math.abs(an - 1) > 1e-6) {
    leadStr = `${toFractionLatex(an)}`;
  }

  // Fatores lineares em C
  const linearFactors = grouped.map(g => {
    const exp = g.mult > 1 ? `^{${g.mult}}` : '';
    if (Math.abs(g.im) < 1e-6) {
      if (Math.abs(g.re) < 1e-6) return `${v}${exp}`;
      const sign = g.re > 0 ? '-' : '+';
      return `(${v} ${sign} ${toFractionLatex(Math.abs(g.re))})${exp}`;
    }
    return `(${v} - (${formatComplexLatex(g)}))${exp}`;
  });

  const factoredLatex = `P(${v}) = ${leadStr}${linearFactors.join('')}`;

  // Se houver raízes complexas conjugadas, gera também forma fatorada em R
  const hasComplex = grouped.some(g => Math.abs(g.im) >= 1e-6);
  let factoredRealLatex = null;
  if (hasComplex) {
    const realFactors = [];
    const used = new Set();
    for (let i = 0; i < grouped.length; i++) {
      if (used.has(i)) continue;
      const g = grouped[i];
      const exp = g.mult > 1 ? `^{${g.mult}}` : '';
      if (Math.abs(g.im) < 1e-6) {
        used.add(i);
        if (Math.abs(g.re) < 1e-6) realFactors.push(`${v}${exp}`);
        else {
          const sign = g.re > 0 ? '-' : '+';
          realFactors.push(`(${v} ${sign} ${toFractionLatex(Math.abs(g.re))})${exp}`);
        }
      } else {
        // Procura conjugado
        let conjIdx = -1;
        for (let j = i + 1; j < grouped.length; j++) {
          if (!used.has(j) && Math.abs(grouped[j].re - g.re) < 1e-4 && Math.abs(grouped[j].im + g.im) < 1e-4) {
            conjIdx = j;
            break;
          }
        }
        used.add(i);
        if (conjIdx !== -1) {
          used.add(conjIdx);
          // (x - (a+bi))(x - (a-bi)) = x^2 - 2ax + (a^2 + b^2)
          const bTerm = -2 * g.re;
          const cTerm = g.re * g.re + g.im * g.im;
          let quad = `${v}^2`;
          if (Math.abs(bTerm) > 1e-6) {
            const sB = bTerm > 0 ? '+' : '-';
            const absB = Math.abs(bTerm);
            quad += ` ${sB} ${Math.abs(absB - 1) < 1e-6 ? '' : toFractionLatex(absB)}${v}`;
          }
          if (Math.abs(cTerm) > 1e-6) {
            quad += ` + ${toFractionLatex(cTerm)}`;
          }
          realFactors.push(`(${quad})${exp}`);
        } else {
          realFactors.push(`(${v} - (${formatComplexLatex(g)}))${exp}`);
        }
      }
    }
    factoredRealLatex = `P(${v}) = ${leadStr}${realFactors.join('')}`;
  }

  return { girard, factoredLatex, factoredRealLatex };
}

/**
 * Análise completa de um polinômio:
 * raízes (Aberth-Ehrlich), extremos locais (P'(x)=0), pontos de inflexão (P''(x)=0),
 * forma fatorada e relações de Girard.
 */
function analisarPolinomio(rawCoeffs, v = 'x') {
  const coeffs = limparCoeficientes(rawCoeffs);
  const allRoots = resolverPolinomioAberthEhrlich(coeffs);
  const realRoots = deduplicarReais(
    allRoots.filter(r => Math.abs(r.im) < 1e-6).map(r => r.re)
  );

  const d1 = derivarPolinomio(coeffs);
  const d2 = derivarPolinomio(d1);

  // Pontos críticos: raízes reais de P'(x) = 0
  const criticalPoints = [];
  if (d1.length > 1) {
    const critRaw = resolverPolinomioAberthEhrlich(d1)
      .filter(r => Math.abs(r.im) < 1e-6)
      .map(r => r.re);
    const critUnique = deduplicarReais(critRaw);

    for (const xc of critUnique) {
      const yc = _evalPoly(coeffs, xc);
      const y2 = _evalPoly(d2, xc);
      let kind = 'saddle';

      if (y2 < -1e-6) {
        kind = 'max';
      } else if (y2 > 1e-6) {
        kind = 'min';
      } else {
        // Teste da 1ª derivada para pontos críticos de ordem superior
        const eps = 1e-3 * Math.max(1, Math.abs(xc));
        const leftSlope = _evalPoly(d1, xc - eps);
        const rightSlope = _evalPoly(d1, xc + eps);
        if (leftSlope > 0 && rightSlope < 0) kind = 'max';
        else if (leftSlope < 0 && rightSlope > 0) kind = 'min';
      }

      if (kind === 'max' || kind === 'min') {
        criticalPoints.push({ x: xc, y: yc, kind });
      }
    }
  }

  // Pontos de inflexão: raízes reais de P''(x) = 0 com mudança efetiva de concavidade
  const inflectionPoints = [];
  if (d2.length > 1) {
    const infRaw = resolverPolinomioAberthEhrlich(d2)
      .filter(r => Math.abs(r.im) < 1e-6)
      .map(r => r.re);
    const infUnique = deduplicarReais(infRaw);

    for (const xi of infUnique) {
      const eps = 1e-3 * Math.max(1, Math.abs(xi));
      const leftConc = _evalPoly(d2, xi - eps);
      const rightConc = _evalPoly(d2, xi + eps);
      if (leftConc * rightConc < 0) {
        inflectionPoints.push({ x: xi, y: _evalPoly(coeffs, xi), kind: 'inflection' });
      }
    }
  }

  const algebra = gerarFormaFatoradaEGirard(coeffs, allRoots, v);

  return {
    allRoots,
    realRoots,
    criticalPoints,
    inflectionPoints,
    girard: algebra ? algebra.girard : null,
    factoredLatex: algebra ? algebra.factoredLatex : null,
    factoredRealLatex: algebra ? algebra.factoredRealLatex : null
  };
}

function extrairComplexoNerdamer(valText) {
  const s = String(valText || '').replace(/[\(\)\s]/g, '');
  if (!s) return { re: NaN, im: 0 };
  if (s === 'i' || s === '+i') return { re: 0, im: 1 };
  if (s === '-i') return { re: 0, im: -1 };
  if (!s.includes('i')) return { re: parseFloat(s), im: 0 };

  if (/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?\*?i$/i.test(s)) {
    const numStr = s.replace(/\*?i$/i, '');
    if (numStr === '' || numStr === '+') return { re: 0, im: 1 };
    if (numStr === '-') return { re: 0, im: -1 };
    return { re: 0, im: parseFloat(numStr) };
  }

  let signIndex = -1;
  for (let idx = 1; idx < s.length; idx++) {
    const ch = s[idx];
    const prev = s[idx - 1];
    if ((ch === '+' || ch === '-') && prev !== 'e' && prev !== 'E') {
      signIndex = idx;
      break;
    }
  }

  if (signIndex !== -1) {
    const reStr = s.substring(0, signIndex);
    let imStr = s.substring(signIndex).replace(/\*?i$/i, '');
    if (imStr === '+' || imStr === '') imStr = '1';
    if (imStr === '-') imStr = '-1';
    return { re: parseFloat(reStr), im: parseFloat(imStr) };
  }
  return { re: NaN, im: 0 };
}

// =========================================================================
// 2. UTILITÁRIOS E MOTOR CANVAS 2D DO PLANO COMPLEXO DE ARGAND-GAUSS
// =========================================================================

const ComplexMath = {
  EPS: 1e-9,

  toSubscript(num) {
    const map = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
    return String(num).split('').map(ch => map[Number(ch)] ?? ch).join('');
  },

  cleanZero(val) {
    return Math.abs(val) < 1e-9 ? 0 : val;
  },

  formatNumber(val, maxDecimals = 3) {
    const clean = this.cleanZero(val);
    if (!Number.isFinite(clean)) return '∞';
    if (Math.abs(clean) >= 1e6 || (Math.abs(clean) > 0 && Math.abs(clean) < 1e-4)) {
      return clean.toExponential(2);
    }
    return Number(clean.toFixed(maxDecimals)).toString();
  },

  modulus(re, im) {
    return Math.hypot(re, im);
  },

  argRad(re, im) {
    if (Math.abs(re) < this.EPS && Math.abs(im) < this.EPS) return 0;
    return this.cleanZero(Math.atan2(im, re));
  },

  argDeg(re, im) {
    return this.cleanZero((this.argRad(re, im) * 180) / Math.PI);
  },

  formatAlgebraic(re, im, decimals = 3) {
    const a = this.cleanZero(Number(re.toFixed(decimals)));
    const b = this.cleanZero(Number(im.toFixed(decimals)));
    if (a === 0 && b === 0) return '0';

    const formatImag = (val, withSign) => {
      const absVal = Math.abs(val);
      const coeff = absVal === 1 ? '' : this.formatNumber(absVal, decimals);
      if (!withSign) return val < 0 ? `-${coeff}i` : `${coeff}i`;
      return val < 0 ? ` - ${coeff}i` : ` + ${coeff}i`;
    };

    if (a === 0) return formatImag(b, false);
    if (b === 0) return this.formatNumber(a, decimals);
    return `${this.formatNumber(a, decimals)}${formatImag(b, true)}`;
  },

  formatPolar(re, im) {
    const r = this.modulus(re, im);
    if (r < this.EPS) return '0';
    const deg = this.formatNumber(this.argDeg(re, im), 2);
    const rStr = this.formatNumber(r, 3);
    const angleExpr = Number(deg) < 0 ? `(${deg}°)` : `${deg}°`;
    const sin = _t('math_sin', 'sen');
    return `${rStr}(cos ${angleExpr} + i·${sin} ${angleExpr})`;
  },

  formatEuler(re, im) {
    const r = this.modulus(re, im);
    if (r < this.EPS) return '0';
    const rad = this.argRad(re, im);
    const rStr = this.formatNumber(r, 3);
    if (Math.abs(rad) < 1e-6) return `${rStr}·e^(0i)`;
    const radStr = this.formatNumber(Math.abs(rad), 3);
    const sign = rad < 0 ? '-' : '';
    return `${rStr}·e^(${sign}${radStr}i)`;
  },

  classify(re, im) {
    const a = this.cleanZero(re);
    const b = this.cleanZero(im);
    if (a === 0 && b === 0) return _t('class_origin', 'Origem (0)');
    if (b === 0) {
      return Number.isInteger(Number(a.toFixed(4))) ? _t('class_integer', 'Real Inteiro (ℤ)') : _t('class_real', 'Real (ℝ)');
    }
    if (a === 0) return _t('class_imaginary', 'Imaginário Puro');
    return _t('class_complex', 'Complexo (ℂ \\ ℝ)');
  },

  distPointToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-9) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  },

  niceStep(minWorldSpacing) {
    if (minWorldSpacing <= 0 || !Number.isFinite(minWorldSpacing)) return 1;
    const exp = Math.floor(Math.log10(minWorldSpacing));
    const base = Math.pow(10, exp);
    const frac = minWorldSpacing / base;
    if (frac <= 1) return 1 * base;
    if (frac <= 2) return 2 * base;
    if (frac <= 5) return 5 * base;
    return 10 * base;
  },

  hexToRgba(hex, alpha = 1) {
    if (!hex || !hex.startsWith('#')) return `rgba(167, 139, 250, ${alpha})`;
    let c = hex.slice(1);
    if (c.length === 3) c = c.split('').map(ch => ch + ch).join('');
    const num = parseInt(c, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
};

/**
 * Tooltip flutuante global (Glassmorphism) anexado ao document.body
 * para nunca ser cortado pelo overflow-hidden dos cards do MathGraph.
 */
const ComplexTooltipManager = {
  el: null,

  ensure() {
    if (typeof document === 'undefined') return null;
    if (this.el && this.el.isConnected) return this.el;

    const existing = document.getElementById('mg-complex-tooltip');
    if (existing) {
      this.el = existing;
      return existing;
    }

    const tt = document.createElement('div');
    tt.id = 'mg-complex-tooltip';
    tt.style.cssText = [
      'position:fixed',
      'z-index:9999',
      'pointer-events:none',
      'left:-9999px',
      'top:-9999px',
      'width:295px',
      'padding:14px',
      'border-radius:16px',
      'border:2px solid rgba(167,139,250,0.75)',
      'background:rgba(11,15,25,0.88)',
      'backdrop-filter:blur(16px)',
      '-webkit-backdrop-filter:blur(16px)',
      'color:#f1f5f9',
      'font-family:Inter,system-ui,-apple-system,sans-serif',
      'box-shadow:0 18px 40px -12px rgba(0,0,0,0.65)',
      'opacity:0',
      'transform:scale(0.95)',
      'transition:opacity 140ms ease,transform 140ms ease'
    ].join(';');

    tt.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:8px;margin-bottom:10px;border-bottom:1px solid rgba(51,65,85,0.7);">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;">
          <span class="mg-tt-dot" style="width:10px;height:10px;border-radius:9999px;flex-shrink:0;"></span>
          <span class="mg-tt-name" style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:700;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></span>
        </div>
        <button type="button" class="mg-tt-close" style="display:none;margin-left:auto;width:32px;height:32px;border:0;border-radius:8px;background:rgba(100,116,139,0.25);color:inherit;font-size:20px;order:3;flex-shrink:0;">×</button>
        <span class="mg-tt-badge" style="padding:2px 8px;border-radius:9999px;font-size:10px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:600;background:rgba(30,41,59,0.9);color:#cbd5e1;flex-shrink:0;"></span>
      </div>

      <div style="margin-bottom:10px;padding:7px 10px;border-radius:12px;background:rgba(2,6,23,0.72);border:1px solid rgba(30,41,59,0.9);">
        <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.06em;color:#64748b;font-weight:600;" data-tt="tt_algebraic">Forma Algébrica</div>
        <div class="mg-tt-alg" style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13.5px;font-weight:600;color:#ffffff;margin-top:2px;"></div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;">
        <div style="padding:6px 10px;border-radius:10px;background:rgba(30,41,59,0.45);border:1px solid rgba(30,41,59,0.85);">
          <div style="font-size:10px;font-family:Inter,system-ui,sans-serif;color:#94a3b8;" data-tt="tt_real">Parte Real Re(z)</div>
          <div class="mg-tt-re" style="font-weight:600;color:#f1f5f9;margin-top:2px;"></div>
        </div>
        <div style="padding:6px 10px;border-radius:10px;background:rgba(30,41,59,0.45);border:1px solid rgba(30,41,59,0.85);">
          <div style="font-size:10px;font-family:Inter,system-ui,sans-serif;color:#94a3b8;" data-tt="tt_imag">Imaginária Im(z)</div>
          <div class="mg-tt-im" style="font-weight:600;color:#f1f5f9;margin-top:2px;"></div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:6px;font-size:12px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;">
          <span style="color:#94a3b8;font-family:Inter,system-ui,sans-serif;font-size:11px;" data-tt="tt_modulus">Módulo |z|</span>
          <span class="mg-tt-mod" style="font-weight:600;color:#f8fafc;"></span>
        </div>
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;">
          <span style="color:#94a3b8;font-family:Inter,system-ui,sans-serif;font-size:11px;" data-tt="tt_argument">Argumento θ</span>
          <span class="mg-tt-arg" style="font-weight:600;color:#f8fafc;text-align:right;"></span>
        </div>
        <div style="padding-top:6px;border-top:1px solid rgba(30,41,59,0.85);">
          <div style="color:#94a3b8;font-family:Inter,system-ui,sans-serif;font-size:10px;margin-bottom:2px;" data-tt="tt_polar">Forma Polar / Trigonométrica</div>
          <div class="mg-tt-polar" style="font-size:11px;color:#e2e8f0;word-break:break-word;"></div>
        </div>
        <div style="padding-top:2px;">
          <div style="color:#94a3b8;font-family:Inter,system-ui,sans-serif;font-size:10px;margin-bottom:2px;" data-tt="tt_euler">Forma Exponencial (Euler)</div>
          <div class="mg-tt-euler" style="font-size:11px;color:#e2e8f0;"></div>
        </div>
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding-top:6px;border-top:1px solid rgba(30,41,59,0.85);">
          <span style="color:#94a3b8;font-family:Inter,system-ui,sans-serif;font-size:11px;" data-tt="tt_conjugate">Conjugado z̄</span>
          <span class="mg-tt-conj" style="font-weight:600;color:#e2e8f0;"></span>
        </div>
      </div>
    `;

    document.body.appendChild(tt);
    tt.querySelector('.mg-tt-close').addEventListener('click', () => this.hide());
    this.el = tt;
    return tt;
  },

  show(vector, clientX, clientY, theme = 'dark') {
    const tt = this.ensure();
    if (!tt) return;
    if (!vector) {
      this.hide();
      return;
    }

    const isDark = theme !== 'light';
    tt.style.background = isDark ? 'rgba(11,15,25,0.88)' : 'rgba(255,255,255,0.92)';
    tt.style.color = isDark ? '#f1f5f9' : '#0f172a';
    tt.style.borderColor = ComplexMath.hexToRgba(vector.color, 0.8);
    tt.style.boxShadow = `0 18px 40px -12px rgba(0,0,0,${isDark ? '0.6' : '0.22'}), 0 0 0 1px ${ComplexMath.hexToRgba(vector.color, 0.25)}`;

    const mod = ComplexMath.modulus(vector.re, vector.im);
    const deg = ComplexMath.argDeg(vector.re, vector.im);
    const rad = ComplexMath.argRad(vector.re, vector.im);
    const radFrac = formatRadian(rad);

    tt.querySelectorAll('[data-tt]').forEach(el => {
      el.textContent = _t(el.getAttribute('data-tt'), el.textContent);
    });
    const sheet = _isTouchScreen();
    const closeBtn = tt.querySelector('.mg-tt-close');
    closeBtn.style.display = sheet ? 'block' : 'none';
    closeBtn.setAttribute('aria-label', _t('chart_btn_close', 'Fechar'));
    tt.style.boxSizing = 'border-box';
    tt.style.pointerEvents = sheet ? 'auto' : 'none';
    tt.style.width = sheet ? 'min(420px, calc(100vw - 16px))' : '295px';
    tt.style.maxHeight = sheet ? '48vh' : 'none';
    tt.style.overflowY = sheet ? 'auto' : 'visible';

    tt.querySelector('.mg-tt-dot').style.backgroundColor = vector.color;
    const nameEl = tt.querySelector('.mg-tt-name');
    nameEl.textContent = vector.name;
    nameEl.style.color = vector.color;
    tt.querySelector('.mg-tt-badge').textContent = vector.badgeText || ComplexMath.classify(vector.re, vector.im);

    tt.querySelector('.mg-tt-alg').textContent = `z = ${ComplexMath.formatAlgebraic(vector.re, vector.im, 3)}`;
    tt.querySelector('.mg-tt-re').textContent = ComplexMath.formatNumber(vector.re, 4);
    tt.querySelector('.mg-tt-im').textContent = ComplexMath.formatNumber(vector.im, 4);
    tt.querySelector('.mg-tt-mod').textContent = ComplexMath.formatNumber(mod, 4);
    tt.querySelector('.mg-tt-arg').textContent = `${ComplexMath.formatNumber(deg, 2)}° (${radFrac} · ${ComplexMath.formatNumber(rad, 3)} rad)`;
    tt.querySelector('.mg-tt-polar').textContent = ComplexMath.formatPolar(vector.re, vector.im);
    tt.querySelector('.mg-tt-euler').textContent = ComplexMath.formatEuler(vector.re, vector.im);
    tt.querySelector('.mg-tt-conj').textContent = ComplexMath.formatAlgebraic(vector.re, -vector.im, 3);

    if (sheet) {
      // Painel fixo na borda oposta ao dedo, para não cobrir o vetor tocado
      const atTop = clientY > window.innerHeight * 0.55;
      tt.style.left = `${Math.max(8, (window.innerWidth - tt.offsetWidth) / 2)}px`;
      tt.style.top = atTop ? '8px' : 'auto';
      tt.style.bottom = atTop ? 'auto' : 'calc(8px + env(safe-area-inset-bottom, 0px))';
      tt.style.opacity = '1';
      tt.style.transform = 'scale(1)';
      return;
    }
    tt.style.bottom = 'auto';

    const offset = 18;
    const margin = 12;
    const rect = tt.getBoundingClientRect();
    const ttW = rect.width || 295;
    const ttH = rect.height || 310;

    let left = clientX + offset;
    let top = clientY - ttH * 0.35;

    if (left + ttW + margin > window.innerWidth) {
      left = clientX - ttW - offset;
    }
    left = Math.max(margin, Math.min(left, window.innerWidth - ttW - margin));
    top = Math.max(margin, Math.min(top, window.innerHeight - ttH - margin));

    tt.style.left = `${Math.round(left)}px`;
    tt.style.top = `${Math.round(top)}px`;
    tt.style.opacity = '1';
    tt.style.transform = 'scale(1)';
  },

  hide() {
    if (!this.el) return;
    this.el.style.opacity = '0';
    this.el.style.pointerEvents = 'none';
    this.el.style.left = '-9999px';
    this.el.style.transform = 'scale(0.95)';
  }
};

/**
 * Motor de Renderização HTML5 Canvas 2D High-DPI para o Plano Complexo de Argand-Gauss.
 * Suporta zoom suave no cursor, pan, toque/pinça, grades cartesiana e polar,
 * círculo unitário, anéis de módulo |z|, projeções/ângulos, arrasto direto de vetores
 * e fechamento da janela de informações com duplo clique/toque sobre o vetor.
 */
class ComplexPlaneEngine {
  constructor(canvas, callbacks = {}, initialOptions = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.callbacks = callbacks;

    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);

    // Câmera
    this.worldLimit = initialOptions.worldLimit || 4;
    this.defaultScale = 60;
    this.minScale = 10;
    this.maxScale = 1000;

    this.camX = 0;
    this.camY = 0;
    this.scale = this.defaultScale;

    this.targetCamX = 0;
    this.targetCamY = 0;
    this.targetScale = this.defaultScale;
    this._hasInitializedScale = false;

    this.options = {
      theme: initialOptions.theme || 'dark',
      showCartesianGrid: initialOptions.showCartesianGrid !== false,
      showPolarGrid: !!initialOptions.showPolarGrid,
      showUnitCircle: initialOptions.showUnitCircle !== false,
      showModulusRings: initialOptions.showModulusRings !== false,
      showAllProjections: !!initialOptions.showAllProjections,
      snapStep: initialOptions.snapStep || 0
    };

    this.vectors = [];
    this.opVectors = [];
    this.constructions = [];
    this.modulusRings = [];

    // Interação
    this.hoveredId = null;
    this.dismissedTooltipId = null;
    this._lastTapId = null;
    this._lastTapTime = 0;
    this.externalHighlightId = null;
    this.draggingVector = null;
    this.isPanning = false;
    this.panStartScreen = { x: 0, y: 0 };
    this.panStartCam = { x: 0, y: 0 };
    this.activePointers = new Map();
    this.lastPinchDist = null;

    this._rafId = null;
    this._needsRender = true;
    this._destroyed = false;

    // Handlers vinculados para remoção limpa no destroy()
    this._onPointerDownBound = (e) => this._onPointerDown(e);
    this._onPointerMoveBound = (e) => this._onPointerMove(e);
    this._onPointerUpBound = (e) => this._onPointerUp(e);
    this._onPointerLeaveBound = (e) => this._onPointerLeave(e);
    this._onDblClickBound = (e) => this._onDblClick(e);
    this._onWheelBound = (e) => this._onWheel(e);
    this._onResizeBound = () => this.resize();

    this._bindEvents();
    this.resize();
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    if (this._rafId) cancelAnimationFrame(this._rafId);
    if (this._resizeObserver) this._resizeObserver.disconnect();
    window.removeEventListener('resize', this._onResizeBound);
    window.removeEventListener('pointermove', this._onPointerMoveBound);
    window.removeEventListener('pointerup', this._onPointerUpBound);
    window.removeEventListener('pointercancel', this._onPointerUpBound);
    if (this.canvas) {
      this.canvas.removeEventListener('pointerdown', this._onPointerDownBound);
      this.canvas.removeEventListener('pointerleave', this._onPointerLeaveBound);
      this.canvas.removeEventListener('dblclick', this._onDblClickBound);
      this.canvas.removeEventListener('wheel', this._onWheelBound);
    }
    this.callbacks.onHover?.(null);
  }

  getPalette() {
    if (this.options.theme === 'dark') {
      return {
        bg: '#020617',
        bgVignette: 'rgba(139, 92, 246, 0.05)',
        gridMinor: 'rgba(148, 163, 184, 0.045)',
        gridMajor: 'rgba(148, 163, 184, 0.12)',
        polarGrid: 'rgba(148, 163, 184, 0.14)',
        polarLabel: 'rgba(148, 163, 184, 0.5)',
        unitCircle: 'rgba(167, 139, 250, 0.48)',
        unitLabel: 'rgba(196, 181, 253, 0.85)',
        modRing: 'rgba(100, 116, 139, 0.42)',
        axis: 'rgba(148, 163, 184, 0.55)',
        axisLabel: '#cbd5e1',
        tickLabel: '#64748b',
        labelBg: 'rgba(2, 6, 23, 0.84)',
        construction: 'rgba(148, 163, 184, 0.45)'
      };
    }
    return {
      bg: '#f8fafc',
      bgVignette: 'rgba(99, 102, 241, 0.03)',
      gridMinor: 'rgba(15, 23, 42, 0.04)',
      gridMajor: 'rgba(15, 23, 42, 0.09)',
      polarGrid: 'rgba(15, 23, 42, 0.12)',
      polarLabel: 'rgba(71, 85, 105, 0.6)',
      unitCircle: 'rgba(124, 58, 237, 0.45)',
      unitLabel: 'rgba(109, 40, 217, 0.9)',
      modRing: 'rgba(100, 116, 139, 0.35)',
      axis: 'rgba(51, 65, 85, 0.65)',
      axisLabel: '#1e293b',
      tickLabel: '#64748b',
      labelBg: 'rgba(248, 250, 252, 0.88)',
      construction: 'rgba(71, 85, 105, 0.45)'
    };
  }

  worldToScreen(re, im) {
    return {
      x: this.width / 2 + (re - this.camX) * this.scale,
      y: this.height / 2 - (im - this.camY) * this.scale
    };
  }

  screenToWorld(x, y) {
    return {
      re: this.camX + (x - this.width / 2) / this.scale,
      im: this.camY - (y - this.height / 2) / this.scale
    };
  }

  setData(vectors, opVectors = [], constructions = []) {
    this.vectors = vectors;
    this.opVectors = opVectors;
    this.constructions = constructions;
    this._recomputeModulusRings();
    this.requestRender();
  }

  _recomputeModulusRings() {
    const unique = [];
    for (const v of this.vectors) {
      if (!v.visible) continue;
      const mod = ComplexMath.modulus(v.re, v.im);
      if (mod < 1e-4) continue;
      if (!unique.some(u => Math.abs(u - mod) < 1e-3)) {
        unique.push(mod);
      }
    }
    this.modulusRings = unique;
  }

  setOption(key, value) {
    this.options[key] = value;
    this.requestRender();
  }

  setExternalHighlight(id) {
    this.externalHighlightId = id;
    this.requestRender();
  }

  computeAutoScale() {
    const minDim = Math.max(120, Math.min(this.width || 300, this.height || 260));
    const lim = Math.max(1.5, this.worldLimit);
    return Math.max(this.minScale, Math.min(this.maxScale, (minDim * 0.42) / lim));
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    if (w < 2 || h < 2) return;

    this.width = w;
    this.height = h;
    this.dpr = Math.max(2, Math.min(window.devicePixelRatio || 1, 3));

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this.defaultScale = this.computeAutoScale();
    if (!this._hasInitializedScale) {
      this.scale = this.defaultScale;
      this.targetScale = this.defaultScale;
      this._hasInitializedScale = true;
    }

    this.requestRender();
  }

  // Redesenha em alta resolução só para exportar e depois restaura a tela
  exportPNG(targetWidth = 2400) {
    this.resize();
    const { canvas, ctx, dpr } = this;
    const scale = Math.max(dpr, targetWidth / this.width);
    canvas.width = Math.round(this.width * scale);
    canvas.height = Math.round(this.height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    this.render();
    const url = canvas.toDataURL('image/png');
    canvas.width = Math.round(this.width * dpr);
    canvas.height = Math.round(this.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.render();
    return url;
  }

  zoomAt(screenX, screenY, factor) {
    const newTargetScale = Math.max(this.minScale, Math.min(this.maxScale, this.targetScale * factor));
    if (Math.abs(newTargetScale - this.targetScale) < 1e-4) return;

    const worldBefore = {
      re: this.targetCamX + (screenX - this.width / 2) / this.targetScale,
      im: this.targetCamY - (screenY - this.height / 2) / this.targetScale
    };

    this.targetScale = newTargetScale;
    this.targetCamX = worldBefore.re - (screenX - this.width / 2) / this.targetScale;
    this.targetCamY = worldBefore.im + (screenY - this.height / 2) / this.targetScale;
    this.requestRender();
  }

  zoomByCenter(factor) {
    this.zoomAt(this.width / 2, this.height / 2, factor);
  }

  resetCamera() {
    this.defaultScale = this.computeAutoScale();
    this.targetCamX = 0;
    this.targetCamY = 0;
    this.targetScale = this.defaultScale;
    this.requestRender();
  }

  requestRender() {
    if (this._destroyed) return;
    this._needsRender = true;
    if (!this._rafId) {
      this._rafId = requestAnimationFrame(() => this._tick());
    }
  }

  getAllVisibleVectors() {
    const userVis = this.vectors.filter(v => v.visible !== false);
    const opVis = this.opVectors.filter(v => v.visible !== false);
    return [...userVis, ...opVis];
  }

  hitTest(screenX, screenY, isTouch = false) {
    const origin = this.worldToScreen(0, 0);
    const tipRadius = isTouch ? 24 : 15;
    const shaftTolerance = isTouch ? 16 : 9;
    const visible = this.getAllVisibleVectors();

    // 1. Prioridade para a ponta do vetor
    let bestTip = null;
    for (let i = visible.length - 1; i >= 0; i--) {
      const v = visible[i];
      const tip = this.worldToScreen(v.re, v.im);
      const dist = Math.hypot(screenX - tip.x, screenY - tip.y);
      if (dist <= tipRadius) {
        if (!bestTip || (v.editable && !bestTip.vector.editable) || dist < bestTip.distance) {
          bestTip = { vector: v, part: 'tip', distance: dist };
        }
      }
    }
    if (bestTip) return bestTip;

    // 2. Detecção precisa ao longo da haste (distância ponto-segmento)
    let bestShaft = null;
    for (let i = visible.length - 1; i >= 0; i--) {
      const v = visible[i];
      const tip = this.worldToScreen(v.re, v.im);
      const dist = ComplexMath.distPointToSegment(screenX, screenY, origin.x, origin.y, tip.x, tip.y);
      if (dist <= shaftTolerance && (!bestShaft || dist < bestShaft.distance)) {
        bestShaft = { vector: v, part: 'shaft', distance: dist };
      }
    }
    return bestShaft;
  }

  _bindEvents() {
    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this._resizeObserver = new ResizeObserver(() => this.resize());
      this._resizeObserver.observe(this.canvas.parentElement);
    } else {
      window.addEventListener('resize', this._onResizeBound);
    }

    this.canvas.addEventListener('pointerdown', this._onPointerDownBound);
    window.addEventListener('pointermove', this._onPointerMoveBound);
    window.addEventListener('pointerup', this._onPointerUpBound);
    window.addEventListener('pointercancel', this._onPointerUpBound);
    this.canvas.addEventListener('pointerleave', this._onPointerLeaveBound);
    this.canvas.addEventListener('dblclick', this._onDblClickBound);
    this.canvas.addEventListener('wheel', this._onWheelBound, { passive: false });
  }

  _getLocalCoords(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      clientX: e.clientX,
      clientY: e.clientY
    };
  }

  _onDblClick(e) {
    const pos = this._getLocalCoords(e);
    const hit = this.hitTest(pos.x, pos.y, e.pointerType === 'touch');
    if (hit) {
      this.dismissedTooltipId = hit.vector.id;
      this.callbacks.onHover?.(null);
      this.requestRender();
    }
  }

  _onPointerDown(e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const pos = this._getLocalCoords(e);
    try { this.canvas.setPointerCapture(e.pointerId); } catch (_) {}
    this.activePointers.set(e.pointerId, pos);

    // Gestos de pinça com 2 dedos
    if (this.activePointers.size === 2) {
      this.draggingVector = null;
      this.isPanning = false;
      const pts = Array.from(this.activePointers.values());
      this.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      return;
    }

    const isTouch = e.pointerType === 'touch';
    const hit = this.hitTest(pos.x, pos.y, isTouch);

    // Suporte a duplo toque sobre um vetor em telas touch para fechar a janela
    if (isTouch && hit) {
      const now = Date.now();
      if (this._lastTapId === hit.vector.id && (now - this._lastTapTime) < 350) {
        this.dismissedTooltipId = hit.vector.id;
        this._lastTapId = null;
        this._lastTapTime = 0;
        this.callbacks.onHover?.(null);
        this.requestRender();
        return;
      }
      this._lastTapId = hit.vector.id;
      this._lastTapTime = now;
      this.dismissedTooltipId = null;
    } else if (isTouch && !hit) {
      this._lastTapId = null;
      this._lastTapTime = 0;
      this.dismissedTooltipId = null;
    }

    if (hit && hit.part === 'tip' && hit.vector.editable) {
      this.draggingVector = hit.vector;
      this.hoveredId = hit.vector.id;
      this.canvas.style.cursor = 'grabbing';
      if (hit.vector.id !== this.dismissedTooltipId) {
        this.callbacks.onHover?.(hit.vector, pos.clientX, pos.clientY);
      }
      this.requestRender();
    } else {
      if (isTouch && hit) {
        this.hoveredId = hit.vector.id;
        this.callbacks.onHover?.(hit.vector, pos.clientX, pos.clientY);
        this.requestRender();
        return;
      } else if (isTouch && !hit) {
        this.hoveredId = null;
        this.callbacks.onHover?.(null);
        this.requestRender();
      }

      this.isPanning = true;
      this.panStartScreen = { x: pos.x, y: pos.y };
      this.panStartCam = { x: this.camX, y: this.camY };
      this.canvas.style.cursor = 'grabbing';
    }
  }

  _onPointerMove(e) {
    if (!this.canvas.isConnected) {
      this.destroy();
      return;
    }

    const pos = this._getLocalCoords(e);
    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, pos);
    }

    // Pinça com 2 dedos
    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      if (this.lastPinchDist && dist > 10) {
        this.zoomAt(midX, midY, dist / this.lastPinchDist);
      }
      this.lastPinchDist = dist;
      return;
    }

    const worldPos = this.screenToWorld(pos.x, pos.y);
    const insideCanvas = pos.x >= 0 && pos.x <= this.width && pos.y >= 0 && pos.y <= this.height;
    if (insideCanvas && e.target === this.canvas) {
      this.callbacks.onCursorMove?.(worldPos.re, worldPos.im);
    }

    // Caso 1: Arrastando ponta de vetor editável
    if (this.draggingVector) {
      let newRe = worldPos.re;
      let newIm = worldPos.im;
      const step = this.options.snapStep || (e.shiftKey ? 0.5 : 0);
      if (step > 0) {
        newRe = Math.round(newRe / step) * step;
        newIm = Math.round(newIm / step) * step;
      } else {
        newRe = Math.round(newRe * 100) / 100;
        newIm = Math.round(newIm * 100) / 100;
      }

      this.dismissedTooltipId = null;
      this.draggingVector.re = ComplexMath.cleanZero(newRe);
      this.draggingVector.im = ComplexMath.cleanZero(newIm);
      this._recomputeModulusRings();
      this.callbacks.onDrag?.(this.draggingVector);
      this.callbacks.onHover?.(this.draggingVector, pos.clientX, pos.clientY);
      this.requestRender();
      return;
    }

    // Caso 2: Pan da câmera
    if (this.isPanning) {
      const dx = pos.x - this.panStartScreen.x;
      const dy = pos.y - this.panStartScreen.y;
      this.camX = this.panStartCam.x - dx / this.scale;
      this.camY = this.panStartCam.y + dy / this.scale;
      this.targetCamX = this.camX;
      this.targetCamY = this.camY;
      if (Math.hypot(dx, dy) > 6) this.callbacks.onHover?.(null);
      this.requestRender();
      return;
    }

    // Caso 3: Hover sobre o canvas
    if (e.target !== this.canvas) return;
    const hit = this.hitTest(pos.x, pos.y, e.pointerType === 'touch');
    const nextHoverId = hit ? hit.vector.id : null;

    // Reabilita a janela assim que o cursor sair do vetor fechado por duplo clique
    if (this.dismissedTooltipId !== null && nextHoverId !== this.dismissedTooltipId) {
      this.dismissedTooltipId = null;
    }

    if (hit) {
      this.canvas.style.cursor = (hit.part === 'tip' && hit.vector.editable) ? 'grab' : 'pointer';
      if (hit.vector.id !== this.dismissedTooltipId) {
        this.callbacks.onHover?.(hit.vector, pos.clientX, pos.clientY);
      }
    } else {
      this.canvas.style.cursor = 'crosshair';
      if (this.hoveredId !== null) {
        this.callbacks.onHover?.(null);
      }
    }

    if (nextHoverId !== this.hoveredId) {
      this.hoveredId = nextHoverId;
      this.requestRender();
    }
  }

  _onPointerUp(e) {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) this.lastPinchDist = null;
    if (this.draggingVector) {
      this.draggingVector = null;
      this.canvas.style.cursor = 'grab';
      this.requestRender();
    }
    if (this.isPanning) {
      this.isPanning = false;
      this.canvas.style.cursor = 'crosshair';
    }
  }

  _onPointerLeave(e) {
    // Em toque, "leave" dispara ao levantar o dedo: não fechar o cartão
    if (e && e.pointerType === 'touch') return;
    if (!this.draggingVector && !this.isPanning) {
      this.hoveredId = null;
      this.dismissedTooltipId = null;
      this.callbacks.onHover?.(null);
      this.requestRender();
    }
  }

  _onWheel(e) {
    e.preventDefault();
    const pos = this._getLocalCoords(e);
    const factor = Math.exp(-e.deltaY * 0.0014);
    this.zoomAt(pos.x, pos.y, factor);
  }

  _tick() {
    this._rafId = null;
    if (this._destroyed || !this.canvas.isConnected) {
      this.destroy();
      return;
    }

    const lerp = 0.2;
    const dScale = this.targetScale - this.scale;
    const dX = this.targetCamX - this.camX;
    const dY = this.targetCamY - this.camY;

    const movingCamera =
      Math.abs(dScale) > 0.05 ||
      Math.abs(dX * this.scale) > 0.08 ||
      Math.abs(dY * this.scale) > 0.08;

    if (movingCamera) {
      this.scale += dScale * lerp;
      this.camX += dX * lerp;
      this.camY += dY * lerp;
      this.callbacks.onZoomChange?.(this.scale / this.defaultScale);
      this._needsRender = true;
    } else if (dScale !== 0 || dX !== 0 || dY !== 0) {
      this.scale = this.targetScale;
      this.camX = this.targetCamX;
      this.camY = this.targetCamY;
      this.callbacks.onZoomChange?.(this.scale / this.defaultScale);
      this._needsRender = true;
    }

    if (this._needsRender) {
      this.render();
      this._needsRender = false;
    }

    if (movingCamera) {
      this._rafId = requestAnimationFrame(() => this._tick());
    }
  }

  render() {
    if (this.width <= 0 || this.height <= 0) return;
    const ctx = this.ctx;
    const pal = this.getPalette();

    ctx.save();
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, this.width, this.height);

    const origin = this.worldToScreen(0, 0);
    const grad = ctx.createRadialGradient(
      origin.x, origin.y, 10,
      origin.x, origin.y, Math.max(this.width, this.height) * 0.75
    );
    grad.addColorStop(0, pal.bgVignette);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);

    const majorStep = ComplexMath.niceStep(62 / this.scale);

    // 1. Grade Cartesiana
    if (this.options.showCartesianGrid) {
      this._drawCartesianGrid(ctx, pal, majorStep);
    }

    // 2. Grade Polar (círculos e raios 30°/45°)
    if (this.options.showPolarGrid) {
      this._drawPolarGrid(ctx, pal, origin, majorStep);
    }

    // 3. Círculo Unitário |z| = 1
    if (this.options.showUnitCircle) {
      this._drawUnitCircle(ctx, pal, origin);
    }

    // 4. Anéis de módulo |z| das raízes/vetores
    const activeId = this.draggingVector?.id || this.hoveredId || this.externalHighlightId;
    const allVisible = this.getAllVisibleVectors();
    const activeVector = allVisible.find(v => v.id === activeId) || null;

    if (this.options.showModulusRings && this.modulusRings.length > 0) {
      this._drawModulusRings(ctx, pal, origin, activeVector);
    }

    // 5. Eixos Re(z) e Im(z)
    this._drawAxes(ctx, pal, origin, majorStep);

    // 6. Construções geométricas auxiliares
    this._drawConstructions(ctx, pal);

    // 7. Projeções e arcos de ângulo
    if (this.options.showAllProjections) {
      for (const v of allVisible) {
        if (v.id !== activeId) {
          this._drawProjectionsAndAngle(ctx, pal, origin, v, false);
        }
      }
    }

    // 8. Vetores
    for (const v of allVisible) {
      if (v.id !== activeId) {
        this._drawVector(ctx, pal, origin, v, false);
      }
    }

    if (activeVector) {
      this._drawProjectionsAndAngle(ctx, pal, origin, activeVector, true);
      this._drawVector(ctx, pal, origin, activeVector, true);
    }

    ctx.restore();
  }

  _drawCartesianGrid(ctx, pal, majorStep) {
    const minWorld = this.screenToWorld(0, this.height);
    const maxWorld = this.screenToWorld(this.width, 0);
    const minorStep = majorStep / 2;

    ctx.beginPath();
    ctx.strokeStyle = pal.gridMinor;
    ctx.lineWidth = 1;
    const startXMin = Math.floor(minWorld.re / minorStep) * minorStep;
    for (let x = startXMin; x <= maxWorld.re; x += minorStep) {
      const sx = Math.round(this.worldToScreen(x, 0).x) + 0.5;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, this.height);
    }
    const startYMin = Math.floor(minWorld.im / minorStep) * minorStep;
    for (let y = startYMin; y <= maxWorld.im; y += minorStep) {
      const sy = Math.round(this.worldToScreen(0, y).y) + 0.5;
      ctx.moveTo(0, sy);
      ctx.lineTo(this.width, sy);
    }
    ctx.stroke();

    ctx.beginPath();
    ctx.strokeStyle = pal.gridMajor;
    ctx.lineWidth = 1;
    const startX = Math.floor(minWorld.re / majorStep) * majorStep;
    for (let x = startX; x <= maxWorld.re; x += majorStep) {
      if (Math.abs(x) < majorStep * 1e-4) continue;
      const sx = Math.round(this.worldToScreen(x, 0).x) + 0.5;
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, this.height);
    }
    const startY = Math.floor(minWorld.im / majorStep) * majorStep;
    for (let y = startY; y <= maxWorld.im; y += majorStep) {
      if (Math.abs(y) < majorStep * 1e-4) continue;
      const sy = Math.round(this.worldToScreen(0, y).y) + 0.5;
      ctx.moveTo(0, sy);
      ctx.lineTo(this.width, sy);
    }
    ctx.stroke();
  }

  _drawPolarGrid(ctx, pal, origin, majorStep) {
    const corners = [
      { x: 0, y: 0 },
      { x: this.width, y: 0 },
      { x: 0, y: this.height },
      { x: this.width, y: this.height }
    ];
    const maxScreenDist = Math.max(...corners.map(c => Math.hypot(c.x - origin.x, c.y - origin.y)));
    const maxWorldRadius = maxScreenDist / this.scale;

    ctx.save();
    ctx.strokeStyle = pal.polarGrid;
    ctx.lineWidth = 1;

    const maxCircles = 32;
    const radialStep = maxWorldRadius / majorStep > maxCircles ? maxWorldRadius / maxCircles : majorStep;
    ctx.setLineDash([4, 4]);
    for (let r = radialStep; r <= maxWorldRadius + radialStep; r += radialStep) {
      const pxR = r * this.scale;
      if (pxR < 10) continue;
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, pxR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    const specialAngles = [30, 45, 60, 120, 135, 150, 210, 225, 240, 300, 315, 330];
    ctx.font = '500 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = pal.polarLabel;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelRadiusPx = Math.min(Math.max(majorStep * this.scale * 1.9, 80), 160);

    for (const deg of specialAngles) {
      const rad = (deg * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);

      ctx.beginPath();
      ctx.strokeStyle = deg % 45 === 0
        ? pal.polarGrid
        : ComplexMath.hexToRgba('#94a3b8', this.options.theme === 'dark' ? 0.08 : 0.1);
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(origin.x + cos * maxScreenDist, origin.y - sin * maxScreenDist);
      ctx.stroke();

      const lx = origin.x + cos * labelRadiusPx;
      const ly = origin.y - sin * labelRadiusPx;
      if (lx > 22 && lx < this.width - 22 && ly > 22 && ly < this.height - 22) {
        ctx.fillText(`${deg}°`, lx, ly);
      }
    }
    ctx.restore();
  }

  _drawUnitCircle(ctx, pal, origin) {
    const radiusPx = this.scale;
    if (radiusPx < 4 || radiusPx > 4000) return;

    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = pal.unitCircle;
    ctx.lineWidth = 1.4;
    ctx.arc(origin.x, origin.y, radiusPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (radiusPx > 32) {
      const angle = Math.PI / 4;
      const lx = origin.x + Math.cos(angle) * (radiusPx + 14);
      const ly = origin.y - Math.sin(angle) * (radiusPx + 12);
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = pal.unitLabel;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('|z|=1', lx - 4, ly);
    }
    ctx.restore();
  }

  _drawModulusRings(ctx, pal, origin, activeVector) {
    const activeMod = activeVector ? ComplexMath.modulus(activeVector.re, activeVector.im) : -1;

    ctx.save();
    for (const mod of this.modulusRings) {
      if (this.options.showUnitCircle && Math.abs(mod - 1) < 1e-3) continue;
      const rPx = mod * this.scale;
      if (rPx < 4 || rPx > 5000) continue;

      const isMatch = activeVector && Math.abs(mod - activeMod) < 1e-3;
      ctx.beginPath();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = isMatch ? ComplexMath.hexToRgba(activeVector.color, 0.8) : pal.modRing;
      ctx.lineWidth = isMatch ? 1.6 : 1;
      ctx.arc(origin.x, origin.y, rPx, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawAxes(ctx, pal, origin, majorStep) {
    const minWorld = this.screenToWorld(0, this.height);
    const maxWorld = this.screenToWorld(this.width, 0);

    ctx.save();
    ctx.strokeStyle = pal.axis;
    ctx.fillStyle = pal.axis;
    ctx.lineWidth = 1.4;
    const arrowSize = 6.5;

    // Eixo Real
    if (origin.y >= -20 && origin.y <= this.height + 20) {
      const ay = Math.round(origin.y) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, ay);
      ctx.lineTo(this.width - 7, ay);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(this.width - 2, ay);
      ctx.lineTo(this.width - 2 - arrowSize * 1.3, ay - arrowSize * 0.65);
      ctx.lineTo(this.width - 2 - arrowSize * 1.3, ay + arrowSize * 0.65);
      ctx.closePath();
      ctx.fill();

      ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = pal.axisLabel;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(_t('chart_complex_real', 'Re(z)'), this.width - 10, Math.max(22, Math.min(this.height - 26, ay - 6)));
    }

    // Eixo Imaginário
    if (origin.x >= -20 && origin.x <= this.width + 20) {
      const ax = Math.round(origin.x) + 0.5;
      ctx.beginPath();
      ctx.moveTo(ax, this.height);
      ctx.lineTo(ax, 7);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(ax, 2);
      ctx.lineTo(ax - arrowSize * 0.65, 2 + arrowSize * 1.3);
      ctx.lineTo(ax + arrowSize * 0.65, 2 + arrowSize * 1.3);
      ctx.closePath();
      ctx.fill();

      ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = pal.axisLabel;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(_t('chart_complex_imag', 'Im(z)'), Math.max(10, Math.min(this.width - 48, ax + 8)), 10);
    }

    // Marcações numéricas
    ctx.font = '500 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = pal.tickLabel;

    const realLabelY = Math.max(16, Math.min(this.height - 12, origin.y + 14));
    const startX = Math.floor(minWorld.re / majorStep) * majorStep;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let x = startX; x <= maxWorld.re; x += majorStep) {
      const val = ComplexMath.cleanZero(Number(x.toFixed(6)));
      if (Math.abs(val) < majorStep * 1e-4) continue;
      const sx = this.worldToScreen(val, 0).x;
      if (sx < 20 || sx > this.width - 26) continue;
      if (origin.y >= 0 && origin.y <= this.height) {
        ctx.beginPath();
        ctx.strokeStyle = pal.axis;
        ctx.lineWidth = 1;
        ctx.moveTo(sx, origin.y - 3);
        ctx.lineTo(sx, origin.y + 3);
        ctx.stroke();
      }
      ctx.fillText(ComplexMath.formatNumber(val, 4), sx, realLabelY);
    }

    const imagLabelX = Math.max(30, Math.min(this.width - 12, origin.x - 8));
    const startY = Math.floor(minWorld.im / majorStep) * majorStep;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let y = startY; y <= maxWorld.im; y += majorStep) {
      const val = ComplexMath.cleanZero(Number(y.toFixed(6)));
      if (Math.abs(val) < majorStep * 1e-4) continue;
      const sy = this.worldToScreen(0, val).y;
      if (sy < 18 || sy > this.height - 18) continue;
      if (origin.x >= 0 && origin.x <= this.width) {
        ctx.beginPath();
        ctx.strokeStyle = pal.axis;
        ctx.lineWidth = 1;
        ctx.moveTo(origin.x - 3, sy);
        ctx.lineTo(origin.x + 3, sy);
        ctx.stroke();
      }
      const txt = val === 1 ? 'i' : val === -1 ? '-i' : `${ComplexMath.formatNumber(val, 4)}i`;
      ctx.fillText(txt, imagLabelX, sy);
    }

    if (origin.x > 14 && origin.x < this.width - 14 && origin.y > 14 && origin.y < this.height - 14) {
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText('0', origin.x - 6, origin.y + 5);
    }

    ctx.restore();
  }

  _drawConstructions(ctx, pal) {
    if (!this.constructions.length) return;
    ctx.save();
    ctx.lineWidth = 1.3;
    ctx.setLineDash([5, 5]);
    for (const seg of this.constructions) {
      const p1 = this.worldToScreen(seg.fromRe, seg.fromIm);
      const p2 = this.worldToScreen(seg.toRe, seg.toIm);
      ctx.strokeStyle = seg.color ? ComplexMath.hexToRgba(seg.color, 0.55) : pal.construction;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawProjectionsAndAngle(ctx, pal, origin, v, isHighlighted) {
    const tip = this.worldToScreen(v.re, v.im);
    const mod = ComplexMath.modulus(v.re, v.im);
    const alpha = isHighlighted ? 0.85 : 0.35;

    ctx.save();

    ctx.setLineDash([4, 4]);
    ctx.lineWidth = isHighlighted ? 1.4 : 1.0;
    ctx.strokeStyle = ComplexMath.hexToRgba(v.color, alpha);

    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(tip.x, origin.y);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(origin.x, tip.y);
    ctx.stroke();
    ctx.setLineDash([]);

    if (isHighlighted) {
      ctx.fillStyle = v.color;
      ctx.beginPath();
      ctx.arc(tip.x, origin.y, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(origin.x, tip.y, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      const reTxt = ComplexMath.formatNumber(v.re, 2);
      const imTxt = `${ComplexMath.formatNumber(v.im, 2)}i`;

      if (Math.abs(v.re) > 1e-3) {
        const ry = v.im >= 0 ? origin.y + 15 : origin.y - 15;
        this._drawBadge(ctx, reTxt, tip.x, ry, pal.labelBg, v.color);
      }
      if (Math.abs(v.im) > 1e-3) {
        const ix = v.re >= 0 ? origin.x - 24 : origin.x + 24;
        this._drawBadge(ctx, imTxt, ix, tip.y, pal.labelBg, v.color);
      }
    }

    if (mod > 1e-4) {
      const rad = ComplexMath.argRad(v.re, v.im);
      const vecLenPx = Math.hypot(tip.x - origin.x, tip.y - origin.y);
      const arcR = Math.max(16, Math.min(isHighlighted ? 38 : 26, vecLenPx * 0.42));

      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y);
      const anticlockwise = rad >= 0;
      ctx.arc(origin.x, origin.y, arcR, 0, -rad, anticlockwise);
      ctx.closePath();
      ctx.fillStyle = ComplexMath.hexToRgba(v.color, isHighlighted ? 0.18 : 0.08);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(origin.x, origin.y, arcR, 0, -rad, anticlockwise);
      ctx.strokeStyle = ComplexMath.hexToRgba(v.color, isHighlighted ? 0.95 : 0.45);
      ctx.lineWidth = isHighlighted ? 1.7 : 1.1;
      ctx.stroke();

      if (isHighlighted && Math.abs(rad) > 0.06) {
        const midAngle = rad / 2;
        const labelDist = arcR + 15;
        const lx = origin.x + Math.cos(midAngle) * labelDist;
        const ly = origin.y - Math.sin(midAngle) * labelDist;
        const degText = `${ComplexMath.formatNumber(ComplexMath.argDeg(v.re, v.im), 1)}°`;
        this._drawBadge(ctx, degText, lx, ly, pal.labelBg, v.color);
      }
    }

    ctx.restore();
  }

  _drawVector(ctx, pal, origin, v, isHighlighted) {
    const tip = this.worldToScreen(v.re, v.im);
    const dx = tip.x - origin.x;
    const dy = tip.y - origin.y;
    const lenPx = Math.hypot(dx, dy);

    ctx.save();

    if (isHighlighted) {
      ctx.shadowColor = ComplexMath.hexToRgba(v.color, 0.72);
      ctx.shadowBlur = 14;
    }

    if (lenPx > 1) {
      const angle = Math.atan2(dy, dx);
      const headLen = isHighlighted ? 12 : 9.5;
      const stopDist = Math.max(0, lenPx - 6.5);
      const endX = origin.x + Math.cos(angle) * stopDist;
      const endY = origin.y + Math.sin(angle) * stopDist;

      ctx.beginPath();
      ctx.strokeStyle = v.color;
      ctx.lineWidth = isHighlighted ? 3.0 : (v.isOperation ? 2.0 : 2.3);
      ctx.lineCap = 'round';
      if (v.isOperation) ctx.setLineDash([6, 4]);
      ctx.moveTo(origin.x, origin.y);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.setLineDash([]);

      const arrowTipX = origin.x + Math.cos(angle) * Math.max(0, lenPx - (v.isOperation ? 2 : 5));
      const arrowTipY = origin.y + Math.sin(angle) * Math.max(0, lenPx - (v.isOperation ? 2 : 5));
      ctx.beginPath();
      ctx.fillStyle = v.color;
      ctx.moveTo(arrowTipX, arrowTipY);
      ctx.lineTo(
        arrowTipX - headLen * Math.cos(angle - Math.PI / 7),
        arrowTipY - headLen * Math.sin(angle - Math.PI / 7)
      );
      ctx.lineTo(
        arrowTipX - headLen * Math.cos(angle + Math.PI / 7),
        arrowTipY - headLen * Math.sin(angle + Math.PI / 7)
      );
      ctx.closePath();
      ctx.fill();
    }

    ctx.shadowBlur = 0;
    if (!v.isOperation) {
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, isHighlighted ? 11 : 8.5, 0, Math.PI * 2);
      ctx.fillStyle = ComplexMath.hexToRgba(v.color, isHighlighted ? 0.28 : 0.16);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(tip.x, tip.y, isHighlighted ? 11 : 8.5, 0, Math.PI * 2);
      ctx.strokeStyle = ComplexMath.hexToRgba(v.color, isHighlighted ? 0.85 : 0.35);
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(tip.x, tip.y, isHighlighted ? 5.2 : 4.2, 0, Math.PI * 2);
      ctx.fillStyle = v.color;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 1.7, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    } else {
      const r = isHighlighted ? 6 : 4.5;
      ctx.beginPath();
      ctx.moveTo(tip.x, tip.y - r);
      ctx.lineTo(tip.x + r, tip.y);
      ctx.lineTo(tip.x, tip.y + r);
      ctx.lineTo(tip.x - r, tip.y);
      ctx.closePath();
      ctx.fillStyle = v.color;
      ctx.fill();
      ctx.strokeStyle = pal.bg;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    const labelAngle = lenPx > 1 ? Math.atan2(dy, dx) : -Math.PI / 4;
    const offsetDist = isHighlighted ? 21 : 18;
    const labelX = tip.x + Math.cos(labelAngle) * offsetDist;
    const labelY = tip.y + Math.sin(labelAngle) * offsetDist;

    ctx.font = `${isHighlighted ? '700 11.5px' : '600 10.5px'} ui-monospace, SFMono-Regular, Menlo, monospace`;
    this._drawBadge(ctx, v.name, labelX, labelY, pal.labelBg, v.color, isHighlighted);

    ctx.restore();
  }

  _drawBadge(ctx, text, x, y, bgColor, textColor, bordered = false) {
    const metrics = ctx.measureText(text);
    const padX = 5.5;
    const boxW = metrics.width + padX * 2;
    const boxH = 17;
    const bx = x - boxW / 2;
    const by = y - boxH / 2;
    const r = 5;

    ctx.save();
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(bx, by, boxW, boxH, r);
    } else {
      ctx.moveTo(bx + r, by);
      ctx.lineTo(bx + boxW - r, by);
      ctx.quadraticCurveTo(bx + boxW, by, bx + boxW, by + r);
      ctx.lineTo(bx + boxW, by + boxH - r);
      ctx.quadraticCurveTo(bx + boxW, by + boxH, bx + boxW - r, by + boxH);
      ctx.lineTo(bx + r, by + boxH);
      ctx.quadraticCurveTo(bx, by + boxH, bx, by + boxH - r);
      ctx.lineTo(bx, by + r);
      ctx.quadraticCurveTo(bx, by, bx + r, by);
      ctx.closePath();
    }
    ctx.fill();

    if (bordered) {
      ctx.strokeStyle = ComplexMath.hexToRgba(textColor, 0.55);
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }
}

// =========================================================================
// 3. ARQUITETURA ENCAPSULADA: CLASS MathGraph
// =========================================================================

class MathGraph {
  static registry = new Map();
  static instances = new WeakMap();
  static complexRegistry = new Map();
  static complexInstances = new WeakMap();
  static uid = 0;

  static registerConfig(config) {
    const id = `mg-${++MathGraph.uid}`;
    MathGraph.registry.set(id, config);
    if (MathGraph.registry.size > 120) {
      const oldestKey = MathGraph.registry.keys().next().value;
      MathGraph.registry.delete(oldestKey);
    }
    return id;
  }

  static registerComplexConfig(config) {
    const id = `mgc-${++MathGraph.uid}`;
    MathGraph.complexRegistry.set(id, config);
    if (MathGraph.complexRegistry.size > 120) {
      const oldestKey = MathGraph.complexRegistry.keys().next().value;
      MathGraph.complexRegistry.delete(oldestKey);
    }
    return id;
  }

  static mount(containerEl) {
    if (!containerEl) return null;
    const root = containerEl.classList.contains('math-graph-root')
      ? containerEl
      : containerEl.closest('.math-graph-root');
    if (!root) return null;

    if (MathGraph.instances.has(root)) {
      return MathGraph.instances.get(root);
    }

    const graphId = root.getAttribute('data-graph-id');
    const config = MathGraph.registry.get(graphId);
    if (!config) return null;

    const instance = new MathGraph(root, config);
    MathGraph.instances.set(root, instance);
    return instance;
  }

  static mountComplex(containerEl) {
    if (!containerEl) return null;
    const root = containerEl.classList.contains('complex-plane-root')
      ? containerEl
      : containerEl.closest('.complex-plane-root');
    if (!root) return null;

    if (MathGraph.complexInstances.has(root)) {
      return MathGraph.complexInstances.get(root);
    }

    const complexId = root.getAttribute('data-complex-id');
    const config = MathGraph.complexRegistry.get(complexId);
    const canvas = root.querySelector('canvas.complex-plane-canvas');
    if (!config || !canvas) return null;

    const hud = root.querySelector('.complex-hud');
    const defaultHudText = hud ? hud.getAttribute('data-default-text') : '';
    const cursorBadge = root.querySelector('.complex-cursor-readout');

    const engine = new ComplexPlaneEngine(canvas, {
      onHover: (vector, clientX, clientY) => {
        ComplexTooltipManager.show(vector, clientX, clientY, engine.options.theme);
        if (hud) {
          if (vector) {
            const zTxt = ComplexMath.formatAlgebraic(vector.re, vector.im, 3);
            const modTxt = ComplexMath.formatNumber(ComplexMath.modulus(vector.re, vector.im), 3);
            const degTxt = ComplexMath.formatNumber(ComplexMath.argDeg(vector.re, vector.im), 1);
            const radTxt = formatRadian(ComplexMath.argRad(vector.re, vector.im));
            hud.innerHTML = `<span style="color:${vector.color};font-weight:600;">${vector.name} = ${zTxt}</span> <span class="text-slate-600 mx-1">|</span> <span class="text-sky-300">|z| = ${modTxt}</span> <span class="text-slate-600 mx-1">|</span> <span class="text-amber-300">θ = ${degTxt}° (${radTxt})</span>`;
          } else {
            hud.textContent = defaultHudText;
          }
        }
      },
      onCursorMove: (re, im) => {
        if (cursorBadge) {
          cursorBadge.textContent = `z = ${ComplexMath.formatAlgebraic(re, im, 2)}`;
        }
      }
    }, config.engineOptions);

    engine.setData(config.vectors, config.opVectors || [], config.constructions || []);

    // Sincronização dos botões de camada (Cartesiana, Polar, |z|=1, Projeções)
    const syncButtons = () => {
      const toggleStyle = (sel, active) => {
        const btn = root.querySelector(sel);
        if (!btn) return;
        btn.classList.toggle('bg-violet-500/20', active);
        btn.classList.toggle('text-violet-300', active);
        btn.classList.toggle('border-violet-500/40', active);
        btn.classList.toggle('text-slate-400', !active);
        btn.classList.toggle('border-transparent', !active);
      };
      toggleStyle('.cp-btn-cart', engine.options.showCartesianGrid);
      toggleStyle('.cp-btn-polar', engine.options.showPolarGrid);
      toggleStyle('.cp-btn-unit', engine.options.showUnitCircle);
      toggleStyle('.cp-btn-proj', engine.options.showAllProjections);
    };

    root.querySelector('.cp-btn-cart')?.addEventListener('click', () => {
      engine.setOption('showCartesianGrid', !engine.options.showCartesianGrid);
      syncButtons();
    });
    root.querySelector('.cp-btn-polar')?.addEventListener('click', () => {
      engine.setOption('showPolarGrid', !engine.options.showPolarGrid);
      syncButtons();
    });
    root.querySelector('.cp-btn-unit')?.addEventListener('click', () => {
      engine.setOption('showUnitCircle', !engine.options.showUnitCircle);
      syncButtons();
    });
    root.querySelector('.cp-btn-proj')?.addEventListener('click', () => {
      engine.setOption('showAllProjections', !engine.options.showAllProjections);
      syncButtons();
    });
    root.querySelector('.cp-btn-zoom-in')?.addEventListener('click', () => engine.zoomByCenter(1.3));
    root.querySelector('.cp-btn-zoom-out')?.addEventListener('click', () => engine.zoomByCenter(1 / 1.3));
    root.querySelector('.cp-btn-reset')?.addEventListener('click', () => engine.resetCamera());

    const dlBtn = root.querySelector('.math-graph-download');
    if (dlBtn) {
      dlBtn.addEventListener('click', () => MathGraph.downloadFromElement(dlBtn));
    }

    syncButtons();
    requestAnimationFrame(() => engine.resize());

    MathGraph.complexInstances.set(root, engine);
    return engine;
  }

  static mountAll(scope = document) {
    if (!scope || !scope.querySelectorAll) return;
    scope.querySelectorAll('.math-graph-root').forEach(el => MathGraph.mount(el));
    scope.querySelectorAll('.complex-plane-root').forEach(el => MathGraph.mountComplex(el));
  }

  static toggleHybrid(k, el) {
    const container = el ? el.closest('.hybrid-graph-container') : document;
    if (!container) return;
    const path = container.querySelector(`[data-hybrid-path="${k}"]`);
    const legend = container.querySelector(`[data-hybrid-legend="${k}"]`);
    if (!path || !legend) return;

    if (path.getAttribute('data-active') === 'true') {
      path.setAttribute('data-active', 'false');
      path.style.opacity = '0';
      legend.style.opacity = '0.4';
    } else {
      path.setAttribute('data-active', 'true');
      path.style.opacity = '1';
      legend.style.opacity = '1';
    }
  }

  static downloadFromElement(btn) {
    const container = btn.closest('.complex-plane-root') || btn.closest('.math-graph-root') || btn.closest('.relative');
    if (!container) return;

    // Exportação direta para o Plano Complexo em Canvas 2D High-DPI
    const complexCanvas = container.querySelector('canvas.complex-plane-canvas');
    if (complexCanvas) {
      const a = document.createElement('a');
      a.download = btn.getAttribute('data-filename') || 'plano_complexo.png';
      const engine = MathGraph.mountComplex(complexCanvas);
      a.href = engine ? engine.exportPNG() : complexCanvas.toDataURL('image/png');
      a.click();
      return;
    }

    // Exportação para gráficos SVG
    const originalSvg = container.querySelector('svg.math-graph-svg');
    if (!originalSvg) return;

    const svg = originalSvg.cloneNode(true);
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');

    svg.querySelectorAll('.crosshair-x, .crosshair-y, .snap-indicator').forEach(el => {
      el.style.opacity = '0';
    });

    const vb = svg.getAttribute('viewBox');
    // Mantém 600x300 como referência fixa quando data-base-* não existir (nunca sobrescrever com vbArr[2])
    const baseW = parseFloat(originalSvg.getAttribute('data-base-width')) || 600;
    const baseH = parseFloat(originalSvg.getAttribute('data-base-height')) || 300;
    let scale = 1;

    if (vb) {
      const vbArr = vb.split(/\s+/).map(Number);
      if (vbArr.length === 4 && vbArr[2] > 0 && vbArr[3] > 0) {
        scale = vbArr[2] / baseW;
      }
    }

    const exportW = 2400;
    const exportH = Math.round(exportW * (baseH / baseW));
    svg.setAttribute('width', String(exportW));
    svg.setAttribute('height', String(exportH));

    // Reescalona corretamente stroke-width e stroke-dasharray apenas onde havia non-scaling-stroke
    const origEls = originalSvg.querySelectorAll('path, line, circle, rect, polyline, polygon');
    const cloneEls = svg.querySelectorAll('path, line, circle, rect, polyline, polygon');

    cloneEls.forEach((el, idx) => {
      const orig = origEls[idx];
      const computed = orig ? window.getComputedStyle(orig) : null;
      const hadNonScaling =
        el.getAttribute('vector-effect') === 'non-scaling-stroke' ||
        (computed && computed.vectorEffect === 'non-scaling-stroke');

      if (hadNonScaling) {
        const attrStroke = parseFloat(el.getAttribute('stroke-width'));
        const compStroke = computed ? parseFloat(computed.strokeWidth) : NaN;
        const baseStroke = !Number.isNaN(attrStroke) ? attrStroke : compStroke;

        if (!Number.isNaN(baseStroke) && baseStroke > 0) {
          el.setAttribute('stroke-width', String(baseStroke * scale));
        }

        const dash = el.getAttribute('stroke-dasharray');
        if (dash && dash !== 'none') {
          const scaledDash = dash
            .split(/[\s,]+/)
            .map(Number)
            .filter(n => !Number.isNaN(n))
            .map(n => n * scale)
            .join(',');
          if (scaledDash) el.setAttribute('stroke-dasharray', scaledDash);
        }

        el.removeAttribute('vector-effect');
        el.style.vectorEffect = 'none';
      }
    });

    const svgData = new XMLSerializer().serializeToString(svg);
    const imgSrc = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgData);

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();

    img.onload = () => {
      canvas.width = exportW;
      canvas.height = exportH;
      ctx.fillStyle = '#020617';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const grad = ctx.createRadialGradient(
        exportW / 2, exportH / 2, 10,
        exportW / 2, exportH / 2, Math.max(exportW, exportH) * 0.75
      );
      grad.addColorStop(0, 'rgba(139, 92, 246, 0.05)');
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.drawImage(img, 0, 0, exportW, exportH);

      const a = document.createElement('a');
      a.download = btn.getAttribute('data-filename') || 'grafico_matematico.png';
      a.href = canvas.toDataURL('image/png');
      a.click();
    };
    img.src = imgSrc;
  }

  constructor(root, config) {
    this.root = root;
    this.svg = root.querySelector('svg.math-graph-svg');
    this.config = config;
    this.width = parseFloat(this.svg?.getAttribute('data-base-width')) || 600;
    this.height = parseFloat(this.svg?.getAttribute('data-base-height')) || 300;

    // Janela de zoom/pan "virtual": o viewBox REAL do <svg> fica sempre fixo em
    // "0 0 width height" (nunca é escrito de novo); quem resolve o zoom é este
    // estado em JS, com precisão double. Isso evita que o navegador precise
    // aplicar um CTM com escala extrema ao viewBox em zoom profundo — é aí que
    // o rasterizador (tipicamente float32 na GPU) perde precisão e produz o
    // serrilhado/tremor/sumiço de elementos relatado em zoom profundo.
    this.view = { x: 0, y: 0, w: this.width, h: this.height };
    if (this.svg) this.svg.setAttribute('viewBox', `0 0 ${this.width} ${this.height}`);

    // Estado de interação isolado por instância
    this.isPanning = false;
    this.startPanX = 0;
    this.startPanY = 0;
    this.startVb = [0, 0, this.width, this.height];

    this.initialPinchDistance = null;
    this.initialPinchViewBox = null;
    this.isTouchPanning = false;
    this.startTouchPanX = 0;
    this.startTouchPanY = 0;
    this.startTouchVb = [0, 0, this.width, this.height];

    this.rafViewTimer = null;
    this.rafTrackTimer = null;
    this.settleTimer = null;
    this.isInteracting = false;

    this.bindEvents();
  }

  // Mapeamento em duas etapas, ambas em double precision no JS:
  // 1) domínio matemático completo -> espaço "bruto" fixo de 0..width/0..height
  //    (igual a antes, independe do zoom);
  // 2) recorte da janela de zoom/pan atual (this.view) re-escalado de volta
  //    para esse mesmo intervalo fixo 0..width/0..height — é esta 2ª etapa que
  //    antes era feita pelo navegador via viewBox, e agora é feita aqui para
  //    não depender da precisão do rasterizador em zoom profundo.
  toScreenX(x) {
    const rawX = ((x - this.config.xMin) / this.config.xRange) * this.width;
    const vb = this.view;
    return ((rawX - vb.x) / vb.w) * this.width;
  }

  toScreenY(y) {
    const rawY = this.height - ((y - this.config.yMin) / this.config.yRange) * this.height;
    const vb = this.view;
    return ((rawY - vb.y) / vb.h) * this.height;
  }

  getViewBox() {
    return [this.view.x, this.view.y, this.view.w, this.view.h];
  }

  setViewBox(vx, vy, vw, vh) {
    this.view.x = vx;
    this.view.y = vy;
    this.view.w = vw;
    this.view.h = vh;
  }

  bindEvents() {
    if (!this.svg) return;

    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => requestAnimationFrame(() => this.fit())).observe(this.svg.parentElement);
    }

    this.svg.addEventListener('wheel', (e) => this.handleWheel(e), { passive: false });
    this.svg.addEventListener('mousedown', (e) => this.startPan(e));
    this.svg.addEventListener('mousemove', (e) => {
      this.trackCoordinates(e);
      this.doPan(e);
    });
    this.svg.addEventListener('mouseup', () => this.endPan());
    this.svg.addEventListener('mouseleave', () => {
      this.hideCrosshairsAndSnap();
      this.endPan();
    });
    this.svg.addEventListener('dblclick', () => this.resetZoom());

    this.svg.addEventListener('touchstart', (e) => this.handleTouchStart(e), { passive: false });
    this.svg.addEventListener('touchmove', (e) => this.handleTouchMove(e), { passive: false });
    this.svg.addEventListener('touchend', (e) => this.handleTouchEnd(e));

    this.root.querySelectorAll('[data-graph-legend]').forEach(leg => {
      const k = parseInt(leg.getAttribute('data-graph-legend'), 10);
      leg.addEventListener('click', () => this.toggleLine(k));
      leg.addEventListener('mouseenter', () => this.focusLine(k));
      leg.addEventListener('mouseleave', () => this.unfocusLines());
    });

    this.root.querySelectorAll('[data-point-legend]').forEach(leg => {
      const group = leg.getAttribute('data-point-legend');
      leg.addEventListener('click', () => this.togglePointGroup(group));
      leg.addEventListener('mouseenter', () => this.focusPointGroup(group));
      leg.addEventListener('mouseleave', () => this.unfocusPointGroups());
    });

    const homeBtn = this.root.querySelector('.math-graph-reset');
    if (homeBtn) {
      homeBtn.addEventListener('click', () => this.resetZoom());
    }

    const dlBtn = this.root.querySelector('.math-graph-download');
    if (dlBtn) {
      dlBtn.addEventListener('click', () => MathGraph.downloadFromElement(dlBtn));
    }
  }

  // ---- Controles de Legenda (Curvas e Pontos Notáveis) ----

  isMainFuncActive() {
    const pRe = this.root.querySelector('[data-graph-path-re="0"]');
    const pIm = this.root.querySelector('[data-graph-path-im="0"]');
    return (
      (pRe && pRe.getAttribute('data-active') === 'true') ||
      (pIm && pIm.getAttribute('data-active') === 'true')
    );
  }

  isPointGroupActive(group) {
    if (!group) return true;
    const legend = this.root.querySelector(`[data-point-legend="${group}"]`);
    return !legend || legend.getAttribute('data-active') !== 'false';
  }

  togglePointGroup(group) {
    const legend = this.root.querySelector(`[data-point-legend="${group}"]`);
    if (!legend) return;

    const isActive = legend.getAttribute('data-active') !== 'false';
    const nextActive = !isActive;

    legend.setAttribute('data-active', String(nextActive));
    legend.style.opacity = nextActive ? '1' : '0.4';

    const mainVisible = this.isMainFuncActive();
    this.root.querySelectorAll(`[data-point-group="${group}"]`).forEach(pt => {
      pt.setAttribute('data-active', String(nextActive));
      const show = nextActive && mainVisible;
      pt.style.opacity = show ? '1' : '0';
      pt.style.pointerEvents = show ? 'auto' : 'none';
    });
  }

  focusPointGroup(group) {
    const mainVisible = this.isMainFuncActive();
    this.root.querySelectorAll('[data-point-legend]').forEach(leg => {
      const g = leg.getAttribute('data-point-legend');
      const active = leg.getAttribute('data-active') !== 'false';
      if (g !== group) {
        leg.style.opacity = active ? '0.35' : '0.2';
      } else {
        leg.style.opacity = active ? '1' : '0.55';
      }
    });

    if (!mainVisible || !this.isPointGroupActive(group)) return;

    this.root.querySelectorAll('[data-point-group]').forEach(pt => {
      const g = pt.getAttribute('data-point-group');
      const active = pt.getAttribute('data-active') !== 'false';
      if (!active) {
        pt.style.opacity = '0';
        pt.style.pointerEvents = 'none';
        return;
      }
      pt.style.opacity = g === group ? '1' : '0.15';
      pt.style.pointerEvents = 'auto';
    });
  }

  unfocusPointGroups() {
    const mainVisible = this.isMainFuncActive();
    this.root.querySelectorAll('[data-point-legend]').forEach(leg => {
      const active = leg.getAttribute('data-active') !== 'false';
      leg.style.opacity = active ? '1' : '0.4';
    });

    this.root.querySelectorAll('[data-point-group]').forEach(pt => {
      const active = pt.getAttribute('data-active') !== 'false';
      const show = active && mainVisible;
      pt.style.opacity = show ? '1' : '0';
      pt.style.pointerEvents = show ? 'auto' : 'none';
    });
  }

  toggleLine(k) {
    const pathRe = this.root.querySelector(`[data-graph-path-re="${k}"]`);
    const pathIm = this.root.querySelector(`[data-graph-path-im="${k}"]`);
    const legend = this.root.querySelector(`[data-graph-legend="${k}"]`);
    if (!legend) return;

    const isActive =
      (pathRe && pathRe.getAttribute('data-active') === 'true') ||
      (pathIm && pathIm.getAttribute('data-active') === 'true');

    const nextActive = !isActive;
    if (pathRe) {
      pathRe.setAttribute('data-active', String(nextActive));
      pathRe.style.opacity = nextActive ? '1' : '0';
    }
    if (pathIm) {
      pathIm.setAttribute('data-active', String(nextActive));
      pathIm.style.opacity = nextActive ? '0.8' : '0';
    }
    legend.style.opacity = nextActive ? '1' : '0.4';

    this.root.querySelectorAll(`.graph-root-${k}`).forEach(pt => {
      const group = pt.getAttribute('data-point-group');
      const groupActive = group ? this.isPointGroupActive(group) : true;
      const show = nextActive && groupActive;
      pt.style.opacity = show ? '1' : '0';
      pt.style.pointerEvents = show ? 'auto' : 'none';
    });

    if (k === 0) {
      const fxCont = this.root.querySelector('.coord-fx-container');
      if (fxCont) fxCont.style.display = nextActive ? 'block' : 'none';
      if (!nextActive) this.hideCrosshairsAndSnap();
    }
  }

  focusLine(k) {
    const total = this.config.funcs.length;
    for (let i = 0; i < total; i++) {
      const pRe = this.root.querySelector(`[data-graph-path-re="${i}"]`);
      const pIm = this.root.querySelector(`[data-graph-path-im="${i}"]`);
      const leg = this.root.querySelector(`[data-graph-legend="${i}"]`);
      const pts = this.root.querySelectorAll(`.graph-root-${i}`);
      const isActive =
        (pRe && pRe.getAttribute('data-active') === 'true') ||
        (pIm && pIm.getAttribute('data-active') === 'true');

      if (i !== k) {
        if (pRe && isActive) pRe.style.opacity = '0.15';
        if (pIm && isActive) pIm.style.opacity = '0.1';
        if (leg) leg.style.opacity = '0.3';
        pts.forEach(pt => {
          const group = pt.getAttribute('data-point-group');
          const groupActive = group ? this.isPointGroupActive(group) : true;
          if (isActive && groupActive) {
            pt.style.opacity = '0.15';
            pt.style.pointerEvents = 'auto';
          } else {
            pt.style.opacity = '0';
            pt.style.pointerEvents = 'none';
          }
        });
      } else {
        if (pRe && isActive) pRe.style.opacity = '1';
        if (pIm && isActive) pIm.style.opacity = '0.8';
        if (leg) leg.style.opacity = '1';
        pts.forEach(pt => {
          const group = pt.getAttribute('data-point-group');
          const groupActive = group ? this.isPointGroupActive(group) : true;
          const show = isActive && groupActive;
          pt.style.opacity = show ? '1' : '0';
          pt.style.pointerEvents = show ? 'auto' : 'none';
        });
      }
    }
  }

  unfocusLines() {
    const total = this.config.funcs.length;
    for (let i = 0; i < total; i++) {
      const pRe = this.root.querySelector(`[data-graph-path-re="${i}"]`);
      const pIm = this.root.querySelector(`[data-graph-path-im="${i}"]`);
      const leg = this.root.querySelector(`[data-graph-legend="${i}"]`);
      const pts = this.root.querySelectorAll(`.graph-root-${i}`);
      const isActive =
        (pRe && pRe.getAttribute('data-active') === 'true') ||
        (pIm && pIm.getAttribute('data-active') === 'true');

      if (pRe) pRe.style.opacity = isActive ? '1' : '0';
      if (pIm) pIm.style.opacity = isActive ? '0.8' : '0';
      if (leg) leg.style.opacity = isActive ? '1' : '0.4';
      pts.forEach(pt => {
        const group = pt.getAttribute('data-point-group');
        const groupActive = group ? this.isPointGroupActive(group) : true;
        const show = isActive && groupActive;
        pt.style.opacity = show ? '1' : '0';
        pt.style.pointerEvents = show ? 'auto' : 'none';
      });
    }
  }

  // ---- Zoom, Pan e Touch (Liberados também para Trigonometria) ----

  // ---- Helpers de Conversão Real (Screen <-> SVG) ----

    clientToSvg(clientX, clientY) {
      const ctm = this.svg && this.svg.getScreenCTM();
      if (!ctm) return null;
      try {
        // O CTM agora é estável (o viewBox real nunca muda com o zoom), então
        // essa conversão client -> espaço "bruto" 0..width/0..height é sempre
        // bem condicionada, mesmo em zoom profundo.
        const pt = this.svg.createSVGPoint();
        pt.x = clientX;
        pt.y = clientY;
        const raw = pt.matrixTransform(ctm.inverse());

        // Mapeia de volta para o espaço da janela de zoom/pan virtual
        // (this.view), que é o espaço que o resto do código espera (o mesmo
        // que clientToSvg devolvia quando o zoom ainda vivia no viewBox real).
        const vb = this.view;
        return {
          x: vb.x + (raw.x / this.width) * vb.w,
          y: vb.y + (raw.y / this.height) * vb.h
        };
      } catch (e) {
        return null;
      }
    }

    getVisibleSvgBounds() {
      // A janela virtual (this.view) já É a janela visível: o viewBox real do
      // DOM é fixo, então o CTM não carrega mais informação de zoom. Usá-lo
      // aqui serviria apenas para compensar letterboxing de aspect-ratio, que
      // neste layout (w-full h-auto com o mesmo aspect do viewBox) não ocorre.
      const [vx, vy, vw, vh] = this.getViewBox();
      return { x: vx, y: vy, w: vw, h: vh, unitsPerPx: vw / this.width };
    }

    formatAxisNumber(val, step) {
      if (Math.abs(val) < step * 1e-4) return '0';
      const abs = Math.abs(val);
      const trim = s => s.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
      const stepExp = Math.floor(Math.log10(step) + 1e-9);
      if (abs >= 1e6 || abs < 1e-4) {
        const exp = Math.floor(Math.log10(abs));
        const digits = Math.min(15, Math.max(1, exp - stepExp));
        const [mant, e] = val.toExponential(digits).split('e');
        return `${trim(mant)}e${e}`;
      }
      return trim(val.toFixed(Math.min(15, Math.max(0, -stepExp))));
    }

    formatTick(val, step) {
      if (!this.config.isTrig) return this.formatAxisNumber(val, step);
      // Frações de π só valem enquanto o passo é grande; depois, decimais de π
      if (step >= Math.PI / 12 - 1e-9) return formatRadian(val);
      if (Math.abs(val) < step * 1e-4) return '0';
      return `${this.formatAxisNumber(val / Math.PI, step / Math.PI)}π`;
    }

    // Aumenta o passo enquanto os rótulos não couberem lado a lado
    fitStepX(step, min, max) {
      const span = max - min;
      for (let n = 0; n < 6; n++) {
        const chars = Math.max(this.formatTick(min + step, step).length,
          this.formatTick(Math.floor(max / step) * step, step).length);
        if ((step / span) * this.width >= chars * 6.5 + 8) break;
        const mag = Math.pow(10, Math.floor(Math.log10(step) + 1e-9));
        const lead = Math.round(step / mag);
        step = this.config.isTrig ? step * 2 : (lead < 2 ? 2 : lead < 5 ? 5 : 10) * mag;
      }
      return step;
    }

    // Limite de zoom: além dele a precisão dos números do computador acaba
    canZoomTo(x, y, w, h) {
      const { xMin, xRange, yMin, yRange } = this.config;
      const cx = xMin + ((x + w / 2) / this.width) * xRange;
      const cy = yMin + ((this.height - (y + h / 2)) / this.height) * yRange;
      const spanX = (w / this.width) * xRange;
      const spanY = (h / this.height) * yRange;
      const zoomingIn = w < this.view.w;
      return !zoomingIn || (spanX >= Math.max(1, Math.abs(cx)) * 1e-8 &&
                            spanY >= Math.max(1, Math.abs(cy)) * 1e-8);
    }

    // ---- Zoom, Pan e Touch (Precisão 1:1 independente da proporção do container) ----

    zoomAnchor(point) {
      if (!this.root.classList.contains('mg-full')) return point;
      const { xMin, xRange, yMin, yRange } = this.config;
      const ox = (-xMin / xRange) * this.width;
      const oy = this.height + (yMin / yRange) * this.height;
      const v = this.view;
      const visible = ox >= v.x && ox <= v.x + v.w && oy >= v.y && oy <= v.y + v.h;
      return visible ? { x: ox, y: oy } : point;
    }

    // No celular e em tela cheia, 1 unidade do SVG = 1 pixel da tela
    fit() {
      const svg = this.svg;
      if (!svg || !svg.isConnected) return;
      const full = this.root.classList.contains('mg-full');
      let w = 600, h = 300;
      if (full || window.innerWidth < 1024) {
        w = svg.clientWidth;
        if (w < 50) return;
        if (full) {
          const top = svg.getBoundingClientRect().top - this.root.getBoundingClientRect().top + this.root.scrollTop;
          h = Math.max(240, this.root.clientHeight - top - 16);
        } else {
          h = Math.min(Math.max(360, w * 1.35), Math.max(260, window.innerHeight * 0.7));
        }
        h = Math.round(h);
        svg.style.height = `${h}px`;
        svg.style.maxHeight = 'none';
      } else {
        svg.style.height = '';
        svg.style.maxHeight = '';
      }
      if (Math.abs(w - this.width) < 1 && Math.abs(h - this.height) < 1) return;

      const kx = w / this.width, ky = h / this.height;
      this.view.x *= kx;
      this.view.w *= kx;
      this.view.y *= ky;
      this.view.h *= ky;
      this.width = w;
      this.height = h;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      svg.setAttribute('data-base-width', w);
      svg.setAttribute('data-base-height', h);
      svg.querySelectorAll('.anim-draw').forEach(el => el.classList.remove('anim-draw'));
      this.updateDynamicGrid();
      this.resamplePaths();
    }

    handleWheel(evt) {
      evt.preventDefault();
      const vb = this.getViewBox();
      const zoom = evt.deltaY > 0 ? 1.08 : 0.92;
      const newW = vb[2] * zoom;
      const newH = vb[3] * zoom;
      // Piso elevado de 0.005 para 1e-8: com o zoom agora resolvido em JS
      // (double precision) em vez de no viewBox real do SVG, erros de
      // arredondamento visíveis só aparecem perto de ~1e-9/1e-10 (testado
      // isoladamente). 1e-8 deixa uma margem de segurança confortável —
      // cerca de 500 mil vezes mais fundo que o piso antigo.
      if (newW < 1e-8 || newW > 500000) return;

      let svgPt = this.clientToSvg(evt.clientX, evt.clientY);
      if (!svgPt) return;
      svgPt = this.zoomAnchor(svgPt);

      const newX = svgPt.x - (svgPt.x - vb[0]) * zoom;
      const newY = svgPt.y - (svgPt.y - vb[1]) * zoom;

      if (!this.canZoomTo(newX, newY, newW, newH)) return;
      this.setViewBox(newX, newY, newW, newH);
      this.scheduleViewUpdate(true);
    }

    zoomBy(factor) {
      const vb = this.getViewBox();
      const newW = vb[2] * factor;
      const newH = vb[3] * factor;
      // Piso elevado de 0.005 para 1e-8: com o zoom agora resolvido em JS
      // (double precision) em vez de no viewBox real do SVG, erros de
      // arredondamento visíveis só aparecem perto de ~1e-9/1e-10 (testado
      // isoladamente). 1e-8 deixa uma margem de segurança confortável —
      // cerca de 500 mil vezes mais fundo que o piso antigo.
      if (newW < 1e-8 || newW > 500000) return;

      const newX = vb[0] + (vb[2] - newW) / 2;
      const newY = vb[1] + (vb[3] - newH) / 2;

      if (!this.canZoomTo(newX, newY, newW, newH)) return;
      this.setViewBox(newX, newY, newW, newH);
      this.scheduleViewUpdate(false);
    }

    startPan(evt) {
      if (evt.button !== 0) return;
      const rect = this.svg.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      this.isPanning = true;
      this.startPanX = evt.clientX;
      this.startPanY = evt.clientY;
      this.startVb = this.getViewBox();
      // Pixels de CSS -> unidades do espaço bruto (pré-recorte): como o
      // viewBox real do <svg> é fixo, o CTM já não reflete mais o zoom
      // sozinho — por isso o fator inclui vb.w/vb.h (a largura/altura da
      // janela matemática atual), recalculado a cada início de arrasto.
      this.startPanUnitsPerPxX = this.startVb[2] / rect.width;
      this.startPanUnitsPerPxY = this.startVb[3] / rect.height;
      this.svg.style.cursor = 'grabbing';
    }

    doPan(evt) {
      if (!this.isPanning) return;
      const dx = evt.clientX - this.startPanX;
      const dy = evt.clientY - this.startPanY;

      const vbDx = dx * this.startPanUnitsPerPxX;
      const vbDy = dy * this.startPanUnitsPerPxY;

      this.setViewBox(
        this.startVb[0] - vbDx,
        this.startVb[1] - vbDy,
        this.startVb[2],
        this.startVb[3]
      );
      this.scheduleViewUpdate(true);
    }

    endPan() {
      if (!this.isPanning) return;
      this.isPanning = false;
      this.svg.style.cursor = 'default';
      this.scheduleViewUpdate(false);
    }

    handleTouchStart(evt) {
      if (evt.touches.length === 2) {
        evt.preventDefault();
        const dx = evt.touches[0].clientX - evt.touches[1].clientX;
        const dy = evt.touches[0].clientY - evt.touches[1].clientY;
        this.initialPinchDistance = Math.hypot(dx, dy);
        this.initialPinchViewBox = this.getViewBox();
        const midX = (evt.touches[0].clientX + evt.touches[1].clientX) / 2;
        const midY = (evt.touches[0].clientY + evt.touches[1].clientY) / 2;
        this.initialPinchSvgCenter = this.clientToSvg(midX, midY);
        this.isTouchPanning = false;
      } else if (evt.touches.length === 1) {
        const rect = this.svg.getBoundingClientRect();
        this.isTouchPanning = true;
        this.trackCoordinates(evt.touches[0]);
        this.startTouchPanX = evt.touches[0].clientX;
        this.startTouchPanY = evt.touches[0].clientY;
        this.startTouchVb = this.getViewBox();
        // Mesmo raciocínio de startPan: o fator precisa refletir o zoom atual
        // (vb.w/vb.h), já que o CTM real não muda mais sozinho.
        this.startTouchUnitsPerPxX = rect.width ? (this.startTouchVb[2] / rect.width) : 1;
        this.startTouchUnitsPerPxY = rect.height ? (this.startTouchVb[3] / rect.height) : 1;
      }
    }

    handleTouchMove(evt) {
      evt.preventDefault();

      if (evt.touches.length === 2 && this.initialPinchDistance && this.initialPinchViewBox) {
        const dx = evt.touches[0].clientX - evt.touches[1].clientX;
        const dy = evt.touches[0].clientY - evt.touches[1].clientY;
        const currentDistance = Math.hypot(dx, dy);
        if (currentDistance < 1) return;

        const zoomFactor = this.initialPinchDistance / currentDistance;
        const vb = this.initialPinchViewBox;
        const newW = vb[2] * zoomFactor;
        const newH = vb[3] * zoomFactor;
        // Piso elevado de 0.005 para 1e-8: com o zoom agora resolvido em JS
      // (double precision) em vez de no viewBox real do SVG, erros de
      // arredondamento visíveis só aparecem perto de ~1e-9/1e-10 (testado
      // isoladamente). 1e-8 deixa uma margem de segurança confortável —
      // cerca de 500 mil vezes mais fundo que o piso antigo.
      if (newW < 1e-8 || newW > 500000) return;

        const center = this.zoomAnchor(this.initialPinchSvgCenter || {
          x: vb[0] + vb[2] / 2,
          y: vb[1] + vb[3] / 2
        });

        const newX = center.x - (center.x - vb[0]) * zoomFactor;
        const newY = center.y - (center.y - vb[1]) * zoomFactor;

        if (!this.canZoomTo(newX, newY, newW, newH)) return;
        this.setViewBox(newX, newY, newW, newH);
        this.scheduleViewUpdate(true);
      } else if (evt.touches.length === 1 && this.isTouchPanning) {
        const dxTouch = evt.touches[0].clientX - this.startTouchPanX;
        const dyTouch = evt.touches[0].clientY - this.startTouchPanY;

        const vbDx = dxTouch * this.startTouchUnitsPerPxX;
        const vbDy = dyTouch * this.startTouchUnitsPerPxY;

        this.setViewBox(
          this.startTouchVb[0] - vbDx,
          this.startTouchVb[1] - vbDy,
          this.startTouchVb[2],
          this.startTouchVb[3]
        );
        this.scheduleViewUpdate(true);
      }
    }

    handleTouchEnd(evt) {
      if (evt.touches.length < 2) {
        this.initialPinchDistance = null;
        this.initialPinchViewBox = null;
        this.initialPinchSvgCenter = null;
      }
      if (evt.touches.length === 0) {
        this.isTouchPanning = false;
      }
      this.scheduleViewUpdate(false);
    }

    resetZoom() {
      this.setViewBox(0, 0, this.width, this.height);
      this.scheduleViewUpdate(false);
    }

    // ---- Atualização Dinâmica: Grade (edge-to-edge) + Reamostragem ----

    scheduleViewUpdate(interacting) {
      this.isInteracting = interacting;
      this.hideCrosshairsAndSnap();
      if (this.settleTimer) clearTimeout(this.settleTimer);

      // Remove clip-path/animação inicial para não cortar caminhos reamostrados
      this.svg.querySelectorAll('.anim-draw').forEach(el => el.classList.remove('anim-draw'));

      if (!this.rafViewTimer) {
        this.rafViewTimer = requestAnimationFrame(() => {
          this.updateDynamicGrid();
          this.resamplePaths();
          this.rafViewTimer = null;
        });
      }

      if (interacting) {
        this.settleTimer = setTimeout(() => {
          this.isInteracting = false;
          this.resamplePaths();
        }, 110);
      }
    }

    computeStepX(visibleSpanX) {
      if (this.config.isTrig) {
        const ticks = Math.max(4, Math.min(12, Math.round(this.width / 75)));
        const targetPi = visibleSpanX / (ticks * Math.PI);
        const piSteps = [1 / 64, 1 / 48, 1 / 32, 1 / 24, 1 / 16, 1 / 12, 1 / 8, 1 / 6, 1 / 4, 1 / 3, 1 / 2, 1, 2, 4, 8];
        // Abaixo de π/64, segue a escala decimal (múltiplos de π)
        if (targetPi >= 1 / 64) {
          for (const s of piSteps) {
            if (s >= targetPi) return s * Math.PI;
          }
        }
        const mag = Math.pow(10, Math.floor(Math.log10(Math.max(targetPi, 1e-9))));
        const mult = (targetPi / mag > 5) ? 10 : (targetPi / mag > 2 ? 5 : (targetPi / mag > 1 ? 2 : 1));
        return mult * mag * Math.PI;
      }

      const raw = visibleSpanX / Math.max(4, Math.min(12, Math.round(this.width / 75)));
      const mag = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-12))));
      return (raw / mag > 5) ? 10 * mag : (raw / mag > 2 ? 5 * mag : (raw / mag > 1 ? 2 * mag : mag));
    }

    computeStepY(visibleSpanY) {
      const raw = visibleSpanY / Math.max(4, Math.min(12, Math.round(this.height / 50)));
      const mag = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-12))));
      return (raw / mag > 5) ? 10 * mag : (raw / mag > 2 ? 5 * mag : (raw / mag > 1 ? 2 * mag : mag));
    }

    updateDynamicGrid() {
      const gridGroup = this.svg.querySelector('.dynamic-grid-group');
      if (!gridGroup) return;

      const { x: vx, y: vy, w: vw, h: vh } = this.getVisibleSvgBounds();
      if (!isFinite(vw) || !isFinite(vh) || vw <= 0 || vh <= 0) return;

      const { xMin, xRange, yMin, yRange, isTrig } = this.config;
      // xAxisY/yAxisX (via toScreenX/toScreenY) já vêm no espaço final fixo
      // (0..width / 0..height) — é esse o único espaço em que o <svg>
      // realmente desenha agora, já que seu viewBox não muda mais com o zoom.
      const xAxisY = this.toScreenY(0);
      const yAxisX = this.toScreenX(0);

      const mathXMin = xMin + (vx / this.width) * xRange;
      const mathXMax = xMin + ((vx + vw) / this.width) * xRange;
      const mathYMax = yMin + ((this.height - vy) / this.height) * yRange;
      const mathYMin = yMin + ((this.height - (vy + vh)) / this.height) * yRange;

      const visibleSpanX = mathXMax - mathXMin;
      const visibleSpanY = mathYMax - mathYMin;
      if (!isFinite(visibleSpanX) || visibleSpanX <= 0 || !isFinite(visibleSpanY) || visibleSpanY <= 0) return;

      const xStep = this.fitStepX(this.computeStepX(visibleSpanX), mathXMin, mathXMax);
      const yStep = this.computeStepY(visibleSpanY);
      if (!isFinite(xStep) || xStep <= 0 || !isFinite(yStep) || yStep <= 0) return;

      // Sem unitsPerPx: como o viewBox real é fixo, 1 unidade do espaço final
      // sempre corresponde ao mesmo tanto de pixel de tela, em qualquer zoom —
      // os valores abaixo já são os mesmos usados na renderização estática
      // original (sem zoom).
      const fontSize = 10;
      const yLineTop = -this.height;
      const yLineBot = this.height * 2;
      const xLineLeft = -this.width;
      const xLineRight = this.width * 2;

      const mainAxisX = this.svg.querySelector('.main-axis-x');
      const mainAxisY = this.svg.querySelector('.main-axis-y');
      if (mainAxisX) {
        mainAxisX.setAttribute('x1', xLineLeft);
        mainAxisX.setAttribute('x2', xLineRight);
        mainAxisX.setAttribute('y1', xAxisY);
        mainAxisX.setAttribute('y2', xAxisY);
      }
      if (mainAxisY) {
        mainAxisY.setAttribute('y1', yLineTop);
        mainAxisY.setAttribute('y2', yLineBot);
        mainAxisY.setAttribute('x1', yAxisX);
        mainAxisY.setAttribute('x2', yAxisX);
      }

      const cx = this.svg.querySelector('.crosshair-x');
      const cy = this.svg.querySelector('.crosshair-y');
      if (cx) { cx.setAttribute('x1', xLineLeft); cx.setAttribute('x2', xLineRight); }
      if (cy) { cy.setAttribute('y1', yLineTop); cy.setAttribute('y2', yLineBot); }

      let html = '';

      const labelXAxisY = Math.min(Math.max(xAxisY, 14), this.height - 22);
      const yChars = Math.max(this.formatAxisNumber(Math.floor(mathYMax / yStep) * yStep, yStep).length,
        this.formatAxisNumber(Math.ceil(mathYMin / yStep) * yStep, yStep).length);
      const labelYAxisX = Math.min(Math.max(yAxisX, 42, yChars * 6.5 + 12), this.width - 12);

      const startX = Math.ceil(mathXMin / xStep) * xStep;
      let guardX = 0;
      for (let i = startX; i <= mathXMax + xStep * 0.001 && guardX++ < 80; i += xStep) {
        if (Math.abs(i) < xStep * 1e-4) continue;
        const tx = this.toScreenX(i);
        const label = this.formatTick(i, xStep);
        html += `<line x1="${tx}" y1="${yLineTop}" x2="${tx}" y2="${yLineBot}" stroke="#475569" stroke-width="1" stroke-dasharray="3,3" opacity="0.45" vector-effect="non-scaling-stroke" />`;
        html += `<line x1="${tx}" y1="${xAxisY - 4}" x2="${tx}" y2="${xAxisY + 4}" stroke="#64748b" stroke-width="1.5" vector-effect="non-scaling-stroke" />`;
        html += `<text x="${tx}" y="${labelXAxisY + 15}" fill="#94a3b8" font-size="${fontSize}" text-anchor="middle">${label}</text>`;
      }

      const startY = Math.ceil(mathYMin / yStep) * yStep;
      let guardY = 0;
      for (let j = startY; j <= mathYMax + yStep * 0.001 && guardY++ < 80; j += yStep) {
        if (Math.abs(j) < yStep * 1e-4) continue;
        const ty = this.toScreenY(j);
        const label = this.formatAxisNumber(j, yStep);
        html += `<line x1="${xLineLeft}" y1="${ty}" x2="${xLineRight}" y2="${ty}" stroke="#475569" stroke-width="1" stroke-dasharray="3,3" opacity="0.45" vector-effect="non-scaling-stroke" />`;
        html += `<line x1="${yAxisX - 4}" y1="${ty}" x2="${yAxisX + 4}" y2="${ty}" stroke="#64748b" stroke-width="1.5" vector-effect="non-scaling-stroke" />`;
        html += `<text x="${labelYAxisX - 8}" y="${ty + 3.5}" fill="#94a3b8" font-size="${fontSize}" text-anchor="end">${label}</text>`;
      }

      if (yAxisX >= 0 && yAxisX <= this.width && xAxisY >= 0 && xAxisY <= this.height) {
        html += `<text x="${yAxisX - 6}" y="${xAxisY + 13}" fill="#94a3b8" font-size="${fontSize}" text-anchor="end">0</text>`;
      }
      gridGroup.innerHTML = html;

      const labelX = this.svg.querySelector('.axis-label-x');
      const labelY = this.svg.querySelector('.axis-label-y');
      if (labelX) {
        labelX.setAttribute('x', this.width - 14);
        labelX.setAttribute('y', labelXAxisY - 8);
        labelX.setAttribute('font-size', 12);
      }
      if (labelY) {
        labelY.setAttribute('x', labelYAxisX + 10);
        labelY.setAttribute('y', 15);
        labelY.setAttribute('font-size', 12);
      }

      // Antes, a posição desses marcadores era "fixa" matematicamente e quem
      // fazia o zoom visual era o viewBox real do <svg>. Agora que o zoom é
      // resolvido em JS com o viewBox fixo, cada marcador precisa ser
      // reposicionado aqui a partir da sua coordenada matemática guardada.
      this.svg.querySelectorAll('.graph-root-point').forEach(ponto => {
        const mx = parseFloat(ponto.getAttribute('data-math-x'));
        const my = parseFloat(ponto.getAttribute('data-math-y'));
        if (!isNaN(mx) && !isNaN(my)) {
          ponto.setAttribute('cx', this.toScreenX(mx));
          ponto.setAttribute('cy', this.toScreenY(my));
        }
        const baseR = parseFloat(ponto.getAttribute('data-base-r'));
        if (!isNaN(baseR)) ponto.setAttribute('r', baseR);
      });

      this.svg.querySelectorAll('.snap-dot, .snap-halo').forEach(ponto => {
        const baseR = parseFloat(ponto.getAttribute('data-base-r'));
        if (!isNaN(baseR)) ponto.setAttribute('r', baseR);
      });
    }

    resamplePaths() {
      const { x: vx, y: vy, w: vw, h: vh } = this.getVisibleSvgBounds();
      if (!isFinite(vw) || !isFinite(vh) || vw <= 0 || vh <= 0) return;

      const { funcs, axisVar, xMin, xRange, yMin, yRange } = this.config;
      const mathXMin = xMin + (vx / this.width) * xRange;
      const mathXMax = xMin + ((vx + vw) / this.width) * xRange;
      const mathYMax = yMin + ((this.height - vy) / this.height) * yRange;
      const mathYMin = yMin + ((this.height - (vy + vh)) / this.height) * yRange;

      const visXSpan = mathXMax - mathXMin;
      const visYSpan = mathYMax - mathYMin;
      const sampleMin = mathXMin - visXSpan * 0.15;
      const sampleMax = mathXMax + visXSpan * 0.15;

      // syRe/syIm (abaixo) vêm de toScreenY, que agora já devolve coordenadas no
      // espaço final fixo (0..height) — a janela atual sempre ocupa exatamente
      // esse intervalo, então a folga de "10 janelas acima / 11 abaixo" vira
      // uma constante, sem depender de vy/vh.
      const minSyBound = -this.height * 10;
      const maxSyBound = this.height * 11;

      for (let k = 0; k < funcs.length; k++) {
        const fObj = funcs[k];
        const pathReEl = this.svg.querySelector(`[data-graph-path-re="${k}"]`);
        const pathImEl = this.svg.querySelector(`[data-graph-path-im="${k}"]`);
        if (!pathReEl && !pathImEl) continue;

        const steps = (fObj.nerdObj && this.isInteracting) ? 160 : (this.isInteracting ? 400 : 720);
        const dx = (sampleMax - sampleMin) / steps;

        let dRe = '';
        let dIm = '';
        let firstRe = true;
        let firstIm = true;
        let prevRe = NaN;
        let prevIm = NaN;

        for (let i = 0; i <= steps; i++) {
          const x = sampleMin + i * dx;
          let yRe = NaN, yIm = 0, isReal = true;

          if (fObj.isIntegral) {
            const originalLog = Math.log;
            try {
              Math.log = (v) => originalLog(Math.abs(v));
              yRe = fObj.eval(x);
            } catch (e) {} finally {
              Math.log = originalLog;
            }
          } else {
            try { yRe = fObj.eval(x); } catch (e) {}
          }

          if ((isNaN(yRe) || !isFinite(yRe)) && fObj.nerdObj) {
            try {
              const valText = fObj.nerdObj.evaluate({ [axisVar]: x }).text('decimals');
              const complexData = extrairComplexoNerdamer(valText);
              yRe = complexData.re;
              yIm = complexData.im;
              isReal = Math.abs(yIm) < 1e-7;
            } catch (e) { yRe = NaN; }
          }

          if (!isNaN(yRe) && isFinite(yRe)) {
            if (!firstRe && !isNaN(prevRe)) {
              // Piso de ruído: em zoom profundo, visYSpan encolhe sem limite, mas o
              // erro de ponto flutuante da própria avaliação da função (eval numérico
              // ou fallback via Nerdamer) não encolhe junto. Sem esse piso, qualquer
              // ruído residual entre dois pontos passa a ser lido como "assíntota" e
              // o traçado é quebrado em quase todo ponto, fazendo a curva sumir.
              const noiseFloor = Math.max(Math.abs(yRe), Math.abs(prevRe), 1) * 1e-9;
              const effectiveSpan = Math.max(visYSpan, noiseFloor);

              const jumpRe = Math.abs(yRe - prevRe);
              const signFlipAsymptote = (yRe * prevRe < 0) && jumpRe > effectiveSpan * 0.9;
              const hugeJump = jumpRe > effectiveSpan * 1.5 && (
                (yRe > mathYMax && prevRe < mathYMin) ||
                (yRe < mathYMin && prevRe > mathYMax) ||
                jumpRe > effectiveSpan * 4
              );
              if (signFlipAsymptote || hugeJump) {
                firstRe = true;
              }
            }

            const sx = this.toScreenX(x);
            const syRe = this.toScreenY(yRe);
            if (syRe >= minSyBound && syRe <= maxSyBound) {
              dRe += firstRe ? `M ${sx} ${syRe}` : ` L ${sx} ${syRe}`;
              firstRe = false;
            } else {
              firstRe = true;
            }
            prevRe = yRe;

            if (!isReal && !isNaN(yIm) && isFinite(yIm)) {
              if (!firstIm && !isNaN(prevIm)) {
                const jumpIm = Math.abs(yIm - prevIm);
                const noiseFloorIm = Math.max(Math.abs(yIm), Math.abs(prevIm), 1) * 1e-9;
                if (jumpIm > Math.max(visYSpan, noiseFloorIm) * 1.2) firstIm = true;
              }
              const syIm = this.toScreenY(yIm);
              if (syIm >= minSyBound && syIm <= maxSyBound) {
                dIm += firstIm ? `M ${sx} ${syIm}` : ` L ${sx} ${syIm}`;
                firstIm = false;
              } else {
                firstIm = true;
              }
              prevIm = yIm;
            } else {
              firstIm = true;
              prevIm = NaN;
            }
          } else {
            firstRe = true;
            firstIm = true;
            prevRe = NaN;
            prevIm = NaN;
          }
        }

        if (pathReEl) pathReEl.setAttribute('d', dRe);
        if (pathImEl) pathImEl.setAttribute('d', dIm);
      }
    }

    // ---- Ponto Magnético (Snap-to-curve) & Rastreador ----

    hideCrosshairsAndSnap() {
      const cx = this.svg.querySelector('.crosshair-x');
      const cy = this.svg.querySelector('.crosshair-y');
      const snap = this.svg.querySelector('.snap-indicator');
      if (cx) cx.style.opacity = '0';
      if (cy) cy.style.opacity = '0';
      if (snap) snap.style.opacity = '0';
    }

    trackCoordinates(evt) {
      if (this.isPanning) return;
      const clientX = evt.clientX;
      const clientY = evt.clientY;
      if (this.rafTrackTimer) cancelAnimationFrame(this.rafTrackTimer);

      this.rafTrackTimer = requestAnimationFrame(() => {
        const tracker = this.root.querySelector('.coord-tracker');
        if (!tracker) return;

        const cursorPt = this.clientToSvg(clientX, clientY);
        if (!cursorPt) return;

        const { w: vw, h: vh } = this.getVisibleSvgBounds();
        const { xMin, xRange, yMin, yRange, funcs, specialPoints, isTrig } = this.config;

        // cursorPt está no espaço "bruto" (pré-recorte), o mesmo de vb/vw/vh —
        // é o que a conversão para coordenada matemática espera.
        const mathX = xMin + (cursorPt.x / this.width) * xRange;
        const mathY = yMin + ((this.height - cursorPt.y) / this.height) * yRange;

        // Posição do cursor já no espaço final (o único em que o <svg>
        // realmente desenha agora, com o viewBox fixo) — usada para tudo que
        // é desenhado na tela (crosshair, ponto de encaixe).
        const vb = this.getViewBox();
        const cursorScreenX = ((cursorPt.x - vb[0]) / vb[2]) * this.width;
        const cursorScreenY = ((cursorPt.y - vb[1]) / vb[3]) * this.height;

        const visXSpan = (vw / this.width) * xRange;
        const visYSpan = (vh / this.height) * yRange;
        const decX = Math.min(12, Math.max(2, Math.ceil(-Math.log10(Math.max(visXSpan / 100, 1e-8)))));
        const decY = Math.min(12, Math.max(2, Math.ceil(-Math.log10(Math.max(visYSpan / 100, 1e-8)))));

        const mainRe = this.svg.querySelector('[data-graph-path-re="0"]');
        const mainIm = this.svg.querySelector('[data-graph-path-im="0"]');
        const isMainActive =
          (mainRe && mainRe.getAttribute('data-active') !== 'false') ||
          (mainIm && mainIm.getAttribute('data-active') !== 'false');

        let snapped = null;
        let targetSvgX = cursorScreenX;
        let targetSvgY = cursorScreenY;
        let fxVal = null;

        if (isMainActive && funcs[0]) {
          // sx/sy e o cursor agora estão ambos no espaço final: 18 já é um
          // raio em pixels finais, constante, sem precisar de unitsPerPx.
          const snapRadiusSvg = 18;
          let bestDist = Infinity;

          for (const sp of specialPoints) {
            if (!this.isPointGroupActive(sp.kind)) continue;
            const sx = this.toScreenX(sp.x);
            const sy = this.toScreenY(sp.y);
            const dist = Math.hypot(sx - cursorScreenX, sy - cursorScreenY);
            if (dist < snapRadiusSvg && dist < bestDist) {
              bestDist = dist;
              snapped = sp;
            }
          }

          if (snapped) {
            fxVal = snapped.y;
            targetSvgX = this.toScreenX(snapped.x);
            targetSvgY = this.toScreenY(snapped.y);
          } else {
            try { fxVal = funcs[0].eval(mathX); } catch (e) {}
          }
        }

        const cx = this.svg.querySelector('.crosshair-x');
        const cy = this.svg.querySelector('.crosshair-y');
        if (cx && cy) {
          cx.setAttribute('y1', snapped ? targetSvgY : cursorScreenY);
          cx.setAttribute('y2', snapped ? targetSvgY : cursorScreenY);
          cy.setAttribute('x1', snapped ? targetSvgX : cursorScreenX);
          cy.setAttribute('x2', snapped ? targetSvgX : cursorScreenX);
          cx.style.opacity = snapped ? '0.9' : '0.65';
          cy.style.opacity = snapped ? '0.9' : '0.65';
        }

        const snapGroup = this.svg.querySelector('.snap-indicator');
        const snapDot = this.svg.querySelector('.snap-dot');
        const snapHalo = this.svg.querySelector('.snap-halo');
        if (snapGroup && snapDot && snapHalo) {
          if (isMainActive && fxVal !== null && !isNaN(fxVal) && isFinite(fxVal)) {
            const dotX = snapped ? targetSvgX : cursorScreenX;
            const dotY = this.toScreenY(fxVal);
            // A janela atual sempre ocupa exatamente 0..height no espaço
            // final, então "meia janela acima / uma e meia abaixo" vira
            // uma constante.
            const inVerticalView = dotY >= -this.height * 0.5 && dotY <= this.height * 1.5;

            if (inVerticalView) {
              const colorMap = {
                root: '#ef4444',
                max: '#f59e0b',
                min: '#ec4899',
                inflection: '#06b6d4',
                yint: '#10b981'
              };
              const fillColor = snapped ? (colorMap[snapped.kind] || '#10b981') : '#10b981';
              snapDot.setAttribute('cx', dotX);
              snapDot.setAttribute('cy', dotY);
              snapDot.setAttribute('fill', fillColor);
              snapDot.setAttribute('r', snapped ? 5.5 : 4);

              snapHalo.setAttribute('cx', dotX);
              snapHalo.setAttribute('cy', dotY);
              snapHalo.setAttribute('fill', fillColor);
              snapHalo.setAttribute('r', snapped ? 11 : 8);

              snapGroup.style.opacity = '1';
            } else {
              snapGroup.style.opacity = '0';
            }
          } else {
            snapGroup.style.opacity = '0';
          }
        }

        const mouseSpan = tracker.querySelector('.coord-mouse');
        const fxContainer = tracker.querySelector('.coord-fx-container');
        const fxSpan = tracker.querySelector('.coord-fx');
        const snapBadge = tracker.querySelector('.coord-snap-badge');

        const displayX = snapped ? snapped.x : mathX;
        const displayY = snapped ? snapped.y : mathY;
        const xFmt = isTrig && visXSpan > 1 ? formatRadian(displayX) : displayX.toFixed(decX);

        if (mouseSpan) {
          mouseSpan.textContent = `(${xFmt}, ${displayY.toFixed(decY)})`;
        }

        if (fxContainer && fxSpan) {
          if (isMainActive) {
            fxContainer.style.display = 'block';
            fxSpan.textContent = (fxVal !== null && !isNaN(fxVal) && isFinite(fxVal)) ? fxVal.toFixed(decY) : '-';
          } else {
            fxContainer.style.display = 'none';
          }
        }

        if (snapBadge) {
          if (snapped) {
            snapBadge.style.display = 'inline-block';
            snapBadge.textContent = snapped.badge;
          } else {
            snapBadge.style.display = 'none';
          }
        }
      });
    }
  }

// Exports globais limpos + compatibilidade com código legado
window.MathGraph = MathGraph;
window.ComplexMath = ComplexMath;
window.ComplexPlaneEngine = ComplexPlaneEngine;
window.aberthEhrlich = resolverPolinomioAberthEhrlich;
window.cauchyBound = cauchyBound;
window.analisarPolinomio = analisarPolinomio;
window.toggleHybridGraph = (k, el) => MathGraph.toggleHybrid(k, el);
window.downloadGraph = (btn) => MathGraph.downloadFromElement(btn);

// =========================================================================
// 4. GERADORES DE SVG E PLANO COMPLEXO CANVAS 2D
// =========================================================================

// MOTOR GRÁFICO UNIVERSAL (Zoom infinito, Reamostragem Desmos, Trig em π, Snap-to-curve)
function gerarSvgFuncaoGeral(input, axisVar = 'x', roots = [], options = {}) {
  let funcs;
  if (typeof input === 'function') {
    funcs = [{ eval: input, color: '#10b981', label: `f(${axisVar})` }];
  } else {
    funcs = Array.isArray(input) ? input : [];
  }

  // Filtra integrais não suportadas
  funcs = funcs.filter(f => {
    if (f.isIntegral) {
      if (f.unsupported || f.isUnsupported || !f.eval || typeof f.eval !== 'function') {
        return false;
      }
      try {
        const testVal = f.eval(1);
        if (testVal === null || typeof testVal === 'undefined') return false;
      } catch (e) {
        return false;
      }
    }
    return true;
  });

  if (typeof Math.sec === 'undefined') Math.sec = (x) => 1 / Math.cos(x);
  if (typeof Math.csc === 'undefined') Math.csc = (x) => 1 / Math.sin(x);
  if (typeof Math.cot === 'undefined') Math.cot = (x) => 1 / Math.tan(x);

  const isTrig = (function() {
    if (!funcs || funcs.length === 0) return false;
    let exprText = (typeof input === 'string' ? input : '');
    if (funcs[0]) {
      if (funcs[0].raw) exprText += ' ' + funcs[0].raw;
      if (funcs[0].expr) exprText += ' ' + funcs[0].expr;
      if (funcs[0].label) exprText += ' ' + funcs[0].label;
    }
    const nonTrigRegex = /\b(log|ln|exp|sqrt|abs)\b/i;
    if (nonTrigRegex.test(exprText)) return false;
    const trigRegex = /\b(sin|sen|cos|tan|tg|sec|csc|cot|ctg)\b/i;
    return trigRegex.test(exprText);
  })();

  const width = 600, height = _graphHeight();
  const criticalPoints = Array.isArray(options.criticalPoints) ? options.criticalPoints : [];
  const inflectionPoints = Array.isArray(options.inflectionPoints) ? options.inflectionPoints : [];

  let xMin = -6, xMax = 6;
  if (isTrig) {
    xMin = -2 * Math.PI;
    xMax = 2 * Math.PI;
  } else {
    const interestingXs = [
      ...(Array.isArray(roots) ? roots : []),
      ...criticalPoints.map(p => p.x),
      ...inflectionPoints.map(p => p.x)
    ].filter(v => isFinite(v));

    if (interestingXs.length > 0) {
      const minR = Math.min(...interestingXs);
      const maxR = Math.max(...interestingXs);
      let span = maxR - minR;
      if (span < 2) span = 2;
      const margin = span * 0.5;
      xMin = minR - margin;
      xMax = maxR + margin;
    }
  }

  const xRange = xMax - xMin;
  const renderXMin = xMin - xRange * 0.2;
  const renderXMax = xMax + xRange * 0.2;
  const renderSteps = 720;
  const dx = (renderXMax - renderXMin) / renderSteps;

  const allPoints = [];
  const globalYs = [];

  for (let k = 0; k < funcs.length; k++) {
    const fObj = funcs[k];
    const pts = [];
    for (let i = 0; i <= renderSteps; i++) {
      const x = renderXMin + i * dx;
      let yRe = NaN, yIm = 0, isReal = true;

      if (fObj.isIntegral) {
        const originalLog = Math.log;
        try {
          Math.log = (v) => originalLog(Math.abs(v));
          yRe = fObj.eval(x);
        } catch (e) {} finally {
          Math.log = originalLog;
        }
      } else {
        try { yRe = fObj.eval(x); } catch (e) {}
      }

      if ((isNaN(yRe) || !isFinite(yRe)) && fObj.nerdObj) {
        try {
          const valText = fObj.nerdObj.evaluate({ [axisVar]: x }).text('decimals');
          const complexData = extrairComplexoNerdamer(valText);
          yRe = complexData.re;
          yIm = complexData.im;
          isReal = Math.abs(yIm) < 1e-7;
        } catch (e) { yRe = NaN; }
      }

      if (!isNaN(yRe) && isFinite(yRe)) {
        pts.push({ x, re: yRe, im: yIm, isReal });
        if (k === 0 && x >= xMin && x <= xMax) {
          globalYs.push(yRe);
          if (!isReal) globalYs.push(yIm);
        }
      }
    }
    allPoints.push(pts);
  }

  criticalPoints.forEach(p => { if (isFinite(p.y)) globalYs.push(p.y); });

  if (globalYs.length === 0) {
    const unavailableText = _t('chart_unavailable', 'Gráfico Indisponível');
    return `
      <div class="my-4 p-4 bg-slate-900 rounded-xl border border-slate-700 shadow-inner overflow-hidden h-full flex flex-col items-center justify-center min-h-[200px]">
         <svg class="w-10 h-10 text-slate-600 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
         <p class="text-sm text-slate-400 font-medium text-center">${unavailableText}</p>
      </div>
    `;
  }

  const allCrosses = [];
  const mainCrosses = (roots && roots.length > 0) ? [...roots].sort((a, b) => a - b) : [];
  allCrosses[0] = mainCrosses;

  for (let k = 1; k < funcs.length; k++) {
    if (isTrig) {
      allCrosses[k] = [];
      continue;
    }

    const pts = allPoints[k];
    const crosses = [];
    for (let i = 1; i < pts.length; i++) {
      const p1 = pts[i - 1];
      const p2 = pts[i];
      if (p1.isReal && p2.isReal && !isNaN(p1.re) && !isNaN(p2.re)) {
        if (Math.abs(p1.re) < 1e-7) {
          crosses.push(p1.x);
        } else if (p1.re * p2.re < 0 && Math.abs(p1.re - p2.re) < 50) {
          const crossX = p1.x + Math.abs(p1.re) / (Math.abs(p1.re) + Math.abs(p2.re)) * (p2.x - p1.x);
          crosses.push(crossX);
        }
      }
    }

    const uniqueCrosses = [];
    if (crosses.length <= 25) {
      crosses.forEach(c => {
        if (c >= xMin - xRange && c <= xMax + xRange) {
          if (!uniqueCrosses.some(uc => Math.abs(uc - c) < dx * 1.5)) {
            uniqueCrosses.push(c);
          }
        }
      });
    }
    allCrosses[k] = uniqueCrosses.sort((a, b) => a - b);
  }

  const getTooltipText = (k) => {
    const arr = allCrosses[k];
    if (!arr || arr.length === 0) {
      return _t('chart_tooltip_no_root', `Não corta o eixo ${axisVar} de forma isolada.`).replace('{var}', axisVar);
    }
    const fmt = arr.map(n => toFractionText(n, isTrig));
    if (fmt.length === 1) {
      return _t('chart_tooltip_single_root', `O gráfico corta o eixo ${axisVar} no ponto ${fmt[0]}.`)
        .replace('{var}', axisVar).replace('{point}', fmt[0]);
    }
    const last = fmt.pop();
    return _t('chart_tooltip_multi_roots', `O gráfico corta o eixo ${axisVar} nos pontos ${fmt.join(', ')} e ${last}.`)
      .replace('{var}', axisVar).replace('{points}', fmt.join(', ')).replace('{last}', last);
  };

  const validYs = globalYs.sort((a, b) => a - b);
  const p5 = validYs[Math.floor(validYs.length * 0.05)];
  const p95 = validYs[Math.floor(validYs.length * 0.95)];

  let calcYMin = p5;
  let calcYMax = p95;
  if (calcYMax - calcYMin < 0.5) {
    const centro = (calcYMax + calcYMin) / 2;
    calcYMax = centro + 1;
    calcYMin = centro - 1;
  }

  let yRange = calcYMax - calcYMin;
  if (yRange < 0.1) yRange = 10;
  let yMin = calcYMin - yRange * 0.18;
  let yMax = calcYMax + yRange * 0.18;
  if (yMin > 0 && yMin < yRange) yMin = -yRange * 0.15;
  if (yMax < 0 && Math.abs(yMax) < yRange) yMax = yRange * 0.15;
  yRange = yMax - yMin;

  const toScreenX = (x) => ((x - xMin) / xRange) * width;
  const toScreenY = (y) => height - ((y - yMin) / yRange) * height;
  const xAxisY = toScreenY(0);
  const yAxisX = toScreenX(0);

  let pathsSvg = '';
  for (let k = 0; k < funcs.length; k++) {
    const pts = allPoints[k];
    const color = funcs[k].color;
    let pathD_Re = '';
    let pathD_Im = '';
    let firstRe = true;
    let firstIm = true;

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (i > 0) {
        const prevP = pts[i - 1];
        if (Math.abs(p.re - prevP.re) > yRange * 1.5 && ((p.re > yMax && prevP.re < yMin) || (p.re < yMin && prevP.re > yMax))) {
          firstRe = true;
        }
        if (Math.abs(p.im - prevP.im) > yRange * 1.5 && ((p.im > yMax && prevP.im < yMin) || (p.im < yMin && prevP.im > yMax))) {
          firstIm = true;
        }
      }

      const sx = toScreenX(p.x);
      const syRe = toScreenY(p.re);
      const syIm = toScreenY(p.im);

      if (syRe >= -height * 10 && syRe <= height * 11) {
        pathD_Re += firstRe ? `M ${sx} ${syRe}` : ` L ${sx} ${syRe}`;
        firstRe = false;
      } else { firstRe = true; }

      if (!p.isReal && syIm >= -height * 10 && syIm <= height * 11) {
        pathD_Im += firstIm ? `M ${sx} ${syIm}` : ` L ${sx} ${syIm}`;
        firstIm = false;
      } else { firstIm = true; }
    }

    const isActive = (k === 0);
    const animClass = isActive ? 'anim-draw' : '';
    const titleStr = getTooltipText(k);

    pathsSvg += `<path data-graph-path-re="${k}" data-active="${isActive}" d="${pathD_Re}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="opacity: ${isActive ? 1 : 0}; transition: opacity 0.3s ease;" class="${animClass}"><title>${titleStr}</title></path>`;
    pathsSvg += `<path data-graph-path-im="${k}" data-active="${isActive}" d="${pathD_Im}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="6,6" style="opacity: ${isActive ? 0.8 : 0}; transition: opacity 0.3s ease;" class="${animClass}" />`;
  }

  let gridEixos = '';
  let ticksEixos = '';
  let xStep = 1;
  if (isTrig) {
    const piSteps = [1 / 12, 1 / 6, 1 / 4, 1 / 3, 1 / 2, 1, 2, 4, 8];
    const targetPiStep = xRange / (8 * Math.PI);
    xStep = Math.PI;
    for (const s of piSteps) {
      if (s >= targetPiStep) { xStep = s * Math.PI; break; }
    }
  } else {
    const rawStepX = xRange / 8;
    const magX = Math.pow(10, Math.floor(Math.log10(rawStepX)));
    xStep = (rawStepX / magX > 5) ? 10 * magX : (rawStepX / magX > 2 ? 5 * magX : (rawStepX / magX > 1 ? 2 * magX : magX));
  }

  const rawStepY = yRange / 6;
  const magY = Math.pow(10, Math.floor(Math.log10(rawStepY)));
  const yStep = (rawStepY / magY > 5) ? 10 * magY : (rawStepY / magY > 2 ? 5 * magY : (rawStepY / magY > 1 ? 2 * magY : magY));

  if (isFinite(xStep) && xStep > 0) {
    const startX = Math.ceil(xMin / xStep) * xStep;
    let gx = 0;
    for (let i = startX; i <= xMax && gx++ < 50; i += xStep) {
      if (Math.abs(i) < xStep * 1e-4) continue;
      const tx = toScreenX(i);
      const labelX = isTrig ? formatRadian(i) : parseFloat(i.toFixed(3));
      gridEixos += `<line x1="${tx}" y1="${-height}" x2="${tx}" y2="${height * 2}" stroke="#475569" stroke-width="1" stroke-dasharray="3,3" opacity="0.45" vector-effect="non-scaling-stroke" />`;
      ticksEixos += `<line x1="${tx}" y1="${xAxisY - 4}" x2="${tx}" y2="${xAxisY + 4}" stroke="#64748b" stroke-width="1.5" vector-effect="non-scaling-stroke" />`;
      ticksEixos += `<text x="${tx}" y="${xAxisY + 16}" fill="#94a3b8" font-size="10" text-anchor="middle">${labelX}</text>`;
    }
  }

  if (isFinite(yStep) && yStep > 0) {
    const startY = Math.ceil(yMin / yStep) * yStep;
    let gy = 0;
    for (let j = startY; j <= yMax && gy++ < 50; j += yStep) {
      if (Math.abs(j) < yStep * 1e-4) continue;
      const ty = toScreenY(j);
      const labelY = parseFloat(j.toFixed(3));
      gridEixos += `<line x1="-600" y1="${ty}" x2="1200" y2="${ty}" stroke="#475569" stroke-width="1" stroke-dasharray="3,3" opacity="0.45" vector-effect="non-scaling-stroke" />`;
      ticksEixos += `<line x1="${yAxisX - 4}" y1="${ty}" x2="${yAxisX + 4}" y2="${ty}" stroke="#64748b" stroke-width="1.5" vector-effect="non-scaling-stroke" />`;
      ticksEixos += `<text x="${yAxisX - 8}" y="${ty + 4}" fill="#94a3b8" font-size="10" text-anchor="end">${labelY}</text>`;
    }
  }
  ticksEixos += `<text x="${yAxisX - 6}" y="${xAxisY + 13}" fill="#94a3b8" font-size="10" text-anchor="end">0</text>`;

  const specialPoints = [];
  let pontosSvg = '';
  let hasMax = false;
  let hasMin = false;

  // Apenas o grupo de raízes ('root') inicia ativo por padrão
  if (allCrosses[0].length > 0) {
    const fraseBase = getTooltipText(0);
    allCrosses[0].forEach(r => {
      const rx = toScreenX(r);
      const ry = toScreenY(0);
      specialPoints.push({ x: r, y: 0, kind: 'root', badge: _t('chart_badge_root', 'Raiz') });
      const rootPrefix = _t('chart_tooltip_root_at', `Raiz em: ${axisVar} = ${toFractionText(r, isTrig)}`)
        .replace('{var}', axisVar).replace('{val}', toFractionText(r, isTrig));
      pontosSvg += `<circle class="graph-root-point graph-root-0 cursor-pointer anim-draw" data-point-group="root" data-active="true" data-math-x="${r}" data-math-y="0" cx="${rx}" cy="${ry}" r="4.5" data-base-r="4.5" fill="#ef4444" stroke="#7f1d1d" stroke-width="1.5" vector-effect="non-scaling-stroke"><title>${rootPrefix}\n\n${fraseBase}</title></circle>`;
    });
  }

  criticalPoints.forEach(p => {
    const cx = toScreenX(p.x);
    const cy = toScreenY(p.y);
    const isMax = p.kind === 'max';
    if (isMax) hasMax = true;
    else hasMin = true;
    const labelKind = isMax
      ? _t('chart_badge_max', 'Máximo local')
      : _t('chart_badge_min', 'Mínimo local');
    const fillColor = isMax ? '#f59e0b' : '#ec4899';
    const strokeColor = isMax ? '#78350f' : '#831843';
    specialPoints.push({ x: p.x, y: p.y, kind: p.kind, badge: labelKind });
    const tooltip = `${labelKind}\n(${axisVar} = ${toFractionText(p.x, isTrig)}, y = ${toFractionText(p.y)})`;
    pontosSvg += `<circle class="graph-root-point graph-root-0 cursor-pointer" data-point-group="${p.kind}" data-active="false" data-math-x="${p.x}" data-math-y="${p.y}" cx="${cx}" cy="${cy}" r="4.5" data-base-r="4.5" fill="${fillColor}" stroke="${strokeColor}" stroke-width="1.5" vector-effect="non-scaling-stroke" style="opacity: 0; pointer-events: none;"><title>${tooltip}</title></circle>`;
  });

  inflectionPoints.forEach(p => {
    const ix = toScreenX(p.x);
    const iy = toScreenY(p.y);
    const labelKind = _t('chart_badge_inflection', 'Inflexão');
    specialPoints.push({ x: p.x, y: p.y, kind: 'inflection', badge: labelKind });
    const tooltip = `${labelKind}\n(${axisVar} = ${toFractionText(p.x, isTrig)}, y = ${toFractionText(p.y)})`;
    pontosSvg += `<circle class="graph-root-point graph-root-0 cursor-pointer" data-point-group="inflection" data-active="false" data-math-x="${p.x}" data-math-y="${p.y}" cx="${ix}" cy="${iy}" r="4" data-base-r="4" fill="#06b6d4" stroke="#164e63" stroke-width="1.5" vector-effect="non-scaling-stroke" style="opacity: 0; pointer-events: none;"><title>${tooltip}</title></circle>`;
  });

  for (let k = 1; k < funcs.length; k++) {
    const color = funcs[k].color;
    let strokeColor = '#1e293b';
    if (color === '#3b82f6') strokeColor = '#1e3a8a';
    if (color === '#a855f7') strokeColor = '#581c87';
    const fraseBase = getTooltipText(k);
    allCrosses[k].forEach(r => {
      const rx = toScreenX(r);
      const ry = toScreenY(0);
      const ptPrefix = _t('chart_tooltip_point_at', `Ponto em: ${axisVar} = ${toFractionText(r, isTrig)}`)
        .replace('{var}', axisVar).replace('{val}', toFractionText(r, isTrig));
      pontosSvg += `<circle class="graph-root-point graph-root-${k} cursor-pointer" data-math-x="${r}" data-math-y="0" cx="${rx}" cy="${ry}" r="4" data-base-r="4" fill="${color}" stroke="${strokeColor}" stroke-width="1.5" vector-effect="non-scaling-stroke" style="opacity: 0; pointer-events: none;"><title>${ptPrefix}\n\n${fraseBase}</title></circle>`;
    });
  }

  let yInterceptSvg = '';
  let hasYInt = false;
  let yIntRe = NaN;
  try { yIntRe = funcs[0].eval(0); } catch (e) {}
  if (!isNaN(yIntRe) && isFinite(yIntRe)) {
    const alreadyListed = specialPoints.some(sp => Math.abs(sp.x) < 1e-4 && Math.abs(sp.y - yIntRe) < 1e-4);
    if (!alreadyListed) {
      specialPoints.push({ x: 0, y: yIntRe, kind: 'yint', badge: _t('chart_badge_yint', 'Corte Y') });
      hasYInt = true;
    }
    const sx = toScreenX(0);
    const sy = toScreenY(yIntRe);
    if (sy >= -height * 10 && sy <= height * 11) {
      const yIntTitle = _t('chart_tooltip_y_intercept', 'Corte no Eixo Y');
      if (hasYInt) {
        yInterceptSvg = `<circle class="graph-root-point graph-root-0 cursor-pointer" data-point-group="yint" data-active="false" data-math-x="0" data-math-y="${yIntRe}" cx="${sx}" cy="${sy}" r="4" data-base-r="4" fill="#10b981" stroke="#064e3b" stroke-width="1.5" vector-effect="non-scaling-stroke" style="opacity: 0; pointer-events: none;"><title>${yIntTitle}\n\n${axisVar} = 0\ny = ${toFractionText(yIntRe)}</title></circle>`;
      }
    }
  }

  const legendToggleTitle = _t('chart_legend_toggle', 'Clique para mostrar/ocultar');
  const legendSvg = funcs.map((f, k) => {
    const isActive = (k === 0);
    return `
      <div data-graph-legend="${k}" class="flex items-center gap-1.5 cursor-pointer hover:bg-slate-800 p-1.5 rounded transition-all select-none" style="opacity: ${isActive ? 1 : 0.4};" title="${legendToggleTitle}">
        <span class="w-3 h-3 rounded-full shadow-sm" style="background-color: ${f.color};"></span>
        <span class="text-xs font-semibold text-slate-300 notranslate">\\(${f.label}\\)</span>
      </div>
    `;
  }).join('');

  const homeBtnTitle = _t('chart_btn_home', 'Centralizar Gráfico (0,0)');
  const titleCartesian = _t('chart_title_cartesian', 'Plano Cartesiano com Suporte a <strong>R &rarr; C</strong>');
  const subTitleText = _isTouchScreen()
    ? _t('chart_subtitle_touch', 'Linha contínua: Parte Real / Tracejada: Parte Im. (Pinça para zoom, arraste para mover)')
    : isTrig
    ? _t('chart_subtitle_trig_interactive', 'Linha contínua: Parte Real / Tracejada: Parte Im. (Zoom & Pan livre em Radianos)')
    : _t('chart_subtitle_poly', 'Linha contínua: Parte Real / Tracejada: Parte Im. (Scroll para Zoom, arraste para Pan)');
  const downloadBtnTitle = _t('chart_btn_download', 'Baixar Imagem do Gráfico (PNG)');
  const mouseLabel = _t('chart_tracker_mouse', 'Mouse:');

  // Legenda interativa para ativar/desativar grupos de pontos notáveis (somente Raiz ativa por padrão)
  const pointLegendItems = [];
  if (allCrosses[0].length > 0) {
    pointLegendItems.push({ group: 'root', color: '#ef4444', label: _t('chart_badge_root', 'Raiz') });
  }
  if (hasMax) {
    pointLegendItems.push({ group: 'max', color: '#f59e0b', label: _t('chart_badge_max', 'Máximo local') });
  }
  if (hasMin) {
    pointLegendItems.push({ group: 'min', color: '#ec4899', label: _t('chart_badge_min', 'Mínimo local') });
  }
  if (inflectionPoints.length > 0) {
    pointLegendItems.push({ group: 'inflection', color: '#06b6d4', label: _t('chart_badge_inflection', 'Inflexão') });
  }
  if (hasYInt) {
    pointLegendItems.push({ group: 'yint', color: '#10b981', label: _t('chart_badge_yint', 'Corte Y') });
  }

  let markersHintHtml = '';
  if (pointLegendItems.length > 0) {
    markersHintHtml = `
      <div class="flex flex-wrap items-center gap-1.5 mt-2 text-[10px] text-slate-300">
        ${pointLegendItems.map(item => {
          const isDefaultActive = item.group === 'root';
          return `
          <div data-point-legend="${item.group}" data-active="${isDefaultActive}"
               class="flex items-center gap-1.5 cursor-pointer hover:bg-slate-800 px-1.5 py-1 rounded transition-all select-none"
               style="opacity: ${isDefaultActive ? 1 : 0.4};" title="${legendToggleTitle}">
            <span class="w-2.5 h-2.5 rounded-full shadow-sm" style="background-color: ${item.color};"></span>
            <span>${item.label}</span>
          </div>
        `;
        }).join('')}
      </div>
    `;
  }

  const graphId = MathGraph.registerConfig({
    funcs,
    axisVar,
    isTrig,
    xMin,
    xRange,
    yMin,
    yRange,
    specialPoints
  });

  const extraFooterHtml = options.footerHtml || '';

  return `
    <style>
      @keyframes drawGraphAnim {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      .anim-draw { animation: drawGraphAnim 1.1s cubic-bezier(0.2, 0.8, 0.2, 1) forwards; }

      svg.math-graph-svg path,
      svg.math-graph-svg line,
      svg.math-graph-svg circle {
        vector-effect: non-scaling-stroke;
      }

      .graph-root-point {
        transition: opacity 0.25s ease, transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275);
        transform-origin: center;
        transform-box: fill-box;
      }

      .graph-root-point:hover {
        transform: scale(1.6);
      }
    </style>

    <div class="math-graph-root my-4 p-4 bg-slate-900 rounded-xl border border-slate-700 shadow-inner overflow-hidden h-full relative group"
         data-graph-id="${graphId}"
         data-total-funcs="${funcs.length}"
         onpointerenter="MathGraph.mount(this)"
         ontouchstart="MathGraph.mount(this)">

      <div class="flex flex-col sm:flex-row items-center justify-between mb-3 gap-3">
        <div class="flex flex-col">
          <p class="text-xs text-slate-400 font-medium">${titleCartesian}</p>
          <p class="text-[10px] text-slate-500">${subTitleText}</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          ${legendSvg}
          <button class="math-graph-download flex items-center gap-1.5 hover:bg-slate-800 p-1.5 rounded transition-all text-slate-500 hover:text-white ml-2 border border-transparent hover:border-slate-700" title="${downloadBtnTitle}">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
          </button>
        </div>
      </div>

      <div class="relative">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"
             data-base-width="${width}" data-base-height="${height}"
             style="touch-action: none; background-color: #020617; background-image: radial-gradient(circle at 50% 50%, rgba(139, 92, 246, 0.05) 0%, transparent 75%);"
             class="math-graph-svg w-full h-auto max-h-72 mx-auto bg-[#020617] rounded border border-slate-800 shadow-sm cursor-default select-none">

          <g class="dynamic-grid-group">
            ${gridEixos}
            ${ticksEixos}
          </g>

          <line class="main-axis-x" x1="-600" y1="${xAxisY}" x2="1200" y2="${xAxisY}" stroke="#334155" stroke-width="1.5" vector-effect="non-scaling-stroke" />
          <line class="main-axis-y" x1="${yAxisX}" y1="${-height}" x2="${yAxisX}" y2="${height * 2}" stroke="#334155" stroke-width="1.5" vector-effect="non-scaling-stroke" />

          <line class="crosshair-x" x1="-600" y1="0" x2="1200" y2="0" stroke="#cbd5e1" stroke-width="0.5" stroke-dasharray="3,3" style="opacity: 0; pointer-events: none;" vector-effect="non-scaling-stroke" />
          <line class="crosshair-y" x1="0" y1="${-height}" x2="0" y2="${height * 2}" stroke="#cbd5e1" stroke-width="0.5" stroke-dasharray="3,3" style="opacity: 0; pointer-events: none;" vector-effect="non-scaling-stroke" />

          ${pathsSvg}
          ${pontosSvg}
          ${yInterceptSvg}

          <g class="snap-indicator" style="opacity: 0; pointer-events: none; transition: opacity 0.1s ease;">
            <circle class="snap-halo" cx="0" cy="0" r="8" data-base-r="8" fill="#10b981" opacity="0.25" />
            <circle class="snap-dot" cx="0" cy="0" r="4" data-base-r="4" fill="#10b981" stroke="#ffffff" stroke-width="1.5" vector-effect="non-scaling-stroke" />
          </g>

          <text class="axis-label-x" x="${width - 15}" y="${xAxisY - 10}" fill="#cbd5e1" font-size="12" font-style="italic">${axisVar}</text>
          <text class="axis-label-y" x="${yAxisX + 10}" y="15" fill="#cbd5e1" font-size="12" font-style="italic">y</text>
        </svg>

        <button class="math-graph-reset absolute bottom-2 left-2 bg-slate-950/90 border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800 p-1.5 rounded shadow-lg z-10 backdrop-blur-sm transition-all flex items-center justify-center opacity-0 group-hover:opacity-100" title="${homeBtnTitle}">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"></path></svg>
        </button>

        <div class="coord-tracker absolute bottom-2 right-2 bg-slate-950/90 border border-slate-800 text-[10px] px-2.5 py-1.5 rounded shadow-lg pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200 font-mono z-10 backdrop-blur-sm leading-tight text-right">
          <div class="mb-0.5 flex items-center justify-end gap-1.5">
            <span class="coord-snap-badge hidden px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-sans font-semibold text-[9px]"></span>
            <span class="text-slate-500">${mouseLabel} <span class="coord-mouse text-slate-300">0.00, 0.00</span></span>
          </div>
          <div class="coord-fx-container font-semibold text-emerald-400 border-t border-slate-700/50 pt-0.5 mt-0.5">f(${axisVar}) = <span class="coord-fx text-emerald-300">0.00</span></div>
        </div>
      </div>

      ${markersHintHtml}
      ${extraFooterHtml}
    </div>
  `;
}

// =========================================================================
// POLINÔMIO COM ABERTH-EHRLICH, EXTREMOS, INFLEXÃO, FATORADA E GIRARD
// =========================================================================

const gerarSvgGraficoPolinomio = (coeffs, roots = null, v = 'x', options = {}) => {
  const clean = limparCoeficientes(coeffs);

  // Calculado antes do eval principal para termos as raízes disponíveis:
  // avaliar P(x) pela forma fatorada (raízes) evita o cancelamento catastrófico
  // de avaliar pela forma expandida perto de uma raiz (ver _evalPolyPorRaizes).
  const analise = analisarPolinomio(clean, v);
  const f_eval = (x) => _evalPolyPorRaizes(clean[0], analise.allRoots, x);

  const diffCoeffs = derivarPolinomio(clean);
  const df_eval = (x) => _evalPoly(diffCoeffs, x);

  const deg = clean.length - 1;
  const intCoeffs = [];
  for (let i = 0; i < clean.length; i++) {
    const d = deg - i;
    intCoeffs.push(clean[i] / (d + 1));
  }
  intCoeffs.push(0);
  const int_eval = (x) => _evalPoly(intCoeffs, x);
  const realRootsToPlot = (Array.isArray(roots) && roots.length > 0)
    ? roots
    : analise.realRoots;

  let footerHtml = '';
  const showSummary = options.showSummary !== false;
  if (showSummary && deg >= 1 && analise.girard) {
    const lblFactored = _t('poly_factored_form', 'Forma Fatorada');
    const lblGirard = _t('poly_girard_relations', 'Relações de Girard');
    const lblSum = _t('poly_girard_sum', 'Soma');
    const lblProd = _t('poly_girard_product', 'Produto');
    const lblPairs = _t('poly_girard_pairs', 'Soma 2 a 2');
    const lblInReals = _t('poly_in_reals', 'Em ℝ:');

    const realFormLine = analise.factoredRealLatex
      ? `<div class="text-[11px] text-slate-400 mt-1 notranslate"><span class="text-slate-500">${lblInReals}</span> \\(${analise.factoredRealLatex}\\)</div>`
      : '';

    const pairsPill = analise.girard.somaParesLatex !== null && deg >= 3
      ? `<span class="px-2 py-0.5 rounded bg-slate-800/80 border border-slate-700 text-slate-300 notranslate">${lblPairs}: \\(${analise.girard.somaParesLatex}\\)</span>`
      : '';

    footerHtml = `
      <div class="mt-3 pt-3 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        <div class="bg-slate-950/60 border border-slate-800/80 rounded-lg p-2.5 overflow-x-auto">
          <div class="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1">${lblFactored}</div>
          <div class="text-slate-200 notranslate">\\(${analise.factoredLatex}\\)</div>
          ${realFormLine}
        </div>
        <div class="bg-slate-950/60 border border-slate-800/80 rounded-lg p-2.5">
          <div class="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-1.5">${lblGirard}</div>
          <div class="flex flex-wrap gap-1.5 text-[11px]">
            <span class="px-2 py-0.5 rounded bg-slate-800/80 border border-slate-700 text-emerald-300 notranslate">${lblSum} (\\(\\sum r_i\\)): \\(${analise.girard.somaLatex}\\)</span>
            ${pairsPill}
            <span class="px-2 py-0.5 rounded bg-slate-800/80 border border-slate-700 text-sky-300 notranslate">${lblProd} (\\(\\prod r_i\\)): \\(${analise.girard.produtoLatex}\\)</span>
          </div>
        </div>
      </div>
    `;
  }

  return gerarSvgFuncaoGeral([
    { eval: f_eval, color: '#10b981', label: `P(${v})` },
    { eval: df_eval, color: '#3b82f6', label: `P'(${v})` },
    { eval: int_eval, color: '#a855f7', label: `\\int P(${v}) d${v}`, isIntegral: true }
  ], v, realRootsToPlot, {
    criticalPoints: analise.criticalPoints,
    inflectionPoints: analise.inflectionPoints,
    footerHtml
  });
};

// =========================================================================
// PLANO COMPLEXO DE ARGAND-GAUSS INTERATIVO
// =========================================================================

function gerarSvgPlanoComplexo(allRoots, options = {}) {
  const rootsList = Array.isArray(allRoots) ? allRoots : [];
  const palette = ['#a78bfa', '#38bdf8', '#34d399', '#f472b6', '#fb923c', '#facc15', '#60a5fa', '#fb7185'];

  let maxAbs = 1;
  const vectors = rootsList.map((r, idx) => {
    const re = Number(r.re) || 0;
    const im = Number(r.im) || 0;
    const mod = Math.hypot(re, im);
    maxAbs = Math.max(maxAbs, mod, Math.abs(re), Math.abs(im));

    return {
      id: r.id || `root_${idx}`,
      name: r.name || `z${ComplexMath.toSubscript(idx + 1)}`,
      re,
      im,
      color: r.color || palette[idx % palette.length],
      visible: r.visible !== false,
      editable: Boolean(r.editable ?? options.editable ?? false),
      badgeText: r.badgeText || null
    };
  });

  const worldLimit = Math.max(2, Math.ceil(maxAbs * 1.25));
  const canvasHeight = options.height || 268;

  const complexId = MathGraph.registerComplexConfig({
    vectors,
    opVectors: Array.isArray(options.opVectors) ? options.opVectors : [],
    constructions: Array.isArray(options.constructions) ? options.constructions : [],
    engineOptions: {
      worldLimit,
      theme: options.theme || 'dark',
      showCartesianGrid: options.showCartesianGrid !== false,
      showPolarGrid: Boolean(options.showPolarGrid),
      showUnitCircle: options.showUnitCircle !== false,
      showModulusRings: options.showModulusRings !== false,
      showAllProjections: Boolean(options.showAllProjections),
      snapStep: options.snapStep || 0
    }
  });

  const complexTitle = _t('solver_complex_title', 'Plano Complexo de Argand-Gauss · ℂ');
  const complexDownloadTitle = _t('chart_btn_download_short', 'Baixar Imagem (PNG)');
  const complexFilename = _t('chart_complex_filename', 'plano_complexo.png');
  const hudKey = _isTouchScreen() ? 'chart_complex_hud_touch' : 'chart_complex_hud_hint';
  const hudHint = _t(hudKey, 'Passe o mouse sobre um vetor para inspecionar forma algébrica, polar e Euler');

  const lblCartBtn = _t('chart_complex_btn_grid', 'Grade');
  const titleCartBtn = _t('chart_complex_title_grid', 'Alternar Grade Cartesiana');
  const lblPolarBtn = _t('chart_complex_btn_polar', 'Polar');
  const titlePolarBtn = _t('chart_complex_title_polar', 'Alternar Grade Polar (30°/45°)');
  const titleUnitBtn = _t('chart_complex_title_unit', 'Alternar Círculo Unitário |z|=1');
  const lblProjBtn = _t('chart_complex_btn_proj', 'Proj.');
  const titleProjBtn = _t('chart_complex_title_proj', 'Mostrar Projeções e Ângulos');
  const titleZoomOut = _t('chart_complex_zoom_out', 'Afastar zoom');
  const titleZoomIn = _t('chart_complex_zoom_in', 'Aproximar zoom');
  const titleResetOrigin = _t('chart_complex_reset_origin', 'Centralizar origem');

  return `
    <div class="complex-plane-root my-4 p-4 bg-slate-900 rounded-xl border border-slate-700 shadow-inner overflow-hidden h-full relative group"
         data-complex-id="${complexId}"
         onpointerenter="MathGraph.mountComplex(this)"
         ontouchstart="MathGraph.mountComplex(this)">

      <!-- Cabeçalho com Controles Rápidos de Camada -->
      <div class="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-2.5 h-2.5 rounded-full bg-violet-500 shrink-0 shadow-sm"></span>
          <p class="text-xs text-slate-300 font-semibold truncate" data-i18n="solver_complex_title">${complexTitle}</p>
        </div>

        <div class="flex flex-wrap items-center gap-1">
          <button type="button" class="cp-btn-cart px-2 py-1 rounded-lg text-[10px] font-medium border transition-colors" title="${titleCartBtn}" data-i18n="chart_complex_btn_grid">${lblCartBtn}</button>
          <button type="button" class="cp-btn-polar px-2 py-1 rounded-lg text-[10px] font-medium border transition-colors" title="${titlePolarBtn}" data-i18n="chart_complex_btn_polar">${lblPolarBtn}</button>
          <button type="button" class="cp-btn-unit px-2 py-1 rounded-lg text-[10px] font-mono font-medium border transition-colors" title="${titleUnitBtn}">|z|=1</button>
          <button type="button" class="cp-btn-proj px-2 py-1 rounded-lg text-[10px] font-medium border transition-colors" title="${titleProjBtn}" data-i18n="chart_complex_btn_proj">${lblProjBtn}</button>

          <button type="button" class="math-graph-download flex items-center gap-1 hover:bg-slate-800 p-1.5 rounded-lg transition-all text-slate-400 hover:text-white ml-1 border border-transparent hover:border-slate-700" data-filename="${complexFilename}" title="${complexDownloadTitle}">
            <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
          </button>
        </div>
      </div>

      <!-- Área Interativa do Canvas High-DPI -->
      <div class="relative w-full rounded-lg border border-slate-800 bg-[#020617] overflow-hidden" style="height: ${canvasHeight}px; background-color: #020617;">
        <canvas class="complex-plane-canvas block w-full h-full select-none" style="touch-action: none;"></canvas>

        <!-- Leitura contínua do cursor -->
        <div class="complex-cursor-readout pointer-events-none absolute bottom-2 left-2 px-2 py-1 rounded-md bg-slate-950/85 border border-slate-800 text-[10px] font-mono text-slate-400 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity">
          z = 0 + 0i
        </div>

        <!-- Controles de Zoom e Centralizar -->
        <div class="absolute bottom-2 right-2 flex items-center gap-1 p-1 rounded-lg bg-slate-950/85 border border-slate-800 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity">
          <button type="button" class="cp-btn-zoom-out w-6 h-6 rounded flex items-center justify-center text-xs font-bold text-slate-300 hover:bg-slate-800 transition" title="${titleZoomOut}">−</button>
          <button type="button" class="cp-btn-zoom-in w-6 h-6 rounded flex items-center justify-center text-xs font-bold text-slate-300 hover:bg-slate-800 transition" title="${titleZoomIn}">+</button>
          <button type="button" class="cp-btn-reset px-1.5 h-6 rounded flex items-center justify-center text-[10px] font-semibold text-slate-300 hover:bg-slate-800 transition" title="${titleResetOrigin}">0,0</button>
        </div>
      </div>

      <!-- HUD Inferior -->
      <div class="complex-hud mt-2 px-2.5 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800 text-[10.5px] font-mono text-slate-400 sm:truncate text-center" data-default-text="${hudHint}" data-i18n="${hudKey}">
        ${hudHint}
      </div>
    </div>
  `;
}

// =========================================================================
// ANÁLISE HÍBRIDA (FUNÇÃO, DERIVADA E INTEGRAL)
// =========================================================================

function gerarSvgAnaliseHibrida(funcs, axisVar = 'x') {
  if (!Array.isArray(funcs) || funcs.length === 0) return '';

  if (typeof Math.sec === 'undefined') Math.sec = (x) => 1 / Math.cos(x);
  if (typeof Math.csc === 'undefined') Math.csc = (x) => 1 / Math.sin(x);
  if (typeof Math.cot === 'undefined') Math.cot = (x) => 1 / Math.tan(x);

  const width = 600, height = _graphHeight();
  const xMin = -6, xMax = 6;
  const xRange = xMax - xMin;
  const steps = 400;
  const dx = xRange / steps;

  const allPoints = [];
  const globalYs = [];

  for (const fObj of funcs) {
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const x = xMin + i * dx;
      try {
        const y = fObj.eval(x);
        if (!isNaN(y) && isFinite(y)) {
          pts.push({ x, y });
          globalYs.push(y);
        }
      } catch (e) {}
    }
    allPoints.push(pts);
  }

  if (globalYs.length === 0) return '';

  const validYs = globalYs.sort((a, b) => a - b);
  const q1 = validYs[Math.floor(validYs.length * 0.25)];
  const q3 = validYs[Math.floor(validYs.length * 0.75)];
  let iqr = q3 - q1;
  if (iqr === 0) iqr = 2;

  const p5 = validYs[Math.floor(validYs.length * 0.05)];
  const p95 = validYs[Math.floor(validYs.length * 0.95)];

  let calcYMin = Math.max(p5, q1 - 3 * iqr);
  let calcYMax = Math.min(p95, q3 + 3 * iqr);

  if (calcYMax - calcYMin < 0.5) {
    const centro = (calcYMax + calcYMin) / 2;
    calcYMax = centro + 1;
    calcYMin = centro - 1;
  }

  let yRange = calcYMax - calcYMin;
  if (yRange < 0.1) yRange = 10;

  let yMin = calcYMin - yRange * 0.15;
  let yMax = calcYMax + yRange * 0.15;
  if (yMin > 0 && yMin < yRange) yMin = -yRange * 0.15;
  if (yMax < 0 && Math.abs(yMax) < yRange) yMax = yRange * 0.15;
  yRange = yMax - yMin;

  const toScreenX = (x) => ((x - xMin) / xRange) * width;
  const toScreenY = (y) => height - ((y - yMin) / yRange) * height;

  let pathsSvg = '';
  for (let k = 0; k < funcs.length; k++) {
    const pts = allPoints[k];
    const color = funcs[k].color;
    let pathD = '';
    let first = true;

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (i > 0 && Math.abs(p.y - pts[i - 1].y) > yRange * 0.8) first = true;
      const sx = toScreenX(p.x);
      const sy = toScreenY(p.y);
      if (sy < -height || sy > height * 2) { first = true; continue; }
      pathD += first ? `M ${sx} ${sy}` : ` L ${sx} ${sy}`;
      first = false;
    }

    if (pathD !== '') {
      const isActive = (k === 0);
      pathsSvg += `<path data-hybrid-path="${k}" data-active="${isActive}" d="${pathD}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="opacity: ${isActive ? 1 : 0}; transition: opacity 0.3s ease;" />`;
    }
  }

  const xAxisY = toScreenY(0);
  const yAxisX = toScreenX(0);
  let ticksEixos = '';

  const rawStepX = xRange / 8;
  const magX = Math.pow(10, Math.floor(Math.log10(rawStepX)));
  const xStep = (rawStepX / magX > 5) ? 10 * magX : (rawStepX / magX > 2 ? 5 * magX : magX);
  const rawStepY = yRange / 6;
  const magY = Math.pow(10, Math.floor(Math.log10(rawStepY)));
  const yStep = (rawStepY / magY > 5) ? 10 * magY : (rawStepY / magY > 2 ? 5 * magY : magY);

  if (isFinite(xStep) && xStep > 0) {
    const startX = Math.ceil(xMin / xStep) * xStep;
    for (let i = startX; i <= xMax; i += xStep) {
      if (Math.abs(i) < 1e-7) continue;
      const tx = toScreenX(i);
      ticksEixos += `<line x1="${tx}" y1="${xAxisY - 4}" x2="${tx}" y2="${xAxisY + 4}" stroke="#64748b" stroke-width="1.5" /><text x="${tx}" y="${xAxisY + 16}" fill="#94a3b8" font-size="10" text-anchor="middle">${parseFloat(i.toFixed(2))}</text>`;
    }
  }

  if (isFinite(yStep) && yStep > 0) {
    const startY = Math.ceil(yMin / yStep) * yStep;
    for (let j = startY; j <= yMax; j += yStep) {
      if (Math.abs(j) < 1e-7) continue;
      const ty = toScreenY(j);
      ticksEixos += `<line x1="${yAxisX - 4}" y1="${ty}" x2="${yAxisX + 4}" y2="${ty}" stroke="#64748b" stroke-width="1.5" /><text x="${yAxisX - 8}" y="${ty + 4}" fill="#94a3b8" font-size="10" text-anchor="end">${parseFloat(j.toFixed(2))}</text>`;
    }
  }
  ticksEixos += `<text x="${yAxisX - 6}" y="${xAxisY + 12}" fill="#94a3b8" font-size="10" text-anchor="end">0</text>`;

  const legendToggleTitle = _t('chart_legend_toggle', 'Clique para mostrar/ocultar');
  const legendSvg = funcs.map((f, k) => {
    const isActive = (k === 0);
    return `
      <div data-hybrid-legend="${k}" onclick="MathGraph.toggleHybrid(${k}, this)" class="flex items-center gap-1.5 cursor-pointer hover:bg-slate-800 p-1.5 rounded transition-all select-none" style="opacity: ${isActive ? 1 : 0.4};" title="${legendToggleTitle}">
        <span class="w-3 h-3 rounded-full shadow-sm" style="background-color: ${f.color};"></span>
        <span class="text-xs font-semibold text-slate-300 notranslate">\\(${f.label}\\)</span>
      </div>
    `;
  }).join('');

  const hybridTitle = _t('chart_title_hybrid', 'Análise Gráfica: Função, Derivada e Integral');

  return `
    <div class="hybrid-graph-container my-4 p-4 bg-slate-900 rounded-xl border border-slate-700 shadow-inner overflow-hidden h-full">
      <div class="flex flex-col sm:flex-row items-center justify-between mb-4 gap-3">
        <p class="text-xs text-slate-400 font-medium">${hybridTitle}</p>
        <div class="flex flex-wrap items-center gap-4">
          ${legendSvg}
        </div>
      </div>
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"
           style="background-color: #020617; background-image: radial-gradient(circle at 50% 50%, rgba(139, 92, 246, 0.05) 0%, transparent 75%);"
           class="w-full h-auto max-h-72 mx-auto bg-[#020617] rounded border border-slate-800 shadow-sm">
        <line x1="0" y1="${xAxisY}" x2="${width}" y2="${xAxisY}" stroke="#334155" stroke-width="1.5" />
        <line x1="${yAxisX}" y1="0" x2="${yAxisX}" y2="${height}" stroke="#334155" stroke-width="1.5" />
        ${ticksEixos}
        ${pathsSvg}
        <text x="${width - 15}" y="${xAxisY - 10}" fill="#cbd5e1" font-size="12" font-style="italic">${axisVar}</text>
        <text x="${yAxisX + 10}" y="15" fill="#cbd5e1" font-size="12" font-style="italic">y</text>
      </svg>
    </div>
  `;
}
// =========================================================================
// RESPONSIVIDADE, TELA AMPLIADA E MONTAGEM AUTOMÁTICA
// =========================================================================
(function () {
  if (typeof document === 'undefined') return;
  const ROOTS = '.math-graph-root, .complex-plane-root, .hybrid-graph-container';

  const style = document.createElement('style');
  style.textContent = `
    .mg-expand { display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;
      width:34px; height:34px; padding:0; margin-left:4px; border-radius:10px; cursor:pointer;
      color:#c4b5fd; background:rgba(139,92,246,0.14); border:1px solid rgba(139,92,246,0.35);
      transition:background-color .15s, color .15s, transform .15s; }
    .mg-expand:hover { color:#fff; background:rgba(139,92,246,0.32); }
    .mg-expand:active { transform:scale(0.92); }
    .mg-expand:focus-visible { outline:2px solid #a78bfa; outline-offset:2px; }
    .mg-expand svg { width:17px; height:17px; }
    .hybrid-graph-container > .mg-expand { display:flex; margin:0 0 8px auto; }
    @media (prefers-reduced-motion: reduce) { .mg-expand { transition:none; } }
    @media (max-width: 1023px) {
      .math-graph-root, .complex-plane-root, .hybrid-graph-container { padding: 10px !important; }
      .math-graph-root svg.math-graph-svg, .hybrid-graph-container > svg { max-height: none !important; }
      .complex-plane-root > .relative { height: min(95vw, 520px) !important; }
    }
    @media (max-width: 639px) {
      .hybrid-graph-container > svg text { font-size: 18px; }
      .math-graph-root svg.math-graph-svg text { font-size: 12px; }
    }
    @media (hover: none) {
      .complex-plane-root .opacity-0, .math-graph-root .opacity-0 { opacity: 1 !important; }
    }
    .mg-full { position:fixed !important; inset:0; z-index:9000; margin:0 !important; border-radius:0 !important;
      height:100% !important; overflow:auto !important; background:#0f172a !important;
      padding:calc(8px + env(safe-area-inset-top, 0px)) 8px calc(8px + env(safe-area-inset-bottom, 0px)) !important; }
    .mg-full svg.math-graph-svg { width:100% !important; }
    .mg-full.hybrid-graph-container > svg {
      max-height:none !important; width:min(100%, calc((100vh - 170px) * var(--mg-ratio, 2))) !important; }
    .mg-full.complex-plane-root > .relative { height:max(260px, calc(100vh - 170px)) !important; }
  `;
  document.head.appendChild(style);

  let open = null;

  function setButton(btn, isOpen) {
    const path = isOpen
      ? 'M6 6l12 12M18 6L6 18'
      : 'M9 4H4v5M15 4h5v5M20 15v5h-5M4 15v5h5';
    const label = isOpen ? _t('chart_btn_close', 'Fechar') : _t('chart_btn_expand', 'Ampliar gráfico');
    btn.innerHTML = `<svg fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"></path></svg>`;
    btn.title = label;
    btn.setAttribute('aria-label', label);
  }

  function refit(root) {
    requestAnimationFrame(() => MathGraph.instances.get(root)?.fit());
    const engine = MathGraph.complexInstances.get(root);
    if (engine) requestAnimationFrame(() => { engine.resize(); engine.resetCamera(); });
  }

  function close() {
    if (!open) return;
    const { root, mark, btn, overflow } = open;
    open = null;
    root.classList.remove('mg-full');
    if (mark.parentNode) mark.replaceWith(root);
    else root.remove();
    document.body.style.overflow = overflow;
    setButton(btn, false);
    ComplexTooltipManager.hide();
    refit(root);
  }

  function expand(root, btn) {
    const svg = root.querySelector('svg.math-graph-svg') || root.querySelector(':scope > svg');
    if (svg) {
      const [, , w, h] = svg.getAttribute('viewBox').split(/\s+/).map(Number);
      root.style.setProperty('--mg-ratio', w / h);
    }
    const mark = document.createComment('mg');
    root.replaceWith(mark);
    open = { root, mark, btn, overflow: document.body.style.overflow };
    document.body.appendChild(root);
    document.body.style.overflow = 'hidden';
    root.classList.add('mg-full');
    setButton(btn, true);
    refit(root);
  }

  function addButton(root) {
    if (root.querySelector('.mg-expand')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mg-expand';
    setButton(btn, false);
    btn.addEventListener('click', () => (open && open.root === root ? close() : expand(root, btn)));
    const download = root.querySelector('.math-graph-download');
    if (download) download.after(btn);
    else root.prepend(btn);
  }

  let pending = false;
  function scan() {
    pending = false;
    // Se a página recriou os resultados, descarta o gráfico ampliado antigo
    if (open && !open.mark.isConnected) close();
    MathGraph.mountAll(document);
    document.querySelectorAll(ROOTS).forEach(addButton);
  }
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(scan);
  }

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  schedule();
})();
