// MOTOR 4: LOGARITMOS
    function analisarLogaritmo() {
      const baseInput = document.getElementById('log-base').value.trim().toLowerCase();
      const a = parseInt(document.getElementById('log-arg').value);
      const outDiv = document.getElementById('log-output');
      outDiv.classList.remove('hidden');

      // Verifica se o usuário digitou "e"
      const isBaseE = (baseInput === 'e');
      const b = isBaseE ? Math.E : parseInt(baseInput);

      if ((!isBaseE && (isNaN(b) || b < 2)) || isNaN(a) || a < 1) {
        outDiv.innerHTML = `<div class="text-red-600 dark:text-red-400 font-medium text-sm">A base deve ser &ge; 2 (ou 'e') e o logaritmando &ge; 1.</div>`;
        return;
      }

      // Cálculo do valor numérico (Goal 2)
      const valCalc = isBaseE ? Math.log(a) : Math.log(a) / Math.log(b);
      const valBadge = `
        <div class="mt-4 p-4 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded">
          <span class="font-bold text-slate-700 dark:text-slate-300">Valor Numérico Aproximado:</span>
          <div class="math-step notranslate mt-2 text-lg text-blue-600 dark:text-blue-400">\\(\\approx ${valCalc.toFixed(8)}\\)</div>
        </div>
      `;

      let baseTex = isBaseE ? 'e' : b;
      let logNot = isBaseE ? `\\ln(${a})` : `\\log_{${b}}(${a})`;

      // Tratamento do Logaritmando = 1
      if (a === 1) {
        outDiv.innerHTML = `
          <div class="border-b border-slate-200 dark:border-slate-700 pb-3 mb-4">
            <div class="flex items-center justify-between">
              <h3 class="font-bold text-slate-800 dark:text-slate-100 text-lg">${t('res_rational_int')}</h3>
              <span class="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 font-semibold px-3 py-1 rounded text-xs">\\(${logNot} = 0 \\in \\mathbb{Q}\\)</span>
            </div>
          </div>
          <div class="space-y-3 text-sm text-slate-700 dark:text-slate-300">
            <p>O logaritmo de 1 em qualquer base é sempre 0, pois \\(${baseTex}^0 = 1\\).</p>
            ${valBadge}
          </div>
        `;
        if (window.renderMathInElement) renderMathInElement(outDiv);
        return;
      }

      // Tratamento Exclusivo para Base "e" (Goal 1)
      if (isBaseE) {
        outDiv.innerHTML = `
          <div class="border-b border-slate-200 dark:border-slate-700 pb-3 mb-4">
            <div class="flex items-center justify-between">
              <h3 class="font-bold text-slate-800 dark:text-slate-100 text-lg">${t('res_irrational_proven')}</h3>
              <span class="bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300 font-semibold px-3 py-1 rounded text-xs">\\(${logNot} \\notin \\mathbb{Q}\\) (Transcendente)</span>
            </div>
          </div>
          <div class="space-y-3 text-sm text-slate-700 dark:text-slate-300">
            <p><strong>1. Suposição de Racionalidade:</strong></p>
            <p>Suponha que o logaritmo natural de ${a} seja um número racional \\(\\frac{p}{q}\\).</p>
            <div class="math-step notranslate">\\(\\ln(${a}) = \\frac{p}{q} \\implies e^{\\frac{p}{q}} = ${a} \\implies e^p = ${a}^q\\)</div>
            
            <p><strong>2. Contradição:</strong></p>
            <p>Como \\(${a}\\) é um inteiro maior que 1 e \\(q \\neq 0\\), a potência \\(${a}^q\\) também é um número inteiro. Pelo <em>Teorema de Hermite-Lindemann</em>, sabemos que \\(e\\) é um número <strong>transcendente</strong>. Sendo assim, qualquer potência inteira não-nula de \\(e\\) (como \\(e^p\\)) resulta em um valor estritamente transcendente, e jamais em um número algébrico ou inteiro.</p>
            
            <div class="p-3 bg-red-50 border-l-4 border-red-500 dark:bg-red-900/20 dark:border-red-800 rounded text-red-900 dark:text-red-300 text-xs mt-3">
              <strong>Conclusão:</strong> A igualdade \\(e^p = ${a}^q\\) é estruturalmente impossível. Logo, \\(\\ln(${a})\\) é irracional.
            </div>
            ${valBadge}
          </div>
        `;
        if (window.renderMathInElement) renderMathInElement(outDiv);
        return;
      }

      // Lógica existente para bases numéricas inteiras
      const factB = primeFactorization(b);
      const factA = primeFactorization(a);
      const primesB = Object.keys(factB).sort((x, y) => x - y);
      const primesA = Object.keys(factA).sort((x, y) => x - y);

      const formatFact = (fact) => Object.entries(fact).map(([p, e]) => e === 1 ? p : `${p}^{${e}}`).join(' \\cdot ');
      const factB_str = formatFact(factB);
      const factA_str = formatFact(factA);

      let isRational = true;
      let p_val = 0, q_val = 1;
      let absurdoPrimos = false;
      let absurdoExpoentes = false;
      let eqSistema = [];

      if (primesA.length !== primesB.length || !primesA.every((v, i) => v === primesB[i])) {
        isRational = false;
        absurdoPrimos = true;
      } else {
        const p1 = primesA[0];
        p_val = factA[p1];
        q_val = factB[p1];
        const divis = gcd(p_val, q_val);
        p_val /= divis;
        q_val /= divis;

        for (let p of primesA) {
          eqSistema.push(`\\text{Para } ${p}: & ${factB[p]}p = ${factA[p]}q \\implies \\frac{p}{q} = \\frac{${factA[p]}}{${factB[p]}}`);
          if (factA[p] * q_val !== factB[p] * p_val) {
            isRational = false;
            absurdoExpoentes = true;
          }
        }
      }

      let html = '';
      if (isRational) {
        let fracStr = q_val === 1 ? `${p_val}` : `\\frac{${p_val}}{${q_val}}`;
        html = `
          <div class="border-b border-slate-200 dark:border-slate-700 pb-3 mb-4">
            <div class="flex items-center justify-between">
              <h3 class="font-bold text-slate-800 dark:text-slate-100 text-lg">${t('res_rational_int')}</h3>
              <span class="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 font-semibold px-3 py-1 rounded text-xs">\\(\\log_{${b}}(${a}) = ${fracStr} \\in \\mathbb{Q}\\)</span>
            </div>
          </div>
          <div class="space-y-3 text-sm text-slate-700 dark:text-slate-300">
            <p>${t('log_step4_rat')}</p>
            <div class="math-step notranslate">\\(${b} = ${factB_str}\\)</div>
            <div class="math-step notranslate">\\(${a} = ${factA_str}\\)</div>
            <p>Portanto, \\(${b}^{${fracStr}} = ${a}\\).</p>
            ${valBadge}
          </div>
        `;
      } else {
        let explicacaoAbsurdo = '';
        if (absurdoPrimos) {
          explicacaoAbsurdo = t('log_step4_irrat', { diff: 'bases divergentes' });
        } else if (absurdoExpoentes) {
          explicacaoAbsurdo = `${t('log_step4_irrat', { diff: 'proporções incongruentes' })}<br> <div class="math-step notranslate overflow-x-auto">\\(\\begin{cases} ${eqSistema.join(' \\\\[4pt] ')} \\end{cases}\\)</div>`;
        }

        html = `
          <div class="border-b border-slate-200 dark:border-slate-700 pb-3 mb-4">
            <div class="flex items-center justify-between">
              <h3 class="font-bold text-slate-800 dark:text-slate-100 text-lg">${t('res_irrational_proven')}</h3>
              <span class="bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 font-semibold px-3 py-1 rounded text-xs">\\(\\log_{${b}}(${a}) \\notin \\mathbb{Q}\\)</span>
            </div>
          </div>
          <div class="space-y-3 text-sm text-slate-700 dark:text-slate-300">
            <p><strong>${t('log_step1')}</strong></p>
            <p>${t('log_step1_desc')}</p>
            <div class="math-step notranslate">\\(\\log_{${b}}(${a}) = \\frac{p}{q} \\implies ${b}^{\\frac{p}{q}} = ${a} \\implies ${b}^p = ${a}^q\\)</div>
            
            <p><strong>${t('log_step3_desc')}</strong></p>
            <div class="math-step notranslate overflow-x-auto">\\( (${factB_str})^p = (${factA_str})^q \\)</div>
            
            <div class="p-3 bg-red-50 border-l-4 border-red-500 dark:bg-red-900/20 dark:border-red-800 rounded text-red-900 dark:text-red-300 text-xs mt-3">
              <strong>Contradição:</strong> ${explicacaoAbsurdo}
            </div>
            ${valBadge}
          </div>
        `;
      }

      outDiv.innerHTML = html;
      if (window.renderMathInElement) renderMathInElement(outDiv);
    }

    // Converte expoente fracionario em raiz n-ésima para LaTeX
    function formatarRaizesLaTeX(texStr) {
      if (!texStr) return texStr;
      
      let prevTex;
      do {
        prevTex = texStr;
        
        // Padrão 1: Parênteses dimensionados
        texStr = texStr.replace(/\\left\((.*?)\\right\)\^\{\\frac\{1\}\{([0-9]+)\}\}/g, '\\sqrt[$2]{$1}');
        texStr = texStr.replace(/\\left\((.*?)\\right\)\^{\\frac\{1\}\{([0-9]+)\}}/g, '\\sqrt[$2]{$1}');
        texStr = texStr.replace(/\\left\((.*?)\\right\)\^\{1\/([0-9]+)\}/g, '\\sqrt[$2]{$1}');
        
        // Padrão 2: Parênteses simples
        texStr = texStr.replace(/\((.*?)\)\^\{\\frac\{1\}\{([0-9]+)\}\}/g, '\\sqrt[$2]{$1}');
        texStr = texStr.replace(/\((.*?)\)\^{\\frac\{1\}\{([0-9]+)\}}/g, '\\sqrt[$2]{$1}');
        texStr = texStr.replace(/\((.*?)\)\^\{1\/([0-9]+)\}/g, '\\sqrt[$2]{$1}');
        
        // Padrão 3: Base com chaves
        texStr = texStr.replace(/\{([^{}]+)\}\^\{\\frac\{1\}\{([0-9]+)\}\}/g, '\\sqrt[$2]{$1}');
        texStr = texStr.replace(/\{([^{}]+)\}\^{\\frac\{1\}\{([0-9]+)\}}/g, '\\sqrt[$2]{$1}');
        texStr = texStr.replace(/\{([^{}]+)\}\^\{1\/([0-9]+)\}/g, '\\sqrt[$2]{$1}');
        
        // Padrão 4: Base simples
        texStr = texStr.replace(/([a-zA-Z0-9_]+)\^\{\\frac\{1\}\{([0-9]+)\}\}/g, '\\sqrt[$2]{$1}');
        texStr = texStr.replace(/([a-zA-Z0-9_]+)\^{\\frac\{1\}\{([0-9]+)\}}/g, '\\sqrt[$2]{$1}');
        texStr = texStr.replace(/([a-zA-Z0-9_]+)\^\{1\/([0-9]+)\}/g, '\\sqrt[$2]{$1}');
        
      } while (texStr !== prevTex); // Repete o ciclo para processar raízes aninhadas tipo raiz de raiz, log de log etc
      
      // Se uma raiz quadrada vier marcada com [2], oculta o índice para ficar bonitão
      texStr = texStr.replace(/\\sqrt\[2\]\{(.*?)\}/g, '\\sqrt{$1}');
      
      return texStr;
    }

    // Inicialização ao carregar e blablabla
    window.addEventListener('DOMContentLoaded', () => {
      executarTFA();
      resolverPolinomio();
      analisarTrig();
    });