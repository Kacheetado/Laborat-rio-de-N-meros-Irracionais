// 1. DICIONÁRIO DE INTEGRAIS PRÉ-CALCULADAS E CASOS ESPECIAIS
    const BANCO_INTEGRAIS = {
      // Composições Logarítmicas e Trigonométricas Solúveis
      "cos(log(x))": {
        suportada: true,
        tex: "\\frac{x}{2} \\left(\\cos(\\ln(x)) + \\sin(\\ln(x))\\right) + C",
        nota: "Integrada por partes"
      },
      "sin(log(x))": {
        suportada: true,
        tex: "\\frac{x}{2} \\left(\\sin(\\ln(x)) - \\cos(\\ln(x))\\right) + C",
        nota: "Integrada por partes"
      },

      // Logaritmos de Trigonométricas (Funções Especiais)
      "log(cos(x))": {
        suportada: false,
        tex: "-x \\ln(2) - \\frac{1}{2} \\text{Cl}_2(2x + \\pi) + C",
        nota: "Primitiva não-elementar (Função de Clausen)"
      },
      "log(sin(x))": {
        suportada: false,
        tex: "-x \\ln(2) - \\frac{1}{2} \\text{Cl}_2(2x) + C",
        nota: "Primitiva não-elementar (Função de Clausen)"
      },
      "log(tan(x))": {
        suportada: false,
        tex: "\\frac{i}{2} \\text{Li}_2(-e^{2ix}) - \\frac{i}{2} \\text{Li}_2(e^{2ix}) + C",
        nota: "Primitiva não-elementar (Dilogaritmo Li₂)"
      },

      // Trigonométricas Aninhadas (Séries de Bessel)
      "cos(cos(x))": {
        suportada: false,
        tex: "J_0(1) x + 2 \\sum_{k=1}^{\\infty} (-1)^k \\frac{J_{2k}(1)}{2k} \\sin(2kx) + C",
        nota: "Primitiva não-elementar (Série de Bessel)"
      },
      "sin(cos(x))": {
        suportada: false,
        tex: "2 \\sum_{k=0}^{\\infty} (-1)^k \\frac{J_{2k+1}(1)}{2k+1} \\sin((2k+1)x) + C",
        nota: "Primitiva não-elementar (Série de Bessel)"
      },
      "cos(sin(x))": {
        suportada: false,
        tex: "J_0(1) x + 2 \\sum_{k=1}^{\\infty} \\frac{J_{2k}(1)}{2k} \\sin(2kx) + C",
        nota: "Primitiva não-elementar (Série de Bessel)"
      },
      "sin(sin(x))": {
        suportada: false,
        tex: "2 \\sum_{k=0}^{\\infty} \\frac{J_{2k+1}(1)}{2k+1} \\sin((2k+1)x) + C",
        nota: "Primitiva não-elementar (Série de Bessel)"
      },
      "cot(sec(x))": {
        suportada: false,
        tex: "\\text{Sem forma fechada elementar}",
        nota: "Primitiva não-elementar"
      },

      // Logaritmos Aninhados
      "log(log(x))": {
        suportada: false,
        tex: "x \\ln(\\ln(x)) - \\text{li}(x) + C",
        nota: "Primitiva não-elementar (Integral Logarítmica li)"
      },
      "log(log(-x))": {
        suportada: false,
        tex: "x \\ln(\\ln(-x)) - \\text{li}(-x) + C",
        nota: "Primitiva não-elementar (Integral Logarítmica li)"
      },

      // Razões e Exponenciais Clássicas
      "sin(x)/x": {
        suportada: false,
        tex: "\\text{Si}(x) + C",
        nota: "Integral do Seno Si(x)"
      },
      "cos(x)/x": {
        suportada: false,
        tex: "\\text{Ci}(x) + C",
        nota: "Integral do Cosseno Ci(x)"
      },
      "exp(cos(x))": {
        suportada: false,
        tex: "I_0(1)x + 2 \\sum_{k=1}^{\\infty} \\frac{I_k(1)}{k} \\sin(kx) + C",
        nota: "Expressa por Funções Modificadas de Bessel"
      },
      // Função Erro (Clássica estatística)
      "exp(-x^2)": {
        suportada: false,
        tex: "\\frac{\\sqrt{\\pi}}{2} \\text{erf}(x) + C",
        nota: "Primitiva não-elementar (Função Erro Gaussiana)"
      },
      // Integral Exponencial
      "exp(x)/x": {
        suportada: false,
        tex: "\\text{Ei}(x) + C",
        nota: "Primitiva não-elementar (Integral Exponencial)"
      },
      // Arco Tangente
      "1/(1+x^2)": {
        suportada: true,
        tex: "\\arctan(x) + C",
        nota: "Integral imediata"
      },
      // Função de Fresnel
      "sin(x^2)": {
        suportada: false,
        tex: "\\sqrt{\\frac{\\pi}{2}} \\text{S}\\left(\\sqrt{\\frac{2}{\\pi}} x\\right) + C",
        nota: "Primitiva não-elementar (Integral de Fresnel S)"
      }
    };

    // 2. NORMALIZADOR DE SINTAXE (Garante match mesmo com 'sen', 'tg', 'ln' ou espaços)
    function normalizarExpressao(expr) {
      if (!expr || typeof expr !== 'string') return '';
      
      let s = expr.toLowerCase().replace(/\s+/g, '');
      
      s = s.replace(/sen/g, 'sin');
      s = s.replace(/tg/g, 'tan');
      s = s.replace(/ctg|cotg/g, 'cot');
      s = s.replace(/ln/g, 'log');
      s = s.replace(/e\^\((.*?)\)/g, 'exp($1)');
      s = s.replace(/e\^([a-z0-9]+)/g, 'exp($1)');
      
      return s;
    }

    // 3. CONSULTA AO BANCO (Padrão Cache-First) COM SUPORTE A QUALQUER VARIÁVEL
    function resolverIntegralComCache(exprBruta, mainVar = 'x') {
      // 1. Substitui a variável do utilizador por 'x' temporariamente para a busca
      let exprBusca = exprBruta;
      if (mainVar !== 'x') {
        const regexVar = new RegExp(`\\b${mainVar}\\b`, 'g');
        exprBusca = exprBusca.replace(regexVar, 'x');
      }
      
      const exprNorm = normalizarExpressao(exprBusca);
      
      if (BANCO_INTEGRAIS[exprNorm]) {
        const item = BANCO_INTEGRAIS[exprNorm];
        let texResultado = item.tex;
        
        // 2. Se a variável não for 'x', devolvemos a variável original ao LaTeX gerado
        if (mainVar !== 'x') {
          // Prevenção de colisão matemática: se o utilizador usar a variável 'k' ou 'i', 
          // mudamos o 'k' das séries de Bessel para 'm' para não misturar as letras!
          if (mainVar === 'k' || mainVar === 'i') {
            texResultado = texResultado.replace(/k=/g, 'm=').replace(/\{k\}/g, '{m}').replace(/_\{2k\}/g, '_{2m}').replace(/_\{2k\+1\}/g, '_{2m+1}').replace(/2k/g, '2m');
          }
          
          // Regex cirúrgica: substitui o 'x' matemático, mas ignora o 'x' da palavra \text{}
          texResultado = texResultado
            .replace(/\bx\b/g, mainVar)             // Ex: x/2 -> k/2
            .replace(/([0-9i])x\b/g, `$1${mainVar}`) // Ex: 2x -> 2k, 2ix -> 2ik
            .replace(/mx\b/g, `m${mainVar}`)         // Ex: 2mx -> 2mk (após mudar k para m)
            .replace(/kx\b/g, `k${mainVar}`);        // Ex: 2kx -> 2kk
        }
        
        return {
          sucesso: true,
          suportada: item.suportada,
          latex: texResultado,
          nota: item.nota,
          origem: 'dicionario'
        };
      }
      
      return { sucesso: false };
    }

    function switchTab(tabId) {
      const tabs = ['tfa', 'solver', 'trig', 'log', 'eisenstein', 'fraccont', 'tabela', 'historia'];
      tabs.forEach(t => {
        document.getElementById('pane-' + t).classList.add('hidden');
        document.getElementById('tab-' + t).classList.remove('active');
      });
      document.getElementById('pane-' + tabId).classList.remove('hidden');
      document.getElementById('tab-' + tabId).classList.add('active');

      if (window.renderMathInElement) {
        renderMathInElement(document.getElementById('pane-' + tabId));
      }
    }

    function gcd(a, b) {
      a = Math.round(Math.abs(a));
      b = Math.round(Math.abs(b));
      while (b) { let t = b; b = a % b; a = t; }
      return a;
    }

    function getDivisors(n) {
      n = Math.abs(n);
      if (n === 0) return [1];
      const divs = [];
      for (let i = 1; i * i <= n; i++) {
        if (n % i === 0) {
          divs.push(i);
          if (i * i !== n) divs.push(n / i);
        }
      }
      return divs.sort((a, b) => a - b);
    }

    function primeFactorization(n) {
      const factors = {};
      let d = 2;
      while (d * d <= n) {
        while (n % d === 0) {
          factors[d] = (factors[d] || 0) + 1;
          n = Math.floor(n / d);
        }
        d++;
      }
      if (n > 1) factors[n] = (factors[n] || 0) + 1;
      return factors;
    }

    // TRADUTOR DE SINTAXE E SÍMBOLOS (PT -> EN)
    function sanitizarSintaxeMatematica(expr) {
      let limpa = expr.toLowerCase();

      // força multiplicação explícita
      limpa = limpa.replace(/\)\(/g, ')*(');
      limpa = limpa.replace(/(\d)([a-z\(])/g, '$1*$2');

      // Normaliza expoentes sobrescritos (x², x³)
      limpa = limpa.replace(/²/g, '^2').replace(/³/g, '^3').replace(/⁴/g, '^4').replace(/⁵/g, '^5')
                   .replace(/⁶/g, '^6').replace(/⁷/g, '^7').replace(/⁸/g, '^8').replace(/⁹/g, '^9').replace(/⁰/g, '^0');
      
      // Tradutor de Constantes
      limpa = limpa.replace(/π/g, 'pi');
      limpa = limpa.replace(/φ/g, '((1+sqrt(5))/2)');
      
      // Tradutor de Raízes
      limpa = limpa.replace(/√\(([^)]+)\)/g, 'sqrt($1)');
      limpa = limpa.replace(/√([0-9a-z.]+)/g, 'sqrt($1)');
      
      limpa = limpa.replace(/∛\(([^)]+)\)/g, '($1)^(1/3)');
      limpa = limpa.replace(/∛([0-9a-z.]+)/g, '($1)^(1/3)');
      
      limpa = limpa.replace(/∜\(([^)]+)\)/g, '($1)^(1/4)');
      limpa = limpa.replace(/∜([0-9a-z.]+)/g, '($1)^(1/4)');

      // Funções Trigonométricas (PT -> EN)
      limpa = limpa.replace(/\bseno\b/g, 'sin');
      limpa = limpa.replace(/\bcoseno\b/g, 'cos');
      limpa = limpa.replace(/\bcosseno\b/g, 'cos');
      limpa = limpa.replace(/\btangente\b/g, 'tan');
      limpa = limpa.replace(/\bsecante\b/g, 'sec');
      limpa = limpa.replace(/\bcosecante\b/g, 'csc');
      limpa = limpa.replace(/\bcossecante\b/g, 'csc');
      limpa = limpa.replace(/\bcotangente\b/g, 'cot');

      // Funções inversas (PT -> EN)
      limpa = limpa.replace(/\barcsen\b/g, 'asin');
      limpa = limpa.replace(/\barcseno\b/g, 'asin');
      limpa = limpa.replace(/\barccos\b/g, 'acos');
      limpa = limpa.replace(/\barctg\b/g, 'atan');
      limpa = limpa.replace(/\barctan\b/g, 'atan');
      
      // recíprocas e normais (PT -> EN)
      limpa = limpa.replace(/\bcossec\b/g, 'csc');
      limpa = limpa.replace(/\bcosec\b/g, 'csc');
      limpa = limpa.replace(/\bcotg\b/g, 'cot');
      limpa = limpa.replace(/\btg\b/g, 'tan');
      limpa = limpa.replace(/\bsen\b/g, 'sin');
      limpa = limpa.replace(/\bseno\b/g, 'sin');

      // funções logarítmicas (PT -> EN)
      limpa = limpa.replace(/\bln\b/g, 'log');
      limpa = limpa.replace(/\blogaritmo\b/g, 'log');

      // conversor de graus para radianos
      limpa = limpa.replace(/\b(sin|cos|tan|cot|sec|csc|asin|acos|atan)\(([^a-zA-Z]+)\)/g, '$1(($2)*pi/180)');
      
      return limpa;
    }

    // o analisador potente mwahaahha
    function analisarExpressaoSimbolica(exprStr, outDiv) {
      try {
        let funcStr = sanitizarSintaxeMatematica(exprStr);

        if (funcStr.includes('=')) {
          const parts = funcStr.split('=');
          funcStr = `(${parts[0]}) - (${parts[1]})`;
        }

        // constrói o objeto primário via nerdamer e extrai a variável principal
        const f = nerdamer(funcStr);
        const vars = f.variables();
        const mainVar = vars.length > 0 ? vars[0] : 'x'; 

        const texExpr = formatarRaizesLaTeX(f.toTeX());
        
        // cria a função de avaliação PRIMEIRO pois o integrador numérico precisará dela
        const f_eval = f.buildFunction([mainVar]);

        // Calcula derivada mecanicamente (seguro, rápido e pratico)
        const diffObj = nerdamer(`diff(${funcStr}, ${mainVar})`);
        const derivadaTex = formatarRaizesLaTeX(diffObj.toTeX());

        let intObj = null;
        let integralTex = '';
        let integralAltHtml = '';

        // CAS FREEZE PROTECTOR + INTEGRADOR NUMÉRICO (muito importante, nao mexer)
        const isDangerousCAS = /(log|ln|sin|cos|tan|csc|sec|cot|asin|acos|atan)\s*\([^)]*(log|ln|sin|cos|tan|csc|sec|cot|asin|acos|atan)/i.test(funcStr);

        // função de integração numérica
        const integradorNumericoFallback = () => {
            return (x) => {
                const steps = 150; 
                let start = 1e-5; // evita o zero absoluto (útil para desviar de assíntotas de logs)
                if (Math.abs(x) < 1e-5) return 0;
                
                let dx = (x - start) / steps;
                let sum = 0;
                for (let i = 0; i < steps; i++) {
                    let t = start + (i + 0.5) * dx;
                    let y = f_eval(t);
                    if (!isNaN(y) && isFinite(y)) {
                        sum += y * dx;
                    }
                }
                return sum;
            };
        };

        // 1. CONSULTA AO DICIONÁRIO / CACHE
        const resultadoCache = resolverIntegralComCache(funcStr, mainVar);

        if (resultadoCache.sucesso) {
            integralTex = resultadoCache.latex;
            
            if (!resultadoCache.suportada) {
                // Se não tiver primitiva elementar, mostra o TeX teórico, mas usa o fallback numérico para traçar o gráfico
                intObj = { 
                    buildFunction: () => integradorNumericoFallback(), 
                    text: () => '', 
                    variables: () => [] 
                };
            } else {
                // Se é suportada (ex: cos(log(x))), tenta extrair a função avaliável do motor
                try {
                    intObj = nerdamer(`integrate(${funcStr}, ${mainVar})`);
                } catch(e) {
                    intObj = { buildFunction: () => integradorNumericoFallback(), text: () => '', variables: () => [] };
                }
            }
        } 

        // 2. FALLBACK PARA O FLUXO ORIGINAL (Nerdamer)
        else {
            if (isDangerousCAS) {
                integralTex = '\\text{Integral elementar não suportada}';
                intObj = { 
                    buildFunction: () => integradorNumericoFallback(), 
                    text: () => '', 
                    variables: () => [] 
                };
            } else {
                try {
                    intObj = nerdamer(`integrate(${funcStr}, ${mainVar})`);
                    integralTex = formatarRaizesLaTeX(intObj.toTeX());
                } catch(e) {
                    integralTex = '\\text{Integral elementar não suportada}';
                    intObj = { 
                        buildFunction: () => integradorNumericoFallback(), 
                        text: () => '', 
                        variables: () => [] 
                    };
                }
            }
        }

        // GERADOR DE FORMAS ALTERNATIVAS 3.0 (dessa vez vaiKKKKKK)
        const gerarFormasAlternativas = (baseTex, nerdObj, colorName, sufixo = '') => {
            if (nerdObj.text() === '') return '';
            
            let altForms = new Set();
            let rawText = nerdObj.text();
            
            const testarAcao = (acao) => {
                try {
                    let texAlt = formatarRaizesLaTeX(nerdamer(`${acao}(${rawText})`).toTeX());
                    if (texAlt !== baseTex && texAlt !== '' && texAlt !== '0^1' && !/\\d{6,}/.test(texAlt)) {
                        altForms.add(texAlt);
                    }
                } catch(e) {}
            };

            testarAcao('expand');
            testarAcao('factor');
            
            // Só simplifica expressões seguras com variáveis
            if (nerdObj.variables().length > 0 && !isDangerousCAS) {
                testarAcao('simplify');
            }
            
            if (altForms.size === 0) return '';
            
            let lis = Array.from(altForms).map(tex => 
                `<li class="math-step notranslate text-sm py-1 border-b border-${colorName}-100 dark:border-${colorName}-800/30 last:border-0">\\(${tex}${sufixo}\\)</li>`
            ).join('');
            
            return `
              <div class="mt-4 pt-3 border-t border-${colorName}-200 dark:border-${colorName}-800/50">
                <span class="text-[10px] font-bold text-${colorName}-500 dark:text-${colorName}-400 uppercase tracking-wider flex items-center gap-1 mb-2">
                  <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"></path></svg>
                  Formas Alternativas:
                </span>
                <ul class="space-y-1">
                  ${lis}
                </ul>
              </div>
            `;
        };

        const derivadaAltHtml = gerarFormasAlternativas(derivadaTex, diffObj, 'blue');
        if (!isDangerousCAS) {
            integralAltHtml = gerarFormasAlternativas(integralTex, intObj, 'purple', ' + C');
        }

        // Avisa ao Javascript quem é a variável da função
        const df_eval = diffObj.buildFunction([mainVar]);
        const int_eval = intObj.buildFunction([mainVar]);

        // Utiliza o motor universal enviando as legendas dinâmicas e a variável do eixo
        const svgGrafico = gerarSvgFuncaoGeral([
          { nerdObj: f, eval: f_eval, color: '#10b981', label: `f(${mainVar})` },
          { nerdObj: diffObj, eval: df_eval, color: '#3b82f6', label: `f'(${mainVar})` },
          { nerdObj: intObj, eval: int_eval, color: '#a855f7', label: `\\int f(${mainVar}) d${mainVar}`, isIntegral: true }
        ], mainVar);

        outDiv.innerHTML = `
          <div class="border-b border-slate-200 dark:border-slate-700 pb-3 mb-4 flex flex-wrap gap-2 items-center justify-between">
            <h3 class="font-bold text-slate-800 dark:text-slate-100 text-lg">${t('hybrid_title')}</h3>
            <span class="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 font-semibold px-3 py-1 rounded text-xs">${t('hybrid_badge')}</span>
          </div>
          <div class="space-y-4 text-sm text-slate-700 dark:text-slate-300">
            <p>${t('hybrid_desc')}</p>
            <div class="p-4 bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 rounded">
              <span class="font-semibold text-slate-700 dark:text-slate-300">${t('hybrid_func_lbl')}</span>
              <div class="math-step notranslate mb-4">\\(f(${mainVar}) = ${texExpr}\\)</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                <div class="p-4 bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-900/40 rounded shadow-sm">
                  <span class="font-semibold text-blue-600 dark:text-blue-400">
                    ${t('hybrid_deriv_lbl')} \\(\\frac{d}{d${mainVar}}f(${mainVar})\\):
                  </span>
                  <div class="math-step notranslate mt-2 overflow-x-auto text-blue-900 dark:text-blue-200">\\(${derivadaTex}\\)</div>
                  ${derivadaAltHtml}
                </div>
                <div class="p-4 bg-white dark:bg-slate-800 border border-purple-200 dark:border-purple-900/40 rounded shadow-sm">
                  <span class="font-semibold text-purple-600 dark:text-purple-400">
                    ${t('hybrid_int_lbl')} \\(\\int f(${mainVar})\\,d${mainVar}\\):
                  </span>
                  <div class="math-step notranslate mt-2 overflow-x-auto text-purple-900 dark:text-purple-200">\\(${integralTex}\\)</div>
                  ${integralAltHtml}
                </div>
              </div>
            </div>
            ${svgGrafico}
          </div>
        `;
        
        if (window.renderMathInElement) {
          setTimeout(() => renderMathInElement(outDiv), 10);
        }
      } catch (e) {
        outDiv.innerHTML = `<div class="text-red-600 dark:text-red-400 font-medium text-sm">${t('hybrid_error')}</div>`;
      }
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
