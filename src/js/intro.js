/* =====================================================================
   INTRO.JS — a LOGO é escrita letra por letra, ganha um brilho e voa
   até o seu lugar no menu enquanto a abertura se dissolve.
   A logo inteira é revelada da esquerda para a direita por uma máscara
   de borda suave (como tinta aparecendo), seguida por um cursor — assim
   funciona também com logos de letra cursiva/ligada.
   ===================================================================== */
(function () {
  'use strict';

  const SHOW_ONCE_PER_SESSION = false;  // true = só toca na 1ª visita da aba
  const START_DELAY = 350;              // pausa antes da 1ª letra (ms)
  const WRITE_TIME  = 2600;             // duração da escrita da logo (ms)
  const BEFORE_SHINE = 250;             // pausa com a logo pronta antes do brilho (ms)
  const SHINE_TIME  = 1100;             // duração do brilho antes de voar para o menu (ms)

  const root  = document.documentElement;
  const intro = document.getElementById('intro');
  if (!intro) return;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let seen = false;
  try { seen = SHOW_ONCE_PER_SESSION && sessionStorage.getItem('introSeen') === '1'; } catch (e) {}
  if (reduce || seen) {
    intro.remove(); root.classList.remove('intro-lock', 'intro-wait-logo'); root.classList.add('intro-done'); return;
  }

  const box = document.getElementById('introLogo');
  let finished = false;

  function kill() {
    intro.remove();
    root.classList.remove('intro-wait-logo');
  }

  /* logo "voa" até o menu; o fundo da abertura se dissolve ao mesmo tempo */
  function fly(target) {
    const b = box.getBoundingClientRect(), t = target.getBoundingClientRect();
    const s  = t.width / b.width;
    const dx = (t.left + t.width / 2) - (b.left + b.width / 2);
    const dy = (t.top + t.height / 2) - (b.top + b.height / 2);
    intro.classList.add('is-flying');
    box.style.transition = 'transform 1s cubic-bezier(.76,0,.24,1), filter .6s ease';
    box.style.transform = `translate(${dx}px, ${dy}px) scale(${s})`;
    box.style.filter = 'none';
    setTimeout(() => {                    // pousou: mostra a logo real do menu e some com a cópia
      root.classList.remove('intro-wait-logo');
      intro.classList.add('is-landed');
    }, 1000);
    setTimeout(kill, 1450);
  }

  function fade() {
    intro.classList.add('is-fading');
    root.classList.remove('intro-wait-logo');
    setTimeout(kill, 650);
  }

  function finish(skip) {
    if (finished) return; finished = true;
    try { sessionStorage.setItem('introSeen', '1'); } catch (e) {}
    root.classList.remove('intro-lock');
    root.classList.add('intro-done');

    const tEl = document.querySelector('.navbar-logo img') || document.querySelector('.navbar-logo');
    let ok = false;
    if (!skip && box && tEl) {
      const t = tEl.getBoundingClientRect();
      ok = t.width > 0 && t.height > 0 && t.top >= -1 && t.bottom <= window.innerHeight + 1;
    }
    if (ok) fly(tEl); else fade();
  }

  /* ---- onde a "tinta" realmente começa e termina (frações 0–1 da largura) ---- */
  function inkBounds(img) {
    try {
      const W = Math.min(img.naturalWidth, 600);
      const H = Math.max(1, Math.round(img.naturalHeight * W / img.naturalWidth));
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, W, H);
      const d = g.getImageData(0, 0, W, H).data;
      const bgA = d[3], bg = [d[0], d[1], d[2]];
      let l = -1, r = -1;
      for (let x = 0; x < W && l < 0; x++) for (let y = 0; y < H; y++) { if (isInk(d, (y * W + x) * 4, bgA, bg)) { l = x; break; } }
      for (let x = W - 1; x >= 0 && r < 0; x--) for (let y = 0; y < H; y++) { if (isInk(d, (y * W + x) * 4, bgA, bg)) { r = x; break; } }
      if (l < 0 || r <= l) return { l: 0, r: 1 };
      return { l: Math.max(0, (l - 2) / W), r: Math.min(1, (r + 3) / W) };
    } catch (e) { return { l: 0, r: 1 }; }       // canvas bloqueado (file://) etc.
  }
  function isInk(d, i, bgA, bg) {
    if (d[i + 3] < 40) return false;
    return bgA < 40 || Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 90;
  }

  /* ---- escreve a logo: a máscara (--p) corre da esquerda para a direita ---- */
  function write(img) {
    const caret = box.querySelector('.intro__caret');
    const shine = document.createElement('span');
    shine.className = 'intro__shine';
    box.style.setProperty('--logo', 'url("' + (img.currentSrc || img.src) + '")');

    const ink = inkBounds(img);                              // a escrita só percorre a parte com desenho
    const from = ink.l * 100, span = (ink.r - ink.l) * 100 + 7;
    caret.classList.add('is-on');
    const t0 = performance.now();
    (function frame(now) {
      if (finished) return;
      const t = Math.min((now - t0) / WRITE_TIME, 1);
      const e = -(Math.cos(Math.PI * t) - 1) / 2;           // começa e termina devagar, como uma mão
      const p = from + e * span;                             // +7% para a borda suave sair toda da logo
      box.style.setProperty('--p', p + '%');
      caret.style.left = Math.min(p - 3.5, ink.r * 100) + '%';
      if (t < 1) { requestAnimationFrame(frame); return; }
      caret.classList.remove('is-on');
      box.appendChild(shine);
      setTimeout(() => {
        if (finished) return;
        intro.classList.add('is-done');                      // dispara o brilho
        setTimeout(finish, SHINE_TIME);                      // e depois voa para o menu
      }, BEFORE_SHINE);
    })(t0);
  }

  function init() {
    root.classList.add('intro-lock', 'intro-wait-logo');
    intro.addEventListener('click', () => finish(true));    // clicar / tocar pula
    window.addEventListener('keydown', () => finish(true), { once: true });
    setTimeout(() => finish(true), 9000);                    // segurança

    const img = intro.querySelector('.intro__mark');
    let begun = false;

    function begin() {
      if (begun) return; begun = true;
      if (!img || !img.naturalWidth) { setTimeout(() => finish(true), 600); return; }   // sem logo: só abre o site
      setTimeout(() => write(img), START_DELAY);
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