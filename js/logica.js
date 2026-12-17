// Regras do app, sem DOM: roda no navegador e no `node --test`.

export function distanciaKm(bairros, a, b) {
  const [x1, y1] = bairros[a] ?? [0, 0];
  const [x2, y2] = bairros[b] ?? [0, 0];
  return Math.round(Math.hypot(x1 - x2, y1 - y2) * 10) / 10;
}

// Plano do profissional de exemplo: 'pro' | 'basico' | 'gratis'.
export const planoDoProf = p => p?.pro ? 'pro' : p?.basico ? 'basico' : 'gratis';
export const pesoDestaque = p => ({ pro: 2, basico: 1, gratis: 0 })[planoDoProf(p)];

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
