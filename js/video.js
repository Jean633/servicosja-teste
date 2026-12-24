// Vídeo como nas redes: começa sozinho quando aparece, um toque pausa, dois toques curtem ou pulam 5 s, segurar acelera.
import { zonaDoToque, pularPara, mmss } from './logica.js';

const SOM = 'servicosja-som';
const ler = () => { try { return localStorage.getItem(SOM) === '1'; } catch { return false; } };
export const player = { som: ler(), velocidade: 1, menu: false };
export const VELOCIDADES = [[0.5, 'Câmera lenta'], [1, 'Normal'], [1.5, 'Rápido'], [2, 'Muito rápido']];

let app; // { curtir(post), redesenhar(), fecharPainel(post) -> true se havia algo aberto por cima do vídeo }
let atual = null; // o único vídeo que pode tocar
const vista = new WeakMap(); // vídeo -> quanto aparece na tela (0 a 1)
const emTelaCheia = v => !!v.closest('.reel');

function tocar(v) {
  v.muted = !(player.som && emTelaCheia(v)); // no feed é sempre sem som
  v.playbackRate = player.velocidade;
  v.play().catch(e => {
    if (e.name !== 'NotAllowedError' || v !== atual) return; // AbortError: parou antes de começar
    if (v.muted) { v.parentElement.dataset.parado = 'recusado'; return; } // economia de bateria: espera o toque
    player.som = false; app.redesenhar(); tocar(v); // o navegador só deixa começar sem som; a escolha guardada continua
  });
}

function escolher() {
  const todos = [...document.querySelectorAll('video[data-auto]')];
  const melhor = document.hidden ? null : todos.filter(v => vista.get(v) >= 0.5).sort((a, b) => vista.get(b) - vista.get(a))[0] ?? null;
  for (const v of todos) {
    if (v === melhor) continue;
    v.pause();
    if (emTelaCheia(v) && !document.hidden) { if (v.currentTime) v.currentTime = 0; delete v.parentElement.dataset.parado; }
  }
  if (melhor && melhor !== atual) {
    atual = melhor;
    if (player.velocidade !== 1 || player.menu) { player.velocidade = 1; player.menu = false; app.redesenhar(); } // vale só para o vídeo escolhido
  }
  if (melhor?.paused && !('parado' in melhor.parentElement.dataset)) tocar(melhor);
}
// Vídeo em pé é mais alto que a tela do feed: metade dele pode nunca caber, então vale também quanto da tela ele ocupa.
const quanto = e => Math.max(e.intersectionRatio, Math.min(1, e.intersectionRect.height / (innerHeight * 0.7)));
const olheiro =new IntersectionObserver(es => { es.forEach(e => vista.set(e.target, quanto(e))); escolher(); }, { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] });

// Chamado depois de cada desenho; observar de novo o mesmo vídeo não faz nada.
export function cuidarVideos() {
  document.querySelectorAll('video[data-auto]').forEach(v => olheiro.observe(v));
  document.getElementById('reels')?.addEventListener('touchmove', segurarRolagem, { passive: false });
}

export function trocarSom() {
  player.som = !player.som;
  try { localStorage.setItem(SOM, player.som ? '1' : '0'); } catch { /* aba privada: vale até fechar */ }
  if (atual) atual.muted = !player.som;
  app.redesenhar();
}
export function trocarVelocidade(x) {
  player.velocidade = x; player.menu = false;
  if (atual) atual.playbackRate = x;
  app.redesenhar();
}

function alternarPausa(caixa, v) {
  if (v.paused) { delete caixa.dataset.parado; tocar(v); } else { caixa.dataset.parado = ''; v.pause(); }
}
function pular(v, s) { if (v.duration) v.currentTime = pularPara(v.currentTime, s, v.duration); }
export function sinal(caixa, nome) {
  delete caixa.dataset.sinal; void caixa.offsetWidth; caixa.dataset.sinal = nome; // recomeça a animação
  clearTimeout(caixa.limpar); caixa.limpar = setTimeout(() => { delete caixa.dataset.sinal; }, 800);
}

// ---------- barra do tempo ----------
let arrasto = null;
function pintarTempo(v, s = v.currentTime) {
  const t = v.closest('.reel')?.querySelector('.reel-tempo'); if (!t || !v.duration) return;
  const barra = t.firstElementChild, txt = `${mmss(s)} / ${mmss(v.duration)}`;
  barra.value = s / v.duration * 1000; t.style.setProperty('--p', `${s / v.duration * 100}%`);
  if (t.lastElementChild.textContent !== txt) { t.lastElementChild.textContent = txt; barra.setAttribute('aria-valuetext', txt.replace('/', 'de')); }
}
function andar(v) {
  if (v.paused || !v.isConnected) return;
  if (arrasto?.v !== v) pintarTempo(v);
  requestAnimationFrame(() => andar(v));
}
function arrastar(x, soltou) {
  const { t, v } = arrasto, r = t.firstElementChild.getBoundingClientRect(); if (!v.duration) return;
  const s = pularPara((x - r.left) / r.width * v.duration, 0, v.duration);
  if (soltou || !v.seeking) v.currentTime = s;
  pintarTempo(v, s);
}

// ---------- dedo ----------
let dedo = null, ultimo = {}, espera;
const segurarRolagem = e => { if (dedo?.acelerou && e.cancelable) e.preventDefault(); };
function tirarDedo() {
  if (!dedo) return;
  clearTimeout(dedo.relogio);
  if (dedo.acelerou) { dedo.v.playbackRate = player.velocidade; delete dedo.caixa.dataset.sinal; }
  dedo = null;
}
function toque(caixa, v, x) {
  const post = caixa.dataset.post, agora = performance.now(), dois = ultimo.v === v && agora - ultimo.hora < 280;
  clearTimeout(espera); ultimo = { v, hora: agora };
  if (caixa.dataset.parado === 'recusado') return; // quem começa é o clique, logo abaixo: o navegador só deixa dentro dele
  if (!dois) {
    espera = setTimeout(() => {
      if (player.menu) { player.menu = false; app.redesenhar(); } else if (!app.fecharPainel(post)) alternarPausa(caixa, v);
    }, 280);
    return;
  }
  const r = caixa.getBoundingClientRect(), zona = zonaDoToque(x - r.left, r.width);
  if (zona === 'curtir') { if (app.curtir(post)) sinal(caixa, zona); } else { pular(v, zona === 'voltar' ? -5 : 5); pintarTempo(v); sinal(caixa, zona); }
}

export function ligarVideos(acoes) {
  app = acoes;
  document.addEventListener('visibilitychange', escolher);
  document.addEventListener('play', e => { e.target.closest('.midia-video')?.classList.add('tocando'); if (emTelaCheia(e.target)) andar(e.target); }, true);
  document.addEventListener('pause', e => e.target.closest('.midia-video')?.classList.remove('tocando'), true);
  document.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button) return;
    const t = e.target.closest('.reel-tempo'), caixa = e.target.closest('.reel-player');
    if (t) { arrasto = { t, v: t.closest('.reel').querySelector('video') }; t.setPointerCapture(e.pointerId); t.classList.add('arrastando'); arrastar(e.clientX); }
    if (!caixa) return;
    const v = caixa.querySelector('video');
    clearTimeout(espera); // tocar e logo segurar é só segurar
    dedo = { caixa, v, x: e.clientX, y: e.clientY };
    dedo.relogio = setTimeout(() => {
      dedo.longo = true; if (v.paused) return;
      dedo.acelerou = true; v.playbackRate = 2; clearTimeout(caixa.limpar); caixa.dataset.sinal = 'rapido';
    }, 400);
  });
  document.addEventListener('pointermove', e => {
    if (!e.isPrimary) return;
    if (arrasto) arrastar(e.clientX);
    else if (dedo && !dedo.acelerou && Math.hypot(e.clientX - dedo.x, e.clientY - dedo.y) > 10) tirarDedo(); // está rolando a tela
  });
  const soltar = e => {
    if (!e.isPrimary) return;
    if (arrasto) { if (e.type === 'pointerup') arrastar(e.clientX, true); arrasto.t.classList.remove('arrastando'); arrasto = null; return; }
    const d = dedo; tirarDedo();
    if (d && !d.longo && e.type === 'pointerup') toque(d.caixa, d.v, e.clientX);
  };
  document.addEventListener('pointerup', soltar);
  document.addEventListener('pointercancel', soltar);
  document.addEventListener('contextmenu', e => { if (e.target.closest('.reel-player')) e.preventDefault(); }); // segurar não abre o menu do navegador
  // Teclado e leitor de tela (o clique do leitor chega sem dedo: detail 0).
  document.addEventListener('keydown', e => {
    if (!e.target.matches('.reel-player')) return;
    const v = e.target.querySelector('video');
    if (e.key === 'Enter' || e.key === ' ') alternarPausa(e.target, v);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { pular(v, e.key === 'ArrowLeft' ? -5 : 5); pintarTempo(v); } else return;
    e.preventDefault();
  });
  document.addEventListener('click', e => { const c = e.target.closest('.reel-player'); if (c && (!e.detail || c.dataset.parado === 'recusado')) alternarPausa(c, c.querySelector('video')); });
  document.addEventListener('input', e => {
    const v = e.target.closest('.reel-tempo') && e.target.closest('.reel').querySelector('video');
    if (v?.duration) { v.currentTime = pularPara(e.target.value / 1000 * v.duration, 0, v.duration); pintarTempo(v); }
  });
}
