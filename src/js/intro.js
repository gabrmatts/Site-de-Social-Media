/* =====================================================================
   INTRO.JS — escreve a LOGO letra por letra.
   Como a logo é uma imagem, o script a analisa, encontra os vãos entre
   as letras e recorta cada letra em uma peça; as peças entram em ordem,
   da esquerda para a direita, seguidas por um cursor.
   ===================================================================== */
(function () {
  'use strict';

  const SHOW_ONCE_PER_SESSION = false;  // true = só toca na 1ª visita da aba
  const START_DELAY = 350;              // pausa antes da 1ª letra (ms)
  const TOTAL_MAX   = 2300;             // duração máxima da escrita (ms)
  const LETTER_WAIT = 130;              // tempo por letra, quando há poucas (ms)
  const HOLD_LOGO   = 1100;             // logo pronta na tela antes da cortina subir (ms)
  const FALLBACK_SLICES = 12;           // se a logo não puder ser analisada (letras coladas / abrindo pelo file://)

  const root  = document.documentElement;
  const intro = document.getElementById('intro');
  if (!intro) return;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let seen = false;
  try { seen = SHOW_ONCE_PER_SESSION && sessionStorage.getItem('introSeen') === '1'; } catch (e) {}
  if (reduce || seen) { intro.remove(); root.classList.remove('intro-lock'); return; }

  let finished = false;

  function finish() {
    if (finished) return; finished = true;
    try { sessionStorage.setItem('introSeen', '1'); } catch (e) {}
    intro.classList.add('is-leaving');
    root.classList.remove('intro-lock');
    root.classList.add('intro-done');
    const kill = () => intro.remove();
    intro.addEventListener('transitionend', (e) => { if (e.target === intro) kill(); });
    setTimeout(kill, 1400);
  }

  /* ---- acha as colunas com "tinta" e separa em letras (frações 0–1 da largura) ---- */
  function slicesFromInk(ink) {
    const w = ink.length, minGap = Math.max(2, Math.round(w * 0.012));
    const runs = [];
    for (let x = 0; x < w; x++) {
      if (!ink[x]) continue;
      const last = runs[runs.length - 1];
      if (last && x - last[1] <= minGap) last[1] = x; else runs.push([x, x]);
    }
    const letters = runs.filter((r) => r[1] - r[0] >= 2);
    if (letters.length < 3) return null;           // não deu para separar
    const cuts = [0];
    for (let k = 0; k < letters.length - 1; k++) cuts.push((letters[k][1] + letters[k + 1][0]) / 2 / w);
    cuts.push(1);
    return cuts;                                    // n letras → n+1 cortes
  }

  function analyze(img) {
    try {
      const W = Math.min(img.naturalWidth, 900);
      const H = Math.max(1, Math.round(img.naturalHeight * W / img.naturalWidth));
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, W, H);
      const d = g.getImageData(0, 0, W, H).data;
      const bgA = d[3], bg = [d[0], d[1], d[2]];
      const ink = new Array(W).fill(false);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (ink[x]) continue;
        const i = (y * W + x) * 4, a = d[i + 3];
        if (a < 40) continue;
        if (bgA < 40 || Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 90) ink[x] = true;
      }
      return slicesFromInk(ink);
    } catch (e) { return null; }                    // canvas bloqueado (file://) etc.
  }

  function write(img, cuts) {
    const box = document.getElementById('introLogo');
    const caret = box.querySelector('.intro__caret');
    const n = cuts.length - 1;
    const wait = Math.min(LETTER_WAIT, TOTAL_MAX / n);
    let k = 0;

    caret.classList.add('is-on');
    (function next() {
      if (finished) return;
      if (k >= n) {
        caret.classList.remove('is-on');
        setTimeout(finish, HOLD_LOGO);
        return;
      }
      const L = cuts[k], R = cuts[k + 1], W = R - L;
      const piece = document.createElement('span');
      piece.className = 'intro__piece';
      piece.style.left = (L * 100) + '%';
      piece.style.width = (W * 100) + '%';
      const copy = new Image();
      copy.src = img.currentSrc || img.src; copy.alt = ''; copy.decoding = 'async';
      copy.style.width = (100 / W) + '%';
      copy.style.left = (-L / W * 100) + '%';
      piece.appendChild(copy);
      box.insertBefore(piece, caret);
      caret.style.left = (R * 100) + '%';
      k++;
      setTimeout(next, wait * (0.8 + Math.random() * 0.4));
    })();
  }

  function init() {
    root.classList.add('intro-lock');
    intro.addEventListener('click', finish);              // clicar / tocar pula
    window.addEventListener('keydown', finish, { once: true });
    setTimeout(finish, 9000);                              // segurança

    const img = intro.querySelector('.intro__mark');
    let begun = false;

    function begin() {
      if (begun) return; begun = true;
      if (!img || !img.naturalWidth) { setTimeout(finish, 600); return; }   // sem logo: só abre o site
      const cuts = analyze(img) || Array.from({ length: FALLBACK_SLICES + 1 }, (_, i) => i / FALLBACK_SLICES);
      setTimeout(() => write(img, cuts), START_DELAY);
    }

    if (img && img.complete) begin();
    else if (img) {
      img.addEventListener('load', begin, { once: true });
      img.addEventListener('error', begin, { once: true });
      setTimeout(begin, 2500);
    } else begin();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();