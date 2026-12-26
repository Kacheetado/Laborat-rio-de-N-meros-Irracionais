// MOTOR 3: TRIGONOMETRIA
    function setTrig(fn, angle) {
      document.getElementById('trig-func').value = fn;
      document.getElementById('trig-angle').value = angle;
      analisarTrig();
    }
    function getExactTrig(func, originalAngle) {
      let ang = ((originalAngle % 360) + 360) % 360;

      // trata as assíntotas
      if ((func === 'tan' || func === 'sec') && (ang === 90 || ang === 270)) return { isUndefined: true };
      if ((func === 'cot' || func === 'csc') && (ang === 0 || ang === 180)) return { isUndefined: true };

      // redução ao primeiro quadrante e definição do sinal
      let q = 1;
      let ref = ang;
      if (ang > 90 && ang <= 180) { ref = 180 - ang; q = 2; }
      else if (ang > 180 && ang <= 270) { ref = ang - 180; q = 3; }
      else if (ang > 270 && ang < 360) { ref = 360 - ang; q = 4; }

      let sign = 1;
      if (func === 'sin' || func === 'csc') { if (q === 3 || q === 4) sign = -1; }
      else if (func === 'cos' || func === 'sec') { if (q === 2 || q === 3) sign = -1; }
      else if (func === 'tan' || func === 'cot') { if (q === 2 || q === 4) sign = -1; }

      const applySign = (tex) => {
        if (tex === "0") return "0";
        if (sign === 1) return tex;
        if (tex.startsWith("-")) return tex.substring(1);
        return "-" + tex;
      };

      // banco de dados
      const db = {
        0: { sin: "0", cos: "1", tan: "0", sec: "1" },
        15: {
          sin: "\\frac{\\sqrt{6} - \\sqrt{2}}{4}", cos: "\\frac{\\sqrt{6} + \\sqrt{2}}{4}", tan: "2 - \\sqrt{3}",
          sec: "\\sqrt{6} - \\sqrt{2}", csc: "\\sqrt{6} + \\sqrt{2}", cot: "2 + \\sqrt{3}"
        },
        18: {
          sin: "\\frac{\\sqrt{5} - 1}{4}", cos: "\\frac{\\sqrt{10 + 2\\sqrt{5}}}{4}", tan: "\\frac{\\sqrt{25 - 10\\sqrt{5}}}{5}",
          sec: "\\frac{\\sqrt{50 - 10\\sqrt{5}}}{5}", csc: "\\sqrt{5} + 1", cot: "\\sqrt{5 + 2\\sqrt{5}}"
        },
        30: {
          sin: "\\frac{1}{2}", cos: "\\frac{\\sqrt{3}}{2}", tan: "\\frac{\\sqrt{3}}{3}",
          sec: "\\frac{2\\sqrt{3}}{3}", csc: "2", cot: "\\sqrt{3}"
        },
        36: {
          sin: "\\frac{\\sqrt{10 - 2\\sqrt{5}}}{4}", cos: "\\frac{\\sqrt{5} + 1}{4}", tan: "\\sqrt{5 - 2\\sqrt{5}}",
          sec: "\\sqrt{5} - 1", csc: "\\frac{\\sqrt{50 + 10\\sqrt{5}}}{5}", cot: "\\frac{\\sqrt{25 + 10\\sqrt{5}}}{5}"
        },
        45: {
          sin: "\\frac{\\sqrt{2}}{2}", cos: "\\frac{\\sqrt{2}}{2}", tan: "1",
          sec: "\\sqrt{2}", csc: "\\sqrt{2}", cot: "1"
        },
        60: {
          sin: "\\frac{\\sqrt{3}}{2}", cos: "\\frac{1}{2}", tan: "\\sqrt{3}",
          sec: "2", csc: "\\frac{2\\sqrt{3}}{3}", cot: "\\frac{\\sqrt{3}}{3}"
        },
        75: {
          sin: "\\frac{\\sqrt{6} + \\sqrt{2}}{4}", cos: "\\frac{\\sqrt{6} - \\sqrt{2}}{4}", tan: "2 + \\sqrt{3}",
          sec: "\\sqrt{6} + \\sqrt{2}", csc: "\\sqrt{6} - \\sqrt{2}", cot: "2 - \\sqrt{3}"
        },
        90: { sin: "1", cos: "0", csc: "1", cot: "0" }
      };

      if (db[ref] && db[ref][func]) {
        return { hasExact: true, tex: applySign(db[ref][func]) };
      }
      return { hasExact: false };
    }

        function getAlternativasHTML(func, originalAngle) {
      // Reduz o ângulo para a primeira volta positiva (0 a 360)
      const angle = ((originalAngle % 360) + 360) % 360;

      // define a cofunção
      const cofunc = {
        'sin': 'cos', 'cos': 'sin',
        'tan': 'cot', 'cot': 'tan',
        'sec': 'csc', 'csc': 'sec'
      }[func];
      
      const formatVal = (v) => {
        // Garante que o valor final gerado também fique entre 0 e 360
        let val = ((v % 360) + 360) % 360;
        return val + '^\\circ';
      };
      
      const alts = [];

      // Identidade da Cofunção
      alts.push(`\\${cofunc}(${formatVal(90 - angle)})`);

      //Identidades de Paridade e Deslocamento de Período
      if (func === 'sin' || func === 'csc') {
        alts.push(`\\${func}(${formatVal(180 - angle)})`);
        alts.push(`-\\${func}(${formatVal(-angle)})`);
      } else if (func === 'cos' || func === 'sec') {
        alts.push(`\\${func}(${formatVal(-angle)})`);
        alts.push(`-\\${func}(${formatVal(180 - angle)})`);
      } else if (func === 'tan' || func === 'cot') {
        alts.push(`-\\${func}(${formatVal(-angle)})`);
        alts.push(`\\${func}(${formatVal(angle > 0 ? angle - 180 : angle + 180)})`);
      }

      // remove eventuais duplicatas caso o ângulo seja 0
      const uniqueAlts = [...new Set(alts)];

      let listHtml = uniqueAlts.map(a => `
        <div class="py-3 border-b border-slate-200 dark:border-slate-700/60 last:border-0">
          <div class="math-step notranslate text-sm">\\(\\\\%s(${originalAngle}^\\circ) = ${a}\\)</div>
        </div>
      `.replace('%s', func)).join('');

      return `
        <div class="mt-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden shadow-sm">
          <div class="px-4 py-3 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
            <span class="text-sm font-semibold text-slate-800 dark:text-slate-100">${t('trig_alt_title')}</span>
          </div>
          <div class="px-4">
            ${listHtml}
          </div>
        </div>
      `;
    }

    function analisarTrig() {
      const func = document.getElementById('trig-func').value;
      let angle = parseFloat(document.getElementById('trig-angle').value);
      const outDiv = document.getElementById('trig-output');
      outDiv.classList.remove('hidden');

      if (isNaN(angle)) return;

      const normAngle = ((angle % 360) + 360) % 360;
      const rad = (normAngle * Math.PI) / 180;
      
      let valCalc = 0;
      if (func === 'sin') valCalc = Math.sin(rad);
      else if (func === 'cos') valCalc = Math.cos(rad);
      else if (func === 'tan') valCalc = Math.tan(rad);
      else if (func === 'sec') valCalc = 1 / Math.cos(rad);
      else if (func === 'csc') valCalc = 1 / Math.sin(rad);
      else if (func === 'cot') valCalc = 1 / Math.tan(rad);

      let funcName = '\\' + func;
      
      const formatRad = (deg) => {
        if (deg === 0) return "0";
        let sign = deg < 0 ? "-" : "";
        let g = (a, b) => b ? g(b, a % b) : a;
        let divisor = g(Math.abs(deg), 180);
        let n = Math.abs(deg) / divisor;
        let d = 180 / divisor;
        // AQUI ESTAVA O ERRO! Corrigido para ${n}\\pi
        let nStr = n === 1 ? "\\pi" : `${n}\\pi`;
        if (d === 1) return `${sign}${nStr}`;
        return `${sign}\\frac{${nStr}}{${d}}`;
      };
      
      const radTex = formatRad(angle);
      const exactData = getExactTrig(func, normAngle); 

      let refQ1 = normAngle;
      if (normAngle > 90 && normAngle <= 180) refQ1 = 180 - normAngle;
      else if (normAngle > 180 && normAngle <= 270) refQ1 = normAngle - 180;
      else if (normAngle > 270) refQ1 = 360 - normAngle;

      const isCosSecTriplo = (func === 'cos' || func === 'sec') && (refQ1 === 20 || refQ1 === 40 || refQ1 === 80);
      const isSinCscTriplo = (func === 'sin' || func === 'csc') && (refQ1 === 10 || refQ1 === 50 || refQ1 === 70);

      const formatDecimal = (value, digits = 8) => new Intl.NumberFormat(idiomaAtual, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);

      let html = '';

      if (isCosSecTriplo || isSinCscTriplo) {
        let formula = isCosSecTriplo ? "\\cos(3\\theta) = 4\\cos^3(\\theta) - 3\\cos(\\theta)" : "\\sin(3\\theta) = 3\\sin(\\theta) - 4\\sin^3(\\theta)";
        let sinal = "- 1";
        let resTriplo = "\\frac{1}{2}";
        
        if (isCosSecTriplo) {
            if (refQ1 === 40 || refQ1 === 80) { resTriplo = "-\\frac{1}{2}"; sinal = "+ 1"; }
        } else {
            if (refQ1 === 70) { resTriplo = "-\\frac{1}{2}"; sinal = "- 1"; }
            else { resTriplo = "\\frac{1}{2}"; sinal = "+ 1"; }
        }
        let subFormula = isCosSecTriplo ? `4x^3 - 3x = ${resTriplo}` : `${resTriplo} = 3x - 4x^3`;

        html = `
          <div class="border-b border-slate-200 dark:border-slate-700 pb-3 mb-4 flex items-center justify-between">
            <h3 class="font-bold text-slate-800 dark:text-slate-100 text-lg">${t('trig_res_irrat')}</h3>
            <span class="bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 font-semibold px-3 py-1 rounded text-xs">\\(${funcName}(${angle}^\\circ) \\notin \\mathbb{Q}\\)</span>
          </div>
          <div class="space-y-4 text-sm text-slate-700 dark:text-slate-300">
            
            <!-- CAIXAS DE VALORES (Agora aparecem junto com a demonstração) -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-2">
              <div class="p-4 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded shadow-sm">
                <span class="font-bold text-slate-700 dark:text-slate-300">${t('trig_dec_val')}</span>
                <div class="math-step notranslate mt-2 text-lg">\\(${funcName}(${angle}^\\circ) \\approx ${formatDecimal(valCalc, 8)}\\)</div>
              </div>
              <div class="p-4 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded shadow-sm">
                <span class="font-bold text-slate-700 dark:text-slate-300">${t('trig_rad_val')}</span>
                <div class="math-step notranslate mt-2 text-lg">\\(${radTex} \\text{ rad}\\)</div>
              </div>
            </div>

            <!-- DEMONSTRAÇÃO ISOLADA EM UM CARD -->
            <div class="p-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded shadow-sm space-y-3">
                <p><strong>${t('trig_triple_arc')}</strong></p>
                <div class="math-step notranslate">\\(${formula}\\)</div>
                <p>${t('trig_chebyshev_sub', { angle })}</p>
                <div class="math-step notranslate">\\(${subFormula} \\iff 8x^3 - 6x ${sinal} = 0\\)</div>
                <p><strong>${t('trig_trr_filter')}</strong></p>
                <p>${t('trig_trr_cand_lbl')}</p>
                <div class="math-step notranslate">\\(\\mathcal{C} \\in \\left\\{ \\pm 1, \\pm \\frac{1}{2}, \\pm \\frac{1}{4}, \\pm \\frac{1}{8} \\right\\}\\)</div>
                <p>${t('trig_trr_none')}</p>
                <div class="p-3 bg-blue-50 dark:bg-blue-900/20 border-l-4 border-blue-600 rounded text-blue-950 dark:text-blue-200 text-xs">
                  ${t('trig_chebyshev_concl', { angle })}
                </div>
            </div>
          </div>
        `;

      } else if (exactData.isUndefined) {
        html = `
          <div class="border-b border-slate-200 dark:border-slate-700 pb-3 mb-4 flex items-center justify-between">
            <h3 class="font-bold text-slate-800 dark:text-slate-100 text-lg">${t('trig_undef_title')}</h3>
            <span class="bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300 font-semibold px-3 py-1 rounded text-xs">${t('trig_undef_badge')}</span>
          </div>
          <div class="space-y-4 text-sm text-slate-700 dark:text-slate-300">
            <div class="p-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded shadow-sm space-y-3">
              <p>${t('trig_undef_desc', { funcName, angle })}</p>
              <div class="math-step notranslate">\\( \\theta = ${angle}^\\circ = ${radTex} \\text{ rad} \\)</div>
              <div class="math-step notranslate">\\( \\lim_{\\theta \\to ${angle}^\\circ} ${funcName}(\\theta) = \\pm \\infty \\)</div>
            </div>
          </div>
        `;
      } else if (exactData.hasExact) {
        const isRational = !exactData.tex.includes('\\sqrt');
        const badgeText = isRational ? `\\(${funcName}(${angle}^\\circ) \\in \\mathbb{Q}\\)` : `\\(${funcName}(${angle}^\\circ) \\notin \\mathbb{Q}\\)`;
        const badgeClass = isRational 
          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
          : "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300";

        html = `
          <div class="border-b border-slate-200 dark:border-slate-700 pb-3 mb-4 flex items-center justify-between">
            <h3 class="font-bold text-slate-800 dark:text-slate-100 text-lg">${t('trig_exact_title')}</h3>
            <span class="${badgeClass} font-semibold px-3 py-1 rounded text-xs">${badgeText}</span>
          </div>
          <div class="space-y-4 text-sm text-slate-700 dark:text-slate-300">
            
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-2">
              <div class="p-4 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded shadow-sm">
                <span class="font-bold text-slate-700 dark:text-slate-300">${t('trig_dec_val')}</span>
                <div class="math-step notranslate mt-2 text-lg">\\(\\approx ${formatDecimal(valCalc, 8)}\\)</div>
              </div>
              <div class="p-4 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded shadow-sm">
                <span class="font-bold text-slate-700 dark:text-slate-300">${t('trig_rad_val')}</span>
                <div class="math-step notranslate mt-2 text-lg">\\(${radTex} \\text{ rad}\\)</div>
              </div>
            </div>
            
            <div class="p-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded shadow-sm flex flex-col items-center justify-center min-h-[100px]">
              <span class="font-bold text-slate-500 dark:text-slate-400 mb-2 uppercase tracking-wide text-[10px]">${t('trig_exact_form')}</span>
              <div class="math-step notranslate text-2xl">\\(${funcName}(${angle}^\\circ) = ${exactData.tex}\\)</div>
            </div>
            
          </div>
        `;
      } else {
        html = `
          <div class="border-b border-slate-200 dark:border-slate-700 pb-3 mb-4 flex items-center justify-between">
            <h3 class="font-bold text-slate-800 dark:text-slate-100 text-lg">${t('trig_num_title')}</h3>
            <span class="bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 font-semibold px-3 py-1 rounded text-xs">\\(${funcName}(${angle}^\\circ) \\notin \\mathbb{Q}\\)</span>
          </div>
          <div class="space-y-4 text-sm text-slate-700 dark:text-slate-300">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="p-4 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded shadow-sm">
                <span class="font-bold text-slate-700 dark:text-slate-300">${t('trig_dec_val')}</span>
                <div class="math-step notranslate mt-2 text-lg">\\(${funcName}(${angle}^\\circ) \\approx ${formatDecimal(valCalc, 8)}\\)</div>
              </div>
              <div class="p-4 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded shadow-sm">
                <span class="font-bold text-slate-700 dark:text-slate-300">${t('trig_rad_val')}</span>
                <div class="math-step notranslate mt-2 text-lg">\\(${radTex} \\text{ rad}\\)</div>
              </div>
            </div>
          </div>
        `;
      }

      if (!exactData.isUndefined) {
        html += getAlternativasHTML(func, angle);
      }

      html += gerarSvgCirculoTrigonometrico(func, angle);

      // NOVO CARD DO TEOREMA DE NIVEN COM DESIGN UNIFICADO
      if (!exactData.hasExact && !exactData.isUndefined && !isCosSecTriplo && !isSinCscTriplo) {
        html += `
          <div class="mt-4 p-4 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded shadow-sm space-y-2">
            <h4 class="font-bold text-slate-800 dark:text-slate-200 mb-1">${t('trig_niven_title')}</h4>
            <p class="text-sm text-slate-600 dark:text-slate-400">
              ${t('trig_niven_concl', { angle, val: formatDecimal(valCalc, 4) })}
            </p>
          </div>
        `;
      }

      outDiv.innerHTML = html;
      montarCirculoTrig(outDiv);
      if (window.renderMathInElement) renderMathInElement(outDiv);
    }

    //circulo trigonométrico (interativo)
    const TRIG_CORES = { sin: '#ef4444', cos: '#3b82f6', tan: '#8b5cf6', cot: '#f97316', sec: '#ec4899', csc: '#14b8a6' };

    function trigTxt(chave, padrao) {
      const v = typeof t === 'function' ? t(chave) : chave;
      return v && v !== chave ? v : padrao;
    }
    function trigNome(f) { return f === 'sin' ? trigTxt('math_sin', 'sen') : f; }
    function trigValor(f, graus) {
      const r = graus * Math.PI / 180, s = Math.sin(r), c = Math.cos(r);
      const [n, d] = { sin: [s, 1], cos: [c, 1], tan: [s, c], cot: [c, s], sec: [1, c], csc: [1, s] }[f];
      return Math.abs(d) < 1e-10 ? null : n / d;
    }

    function gerarSvgCirculoTrigonometrico(func, angleDeg) {
      const botao = (classe, titulo, d) => `<button type="button" class="${classe}" title="${titulo}" aria-label="${titulo}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"></path></svg></button>`;
      return `
        <div class="trig-circle mt-6" data-func="${func}" data-angle="${angleDeg}">
          <div class="tc-head">
            <p>${t('trig_geom_title')}: <b class="tc-titulo"></b></p>
            <div class="tc-acoes">
              ${botao('tc-baixar', t('chart_btn_download'), 'M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4')}
              ${botao('tc-ampliar', trigTxt('chart_btn_expand', 'Ampliar gráfico'), 'M9 4H4v5M15 4h5v5M20 15v5h-5M4 15v5h5')}
            </div>
          </div>
          <svg class="tc-svg" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="360"></svg>
          <div class="tc-zoom">
            <button type="button" data-z="0.8" aria-label="Zoom −">−</button>
            <button type="button" data-z="1.25" aria-label="Zoom +">+</button>
            <button type="button" data-z="0" aria-label="Reset zoom">1:1</button>
          </div>
          <div class="tc-valores">${Object.keys(TRIG_CORES).map(f =>
            `<button type="button" data-f="${f}" style="--c:${TRIG_CORES[f]}"><span>${trigNome(f)}</span><b></b></button>`).join('')}</div>
          <p class="tc-dica">${trigTxt('trig_drag_hint', 'Arraste o ponto para girar o ângulo e toque em uma função para vê-la no círculo')}</p>
          <button type="button" class="tc-usar" hidden></button>
        </div>`;
    }

    function desenharCirculoTrig(el) {
      const func = el.dataset.func, ang = parseFloat(el.dataset.angle);
      const svg = el.querySelector('.tc-svg');
      // viewBox igual ao tamanho na tela: o formato acompanha o espaço disponível
      const W = svg.clientWidth, H = svg.clientHeight;
      if (W < 50 || H < 50) return;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.32 * (parseFloat(el.dataset.zoom) || 1), r = ang * Math.PI / 180;
      const px = cx + R * Math.cos(r), py = cy - R * Math.sin(r);
      const cor = TRIG_CORES[func], v = trigValor(func, ang);
      const linha = (x1, y1, x2, y2, s, w = 1.5, dash = '') =>
        `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${s}" stroke-width="${w}" stroke-dasharray="${dash}" stroke-linecap="round"/>`;
      const texto = (x, y, s, fill = '#94a3b8', size = 12) =>
        `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-family="monospace" text-anchor="middle">${s}</text>`;

      let h = `<rect width="${W}" height="${H}" fill="#020617"/>`;
      const passo = R / 2;
      for (let x = cx % passo; x < W; x += passo) h += linha(x, 0, x, H, '#1e293b', 1);
      for (let y = cy % passo; y < H; y += passo) h += linha(0, y, W, y, '#1e293b', 1);
      h += linha(0, cy, W, cy, '#64748b') + linha(cx, 0, cx, H, '#64748b');
      h += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="rgba(139,92,246,0.06)" stroke="#8b5cf6" stroke-width="2" stroke-dasharray="6,5"/>`;
      [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330].forEach(a => {
        h += `<circle cx="${cx + R * Math.cos(a * Math.PI / 180)}" cy="${cy - R * Math.sin(a * Math.PI / 180)}" r="2.5" fill="#64748b"/>`;
      });
      h += texto(cx + R + 10, cy + 16, '1') + texto(cx - R - 12, cy + 16, '-1') + texto(cx + 10, cy - R - 7, '1') + texto(cx + 12, cy + R + 16, '-1');

      // arco do ângulo (mantém o sentido de ângulos negativos)
      const volta = ang % 360, vr = volta * Math.PI / 180;
      if (volta !== 0) {
        h += `<path d="M ${cx + 30} ${cy} A 30 30 0 ${Math.abs(volta) > 180 ? 1 : 0} ${volta < 0 ? 1 : 0} ${cx + 30 * Math.cos(vr)} ${cy - 30 * Math.sin(vr)}" fill="none" stroke="#f59e0b" stroke-width="2.5"/>`;
        h += texto(cx + 50 * Math.cos(vr / 2), cy - 50 * Math.sin(vr / 2) + 4, `${ang}°`, '#f59e0b');
      }
      h += linha(cx, cy, px, py, '#22c55e', 2.5);

      if (func === 'sin') h += linha(cx, py, px, py, '#64748b', 1, '3,3') + linha(px, cy, px, py, cor, 4);
      else if (func === 'cos') h += linha(px, cy, px, py, '#64748b', 1, '3,3') + linha(cx, cy, px, cy, cor, 4);
      else if (v !== null) {
        let x = cx, y = cy;
        if (func === 'tan') { x = cx + R; y = cy - R * v; h += linha(x, 0, x, H, '#475569', 1.5, '4,4') + linha(cx, cy, x, y, '#94a3b8', 1.5, '4,4') + linha(x, cy, x, y, cor, 4); }
        if (func === 'cot') { x = cx + R * v; y = cy - R; h += linha(0, y, W, y, '#475569', 1.5, '4,4') + linha(cx, cy, x, y, '#94a3b8', 1.5, '4,4') + linha(cx, y, x, y, cor, 4); }
        if (func === 'sec') { x = cx + R * v; h += linha(px, py, x, cy, '#94a3b8', 1.5, '4,4') + linha(cx, cy, x, cy, cor, 4); }
        if (func === 'csc') { y = cy - R * v; h += linha(px, py, cx, y, '#94a3b8', 1.5, '4,4') + linha(cx, cy, cx, y, cor, 4); }
        h += `<circle cx="${x}" cy="${y}" r="5" fill="${cor}"/>`;
      }
      h += `<circle cx="${px}" cy="${py}" r="14" fill="rgba(34,197,94,0.25)"/><circle cx="${px}" cy="${py}" r="6" fill="#22c55e" stroke="#fff" stroke-width="1.5"/>`;
      h += texto(W - 10, cy - 8, 'x') + texto(cx - 12, 14, 'y');

      svg.innerHTML = h;
      svg.setAttribute('aria-valuenow', ang);
      el.querySelector('.tc-titulo').textContent = `${trigNome(func)}(${ang}°)`;
      const fmt = n => n === null ? '—' : new Intl.NumberFormat(idiomaAtual, { maximumFractionDigits: 4 }).format(Math.abs(n) < 1e-10 ? 0 : n);
      el.querySelectorAll('.tc-valores button').forEach(b => {
        b.querySelector('b').textContent = fmt(trigValor(b.dataset.f, ang));
        b.setAttribute('aria-pressed', b.dataset.f === func);
      });
    }

    function montarCirculoTrig(raiz) {
      const el = raiz.querySelector('.trig-circle');
      if (!el) return;
      const svg = el.querySelector('.tc-svg'), usar = el.querySelector('.tc-usar'), ampliar = el.querySelector('.tc-ampliar');

      const girar = graus => {
        el.dataset.angle = ((Math.round(graus) % 360) + 360) % 360;
        desenharCirculoTrig(el);
        usar.hidden = false;
        usar.textContent = `${trigTxt('trig_use_angle', 'Analisar este ângulo')}: ${el.dataset.angle}°`;
      };
      const apontar = e => {
        const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
        let a = Math.atan2(svg.clientHeight / 2 - p.y, p.x - svg.clientWidth / 2) * 180 / Math.PI;
        const notavel = Math.round(a / 15) * 15; // encaixa nos múltiplos de 15°
        girar(Math.abs(a - notavel) < 3 ? notavel : a);
      };
      // fator 0 volta ao enquadramento inicial; a origem fica sempre no centro
      const zoom = fator => {
        const atual = parseFloat(el.dataset.zoom) || 1;
        el.dataset.zoom = fator ? Math.min(6, Math.max(0.25, atual * fator)) : 1;
        desenharCirculoTrig(el);
      };
      el.querySelectorAll('.tc-zoom button').forEach(bt => bt.addEventListener('click', () => zoom(Number(bt.dataset.z))));
      svg.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12); }, { passive: false });

      // um dedo gira o ângulo, dois dedos fazem zoom
      const dedos = new Map();
      let distancia = 0, pinca = false, antes = null;
      const medir = () => { const [p, q] = [...dedos.values()]; return Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY); };
      svg.addEventListener('pointerdown', e => {
        svg.setPointerCapture(e.pointerId);
        dedos.set(e.pointerId, e);
        if (dedos.size === 1) {
          pinca = false;
          antes = { angulo: el.dataset.angle, oculto: usar.hidden, texto: usar.textContent };
          apontar(e);
        } else if (dedos.size === 2) {
          // o primeiro dedo da pinça não deve mudar o ângulo
          pinca = true;
          el.dataset.angle = antes.angulo;
          usar.hidden = antes.oculto;
          usar.textContent = antes.texto;
          distancia = medir();
          desenharCirculoTrig(el);
        }
      });
      svg.addEventListener('pointermove', e => {
        if (!dedos.has(e.pointerId)) return;
        dedos.set(e.pointerId, e);
        if (dedos.size === 2) {
          const nova = medir();
          if (distancia > 0) zoom(nova / distancia);
          distancia = nova;
        } else if (!pinca) apontar(e);
      });
      ['pointerup', 'pointercancel'].forEach(tipo => svg.addEventListener(tipo, e => dedos.delete(e.pointerId)));
      svg.addEventListener('keydown', e => {
        const passo = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
        if (passo) { e.preventDefault(); girar(parseFloat(el.dataset.angle) + passo); }
      });
      el.querySelectorAll('.tc-valores button').forEach(b => b.addEventListener('click', () => {
        el.dataset.func = b.dataset.f;
        desenharCirculoTrig(el);
      }));
      usar.addEventListener('click', () => {
        fechar();
        setTrig(el.dataset.func, el.dataset.angle);
      });

      const fechar = () => {
        el.classList.remove('tc-cheia');
        document.body.style.overflow = '';
      };
      ampliar.addEventListener('click', () => {
        const cheia = el.classList.toggle('tc-cheia');
        document.body.style.overflow = cheia ? 'hidden' : '';
        ampliar.title = cheia ? trigTxt('chart_btn_close', 'Fechar') : trigTxt('chart_btn_expand', 'Ampliar gráfico');
        ampliar.setAttribute('aria-label', ampliar.title);
        ampliar.querySelector('path').setAttribute('d', cheia ? 'M6 6l12 12M18 6L6 18' : 'M9 4H4v5M15 4h5v5M20 15v5h-5M4 15v5h5');
      });
      el.addEventListener('keydown', e => { if (e.key === 'Escape') fechar(); });

      el.querySelector('.tc-baixar').addEventListener('click', () => {
        const copia = svg.cloneNode(true);
        copia.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        const largura = 2400, altura = Math.round(largura * svg.clientHeight / svg.clientWidth);
        copia.setAttribute('width', largura);
        copia.setAttribute('height', altura);
        const img = new Image();
        img.onload = () => {
          const tela = document.createElement('canvas');
          tela.width = largura;
          tela.height = altura;
          tela.getContext('2d').drawImage(img, 0, 0);
          const a = document.createElement('a');
          a.download = 'circulo_trigonometrico.png';
          a.href = tela.toDataURL('image/png');
          a.click();
        };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copia));
      });
      // redesenha quando o tamanho muda (inclusive ao ampliar ou girar o aparelho)
      new ResizeObserver(() => desenharCirculoTrig(el)).observe(svg);
      desenharCirculoTrig(el);
    }

    if (typeof document !== 'undefined') {
      const estilo = document.createElement('style');
      estilo.textContent = `
        .trig-circle { background:#0f172a; border:1px solid #334155; border-radius:12px; padding:12px; color:#f1f5f9; }
        .tc-head, .tc-acoes { display:flex; align-items:center; justify-content:space-between; gap:6px; }
        .tc-head p { font-size:14px; font-weight:600; } .tc-titulo { color:#22d3ee; font-family:monospace; }
        .tc-acoes button { width:34px; height:34px; display:flex; align-items:center; justify-content:center; flex-shrink:0;
          border-radius:10px; color:#c4b5fd; background:rgba(139,92,246,.14); border:1px solid rgba(139,92,246,.35); }
        .tc-acoes svg { width:17px; height:17px; }
        .tc-svg { display:block; width:100%; height:340px; margin:10px 0; border:1px solid #1e293b;
          border-radius:10px; touch-action:none; cursor:grab; user-select:none; }
        .tc-zoom { display:flex; justify-content:flex-end; gap:6px; margin-bottom:8px; }
        .tc-zoom button { min-width:36px; height:34px; padding:0 8px; border-radius:10px; font-family:monospace;
          color:#c4b5fd; background:rgba(139,92,246,.14); border:1px solid rgba(139,92,246,.35); }
        .tc-valores { display:grid; grid-template-columns:repeat(6,1fr); gap:6px; }
        @media (max-width:639px) { .tc-valores { grid-template-columns:repeat(3,1fr); } }
        @media (max-width:1023px) { .tc-svg { height:min(130vw, 62vh); min-height:260px; } }
        .tc-valores button { padding:6px; border-radius:8px; border:1px solid #334155; background:#020617; color:#f1f5f9; font-family:monospace; }
        .tc-valores span { display:block; font-size:11px; color:var(--c); } .tc-valores b { font-size:13px; }
        .tc-valores button[aria-pressed="true"] { border-color:var(--c); box-shadow:0 0 0 1px var(--c) inset; }
        .tc-dica { margin-top:8px; font-size:11px; text-align:center; color:#94a3b8; }
        .tc-usar { display:block; margin:8px auto 0; padding:8px 14px; border-radius:8px; background:#7c3aed; color:#fff; font-size:13px; }
        .tc-usar[hidden] { display:none; }
        .tc-cheia { position:fixed; inset:0; z-index:9000; margin:0 !important; border-radius:0; overflow:auto;
          padding:calc(8px + env(safe-area-inset-top,0px)) 8px calc(8px + env(safe-area-inset-bottom,0px)); }
        .tc-cheia .tc-svg { height:max(200px, calc(100vh - 292px)); }
      `;
      document.head.appendChild(estilo);
    }
