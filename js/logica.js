// Regras do app, sem DOM: roda no navegador e no `node --test`.

// Dois toques no vídeo: terço da esquerda volta, meio curte, terço da direita adianta.
export const zonaDoToque = (x, largura) => x < largura / 3 ? 'voltar' : x > largura * 2 / 3 ? 'adiantar' : 'curtir';
// Pula s segundos sem sair do vídeo (para um pouco antes do fim: no fim ele recomeçaria sozinho).
export const pularPara = (agora, s, duracao) => Math.max(0, Math.min(agora + s, duracao - 0.05));
export const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// Dois dedos na foto: abriu o dobro, fica 2x maior; nunca menor que o normal nem maior que 4x.
export const ampliacao = (antes, agora) => Math.min(4, Math.max(1, agora / antes));
// Puxar o feed: a faixa desce metade do que o dedo andou; a partir de 120 px de dedo, soltar atualiza.
export const puxada = dedo => ({ altura: Math.min(88, Math.max(0, dedo / 2)), solta: dedo >= 120 });

// Quando foi postado: "Há 2 horas", "Ontem", "Há 3 dias" e, depois de uma semana, a data.
export function haQuanto(iso, agora = new Date()) {
  const d = new Date(iso), min = Math.floor((agora - d) / 60000), n = (x, um, varios) => `Há ${x} ${x === 1 ? um : varios}`;
  if (min < 1) return 'Agora'; // vale também para o relógio do celular atrasado
  if (min < 60) return n(min, 'minuto', 'minutos');
  if (min < 24 * 60) return n(Math.floor(min / 60), 'hora', 'horas');
  const meiaNoite = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()), dias = Math.round((meiaNoite(agora) - meiaNoite(d)) / 864e5);
  if (dias < 7) return dias === 1 ? 'Ontem' : n(dias, 'dia', 'dias');
  return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', ...(d.getFullYear() !== agora.getFullYear() && { year: 'numeric' }) });
}

export function distanciaKm(bairros, a, b) {
  const [x1, y1] = bairros[a] ?? [0, 0];
  const [x2, y2] = bairros[b] ?? [0, 0];
  return Math.round(Math.hypot(x1 - x2, y1 - y2) * 10) / 10;
}

// Cupom do anúncio: aceita minúscula e espaço; devolve { codigo, desconto } ou null.
export function acharCupom(codigo, cupons) {
  const k = String(codigo ?? '').trim().toUpperCase();
  return k && Object.hasOwn(cupons, k) ? { codigo: k, ...cupons[k] } : null;
}
// Plano de anúncio em centavos (sem erro de vírgula). O cupom só vale nos planos da lista dele (sem lista, em todos):
// aí dá os dias grátis e o desconto (ou o preço fixo, se o cupom tiver "preco") no 1º mês; fora disso, preço cheio e 0 dias grátis.
export function contaAnuncio(plano, cupom) {
  const vale = !!cupom && (!cupom.planos || cupom.planos.includes(plano.id));
  const mes = Math.round(plano.porMes * 100);
  const primeiro = !vale ? mes : cupom.preco != null ? Math.round(cupom.preco * 100) : Math.round(mes * (1 - cupom.desconto));
  return { vale, diasGratis: vale ? cupom.diasGratis || 0 : 0, primeiroMes: primeiro / 100, total: (mes * plano.meses - mes + primeiro) / 100 };
}

// Plano do profissional de exemplo: 'pro' | 'basico' | 'gratis'.
export const planoDoProf = p => p?.pro ? 'pro' : p?.basico ? 'basico' : 'gratis';
export const pesoDestaque = p => ({ pro: 2, basico: 1, gratis: 0 })[planoDoProf(p)];

// Plano que vale agora: depois de plano_ate volta a Grátis (sem data = liberado à mão, sem fim).
export const planoVale = (r, agora = new Date()) =>
  r?.plano && r.plano !== 'gratis' && (!r.plano_ate || new Date(r.plano_ate) > agora) ? r.plano : 'gratis';

// WhatsApp digitado de qualquer jeito -> "55DDNUMERO" (o formato que o banco aceita); '' = vazio; null = inválido.
export function whatsappDe(txt) {
  const d = String(txt ?? '').replace(/\D/g, '').replace(/^0+/, ''); // "034..." = DDD com o 0 da operadora
  if (!d) return '';
  const n = d.length <= 11 ? '55' + d : d;
  return /^55[1-9][0-9][0-9]{8,9}$/.test(n) ? n : null;
}
// Bolinhas do alto do feed: uma por pessoa. Recebe do mais novo ao mais velho; dentro da pessoa sai do mais velho ao mais novo, e
// "comeco" é o primeiro que ainda não foi visto. Quem tem story novo vem antes; depois, quem postou por último.
export function rodaDeStories(stories, vistos) {
  const roda = new Map();
  for (const s of stories) roda.has(s.autor) ? roda.get(s.autor).unshift(s) : roda.set(s.autor, [s]);
  return [...roda].map(([autor, itens]) => { const n = itens.findIndex(s => !vistos.has(s.id)); return { autor, itens, novo: n >= 0, comeco: Math.max(0, n) }; })
    .sort((a, b) => b.novo - a.novo);
}

// ---------- corte da foto (story, publicação, capa e foto de perfil) ----------
// c = { fl, fa: foto; ql, qa: quadro na tela; base: escala em que a foto cabe (ou, com "cheio", enche o quadro); zoom: 1 a max; x, y: quanto o meio da foto saiu do meio do quadro }.
export function corteInicial(fl, fa, ql, qa, cheio = false) {
  const cabe = Math.min(ql / fl, qa / fa), enche = Math.max(ql / fl, qa / fa), base = cheio ? enche : cabe;
  return { fl, fa, ql, qa, base, max: 4 * enche / base, zoom: 1, x: 0, y: 0 };
}
// (px, py): o ponto que fica parado enquanto aproxima (entre os dois dedos), contado do meio do quadro. A foto não sai do quadro.
export function moverCorte(c, { zoom = c.zoom, dx = 0, dy = 0, px = 0, py = 0 }) {
  const z = Math.min(c.max, Math.max(1, zoom)), k = z / c.zoom;
  const preso = (v, foto, quadro) => { const sobra = Math.max(0, (foto * c.base * z - quadro) / 2); return Math.min(sobra, Math.max(-sobra, v)) + 0; }; // + 0 tira o -0
  return { ...c, zoom: z, x: preso(px - (px - c.x) * k + dx, c.fl, c.ql), y: preso(py - (py - c.y) * k + dy, c.fa, c.qa) };
}
// O pedaço da foto que está no quadro, em pontos da foto; null = a pessoa não mexeu, a foto vai inteira.
export function areaDoCorte(c) {
  if (c.zoom === 1 && !c.x && !c.y) return null;
  const s = c.base * c.zoom, l = Math.min(c.fl, c.ql / s), a = Math.min(c.fa, c.qa / s);
  return { x: Math.min(c.fl - l, Math.max(0, c.fl / 2 - c.x / s - l / 2)), y: Math.min(c.fa - a, Math.max(0, c.fa / 2 - c.y / s - a / 2)), l, a };
}

export const linkWhatsapp = (numero, texto) => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;

// Markdown simples dos termos (## título, parágrafo, "- " lista, **negrito**) em HTML, com o texto escapado antes.
export function mdParaHtml(md) {
  const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inl = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  return md.replace(/\r/g, '').split(/\n{2,}/).map(b => b.trim()).filter(Boolean).map(b => {
    const h = /^(#{1,3}) (.+)$/.exec(b);
    if (h) return `<h${h[1].length + 1}>${inl(h[2])}</h${h[1].length + 1}>`;
    if (b.split('\n').every(l => l.startsWith('- '))) return `<ul>${b.split('\n').map(l => `<li>${inl(l.slice(2))}</li>`).join('')}</ul>`;
    return `<p>${inl(b.replace(/\n/g, ' '))}</p>`;
  }).join('');
}

// Quem atende a categoria: Pro na frente, depois Básico (parceira 14/12), depois do mais perto ao mais longe; empate vai para a melhor nota.
export function sugerir(profissionais, bairros, { categoria, bairro }) {
  return profissionais
    .filter(p => !categoria || p.cat === categoria)
    .map(p => ({ ...p, km: distanciaKm(bairros, bairro, p.bairro) }))
    .sort((a, b) => pesoDestaque(b) - pesoDestaque(a) || a.km - b.km || b.nota - a.nota);
}

// Ordem do feed num lugar só (a parceira ainda decide entre curtidas e plano).
// planoDe(post) -> 'gratis' | 'pro' | outro plano que existir em regra.pesoPlano.
export function ordenarFeed(posts, planoDe, regra) {
  return posts
    .filter(p => !regra.soAssinantes || planoDe(p) !== 'gratis')
    .map(p => ({ p, peso: regra.pesoPlano[planoDe(p)] ?? 0 }))
    .sort((a, b) => b.peso - a.peso || b.p.curtidas - a.p.curtidas)
    .map(x => x.p);
}

// Quanto cada um leva: o cliente paga o valor cheio, a parte do app sai do profissional. Conta em centavos.
export function dividirPagamento(valor, taxa) {
  const total = Math.round(valor * 100);
  const app = Math.round(total * taxa);
  return { cliente: total / 100, app: app / 100, profissional: (total - app) / 100 };
}

export function reais(v) {
  if (v === 0) return 'Grátis';
  const cent = Math.round(v * 100) % 100 !== 0;
  return 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: cent ? 2 : 0, maximumFractionDigits: 2 });
}

// "AAAA-MM-DD" de uma data local (nunca toISOString, que é UTC e erra a data à noite).
export function isoLocal(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function dataDeIso(iso) {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d);
}

// Grade do mês: dias vazios do começo + dias do mês (domingo primeiro).
export function gradeMes(ano, mes) {
  const vazios = new Date(ano, mes, 1).getDay();
  const dias = new Date(ano, mes + 1, 0).getDate();
  return { vazios, dias };
}
