// Story em tela cheia, como nas redes: toque à direita passa, à esquerda volta, segurar pausa, arrastar para o lado troca de pessoa.
// A caixa #story é "data-fixo": quando chega mensagem e o app redesenha a tela, o story continua de onde estava.
import { player, trocarSom } from './video.js';

const FOTO_MS = 5000;
let app; // { fila(autor, id) -> [{ autor, itens, comeco }], quadro(itens, i) -> html, link(story) -> promessa, visto(story), noAr(story), fechar() }
let caixa = null, fila = [], p = 0, i = 0, tempo = 0, antes = 0, midia = null, pronta = false, recusado = false, dedo = null, abertura = 0;
const agora = () => fila[p]?.itens[i];

// O que saiu do ar (venceu, foi apagado, a pessoa bloqueou) sai da fila antes de qualquer story aparecer.
function limparFila() {
  const g = fila[p], tem = x => x.itens.some(app.noAr), fica = g && tem(g);
  if (fica) i = Math.min(g.itens.slice(0, i).filter(app.noAr).length, g.itens.filter(app.noAr).length - 1);
  p = fila.slice(0, p).filter(tem).length;
  fila = fila.filter(tem).map(x => ({ ...x, itens: x.itens.filter(app.noAr) }));
  if (!fica) i = Math.min(fila[p]?.comeco, fila[p]?.itens.length - 1) || 0;
}
function mostrar() {
  limparFila();
  const s = agora(), vez = ++abertura; if (!s) return app.fechar();
  tempo = 0; midia = null; pronta = false; recusado = false; caixa.dataset.estado = 'abrindo';
  caixa.innerHTML = app.quadro(fila[p].itens, i);
  const falhou = () => { if (vez === abertura) caixa.dataset.estado = 'falhou'; };
  app.link(s).then(url => {
    if (vez !== abertura) return; // já passou para outro, ou foi e voltou
    if (!url) return falhou();
    const m = document.createElement(s.tipo === 'video' ? 'video' : 'img');
    const abriu = () => { if (vez !== abertura) return; midia = m; pronta = true; caixa.dataset.estado = 'no-ar'; app.visto(s); };
    if (s.tipo === 'video') { m.playsInline = true; m.muted = !player.som; m.addEventListener('loadeddata', abriu); } else { m.alt = 'Foto do story'; m.addEventListener('load', abriu); }
    m.addEventListener('error', falhou); m.src = url;
    caixa.querySelector('.story-midia').append(m);
    if (s.tipo === 'video') m.load(); // o iPhone só carrega quando pedem
  });
  const proximo = fila[p].itens[i + 1] || fila[p + 1]?.itens[fila[p + 1].comeco];
  if (proximo) app.link(proximo).then(url => { if (url && proximo.tipo === 'foto') new Image().src = url; }); // o próximo já abre pronto
}
function passar(d) {
  if (fila[p]?.itens[i + d]) i += d;
  else if (d < 0 && !p) i = 0; // antes do primeiro não há nada: recomeça
  else return trocarPessoa(d);
  mostrar();
}
function trocarPessoa(d) { p = Math.max(0, p + d); i = fila[p]?.comeco ?? 0; mostrar(); }

function tocar() {
  midia.play().catch(e => {
    if (e.name !== 'NotAllowedError' || !midia) return;
    if (midia.muted) { recusado = true; caixa.dataset.estado = 'recusado'; return; } // economia de bateria: espera o toque
    player.som = false; midia.muted = true; pintarSom(); // o navegador só deixa começar sem som; a escolha guardada continua
  });
}
function pintarSom() {
  const b = caixa?.querySelector('[data-som]'); if (!b) return;
  b.dataset.som = player.som ? 'ligado' : 'desligado'; b.setAttribute('aria-label', player.som ? 'Tirar som' : 'Ligar som');
}
const parado = () => !!dedo || document.querySelector('#folha').open || !!document.activeElement?.closest('.story form');
function andar(t) {
  if (!caixa) return;
  const passou = Math.min(100, t - antes), video = midia?.tagName === 'VIDEO'; antes = t; // com o app escondido o relógio não anda
  requestAnimationFrame(andar);
  if (agora() && !app.noAr(agora())) return mostrar(); // sai da tela mesmo com o dedo segurando
  if (!pronta || recusado) return;
  if (video) { if (parado()) midia.pause(); else if (midia.paused && !midia.ended) tocar(); } else if (!parado()) tempo += passou;
  const feito = !video ? tempo / FOTO_MS : midia.ended ? 1 : midia.duration > 0 && midia.duration < Infinity ? midia.currentTime / midia.duration : 0;
  caixa.style.setProperty('--feito', Math.min(1, feito));
  if (feito >= 1 && !parado()) passar(1);
}

// O app chama depois de cada desenho: abre quando a caixa aparece e larga tudo quando ela sai.
export function cuidarStories(autor, id) {
  const nova = document.querySelector('#story');
  if (nova === caixa) return;
  caixa = nova; abertura++; midia?.pause?.(); midia = null; dedo = null;
  if (!caixa) { fila = []; return; }
  fila = app.fila(autor, id); p = 0; i = fila[0].comeco; antes = performance.now();
  mostrar(); requestAnimationFrame(andar);
}

export function ligarStories(acoes) {
  app = acoes;
  const naArea = e => e.target.closest?.('.story-passa');
  document.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button || !naArea(e)) return;
    dedo = { x: e.clientX, y: e.clientY, hora: performance.now(), escrevia: !!document.activeElement?.closest('.story form') };
  });
  const soltar = e => {
    if (!dedo || !e.isPrimary) return;
    const d = dedo, dx = e.clientX - d.x, dy = e.clientY - d.y; dedo = null;
    d.andou = Math.hypot(dx, dy) > 10; d.longo = performance.now() - d.hora > 300; soltar.ultimo = d;
    if (e.type !== 'pointerup' || !d.andou || d.escrevia) return;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) trocarPessoa(dx < 0 ? 1 : -1); else if (dy > 90) app.fechar();
  };
  document.addEventListener('pointerup', soltar);
  document.addEventListener('pointercancel', soltar);
  document.addEventListener('contextmenu', e => { if (naArea(e)) e.preventDefault(); }); // segurar não abre o menu do navegador
  document.addEventListener('visibilitychange', () => { if (document.hidden && caixa) midia?.pause?.(); });
  document.addEventListener('click', e => {
    if (e.target.closest('.story [data-som]')) { trocarSom(); if (midia) midia.muted = !player.som; return pintarSom(); }
    const b = naArea(e); if (!b) return;
    const d = e.detail ? soltar.ultimo : null; soltar.ultimo = null; // teclado e leitor de tela chegam sem dedo
    if (d && (d.longo || d.andou || d.escrevia)) return; // só pausou, arrastou ou fechou o teclado
    if (recusado) { recusado = false; caixa.dataset.estado = 'no-ar'; return tocar(); }
    passar(Number(b.dataset.passa));
  });
  document.addEventListener('keydown', e => {
    if (!caixa || document.querySelector('#folha').open) return;
    if (e.key === 'Escape') app.fechar();
    else if (!e.target.matches('input') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) passar(e.key === 'ArrowRight' ? 1 : -1);
  });
}
