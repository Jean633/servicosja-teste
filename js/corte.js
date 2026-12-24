// Corte da foto antes de postar: um dedo arrasta, dois aproximam, e o controle deslizante faz o mesmo que os dois dedos. A conta está em logica.js.
import { corteInicial, moverCorte, areaDoCorte } from './logica.js';

// caixa: o quadro (.corte), com a <img> dentro; controle: o <input type="range">; cheio: a foto sempre enche o quadro.
// Devolve area(): o pedaço escolhido, ou null se a pessoa não mexeu.
export function ligarCorte(caixa, controle, cheio) {
  const img = caixa.querySelector('img'), dedos = new Map();
  let c = null;
  function pintar(novo) {
    c = novo;
    img.style.width = `${c.fl * c.base}px`; img.style.height = `${c.fa * c.base}px`;
    img.style.transform = `translate(-50%, -50%) translate(${c.x}px, ${c.y}px) scale(${c.zoom})`;
    controle.max = c.max; controle.value = c.zoom;
  }
  // Também quando a tela gira: o quadro muda de tamanho e o pedaço escolhido continua o mesmo.
  function medir() {
    if (!img.naturalWidth || !caixa.clientWidth) return;
    const novo = corteInicial(img.naturalWidth, img.naturalHeight, caixa.clientWidth, caixa.clientHeight, cheio), k = c ? novo.ql / c.ql : 1;
    pintar(c ? moverCorte({ ...novo, zoom: c.zoom, x: c.x * k, y: c.y * k }, {}) : novo);
  }
  img.addEventListener('load', medir); new ResizeObserver(medir).observe(caixa);

  // O meio entre os dedos, contado do meio do quadro, e a distância entre eles (0 com um dedo só).
  const entre = () => { const [a, b = a] = [...dedos.values()], r = caixa.getBoundingClientRect();
    return { x: (a.x + b.x) / 2 - r.left - r.width / 2, y: (a.y + b.y) / 2 - r.top - r.height / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }; };
  caixa.addEventListener('pointerdown', e => { if (e.button || dedos.size > 1) return; caixa.setPointerCapture(e.pointerId); dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
  caixa.addEventListener('pointermove', e => {
    if (!c || !dedos.has(e.pointerId)) return;
    const antes = entre(); dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); const agora = entre();
    pintar(moverCorte(c, { zoom: antes.d && agora.d ? c.zoom * agora.d / antes.d : c.zoom, dx: agora.x - antes.x, dy: agora.y - antes.y, px: antes.x, py: antes.y }));
  });
  for (const fim of ['pointerup', 'pointercancel']) caixa.addEventListener(fim, e => dedos.delete(e.pointerId));
  caixa.addEventListener('keydown', e => {
    const passo = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key]; if (!passo || !c) return;
    e.preventDefault(); pintar(moverCorte(c, { dx: passo[0], dy: passo[1] }));
  });
  controle.addEventListener('input', () => { if (c) pintar(moverCorte(c, { zoom: Number(controle.value) })); });
  return { area: () => c && areaDoCorte(c) };
}
