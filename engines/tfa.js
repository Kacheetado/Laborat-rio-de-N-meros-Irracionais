// MOTOR 1: TFA
    function executarTFA() {
      const n = parseInt(document.getElementById('tfa-index').value);
      const k = parseInt(document.getElementById('tfa-input').value);
      const outDiv = document.getElementById('tfa-output');
      outDiv.classList.remove('hidden');

      if (isNaN(n) || n < 2 || isNaN(k) || k < 2) {
        outDiv.innerHTML = `<div class="text-red-600 font-medium text-sm">n &ge; 2, K &ge; 2.</div>`;
        return;
      }

      const factors = primeFactorization(k);
      let factorStrArray = [];
      let temExpoenteNaoMultiplo = false;
      let primoInvalido = null;
      let expInvalido = 0;

      for (const [p, exp] of Object.entries(factors)) {
        factorStrArray.push(`${p}^{${exp}}`);
        if (exp % n !== 0 && !temExpoenteNaoMultiplo) {
          temExpoenteNaoMultiplo = true;
          primoInvalido = p;
          expInvalido = exp;
        }
      }

      const fatoracaoFormatada = factorStrArray.join(' \\cdot ');
      let html = '';

      if (!temExpoenteNaoMultiplo) {
        const raizExata = Math.round(Math.pow(k, 1 / n));
        html = `
          <div class="border-b border-slate-200 dark:border-slate-700 pb-3 mb-4 flex items-center justify-between">
            <h3 class="font-bold text-slate-800 dark:text-slate-100 text-lg">${t('res_rational_int')}</h3>
            <span class="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 font-semibold px-3 py-1 rounded text-xs">\\(\\sqrt[${n}]{${k}} = ${raizExata} \\in \\mathbb{Q}\\)</span>
          </div>
          <div class="space-y-3 text-sm text-slate-700 dark:text-slate-300">
            <p><strong>${t('tfa_step1')}</strong></p>
            <div class="math-step notranslate">\\(${k} = ${fatoracaoFormatada}\\)</div>
            <p>${t('tfa_perf_power', { n, k })}</p>
            <div class="math-step notranslate">\\(\\sqrt[${n}]{${k}} = ${raizExata}\\)</div>
          </div>
        `;
      } else {
        html = `
          <div class="border-b border-slate-200 dark:border-slate-700 pb-3 mb-4 flex items-center justify-between">
            <h3 class="font-bold text-slate-800 dark:text-slate-100 text-lg">${t('res_irrational_proven')}</h3>
            <span class="bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300 font-semibold px-3 py-1 rounded text-xs">\\(\\sqrt[${n}]{${k}} \\notin \\mathbb{Q}\\)</span>
          </div>
          <div class="space-y-3 text-sm text-slate-700 dark:text-slate-300">
            <p><strong>${t('tfa_step1')}</strong></p>
            <div class="math-step notranslate">\\(${k} = ${fatoracaoFormatada}\\)</div>
            <p>${t('tfa_odd_obs', { p: primoInvalido, exp: expInvalido, n })}</p>

            <p><strong>${t('tfa_step2')}</strong></p>
            <p>${t('tfa_suppose', { n, k })}</p>
            <div class="math-step notranslate">\\(\\left(\\frac{p}{q}\\right)^{${n}} = ${k} \\implies p^{${n}} = ${k} \\cdot q^{${n}} = (${fatoracaoFormatada}) \\cdot q^{${n}}\\)</div>

            <p><strong>${t('tfa_step3')}</strong></p>
            <ul class="list-disc list-inside space-y-1 pl-2">
              <li>${t('tfa_left_exp', { n })}</li>
              <li>${t('tfa_right_exp', { k, p: primoInvalido, n, exp: expInvalido })}</li>
            </ul>

            <div class="p-3 bg-red-50 border-l-4 border-red-500 dark:bg-red-900/20 dark:border-red-800 rounded text-red-900 dark:text-red-300 text-xs mt-3">
              <strong>${t('tfa_contradiction_title')}</strong> ${t('tfa_contradiction_desc', { n, k })}
            </div>
            <p class="font-semibold text-slate-900 dark:text-slate-100 pt-1">${t('tfa_conclusion', { n, k })}</p>
          </div>
        `;
      }

      outDiv.innerHTML = html;
      if (window.renderMathInElement) renderMathInElement(outDiv);
    }