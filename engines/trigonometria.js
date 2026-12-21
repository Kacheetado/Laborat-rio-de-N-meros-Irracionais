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

      if (!exactData.isUndefined || (func !== 'tan' && func !== 'cot' && func !== 'sec' && func !== 'csc')) {
        html += gerarSvgCirculoTrigonometrico(func, angle);
      }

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
      if (window.renderMathInElement) renderMathInElement(outDiv);
    }

    //circulo trigonométrico
    function gerarSvgCirculoTrigonometrico(func, angleDeg) {
      const width = 700, height = 300;
      const cx = width / 2, cy = height / 2;
      const R = 100;
      
      const normAngle = ((angleDeg % 360) + 360) % 360;
      const rad = (normAngle * Math.PI) / 180;
      
      const px = cx + R * Math.cos(rad);
      const py = cy - R * Math.sin(rad);

      let svgContent = `
        <!-- Eixos Cartesianos e Círculo -->
        <line x1="0" y1="${cy}" x2="${width}" y2="${cy}" stroke="#64748b" stroke-width="1.5" />
        <line x1="${cx}" y1="0" x2="${cx}" y2="${height}" stroke="#64748b" stroke-width="1.5" />
        <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="5,5" opacity="0.9" />
        <text x="${width - 15}" y="${cy - 10}" fill="#94a3b8" font-size="12" font-style="italic">x</text>
        <text x="${cx + 10}" y="15" fill="#94a3b8" font-size="12" font-style="italic">y</text>
      `;

      // Arco indicador de ângulo
      if (angleDeg % 360 !== 0) {
        const drawAngle = angleDeg % 360; 
        const radDraw = (drawAngle * Math.PI) / 180;
        const arcPx = cx + 25 * Math.cos(radDraw);
        const arcPy = cy - 25 * Math.sin(radDraw);
        const arcLarge = Math.abs(drawAngle) > 180 ? 1 : 0;
        const sweepFlag = drawAngle < 0 ? 1 : 0; 
        
        svgContent += `
          <path d="M ${cx + 25} ${cy} A 25 25 0 ${arcLarge} ${sweepFlag} ${arcPx} ${arcPy}" fill="none" stroke="#f59e0b" stroke-width="2" />
          <text x="${cx + 38 * Math.cos(radDraw/2)}" y="${cy - 38 * Math.sin(radDraw/2) + 4}" fill="#f59e0b" font-size="10" text-anchor="middle">${angleDeg}°</text>
        `;
      }

      // Raiop rincipal
      svgContent += `<line x1="${cx}" y1="${cy}" x2="${px}" y2="${py}" stroke="#22c55e" stroke-width="2.5" />`;

      // Geometria das funções
      if (func === 'sin') {
        svgContent += `<line x1="${px}" y1="${cy}" x2="${px}" y2="${py}" stroke="#ef4444" stroke-width="3" />`; 
        svgContent += `<line x1="${cx}" y1="${cy}" x2="${px}" y2="${cy}" stroke="#3b82f6" stroke-width="1" stroke-dasharray="2,2" />`; 
      } else if (func === 'cos') {
        svgContent += `<line x1="${cx}" y1="${cy}" x2="${px}" y2="${cy}" stroke="#3b82f6" stroke-width="3" />`; 
        svgContent += `<line x1="${px}" y1="${cy}" x2="${px}" y2="${py}" stroke="#ef4444" stroke-width="1" stroke-dasharray="2,2" />`; 
      } else if (func === 'tan' && normAngle !== 90 && normAngle !== 270) {
        const tanY = cy - R * Math.tan(rad);
        svgContent += `<line x1="${cx + R}" y1="0" x2="${cx + R}" y2="${height}" stroke="#334155" stroke-width="1.5" stroke-dasharray="4,4" />`; 
        // Projeção tracejada conectando a origem à reta tangente exterior
        svgContent += `<line x1="${cx}" y1="${cy}" x2="${cx + R}" y2="${tanY}" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4,4" />`; 
        svgContent += `<line x1="${cx + R}" y1="${cy}" x2="${cx + R}" y2="${tanY}" stroke="#8b5cf6" stroke-width="3" />`; 
        svgContent += `<circle cx="${cx + R}" cy="${tanY}" r="4" fill="#8b5cf6" />`;
      } else if (func === 'cot' && normAngle !== 0 && normAngle !== 180) {
        const cotX = cx + R / Math.tan(rad);
        svgContent += `<line x1="0" y1="${cy - R}" x2="${width}" y2="${cy - R}" stroke="#334155" stroke-width="1.5" stroke-dasharray="4,4" />`; 
        // Projeção tracejada conectando a origem à reta cotangente exterior
        svgContent += `<line x1="${cx}" y1="${cy}" x2="${cotX}" y2="${cy - R}" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4,4" />`; 
        svgContent += `<line x1="${cx}" y1="${cy - R}" x2="${cotX}" y2="${cy - R}" stroke="#f97316" stroke-width="3" />`; 
        svgContent += `<circle cx="${cotX}" cy="${cy - R}" r="4" fill="#f97316" />`;
      } else if (func === 'sec' && normAngle !== 90 && normAngle !== 270) {
        const secX = cx + R / Math.cos(rad);
        svgContent += `<line x1="${cx}" y1="${cy}" x2="${secX}" y2="${cy}" stroke="#ec4899" stroke-width="3" />`; 
        svgContent += `<line x1="${px}" y1="${py}" x2="${secX}" y2="${cy}" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4,4" />`;
        svgContent += `<circle cx="${secX}" cy="${cy}" r="4" fill="#ec4899" />`;
      } else if (func === 'csc' && normAngle !== 0 && normAngle !== 180) {
        const cscY = cy - R / Math.sin(rad);
        svgContent += `<line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cscY}" stroke="#14b8a6" stroke-width="3" />`;
        svgContent += `<line x1="${px}" y1="${py}" x2="${cx}" y2="${cscY}" stroke="#94a3b8" stroke-width="1.5" stroke-dasharray="4,4" />`;
        svgContent += `<circle cx="${cx}" cy="${cscY}" r="4" fill="#14b8a6" />`;
      }

      // Ponto da extremidade do raio no círculo unitário 
      svgContent += `<circle cx="${px}" cy="${py}" r="4" fill="#22c55e" stroke="#052e16" stroke-width="1.5" />`;

      return `
        <div class="mt-6">
          <div class="my-4 p-4 bg-slate-900 rounded-xl border border-slate-700 shadow-inner overflow-hidden w-full mx-auto relative group">
            <div class="flex items-center justify-between mb-3">
              <p class="text-sm font-semibold text-slate-100">${t('trig_geom_title')}: <span class="text-cyan-400 font-mono">${func}(${angleDeg}°)</span></p>
              <button onclick="downloadGraph(this)" data-filename="circulo_trigonometrico.png" class="flex items-center gap-1.5 hover:bg-slate-800 p-1.5 rounded transition-all text-slate-400 hover:text-white border border-transparent hover:border-slate-700" title="${t('chart_btn_download')}" aria-label="${t('chart_btn_download')}">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
              </button>
            </div>
            <svg viewBox="0 0 ${width} ${height}" class="math-graph-svg w-full h-auto max-h-72 mx-auto bg-[#020617] rounded-lg border border-slate-800 shadow-sm">
              ${svgContent}
            </svg>
          </div>
        </div>
      `;
    }
