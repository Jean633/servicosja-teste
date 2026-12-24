// As contas usam frações da foto; assim, girar a tela não muda o pedaço escolhido.
const limitar = (v, minimo, maximo) => Math.max(minimo, Math.min(maximo, v));
export function ajustarCorte(c, ponto, dx, dy, largura, altura) {
  const mx = Math.min(.5, 60 / largura), my = Math.min(.5, 60 / altura), r = { ...c }; // 60 px na tela; em foto muito estreita, metade dela
  dx /= largura; dy /= altura;
  if (ponto === 'mover') {
    r.x = limitar(c.x + dx, 0, 1 - c.l); r.y = limitar(c.y + dy, 0, 1 - c.a);
  } else {
    if (ponto.includes('e')) { r.x = limitar(c.x + dx, 0, c.x + c.l - mx); r.l = c.x + c.l - r.x; }
    if (ponto.includes('d')) r.l = limitar(c.l + dx, mx, 1 - c.x);
    if (ponto.includes('c')) { r.y = limitar(c.y + dy, 0, c.y + c.a - my); r.a = c.y + c.a - r.y; }
    if (ponto.includes('b')) r.a = limitar(c.a + dy, my, 1 - c.y);
  }
  return r;
}
export function areaCorteLivre(c, largura, altura) {
  const x = Math.round(c.x * largura), y = Math.round(c.y * altura), l = Math.round((c.x + c.l) * largura) - x, a = Math.round((c.y + c.a) * altura) - y; // pontos inteiros: a beirada não mistura com o que ficou de fora
  return l === largura && a === altura ? null : { x, y, l, a };
}

// caixa contém a imagem; as alças e a máscara são criadas aqui.
export function ligarCorteLivre(caixa) {
  const img = caixa.querySelector('img'), foto = document.createElement('div'), quadro = document.createElement('div');
  const nomes = { ce: 'Canto superior esquerdo', c: 'Borda superior', cd: 'Canto superior direito', e: 'Borda esquerda', d: 'Borda direita', be: 'Canto inferior esquerdo', b: 'Borda inferior', bd: 'Canto inferior direito' };
  let c = { x: 0, y: 0, l: 1, a: 1 }, gesto = null;
  caixa.classList.add('corte-livre'); foto.className = 'corte-livre-foto'; quadro.className = 'corte-livre-quadro';
  caixa.append(foto); foto.append(img, quadro);
  for (const lado of ['cima', 'baixo', 'esquerda', 'direita']) { const sombra = document.createElement('div'); sombra.className = `corte-livre-sombra ${lado}`; foto.append(sombra); }
  for (const [ponto, nome] of Object.entries(nomes)) { const botao = document.createElement('button'); botao.type = 'button'; botao.className = `corte-livre-alca alca-${ponto}`; botao.dataset.ponto = ponto; botao.setAttribute('aria-label', `${nome} do corte. Use as setas para ajustar.`); quadro.append(botao); }
  function pintar() {
    for (const [nome, valor] of Object.entries({ left: c.x, top: c.y, width: c.l, height: c.a })) quadro.style[nome] = `${valor * 100}%`;
    foto.style.setProperty('--esq', `${c.x * 100}%`); foto.style.setProperty('--topo', `${c.y * 100}%`); foto.style.setProperty('--larg', `${c.l * 100}%`); foto.style.setProperty('--alt', `${c.a * 100}%`);
  }
  function medir() {
    if (!img.naturalWidth || !img.naturalHeight) return;
    const largura = caixa.clientWidth - 44, altura = caixa.clientHeight - 44; if (largura <= 0 || altura <= 0) return;
    const escala = Math.min(largura / img.naturalWidth, altura / img.naturalHeight);
    gesto = null; quadro.classList.remove('arrastando'); // girou no meio do gesto: a conta do dedo era do tamanho antigo
    foto.style.width = `${img.naturalWidth * escala}px`; foto.style.height = `${img.naturalHeight * escala}px`; pintar();
  }
  img.addEventListener('load', medir); new ResizeObserver(medir).observe(caixa); medir();
  quadro.addEventListener('pointerdown', e => { if (gesto || e.button !== 0) return; const r = quadro.getBoundingClientRect(), noMeio = (v, ini, t) => v > ini + t / 4 && v < ini + t * 3 / 4; // moldura pequena: as alças cobrem quase tudo, e o meio é para arrastar
    const ponto = noMeio(e.clientX, r.left, r.width) && noMeio(e.clientY, r.top, r.height) ? 'mover' : e.target.closest('[data-ponto]')?.dataset.ponto || 'mover'; gesto = { id: e.pointerId, ponto, x: e.clientX, y: e.clientY, c }; quadro.setPointerCapture(e.pointerId); quadro.classList.add('arrastando'); e.preventDefault(); });
  quadro.addEventListener('pointermove', e => { if (!gesto || e.pointerId !== gesto.id) return; const r = foto.getBoundingClientRect(); if (!r.width || !r.height) return; c = ajustarCorte(gesto.c, gesto.ponto, e.clientX - gesto.x, e.clientY - gesto.y, r.width, r.height); pintar(); }); // sempre desde o começo do gesto: passou do limite e voltou, a alça continua no dedo
  function terminar(e) { if (gesto && e.pointerId === gesto.id) { gesto = null; quadro.classList.remove('arrastando'); } }
  for (const evento of ['pointerup', 'pointercancel', 'lostpointercapture']) quadro.addEventListener(evento, terminar);
  quadro.addEventListener('keydown', e => { const ponto = e.target.dataset.ponto, n = e.shiftKey ? 1 : 10, passo = { ArrowLeft: [-n, 0], ArrowRight: [n, 0], ArrowUp: [0, -n], ArrowDown: [0, n] }[e.key]; if (!ponto || !passo) return; e.preventDefault(); const r = foto.getBoundingClientRect(); if (r.width && r.height) { c = ajustarCorte(c, ponto, passo[0], passo[1], r.width, r.height); pintar(); } });
  return { area: () => img.naturalWidth && img.naturalHeight ? areaCorteLivre(c, img.naturalWidth, img.naturalHeight) : null };
}
