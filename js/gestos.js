// Gestos da foto e do feed, como nas redes: dois toques curtem, dois dedos ampliam, puxar para baixo atualiza.
import { ampliacao, puxada } from './logica.js';
import { sinal } from './video.js';

let app; // { curtir(post) -> true se tem conta, atualizar() -> promessa }

// ---------- dois toques curtem ----------
let desceu = null, ultimo = {};
function tocou(caixa) {
  const agora = performance.now(), dois = ultimo.caixa === caixa && agora - ultimo.hora < 280;
  ultimo = dois ? {} : { caixa, hora: agora };
  if (dois && app.curtir(caixa.dataset.foto)) sinal(caixa, 'curtir');
}

// ---------- dois dedos ampliam; soltou, a foto volta ao lugar ----------
let pinca = null;
const entre = ([a, b]) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1 });
function comecarPinca(caixa, dedos) {
  soltarPinca(); desceu = null; ultimo = {};
  const img = caixa.querySelector('img'), r = caixa.getBoundingClientRect(), p = entre(dedos);
  clearTimeout(caixa.volta); caixa.classList.remove('voltando'); caixa.classList.add('ampliando');
  img.style.transformOrigin = `${p.x - r.left}px ${p.y - r.top}px`;
  pinca = { caixa, img, ...p };
}
function moverPinca(dedos) {
  const p = entre(dedos), k = ampliacao(pinca.d, p.d);
  pinca.img.style.transform = `translate(${p.x - pinca.x}px, ${p.y - pinca.y}px) scale(${k})`;
  pinca.caixa.style.setProperty('--fundo', Math.min(0.8, (k - 1) * 0.8));
}
function soltarPinca() {
  if (!pinca) return;
  const { caixa, img } = pinca; pinca = null;
  caixa.classList.add('voltando'); img.style.transform = ''; caixa.style.setProperty('--fundo', 0);
  caixa.volta = setTimeout(() => caixa.classList.remove('ampliando', 'voltando'), 220);
}

// ---------- puxar o feed para baixo ----------
// O estado fica no <body>: a tela pode ser redesenhada no meio do gesto. A faixa (.puxar) só existe no feed.
let puxando = null;
function faixa(estado, altura) {
  if (estado) document.body.dataset.puxar = estado; else delete document.body.dataset.puxar;
  document.body.style.setProperty('--puxar', `${altura}px`);
}
function soltarFeed(vale) {
  const solta = vale && puxando?.solta; puxando = null;
  if (!solta) return faixa('', 0);
  faixa('atualizando', 56);
  // internet que não responde nem dá erro: a faixa some em 15 s e a pessoa pode puxar de novo
  Promise.race([app.atualizar(), new Promise(r => setTimeout(r, 15000))]).finally(() => faixa('', 0));
}

export function ligarGestos(acoes) {
  app = acoes;
  document.addEventListener('pointerdown', e => { const caixa = e.isPrimary && !e.button && e.target.closest('[data-foto]'); desceu = caixa ? { caixa, x: e.clientX, y: e.clientY, hora: performance.now() } : null; });
  document.addEventListener('pointerup', e => {
    const d = desceu; if (!e.isPrimary) return;
    desceu = null;
    if (d && performance.now() - d.hora < 400 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10) tocou(d.caixa);
  });
  document.addEventListener('pointercancel', () => { desceu = null; });

  document.addEventListener('touchstart', e => {
    const [a, b] = e.touches;
    if (e.touches.length > 1) {
      if (puxando) soltarFeed(false);
      const caixa = a.target.closest?.('[data-foto]') || b.target.closest?.('[data-foto]');
      if (caixa && e.touches.length === 2) comecarPinca(caixa, e.touches);
    } else if (!a.target.closest?.('.folha') && document.querySelector('.puxar') && window.scrollY <= 0 && document.body.dataset.puxar !== 'atualizando') puxando = { x: a.clientX, y: a.clientY };
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (pinca) {
      if (!e.cancelable || !pinca.caixa.isConnected) return soltarPinca(); // a tela já estava rolando
      e.preventDefault(); if (e.touches.length > 1) moverPinca(e.touches);
      return;
    }
    if (!puxando) return;
    const dx = e.touches[0].clientX - puxando.x, dy = e.touches[0].clientY - puxando.y;
    if (!puxando.vale) {
      if (Math.hypot(dx, dy) < 6) return;
      if (dy <= Math.abs(dx) || !e.cancelable) { puxando = null; return; } // está rolando a tela
      puxando.vale = true;
    }
    e.preventDefault(); // no lugar do recarregar do navegador
    const { altura, solta } = puxada(dy); puxando.solta = solta;
    faixa(solta ? 'solte' : 'puxe', altura);
  }, { passive: false });
  const fim = e => { if (pinca && e.touches.length < 2) soltarPinca(); if (puxando) soltarFeed(e.type === 'touchend'); };
  document.addEventListener('touchend', fim);
  document.addEventListener('touchcancel', fim);
}
