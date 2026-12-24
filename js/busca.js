// A busca de Serviços, sem DOM: roda no navegador e no `node --test`. Entende as palavras de js/palavras.js sem acento, no plural,
// no masculino e no feminino, com erro pequeno de digitação e com a última palavra pela metade.
import { CATEGORIAS } from './dados.js';
import { pesoDestaque } from './logica.js';
import { OFICIOS, CEDEM, PERTO } from './palavras.js';

// Palavras que não dizem o ofício. A mesma lista está em privado.radicais (supabase/fase9-busca-24-12.sql).
const SOLTAS = new Set(('de do da dos das em no na nos nas ao aos os as um uma uns umas para pra pro por com sem que se me mim eu meu minha meus minhas seu sua ou '
  + 'preciso precisando quero queria procuro procurando busco alguem algum alguma pessoa contratar fazer urgente hoje amanha agora perto proximo proxima '
  + 'bom boa bons boas barato baratos melhor servico servicos profissional profissionais especialista uberlandia bairro').split(' '));

const semAcento = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// O miolo da palavra: faxineira e faxineiros, pintar e pinta, instalador e instalação ficam iguais. O _ marca que saiu um pedaço: "faxin" não é
// "faxina", para ninguém descobrir a palavra dos outros por pedaços. Igual a privado.radicais; o teste compara os dois.
export function radical(p) {
  if (/^alugue(l|is)$/.test(p)) return 'alug_';
  if (/^limpezas?$/.test(p)) return 'limp_';
  if (p === 'luzes') return p; // as do cabelo
  if (p.length > 3) p = /[oa]es$/.test(p) ? p.slice(0, -3) + 'ao' : /[aeou]is$/.test(p) ? p.slice(0, -2) + 'l' : /^..+[^aeiou]is$/.test(p) ? p.slice(0, -1) + 'l'
    : /ns$/.test(p) ? p.slice(0, -2) + 'n' : /[aeiou][rz]es$/.test(p) ? p.slice(0, -2) : p.replace(/s$/, '');
  p = p.replace(/m$/, 'n').replace(/^(..+or)a$/, '$1').replace(/^(.+[aeiou][rz])e$/, '$1').replace(/^(.{4,})cao$/, '$1').replace(/^(.{4,}[aei])dor$/, '$1');
  if (p.length > 4) p = p.replace(/([aei])r$/, '$1');
  return p.replace(/^(.{4,})[aeio]$/, '$1_');
}
// Como a palavra soa: marsineiro e marceneiro, xaveiro e chaveiro, concerto e conserto ficam iguais ou quase.
const som = p => semAcento(p.toLowerCase().normalize('NFC').replace(/ç/g, 's')).replace(/ph/g, 'f').replace(/[cs]h/g, 'x').replace(/h/g, '')
  .replace(/s?c(?=[ei])|z/g, 's').replace(/qu(?=[ei])|[qc]/g, 'k').replace(/g(?=[ei])/g, 'j').replace(/y/g, 'i').replace(/w/g, 'v').replace(/m$/, 'n').replace(/(.)\1+/g, '$1');
const pedacos = s => String(s ?? '').normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}]+/u).map(t => ({ p: semAcento(t), som: som(t) })).filter(x => x.p.length > 1 && !SOLTAS.has(x.p));
export const radicais = s => [...new Set(pedacos(s).map(x => radical(x.p)))].sort();

// Quantas letras separam duas palavras (troca de vizinhas conta uma); para de contar quando passa do limite.
function distancia(a, b, limite) {
  if (Math.abs(a.length - b.length) > limite) return 99;
  let antes = [], linha = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const nova = [i];
    for (let j = 1; j <= b.length; j++) {
      nova[j] = Math.min(linha[j] + 1, nova[j - 1] + 1, linha[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) nova[j] = Math.min(nova[j], antes[j - 2] + 1);
    }
    antes = linha; linha = nova;
  }
  return linha[b.length];
}

// ---------- a tabela, pronta para procurar ----------
const lugar = onde => { const [id, sub, serv] = onde.split('|'); return { cat: CATEGORIAS.find(c => c.id === id), sub, serv, onde }; };
const oficios = OFICIOS.map(([onde, txt, tambem]) => ({ lugares: onde.map(lugar), palavras: txt.split(', '), tambem }));
const cedem = new Set(CEDEM.split(', ').map(p => radicais(p).join()));
const vocab = new Map(); // palavra sem acento -> { radical, som }
const frase = (texto, oficio, forte) => { const ps = pedacos(texto); if (forte) ps.forEach(x => vocab.set(x.p, { p: x.p, radical: radical(x.p), som: x.som })); return { oficio, forte, cede: forte && cedem.has(radicais(texto).join()), r: new Set(ps.map(x => radical(x.p))) }; };
const frases = oficios.flatMap(o => [...o.palavras.map(p => frase(p, o, true)),
  // o nome no catálogo da parceira também acha, mas só quando a pessoa escreveu parte dele: "casa" não pode achar todo mundo
  ...o.lugares.flatMap(l => [l.sub, ...(l.serv ? [l.serv] : l.serv === '' ? [] : l.cat.subs.find(([s]) => s === l.sub)[1])]).map(n => frase(n, o, false))]).filter(f => f.r.size);
const perto = PERTO.flatMap(([onde, txt]) => txt.split(', ').map(p => frase(p, onde.map(x => oficios.find(o => o.lugares.some(l => l.onde === x))), true)));
const conhecidos = new Set([...vocab.values()].map(v => v.radical));

// Os miolos que uma palavra escrita pode querer dizer; [] = o app não conhece.
function entender({ p, som: s }, ultima, corrige) {
  const r = radical(p), dos = vs => [...new Set(vs.map(v => v.radical))];
  if (conhecidos.has(r)) return { r: [r] };
  const todas = [...vocab.values()], comeco = ultima && p.length > 2 ? todas.filter(v => v.p.startsWith(p)) : [];
  if (comeco.length) return { r: dos(comeco), metade: true };
  if (!corrige) return { r: [] };
  const limite = s.length < 5 ? 0 : s.length < 8 ? 1 : 2; let menor = limite, perto = [];
  for (const v of todas) { const d = distancia(s, v.som, menor); if (d > menor || (d > 1 && s[0] !== v.som[0])) continue; if (d < menor) { menor = d; perto = []; } perto.push(v); }
  return { r: dos(perto), certa: perto[0]?.p };
}
// Onde cada palavra está na frase: "armário de cozinha" é armário, "torneira da cozinha" é torneira; "pintor e pedreiro" são os dois.
function posicoes(texto) {
  const onde = new Map();
  String(texto ?? '').toLowerCase().split(/[,;/+&.()|]|\s(?:e|ou)\s/).forEach((parte, n) => {
    let depois = false, cabeca = false;
    for (const t of parte.split(/[^\p{L}\p{N}]+/u)) {
      if (cabeca && /^(de|do|da|dos|das|em|no|na|nos|nas|com|para|pra|pro)$/.test(t)) depois = true;
      for (const x of pedacos(t)) { const lugar = { parte: n, depois }; onde.set(x.p, onde.has(x.p) && !onde.get(x.p).depois ? onde.get(x.p) : lugar); cabeca = true; }
    }
  });
  return onde;
}
const contem = (grande, pequeno) => [...pequeno].every(x => grande.has(x));
// Expressões inteiras dentro do que foi escrito (lidas = [{ p, r }], cada palavra e os miolos dela). A mais específica derruba a que está
// dentro dela; depois saem as que cedem, e as que só dizem de que é a primeira ("de cozinha").
function inteiras(lista, lidas, texto) {
  const escrito = new Set(lidas.flatMap(x => x.r)), onde = posicoes(texto);
  let vale = lista.filter(f => f.forte && contem(escrito, f.r)); vale = vale.filter(f => !vale.some(g => g.r.size > f.r.size && contem(g.r, f.r)));
  if (vale.some(f => !f.cede)) vale = vale.filter(f => !f.cede);
  const lugares = new Map(vale.map(f => [f, lidas.filter(x => x.r.some(r => f.r.has(r))).map(x => onde.get(x.p)).filter(Boolean)]));
  return vale.filter(f => { const l = lugares.get(f); return !l.length || l.some(x => !x.depois) || !vale.some(g => lugares.get(g).some(x => !x.depois && l.some(y => y.parte === x.parte))); });
}
const semRepetir = lista => [...new Set(lista)];

// O que a pessoa quer: { nivel: 'certo' | 'parte' | 'perto' | null, oficios, certa: a busca com a digitação corrigida }.
export function achar(texto, { corrige = true, pelaMetade = true } = {}) {
  const ps = pedacos(texto), q = ps.map((x, i) => ({ p: x.p, ...entender(x, pelaMetade && i === ps.length - 1, corrige) })), escrito = new Set(q.flatMap(x => x.r));
  const certa = ps.map((x, i) => q[i].certa || x.p).join(' '), pronto = (nivel, fs) => ({ nivel, oficios: semRepetir(fs.flatMap(f => f.oficio)), certa, metade: q.some(x => x.metade) });
  if (!escrito.size) return pronto(null, []);
  const certo = inteiras(frases, q, texto); if (certo.length) return pronto('certo', certo);
  const parte = lista => q.every(x => x.r.length) ? lista.filter(f => q.every(x => x.r.some(r => f.r.has(r)))) : [];
  const parcial = parte(frases); if (parcial.length) return pronto('parte', parcial);
  const vizinhos = [...inteiras(perto, q, texto), ...parte(perto)]; if (vizinhos.length) return pronto('perto', vizinhos);
  const comum = f => [...f.r].filter(r => escrito.has(r)).length, algo = frases.filter(f => f.forte && comum(f)).sort((a, b) => comum(b) - comum(a));
  return pronto(algo.length ? 'perto' : null, algo);
}

// Os ofícios de quem escreveu "O que você faz". A mesma palavra em duas categorias (vender e consertar eletrodomésticos): vale a categoria da pessoa.
const lidos = new Map();
export function oficiosDe(oficio, cat) {
  const chave = `${cat}|${oficio}`; if (lidos.has(chave)) return lidos.get(chave);
  const fs = inteiras(frases, pedacos(oficio).map(x => ({ p: x.p, ...entender(x, false, true) })), oficio), daqui = f => f.oficio.lugares.some(l => l.cat.id === cat), igual = (f, g) => f.r.size === g.r.size && contem(f.r, g.r);
  const r = semRepetir(fs.filter(f => daqui(f) || !fs.some(g => daqui(g) && igual(f, g))).map(f => f.oficio));
  lidos.set(chave, r); return r;
}
// Mesmo ofício, ou um deles vale para a subcategoria inteira do outro.
const cobre = (a, b) => a.lugares.some(x => x.serv === undefined && b.lugares.some(y => y.cat === x.cat && y.sub === x.sub && y.serv !== ''));
const combina = (seus, pedidos) => seus.some(x => pedidos.some(y => x === y || cobre(x, y) || cobre(y, x) || x.lugares.some(l => l.onde === y.tambem)));

// Tudo o que a tela mostra. doBanco: ids de quem escreveu essa palavra nas suas (só os ids; a palavra não vem).
export function procurar(texto, pessoas, doBanco = []) {
  const ps = pedacos(texto), rs = ps.map(x => radical(x.p)), daPalavra = new Set(doBanco);
  const quem = a => {
    const servico = [], nome = [], certo = a.nivel === 'certo' && !a.metade, achou = ['certo', 'parte'].includes(a.nivel);
    for (const p of pessoas) {
      const seus = pedacos(p.oficio), nomes = pedacos(p.nome), miolos = xs => new Set(xs.map(x => radical(x.p)));
      const faz = oficiosDe(p.oficio, p.cat); // profissão que o app entende vale pelo ofício ("médica veterinária" não é médica); a outra, pelo texto
      if (daPalavra.has(p.id) || achou && combina(faz, a.oficios) || ps.length && !(faz.length && a.nivel === 'certo') && contem(miolos(seus), rs)) servico.push(p);
      else if (ps.length && contem(miolos(nomes), rs)) (certo ? nome : servico).push(p);
      else if (ps.length && !certo && ps.every(x => [...nomes, ...seus].some(n => n.p.startsWith(x.p)))) nome.push(p);
    }
    const ordem = lista => lista.sort((x, y) => pesoDestaque(y) - pesoDestaque(x)); // Pro, depois Básico, na frente
    return [...ordem(servico), ...ordem(nome)]; // quem só tem a palavra no nome ("Ferreira", para "ferreiro") vem depois de quem faz o serviço
  };
  let a = achar(texto, { corrige: false }), gente = quem(a);
  if (!['certo', 'parte'].includes(a.nivel) && !gente.some(p => !daPalavra.has(p.id))) { a = achar(texto); gente = quem(a); } // nome de gente não é erro de digitação
  const igual = nome => { const r = radicais(nome); return r.length === new Set(rs).size && contem(new Set(rs), r); }; // o nome do catálogo, escrito igual
  const linhas = [], porNome = CATEGORIAS.flatMap(cat => [...(rs.length && contem(new Set(radicais(cat.nome)), rs) ? [cat.nome] : []), ...cat.subs.flat(2).filter(igual)].map(nome => ({ cat, nome })));
  for (const l of [...porNome, ...a.oficios.flatMap(o => semRepetir(o.lugares.map(x => x.cat)).map(c => o.lugares.find(x => x.cat === c)).map(x => ({ cat: x.cat, nome: x.serv || x.sub })))])
    if (!linhas.some(x => x.cat === l.cat && x.nome === l.nome)) linhas.push(l);
  return { nivel: porNome.length && a.nivel !== 'certo' ? 'parte' : a.nivel, certa: a.certa, linhas, gente, iguais: a.nivel === 'certo' && !a.metade ? semRepetir(a.oficios.flatMap(o => o.palavras)) : [] };
}

// Para o campo "Palavras para acharem você": as da profissão da pessoa; sem profissão reconhecida, a primeira de cada ofício da categoria.
export function sugestoes(oficio, cat) {
  const seus = oficiosDe(oficio, cat);
  const lista = seus.length ? seus.flatMap(o => o.palavras) : oficios.filter(o => o.lugares.some(l => l.cat.id === cat)).map(o => o.palavras[0]);
  return { reconheceu: !!seus.length, palavras: [...new Map(lista.map(p => [radicais(p).join(' '), p]).reverse()).values()].reverse() }; // faxineira e faxineiro contam como uma
}
