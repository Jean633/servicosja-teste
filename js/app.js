import { CATEGORIAS, CAT_ANTIGA, BAIRROS, PRECOS } from './dados.js';
import { sugerir, dividirPagamento, reais, distanciaKm, isoLocal, dataDeIso, gradeMes, planoVale, whatsappDe, linkWhatsapp, mdParaHtml, acharCupom, contaAnuncio, mmss, haQuanto, rodaDeStories } from './logica.js';
import { sb, traduz, quemEsta, criarConta, entrar, sair, completarPerfil, salvarPerfil, lerPerfis, bancoFase2, voltaDaSenha, pedirSenha, trocarSenha, apagarConta } from './conta.js';
import { SUPABASE_URL, COBRANCA_LIGADA, SENHA_POR_EMAIL, AVISO_NO_CELULAR, QUEM_VIU_STORY } from './config.js';
import { PATROCINADORES, PLANOS_ANUNCIO, CUPONS } from './patrocinadores.js';
import { player, VELOCIDADES, ligarVideos, cuidarVideos, trocarSom, trocarVelocidade } from './video.js';
import { ligarGestos } from './gestos.js';
import { ligarStories, cuidarStories } from './stories.js';
import { ligarCorte } from './corte.js';
import { ligarCorteLivre } from './corte-livre.js';
import { procurar, sugestoes } from './busca.js';
import { estadoDoAviso, ligarAviso, desligarAviso, renovarAviso, avisarNoCelular, ouvirAviso } from './aviso.js';

// Versão de teste ligada ao banco (Supabase). Desenho copiado do Figma Make e do Lovable da parceira;
// o que é nosso está em pendentes/parceria-app-12-12/servicosja-melhorias-propostas.md.

const hojeISO = (soma = 0) => { const d = new Date(); d.setDate(d.getDate() + soma); return isoLocal(d); };
const horaDe = iso => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
// ?teste-pix no endereço mostra a cobrança só para quem abriu assim (teste com a chave de teste); quem manda é a função
// no servidor, que em modo de teste só gera Pix para a conta escolhida.
const PIX_LIGADO = COBRANCA_LIGADA || new URLSearchParams(location.search).has('teste-pix');
if (COBRANCA_LIGADA) document.querySelector('.faixa-prototipo').textContent = 'Versão de teste · o Pix de planos, ofertas, notificações e anúncios é de verdade';
const cat = id => CATEGORIAS.find(c => c.id === id);
const ehTexto = v => typeof v === 'string';
const ehNum = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const ISO = /^\d{4}-\d{2}-\d{2}$/, HORA = /^\d{2}:\d{2}$/;
// Só mostra mídia do nosso próprio armazenamento (alguém pode gravar um link qualquer pela API).
const FOTOS_PUB = `${SUPABASE_URL}/storage/v1/object/public/fotos/`;
const midiaSegura = u => ehTexto(u) && u.startsWith(FOTOS_PUB) ? u : null;

// ---------- estado ----------
let U = null;            // perfil de quem entrou (tabela perfis + e-mail); null = ninguém
const modo = () => U?.papel === 'profissional' ? 'profissional' : 'cliente';
// Posts vêm aos poucos (posts_pagina, em supabase/fase5-rede-social-24-12.sql) e trazem as pessoas que aparecem neles.
// shortcut: perfis (para a busca), avaliações e seguidores ainda vêm de uma vez; o Supabase devolve até 1.000 linhas de cada, depois disso paginar.
const D = { pessoas: new Map(), posts: new Map(), listas: new Map(), nov: { comentarios: [], curtidas: [], posts: new Map() }, escondidos: new Set(), bloqueados: null,
  ofertas: [], avisos: [], anuncios: [], avaliacoes: [], seguindo: [], salvos: new Set(), msgs: [], agenda: [], audioUrl: new Map(), midiaUrl: new Map(), stories: [], storyUrl: new Map(), storyMarcado: new Set(), storyCurti: new Set(), vistas: new Map(), meusComs: null, buscas: null, palavras: null, pronto: false, sessaoLida: false };

const pessoaDe = r => { const plano = planoVale(r); return { id: r.id, nome: r.nome, bairro: r.bairro, papel: r.papel, oficio: r.oficio || (r.papel === 'profissional' ? 'Profissional' : 'Cliente'),
  cat: CAT_ANTIGA[r.cat] || r.cat, aPartir: Number(r.a_partir) || 0, garantia: r.garantia_dias || 0, plano, pro: plano === 'pro', basico: plano === 'basico',
  foto: midiaSegura(r.foto_url), capa: midiaSegura(r.capa_url), whatsapp: whatsappDe(r.whatsapp) || null, bio: r.bio || '', nota: 0, avaliacoes: 0 }; };
const pessoa = id => D.pessoas.get(id);
const profs = () => [...D.pessoas.values()].filter(p => p.papel === 'profissional');

function guardarPessoas(linhas) {
  for (const r of linhas) {
    const p = pessoaDe(r), notas = D.avaliacoes.filter(a => a.profissional === r.id);
    p.avaliacoes = notas.length; if (notas.length) p.nota = notas.reduce((s, a) => s + a.nota, 0) / notas.length;
    D.pessoas.set(r.id, p);
  }
}

// ---------- posts, de pouco em pouco ----------
const POR_PAGINA = 8;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
function rotaAtual() {
  const [rota, qs] = (location.hash.slice(1) || 'feed').split('?'), [nome, arg] = rota.split('/');
  return [Object.hasOwn(TELAS, nome) ? nome : 'feed', arg, new URLSearchParams(qs || '')];
}
// As listas de posts que a tela aberta usa; a primeira é a que cresce quando a pessoa rola.
function listasDaTela() {
  const [n, arg] = rotaAtual(), meu = U ? `pessoa:${U.id}` : null, valido = UUID.test(arg || '');
  return ({ feed: ['feed'], reels: ['videos'], post: valido ? [`post:${arg}`] : [], prof: valido ? [`pessoa:${arg}`] : [],
    perfil: U ? [meu, 'salvos', 'favoritos'] : [], painel: U ? [meu] : [], salvos: U ? ['salvos'] : [], favoritos: U ? ['favoritos'] : [] })[n] || [];
}
const montarPost = p => { const fotos = (p.fotos || []).map(midiaSegura).filter(Boolean);
  return { id: p.id, prof: p.autor, tipo: p.tipo, texto: p.texto, midia: midiaSegura(p.midia_url), fotos: fotos.length > 1 ? fotos : [], criado: p.criado, curtidas: p.curtidas, curtiu: p.curtiu, coms: p.comentarios }; };
// D.listas: 'feed', 'videos', 'salvos', 'favoritos', 'pessoa:<id>' ou 'post:<id>' -> { ids, total, fim }.
// Feed e vídeos já abertos só são relidos (a ordem não muda debaixo do dedo); as outras listas são refeitas do começo.
async function lerLista(chave, { nova, mais } = {}) {
  const l = D.listas.get(chave), [lista, alvo = null] = chave.split(':'), umPost = lista === 'post';
  const reler = !!l?.ids.length && !nova && !mais && (lista === 'feed' || lista === 'videos');
  const quantos = umPost ? 1 : mais || nova || !l ? POR_PAGINA : Math.max(POR_PAGINA, l.ids.length), quem = U?.id;
  const { data, error } = await sb.rpc('posts_pagina', { p_lista: umPost || reler ? 'ids' : lista, p_alvo: lista === 'pessoa' ? alvo : null, p_ids: umPost ? [alvo] : reler || mais ? l.ids : [], p_quantos: quantos });
  if (error) return { error };
  if (quem !== U?.id) return { data: { posts: [], pessoas: [] } }; // trocou de conta enquanto lia
  const posts = data.posts.map(montarPost), ids = posts.map(p => p.id);
  posts.forEach(p => D.posts.set(p.id, p));
  D.listas.set(chave, reler ? { ...l, velha: false, ids: l.ids.filter(id => ids.includes(id)) }
    : { ids: mais ? [...l.ids, ...ids] : ids, total: data.total, fim: umPost || ids.length < quantos });
  return { data };
}
const postsDe = chave => (D.listas.get(chave)?.ids || []).map(id => D.posts.get(id)).filter(p => p && pessoa(p.prof));
let carregandoMais = false;
function carregarMais() {
  const chave = listasDaTela()[0], l = D.listas.get(chave);
  if (carregandoMais || !l || l.fim) return;
  carregandoMais = true;
  fila = fila.then(() => lerLista(chave, { mais: true })).then(({ data, error }) => { if (error) return avisar(traduz(error)); guardarPessoas(data.pessoas); render(); })
    .catch(e => { console.error(e); avisar(traduz(e)); }).finally(() => { carregandoMais = false; });
}
// Um pouco antes de acabar, os próximos já vêm. Se a internet falhar, o botão continua lá para tentar de novo.
const olheiroFim = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) carregarMais(); }, { rootMargin: '1200px 0px' });
const botaoMais = chave => D.listas.get(chave)?.fim === false ? '<button type="button" class="btn btn-texto mais" data-acao="mais">Carregar mais</button>' : '';

let dono, assinado = Date.now(); // de quem é o que está na memória; quando os links privados foram assinados
async function assinar(balde, paths, mapa) {
  const faltam = [...new Set(paths.filter(x => !mapa.has(x)))]; if (!faltam.length) return;
  const { data } = await sb.storage.from(balde).createSignedUrls(faltam, 24 * 3600); (data || []).forEach(s => s.signedUrl && mapa.set(s.path, s.signedUrl));
}
// Trocou de conta na mesma aba: nada de quem saiu fica na memória, nem aparece enquanto o banco responde (achado do Codex 24/12).
function esquecerOutraConta() {
  if (dono === U?.id) return;
  dono = U?.id; assinado = 0; limparPainel(); lerVistos(); esquecerAchados();
  [D.posts, D.listas, D.escondidos, D.audioUrl, D.midiaUrl, D.storyUrl, D.storyMarcado, D.storyCurti, D.vistas].forEach(x => x.clear());
  Object.assign(D, { msgs: [], agenda: [], avisos: [], stories: [], salvos: new Set(), bloqueados: null, meusComs: null, buscas: null, palavras: null, nov: { comentarios: [], curtidas: [], posts: new Map() }, pronto: false });
}
async function recarregar(ordemNova) {
  esquecerOutraConta(); const quem = dono;
  if (Date.now() - assinado > 20 * 3600e3) { assinado = Date.now(); D.audioUrl.clear(); D.midiaUrl.clear(); }
  const [n, arg] = rotaAtual();
  const [pe, of, av, se, sa, me, ag, avs, anu, nov, blo, sto, cur, vis, com, bus, pal, ...lis] = await Promise.all([
    lerPerfis(),
    sb.from('ofertas').select('*').order('criado', { ascending: false }),
    sb.from('avaliacoes').select('id,profissional,autor,nota,texto,criado').order('criado', { ascending: false }),
    sb.from('seguindo').select('seguidor,seguido'),
    U ? sb.from('salvos').select('post') : { data: [] },
    U ? sb.from('mensagens').select('*').order('criado') : { data: [] },
    U ? sb.from('agenda').select('*').order('data') : { data: [] },
    sb.from('avisos').select('*').order('criado', { ascending: false }),
    sb.from('anuncios').select('nome,imagem_url,link').order('publicada'),
    U ? sb.rpc('novidades') : { data: { comentarios: [], curtidas: [], posts: [], pessoas: [] } },
    U && n === 'config' && arg === 'bloqueados' ? sb.rpc('meus_bloqueios') : { data: null },
    U ? sb.rpc('stories_agora') : { data: [] },
    U && QUEM_VIU_STORY ? sb.from('stories_vistos').select('story').eq('usuario', U.id).eq('curtiu', true) : { data: [] },
    U && QUEM_VIU_STORY && n === 'story' && arg === U.id ? sb.rpc('quem_viu') : { data: null },
    U && ['perfil', 'comentarios'].includes(n) ? sb.rpc('meus_comentarios') : { data: null },
    U && ['perfil', 'historico'].includes(n) ? sb.from('buscas').select('id,termo').order('criado', { ascending: false }) : { data: null },
    U && n === 'config' && arg === 'dados' && modo() === 'profissional' ? sb.from('palavras_perfil').select('palavra').order('ordem') : { data: null },
    ...listasDaTela().map(ch => lerLista(ch, { nova: ordemNova || (D.listas.get(ch)?.velha && window.scrollY < 100) })),
  ]);
  if (quem !== U?.id) return; // a leitura era de quem saiu; a de quem entrou já está na fila
  const erro = [pe, of, av, se, sa, me, ag, nov, blo, com, bus, ...lis].find(r => r.error);
  if (erro) { avisar(traduz(erro.error)); return; }
  // Vídeo aberto por link ou pelo perfil, que não veio na página: entra na frente.
  if (n === 'reels' && UUID.test(arg || '') && !D.listas.get('videos')?.ids.includes(arg)) {
    const r = await lerLista(`post:${arg}`); lis.push(r.error ? { data: { pessoas: [] } } : r);
    if (D.posts.get(arg)?.tipo === 'video') D.listas.get('videos').ids.unshift(arg);
  }
  D.avaliacoes = av.data; D.pessoas = new Map();
  guardarPessoas([...lis.flatMap(r => r.data.pessoas), ...nov.data.pessoas, ...(com.data?.pessoas || []), ...(vis.data?.pessoas || []), ...pe.data]);
  D.nov = { comentarios: nov.data.comentarios, curtidas: nov.data.curtidas, posts: new Map(nov.data.posts.map(p => [p.id, p])) };
  D.bloqueados = blo.data;
  if (com.data) D.meusComs = { total: com.data.total, lista: com.data.comentarios.filter(c => pessoa(c.dono)) };
  if (bus.data) D.buscas = bus.data;
  D.palavras = pal.data?.map(x => x.palavra) ?? null; // não leu: o campo não aparece, para não gravar por cima do que ela já tem
  D.ofertas = of.data.filter(o => pessoa(o.profissional));
  D.avisos = avs.error ? [] : avs.data.filter(a => pessoa(a.autor)); // sem a fase 3 no banco, a tela segue sem avisos
  D.anuncios = anu.error ? [] : anu.data; // idem, sem a fase 4
  D.seguindo = se.data;
  D.salvos = new Set(sa.data.map(s => s.post));
  D.msgs = me.data.filter(m => pessoa(m.de) && pessoa(m.para));
  if (sto.data) D.stories = sto.data.filter(s => pessoa(s.autor)).map(s => ({ ...s, vence: Date.now() + s.resta * 1000 })); // falhou: fica o que já tinha
  if (cur.data) D.storyCurti = new Set(cur.data.map(x => x.story));
  if (vis.data) D.vistas = new Map(vis.data.stories.map(x => [x.story, x.gente.filter(g => pessoa(g.id))]));
  D.agenda = ag.data;
  // Link assinado já pronto: no iPhone o áudio só toca se o play sair direto do toque, sem esperar a rede.
  await Promise.all([assinar('audios', D.msgs.filter(m => m.tipo === 'audio').map(m => m.audio_path), D.audioUrl),
    assinar('conversas', D.msgs.filter(m => m.midia_path).map(m => m.midia_path), D.midiaUrl),
    ...D.stories.filter(s => D.msgs.some(m => m.story === s.id)).map(linkDoStory)]);
  if (U && planoVale(U) === 'pro' && n === 'painel') await lerPainel();
  D.pronto = quem === U?.id;
}
// Em fila: cada pedido lê o banco depois de ser feito (pegar carona numa leitura já em andamento devolvia dado velho).
let fila = Promise.resolve();
function atualizar(ordemNova = false) {
  fila = fila.then(() => recarregar(ordemNova)).then(() => render()).catch(e => { console.error(e); avisar(traduz(e)); }); // erro não trava a fila
  return fila;
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iniciais = nome => String(nome || '?').split(' ').filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase();
const virgula = n => String(n).replace('.', ',');
const $ = s => document.querySelector(s);
const dataCurta = iso => dataDeIso(iso).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });
const centavos = v => 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const quando = iso => { const s = (Date.now() - new Date(iso)) / 1000; return s < 3600 ? `${Math.max(1, Math.round(s / 60))} min` : s < 86400 ? `${Math.round(s / 3600)} h` : `${Math.round(s / 86400)} d`; };

function avisar(txt) {
  const a = $('#aviso'); a.textContent = txt; a.classList.add('ver');
  clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.remove('ver'), 3500);
}

// ---------- peças visuais ----------
// Ícones Lucide (icons/, licença ISC) pintados pela cor do texto; caminho relativo para servir em subpasta.
const ic = (nome, cls = '') => `<span class="ic ${cls}" style="--i:url(icons/${nome}.svg)" aria-hidden="true"></span>`;
const selo = p => p?.pro ? `<span class="selo" role="img" aria-label="Verificado" title="Verificado">${ic('badge-check')}</span>` : '';
const estrela = p => p?.avaliacoes ? `<span class="nota">${ic('star-cheia', 'estrela')}${virgula(p.nota.toFixed(1))}</span>` : '<span class="nota">Novo</span>';
const matiz = id => [...String(id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 0);
const eu = () => U ? { ...(pessoa(U.id) || pessoaDe(U)), eu: true } : null;
const NOME_PLANO = { gratis: 'Grátis', basico: 'Básico', pro: 'Pro' };
const assina = () => !!U && !!U.plano && U.plano !== 'gratis'; // Básico ou Pro: entra no feed
const ehPro = () => U?.plano === 'pro';
function retrato(p, tam = 44) {
  if (p.foto) return `<img class="retrato" src="${esc(p.foto)}" width="${tam}" height="${tam}" alt="" loading="lazy">`;
  const c = cat(p.cat);
  if (c) return `<span class="logo" style="--h:${(c.matiz + matiz(p.id)) % 360};--t:${tam}px">${ic(c.icone)}</span>`;
  return `<span class="logo logo-pessoa" style="--t:${tam}px">${esc(iniciais(p.nome))}</span>`;
}
const vazio = (icone, texto, extra = '') => `<div class="vazio-grande">${ic(icone, 'ic-grande')}<p>${texto}</p>${extra}</div>`;
// Topo azul de cada tela, como nas telas dela (seta, título e ação à direita).
const cabeca = (titulo, { voltar = '#feed', sub = '', direita = '', cor = '', extra = '' } = {}) =>
  `<header class="cabeca ${cor}"><div class="cabeca-linha">${voltar ? `<a class="cabeca-voltar" href="${voltar}" aria-label="Voltar">${ic('arrow-left')}</a>` : ''}
    <div class="cabeca-titulo"><h1>${titulo}</h1>${sub ? `<small>${sub}</small>` : ''}</div>${direita}</div>${extra}</header>`;
const precisaEntrar = (titulo, texto) => cabeca(titulo) + vazio('user', texto, '<a class="btn" href="#perfil">Entrar ou criar conta</a>');
const carregando = (titulo, voltar) => cabeca(titulo, { voltar }) + '<p class="vazio">Carregando…</p>';
const midiaHtml = (p, w, cls = '', extra = '') => p.tipo === 'video'
  ? `<video class="${cls}" src="${esc(p.midia)}#t=0.1" preload="metadata" muted playsinline ${extra}></video>`
  : `<img class="${cls}" src="${esc(p.midia)}" alt="Foto do serviço" loading="lazy" width="${w}">`;

// ---------- barra de baixo com 5 botões; chat e sino ficam no alto do feed, com o contador do Figma da parceira ----------
const ABAS = [['feed', 'Feed', 'house'], ['servicos', 'Serviços', 'layout-grid'], ['publicar', 'Publicar', 'plus'],
  ['agenda', 'Agenda', 'calendar-days'], ['perfil', 'Perfil', 'user']];
const ABA_DA_ROTA = { reels: 'feed', ofertas: 'feed', chat: 'feed', notificacoes: 'feed', post: 'feed', story: 'feed', esqueci: 'perfil', 'nova-senha': 'perfil', pagar: 'feed', prof: 'servicos', pix: 'perfil', salvos: 'perfil', favoritos: 'perfil', comentarios: 'perfil', historico: 'perfil', config: 'perfil', planos: 'perfil', anunciar: 'perfil', painel: 'perfil', termos: 'perfil', privacidade: 'perfil' };
const outroDe = m => m.de === U.id ? m.para : m.de;
const naoLidas = () => U ? D.msgs.filter(m => m.para === U.id && !m.lida) : [];
const chatNaoLidas = () => new Set(naoLidas().map(m => m.de)).size;
const VISTO = 'servicosja-notif-visto';
// Serviço de hoje vira lembrete no sino, para o cliente e para o profissional. Sai da própria agenda: desmarcou, some; mudou a data, vale a nova.
const lembretes = () => D.agenda.filter(a => a.data === hojeISO()).map(a => { const cedo = new Date(`${a.data}T00:00`).toISOString();
  return { tipo: 'lembrete', servico: a, autor: a.cliente === U.id ? a.profissional : a.cliente, criado: a.criado > cedo ? a.criado : cedo }; });
// Comentário e resposta dizem quem foi; curtida só diz o post (quem curtiu é do painel Pro).
const notifs = () => U ? D.nov.comentarios.map(c => ({ ...c, tipo: 'comentario' }))
  .concat(D.nov.curtidas.map(c => ({ ...c, tipo: 'curtida' })))
  .concat(D.seguindo.filter(s => s.seguido === U.id).map(s => ({ tipo: 'seguiu', autor: s.seguidor })))
  .concat(D.avisos.map(a => ({ tipo: 'aviso', autor: a.autor, texto: a.texto, foto: midiaSegura(a.foto_url), criado: a.criado }))).concat(lembretes()) : [];
const notifNovas = () => notifs().filter(n => n.criado && n.criado > (localStorage.getItem(VISTO) || '') && n.autor !== U.id).length; // o próprio aviso não conta como novo
function menu(rota) {
  const atual = ABA_DA_ROTA[rota] || rota;
  if (menu.atual !== atual) { menu.atual = atual; // refazer a barra no meio de um toque perdia o toque
    $('#menu').innerHTML = ABAS.map(([id, nome, icone]) =>
      `<a href="#${id}" class="menu-item ${id === 'publicar' ? 'menu-centro' : ''}" ${atual === id ? 'aria-current="page"' : ''}>
      <span class="menu-ic">${ic(icone)}</span><span class="menu-txt">${nome}</span></a>`).join('');
  }
  // Fora do feed ninguém vê os contadores do alto: o ponto vermelho avisa que há mensagem ou aviso novo lá.
  const feed = $('#menu a[href="#feed"]'), novo = rota !== 'feed' && chatNaoLidas() + notifNovas() > 0;
  feed.classList.toggle('menu-novo', novo);
  novo ? feed.setAttribute('aria-label', 'Feed, com novidade') : feed.removeAttribute('aria-label');
}
const botaoTopo = (rota, nome, icone, n) => `<a class="cabeca-icbt" href="#${rota}" aria-label="${nome}${n ? `, ${n} nova${n > 1 ? 's' : ''}` : ''}">${ic(icone)}${n ? `<span class="menu-conta" aria-hidden="true">${n}</span>` : ''}</a>`;

// ---------- início ----------
const abertos = new Set(); // posts com comentários abertos
const segue = id => !!U && D.seguindo.some(s => s.seguidor === U.id && s.seguido === id);
const botaoSeguir = id => `<button class="seguir ${segue(id) ? 'seguindo' : ''}" data-seguir="${esc(id)}" aria-pressed="${segue(id)}">${segue(id) ? 'Seguindo' : 'Seguir'}</button>`;

let respondendo = null; // { post, id, nome }: a resposta fica embaixo do comentário
function comentariosPainel(p) {
  const quemDe = c => pessoa(c.autor) || { id: c.autor, nome: 'Alguém' }, nomeDe = c => quemDe(c).nome, alvo = rotaAtual()[2].get('c');
  const linha = c => { const perfil = c.autor === U?.id ? '#perfil' : `#prof/${esc(c.autor)}`;
    return `<li id="c-${esc(c.id)}" class="com ${c.id === alvo ? 'com-alvo' : ''}"><a class="com-foto" href="${perfil}" tabindex="-1" aria-hidden="true">${retrato(quemDe(c), 36)}</a>
    <div class="com-corpo"><a class="com-autor" href="${perfil}">${esc(nomeDe(c))}</a> ${esc(c.texto)}<div class="com-acoes"><span>${esc(quando(c.criado))}</span>${U ? `<button type="button" data-responder="${esc(c.resposta_a || c.id)}" data-post="${esc(p.id)}" data-nome="${esc(nomeDe(c))}">Responder</button>` : ''}
    ${U && (c.autor === U.id || p.prof === U.id) ? `<button type="button" data-apagar-com="${esc(c.id)}">Apagar</button>` : ''}</div></div>
    <button type="button" class="com-curtir ${c.curtiu ? 'ativo' : ''}" data-curtir-com="${esc(c.id)}" aria-pressed="${!!c.curtiu}" aria-label="Curtir o comentário de ${esc(nomeDe(c))}, ${c.curtidas || 0} curtida${c.curtidas === 1 ? '' : 's'}">${ic(c.curtiu ? 'heart-cheio' : 'heart')}<span>${c.curtidas || ''}</span></button></li>`; };
  const ramo = c => { const rs = p.coms.filter(r => r.resposta_a === c.id); return linha(c) + (rs.length ? `<li class="respostas"><ul aria-label="Respostas a ${esc(nomeDe(c))}">${rs.map(linha).join('')}</ul></li>` : ''); };
  const raizes = p.coms.filter(c => !c.resposta_a || !p.coms.some(r => r.id === c.resposta_a)), r = respondendo?.post === p.id ? respondendo : null;
  return `<div class="comentarios">${p.coms.length ? `<ul>${raizes.map(ramo).join('')}</ul>` : '<p class="vazio">Seja a primeira pessoa a comentar.</p>'}
    ${U ? `${r ? `<p class="respondendo">Respondendo ${esc(r.nome)} <button type="button" data-acao="nao-responder">Cancelar</button></p>` : ''}<form class="form-comentario" data-post="${esc(p.id)}"><label class="sr" for="com-${esc(p.id)}">${r ? 'Escreva uma resposta' : 'Escreva um comentário'}</label>
      <input id="com-${esc(p.id)}" name="texto" autocomplete="off" maxlength="500" placeholder="${r ? 'Escreva uma resposta' : 'Escreva um comentário'}" required><button class="btn btn-mini" type="submit">Enviar</button></form>`
      : '<p class="vazio"><a href="#perfil">Entre</a> para comentar.</p>'}</div>`;
}

// Foto publicada depois do corte livre aparece inteira no feed; as de antes continuam no quadrado. Quem diz é o nome do arquivo (subirMidia).
const inteira = u => /-inteira\.\w+$/.test(u) ? 'foto-inteira' : '';
const coracao = () => `<span class="reel-sinal s-curtir" aria-hidden="true">${ic('heart-cheio')}</span>`;
// Várias fotos: passa para o lado com o dedo; no computador, com as setas.
const carrossel = p => `<div class="post-midia carrossel" data-fixo><div class="carrossel-trilho" tabindex="0" role="group" aria-label="${p.fotos.length} fotos, passe para o lado">${p.fotos.map((u, i) =>
    `<div class="post-foto" data-foto="${esc(p.id)}"><img class="${inteira(u)}" src="${esc(u)}" alt="Foto ${i + 1} de ${p.fotos.length}" loading="lazy" width="900">${coracao()}</div>`).join('')}</div>
  <button type="button" class="carrossel-bt" data-passar="-1" aria-label="Foto anterior" hidden>${ic('chevron-left')}</button><button type="button" class="carrossel-bt" data-passar="1" aria-label="Próxima foto">${ic('chevron-right')}</button>
  <span class="carrossel-conta">1/${p.fotos.length}</span><span class="carrossel-pontos" aria-hidden="true">${p.fotos.map((_, i) => `<i${i ? '' : ' class="agora"'}></i>`).join('')}</span></div>`;
document.addEventListener('scroll', e => {
  const trilho = e.target; if (!trilho.classList?.contains('carrossel-trilho')) return;
  const n = trilho.children.length, i = Math.min(n - 1, Math.round(trilho.scrollLeft / trilho.clientWidth)), caixa = trilho.parentElement;
  caixa.querySelector('.carrossel-conta').textContent = `${i + 1}/${n}`;
  caixa.querySelectorAll('.carrossel-pontos i').forEach((x, k) => x.classList.toggle('agora', k === i));
  caixa.querySelector('[data-passar="-1"]').hidden = !i; caixa.querySelector('[data-passar="1"]').hidden = i === n - 1;
}, true);

function postCard(p) {
  if (D.escondidos.has(p.id)) return `<article class="post post-escondido" id="post-${esc(p.id)}"><p>Este post não aparece mais para você.</p><button type="button" class="btn btn-texto btn-mini" data-mostrar="${esc(p.id)}">Desfazer</button></article>`;
  const autor = pessoa(p.prof), meu = p.prof === U?.id;
  const salvo = D.salvos.has(p.id);
  const linkAutor = meu ? '#perfil' : `#prof/${p.prof}`;
  const midia = !p.midia ? '' : p.tipo === 'video'
    ? `<a class="post-midia midia-video" data-fixo href="#reels/${p.id}" aria-label="Assistir o vídeo de ${esc(autor.nome)} em tela cheia">${midiaHtml(p, 900, '', 'loop data-auto')}<span class="play">${ic('play')}</span><span class="midia-tag">${ic('video')}Vídeo</span></a>`
    : p.fotos.length ? carrossel(p) : `<div class="post-midia post-foto" data-fixo data-foto="${esc(p.id)}">${midiaHtml(p, 900, inteira(p.midia))}${coracao()}</div>`;
  return `<article class="post" id="post-${esc(p.id)}">
    <header class="post-topo"><a href="${linkAutor}" tabindex="-1" aria-hidden="true">${retrato(autor, 48)}</a>
      <div class="post-quem"><a class="post-autor" href="${linkAutor}">${esc(autor.nome)}</a> ${selo(autor)}<small>${esc(autor.oficio)}</small>
        <small class="post-meta">${estrela(autor)}<span>${ic('map-pin')}${esc(autor.bairro)} · Uberlândia</span></small></div>
      ${meu ? '' : botaoSeguir(p.prof)}<button type="button" class="post-mais" data-menu-post="${esc(p.id)}" aria-haspopup="dialog" aria-label="Mais opções do post">${ic('ellipsis-vertical')}</button></header>
    ${meu && !assina() ? `<p class="so-voce">${ic('lock')}<span>Seu plano acabou: este post não aparece para os outros. <a href="#planos">Ver planos</a></span></p>` : ''}
    ${midia}
    <div class="post-acoes">
      <button class="acao ${p.curtiu ? 'ativo' : ''}" data-curtir="${esc(p.id)}" aria-pressed="${p.curtiu}" aria-label="Curtir, ${p.curtidas} curtidas">${ic('heart')}<span>${p.curtidas}</span></button>
      <button class="acao" data-comentar="${esc(p.id)}" aria-expanded="${abertos.has(p.id)}" aria-label="Comentar, ${p.coms.length} comentários">${ic('message-circle')}<span>${p.coms.length}</span></button>
      <button class="acao" data-compartilhar="post/${esc(p.id)}" aria-haspopup="dialog" aria-label="Compartilhar">${ic('share-2')}</button>
      <button class="acao acao-salvar ${salvo ? 'ativo-salvo' : ''}" data-salvar="${esc(p.id)}" aria-pressed="${salvo}" aria-label="${salvo ? 'Tirar dos salvos' : 'Salvar'}">${ic('bookmark')}</button></div>
    <p class="post-legenda"><strong>${esc(autor.nome)}</strong> ${esc(p.texto)}</p>
    <time class="post-quando" datetime="${esc(p.criado)}">${haQuanto(p.criado)}</time>
    ${p.coms.length ? `<button class="ver-coms" data-comentar="${esc(p.id)}">${abertos.has(p.id) ? 'Esconder comentários' : `Ver todos os ${p.coms.length} comentários`}</button>` : ''}
    ${abertos.has(p.id) ? comentariosPainel(p) : ''}</article>`;
}

// Publicidade logo abaixo de Ofertas e Agenda: 2 banners baixos lado a lado, como na tela que a parceira montou (17/12 20:04).
const linkPatro = u => /^https:\/\/[^\s"'<>]+$/.test(u || '') ? u : '';
const imgPatro = u => /^img\/[\w.-]+$/.test(u || '') ? u : linkPatro(u);
// Anúncio pago (tabela anuncios) vem primeiro; os de js/patrocinadores.js só completam a fileira de 2.
const patrocinadores = () => [...D.anuncios.map(a => ({ nome: a.nome, imagem: midiaSegura(a.imagem_url), link: a.link })), ...PATROCINADORES.slice(0, Math.max(0, 2 - D.anuncios.length))];
const faixaPatrocinadores = () => patrocinadores().length ? `<section class="patrocinadas" aria-labelledby="t-patro"><h2 id="t-patro" class="sr">Publicidade</h2>
  <div class="grade-patro">${patrocinadores().map((x, i) => {
    const rotulo = `Publicidade: ${x.nome}. ${x.frase || ''}`.trim();
    const dentro = `${imgPatro(x.imagem) ? `<img src="${esc(imgPatro(x.imagem))}" alt="${esc(rotulo)}" width="380" height="170" loading="lazy">` : `<span class="patro-sem-img"><strong>${esc(x.nome)}</strong>${esc(x.frase || '')}</span>`}
      ${x.exemplo ? '<span class="patro-exemplo">Exemplo</span>' : ''}`;
    return linkPatro(x.link) ? `<a class="patro-card" href="${esc(linkPatro(x.link))}" target="_blank" rel="noopener sponsored">${dentro}</a>`
      : !x.exemplo ? `<div class="patro-card">${dentro}</div>`
      : `<button type="button" class="patro-card" data-patro="${i}" aria-label="${esc(rotulo)}">${dentro}</button>`;
  }).join('')}</div></section>` : '';
function telaFeed() {
  const posts = postsDe('feed');
  return `<header class="topo"><a href="#feed" class="marca" aria-label="ServiçosJá, início"><img src="img/marca-branca.png" alt="" width="30" height="22"><span class="marca-nome">Serviços<span>Já</span></span></a><nav class="topo-ics" aria-label="Conversas e avisos">${botaoTopo('chat', 'Chat', 'message-circle', chatNaoLidas())}${botaoTopo('notificacoes', 'Notificações', 'bell', notifNovas())}</nav></header>
    <div class="puxar" aria-hidden="true">${ic('rotate-ccw')}</div>
    ${faixaStories()}
    <div class="feed-busca"><a class="campo-busca" href="#servicos?buscar=1">${ic('search')}<span>Procure por serviços, profissão...</span></a></div>
    <div class="atalhos"><a class="atalho atalho-ofertas" href="#ofertas">${ic('tag', 'atalho-ic')}<span><strong>Ofertas</strong><small>Descontos especiais</small></span>${ic('chevron-right', 'atalho-seta')}</a>
      <a class="atalho atalho-agenda" href="#agenda">${ic('calendar-days', 'atalho-ic')}<span><strong>Agenda</strong><small>Seus agendamentos</small></span>${ic('chevron-right', 'atalho-seta')}</a></div>
    ${faixaPatrocinadores()}
    <section class="feed" aria-labelledby="t-feed"><div class="feed-cabeca"><h2 id="t-feed">Feed de Serviços</h2><span class="tendencia" role="img" aria-label="Em alta">${ic('trending-up')}</span></div>
      ${!D.listas.has('feed') ? '<p class="vazio">Carregando…</p>' : posts.length ? posts.map(postCard).join('') + (botaoMais('feed') || '<p class="fim-feed">Você já viu tudo por aqui.</p>')
        : vazio('image', 'Ainda não há publicações. Os profissionais assinantes mostram o trabalho aqui.', '<a class="btn" href="#servicos">Procurar profissional</a>')}</section>`;
}

// ---------- stories de 24 horas (itens 31 e 32) ----------
// O banco só entrega os que estão no ar e de quem a pessoa enxerga. A cor do anel (já visto) fica guardada só neste aparelho.
const VISTOS = () => `servicosja-stories-vistos-${U?.id}`; // um por conta: outra pessoa no mesmo celular não herda os anéis apagados
let vistos = new Set();
function lerVistos() { vistos = new Set(); try { vistos = new Set(JSON.parse(localStorage.getItem(VISTOS()) || '[]')); } catch { /* aba privada: vale até fechar */ } }
function storyVisto(s) {
  if (QUEM_VIU_STORY && s.autor !== U.id && !D.storyMarcado.has(s.id)) { // no banco, para quem postou saber; uma vez por story enquanto o app está aberto
    D.storyMarcado.add(s.id); sb.rpc('ver_story', { p_story: s.id }).then(r => { if (r.error) D.storyMarcado.delete(s.id); });
  }
  if (vistos.has(s.id)) return;
  vistos = new Set([...D.stories.map(x => x.id).filter(id => vistos.has(id)), s.id]); // esquece os que já saíram do ar
  try { localStorage.setItem(VISTOS(), JSON.stringify([...vistos])); } catch { /* idem */ }
}
const storiesNoAr = () => D.stories.filter(s => s.vence > Date.now());
const roda = () => rodaDeStories(storiesNoAr(), vistos);
// O arquivo é privado: o link assinado vence junto com o story.
async function linkDoStory(s) {
  if (!D.storyUrl.has(s.id)) {
    const { data } = await sb.storage.from('stories').createSignedUrl(s.midia_path, Math.max(1, Math.floor((s.vence - Date.now()) / 1000)));
    if (data) D.storyUrl.set(s.id, data.signedUrl);
  }
  return D.storyUrl.get(s.id);
}
const escolherArquivoStory = rotulo => `<input class="sr arquivo-story" type="file" accept="image/*,video/*" aria-label="${rotulo}">`;
// A foto com o anel que abre os stories da pessoa: na fileira do feed e no perfil.
const anel = (r, tam, cls = '') => `<a class="bolinha ${r.novo ? 'bolinha-nova' : ''} ${cls}" href="#story/${esc(r.autor)}" aria-label="${r.autor === U.id ? 'Ver seu story' : `Story de ${esc(pessoa(r.autor).nome)}${r.novo ? ', novo' : ', já visto'}`}">${retrato(pessoa(r.autor), tam)}</a>`;
function faixaStories() {
  const todos = roda(), meu = todos.find(r => r.autor === U?.id);
  const bolinha = (r, nome) => `${anel(r, 54)}<span class="bolinha-nome" aria-hidden="true">${nome}</span>`;
  const seu = meu ? `<li>${bolinha(meu, 'Seu story')}<label class="bolinha-mais">${ic('plus')}${escolherArquivoStory('Postar outro story')}</label></li>`
    : `<li>${U && !U.semPerfil ? `<label class="bolinha bolinha-vazia">${ic('plus')}${escolherArquivoStory('Postar seu story')}</label>` : `<button type="button" class="bolinha bolinha-vazia" data-acao="story-entrar" aria-label="Postar seu story">${ic('plus')}</button>`}<span class="bolinha-nome" aria-hidden="true">Seu story</span></li>`;
  return `<ul class="stories" aria-label="Stories">${seu}${todos.filter(r => r !== meu).map(r => `<li>${bolinha(r, esc(pessoa(r.autor).nome.split(' ')[0]))}</li>`).join('')}</ul>`;
}
let antesDoStory = '#feed'; // Fechar volta para a tela de onde o story abriu (feed, conversa ou perfil)
let storyDeDentro = false, fechandoStory = false; // aberto a partir de outra tela do app; já mandou voltar
// Volta de verdade no histórico: trocar o endereço deixava a mesma tela duas vezes, e o Voltar do perfil pedia dois toques.
function fecharStory() { if (fechandoStory) return; fechandoStory = true; storyDeDentro ? history.back() : location.replace('#feed'); }
// Quem foi tocado primeiro e, em seguida, quem vem depois dele na fileira. O próprio story e o aberto pelo chat ou pelo perfil tocam sozinhos.
function filaDeStories(autor, id) {
  const todos = roda(), n = todos.findIndex(r => r.autor === autor); if (n < 0) return [];
  const um = id && todos[n].itens.findIndex(s => s.id === id);
  if (id) return um < 0 ? [] : [{ ...todos[n], comeco: um }];
  if (autor !== U.id && /^#(prof\/|perfil)/.test(antesDoStory)) return [todos[n]];
  return autor === U.id ? [{ ...todos[n], comeco: 0 }] : todos.slice(n).filter(r => r.autor !== U.id);
}
function telaStory(autor) {
  const id = rotaAtual()[2].get('s'), quadro = '<div class="story" id="story" data-fixo></div>';
  if (!U) return D.sessaoLida ? precisaEntrar('Story', 'Entre na sua conta para ver os stories.') : carregando('Story');
  if ($('#story') && render.ultima === location.hash) return quadro; // já aberto: quem cuida é js/stories.js
  if (!D.pronto) return carregando('Story', esc(antesDoStory));
  return filaDeStories(autor, id).length ? quadro : cabeca('Story', { voltar: esc(antesDoStory) }) + vazio('clock', 'Este story não está mais no ar. Cada story fica 24 horas.', '<a class="btn" href="#feed">Ver o feed</a>');
}
function quadroStory(itens, i) {
  const s = itens[i], a = pessoa(s.autor), meu = s.autor === U.id, nome = esc(a.nome.split(' ')[0]);
  return `<div class="story-midia"><span class="story-espera">Carregando…</span><p class="story-falha">Não deu para abrir este story. Toque para passar.</p><span class="story-tocar" aria-hidden="true">${ic('play')}</span></div>
    <button type="button" class="story-passa" data-passa="-1" aria-label="Story anterior"></button><button type="button" class="story-passa" data-passa="1" aria-label="Próximo story"></button>
    <div class="story-topo"><div class="story-barras" role="img" aria-label="Story ${i + 1} de ${itens.length}">${itens.map((_, k) => `<i class="${k < i ? 'foi' : k === i ? 'agora' : ''}"></i>`).join('')}</div>
      <div class="story-linha"><a class="story-quem" href="${meu ? '#perfil' : `#prof/${esc(s.autor)}`}">${retrato(a, 36)}<span><strong>${meu ? 'Seu story' : esc(a.nome)}</strong><small>há ${esc(quando(s.criado))}</small></span></a>
        ${s.tipo === 'video' ? `<button type="button" class="story-bt" data-som="${player.som ? 'ligado' : 'desligado'}" aria-label="${player.som ? 'Tirar som' : 'Ligar som'}">${ic('volume-2')}${ic('volume-x')}</button>` : ''}
        ${meu ? '' : `<button type="button" class="story-bt" data-menu-story="${esc(s.id)}" aria-haspopup="dialog" aria-label="Mais opções do story">${ic('ellipsis-vertical')}</button>`}
        <button type="button" class="story-bt" data-acao="fechar-story" aria-label="Fechar">${ic('x')}</button></div></div>
    <div class="story-pe">${meu ? `${QUEM_VIU_STORY ? `<button type="button" class="story-vistas" data-vistas="${esc(s.id)}" aria-haspopup="dialog">${resumoVistas(s.id)}</button>` : ''}<p>Sai do ar às ${esc(horaDe(s.vence))}</p><button type="button" class="btn btn-mini story-apagar" data-apagar-story="${esc(s.id)}">${ic('trash-2')}Apagar</button>`
      : `<form id="form-story" class="story-form" data-story="${esc(s.id)}" data-para="${esc(s.autor)}"><label class="sr" for="resposta-story">Responder a ${nome}</label><input id="resposta-story" name="texto" autocomplete="off" maxlength="2000" enterkeyhint="send" placeholder="Responder a ${nome}…"><button class="btn btn-redondo" type="submit" aria-label="Enviar resposta">${ic('send')}</button></form>
        ${QUEM_VIU_STORY ? `<button type="button" class="story-bt story-curtir" data-curtir-story="${esc(s.id)}" aria-pressed="${D.storyCurti.has(s.id)}" aria-label="Curtir o story de ${nome}">${ic('heart')}${ic('heart-cheio')}</button>` : ''}`}</div>`;
}
// Quem viu, curtiu e comentou: o banco só entrega a quem postou (supabase/fase8-stories-parceira-24-12.sql).
const contaVistas = gente => [['eye', gente.filter(g => g.viu).length, 'visualização', 'visualizações'], ['heart', gente.filter(g => g.curtiu).length, 'curtida', 'curtidas'],
  ['message-circle', gente.reduce((n, g) => n + g.textos.length, 0), 'comentário', 'comentários']];
function resumoVistas(id) {
  const gente = D.vistas.get(id);
  if (!gente?.length) return `${ic('eye')}<span>${gente ? 'Ninguém viu ainda' : 'Carregando quem viu…'}</span>`;
  return `<span class="vistas-rostos" aria-hidden="true">${gente.slice(0, 3).map(g => retrato(pessoa(g.id), 30)).join('')}</span>${contaVistas(gente).map(([i, n, um, varios]) => `<span class="vistas-n">${ic(i)}${n}<span class="sr"> ${n === 1 ? um : varios}</span></span>`).join('')}${ic('chevron-right', 'vistas-seta')}`;
}
function listaVistas(id) {
  const gente = D.vistas.get(id);
  if (!gente?.length) return `<p class="folha-txt">${gente ? 'Ninguém viu ainda. Quem abrir o seu story aparece aqui.' : 'Carregando…'}</p>`;
  return `<ul class="vistas-conta">${contaVistas(gente).map(([i, n, um, varios]) => `<li>${ic(i)}<strong>${n}</strong> ${n === 1 ? um : varios}</li>`).join('')}</ul>
    <ul class="vistas-lista">${gente.map(g => { const p = pessoa(g.id); return `<li><a href="#prof/${esc(g.id)}">${retrato(p, 44)}<span class="vistas-quem"><strong>${esc(p.nome)}</strong>${g.textos.map(t => `<span>${esc(t)}</span>`).join('')}</span>${g.curtiu ? `<span class="vistas-curtiu" role="img" aria-label="Curtiu">${ic('heart-cheio')}</span>` : ''}</a></li>`; }).join('')}</ul>
    <p class="folha-txt">Só você vê esta lista. Os comentários também estão no chat.</p>`;
}
// O coração muda no toque. Tocou de novo antes de o banco responder: no fim vale o último toque.
async function curtirStory(b) {
  const id = b.dataset.curtirStory, cheio = () => b.getAttribute('aria-pressed') === 'true', antes = cheio();
  b.setAttribute('aria-pressed', !antes);
  if (b.gravando) return;
  b.gravando = true;
  let gravou = antes;
  while (cheio() !== gravou) {
    const quer = cheio(), { data, error } = await sb.rpc('ver_story', { p_story: id, p_curtiu: quer });
    if (error || !data) { b.setAttribute('aria-pressed', gravou); avisar(error ? traduz(error) : 'Este story não está mais no ar.'); break; }
    gravou = quer; D.storyCurti[quer ? 'add' : 'delete'](id);
  }
  b.gravando = false; atualizar();
}
// O story aberto não é redesenhado: quando o banco responde, só estes dois pedaços mudam, e só se o texto mudou, para não perder o toque.
function pintarVistas() {
  for (const [el, html] of [[$('.story-vistas'), resumoVistas], [$('#quem-viu'), listaVistas]]) {
    const novo = el && html(el.dataset.vistas); if (el && el.pintado !== novo) { el.innerHTML = novo; el.pintado = novo; }
  }
}
ligarStories({ fila: filaDeStories, quadro: quadroStory, link: linkDoStory, visto: storyVisto, noAr: s => storiesNoAr().some(x => x.id === s.id), fechar: fecharStory });
// A pessoa vê a foto ou o vídeo antes de postar.
const STORY_SEG = 60;
function escolherStory(f) {
  if (!comConta()) return;
  if (!/^(image|video)\//.test(f.type)) return avisar('Escolha uma foto ou um vídeo.');
  if (f.size > LIMITE_ARQUIVO) return avisar('Arquivo grande demais: até 20 MB.');
  const url = URL.createObjectURL(f), foto = f.type.startsWith('image/'); anexo = { f, url };
  abrirFolha('Seu story', `${foto ? quadroDeCorte(url, 'story') : previaAnexo(f, url)}<p class="folha-txt">Quem tem conta no ServiçosJá vê por 24 horas. Depois some sozinho.</p>
    <button type="button" class="btn btn-grande" data-acao="postar-story">${ic('circle-plus')}Postar story</button>`);
  if (foto) anexo.corte = cortarNaFolha('story');
}
async function postarStory() {
  const a = anexo, v = $('#folha video'); if (!a) return;
  if (v && !v.duration) await new Promise(r => { v.onloadedmetadata = v.onerror = r; setTimeout(r, 5000); v.load(); }); // o iPhone pode ainda não ter lido
  if (a !== anexo) return; // fechou a prévia enquanto lia
  const dur = v?.duration, area = a.corte?.area(); fecharFolha();
  if (v && !Number.isFinite(dur)) return avisar('Não deu para ler este vídeo. Escolha outro.');
  if (dur > STORY_SEG + 1) return avisar(`O vídeo do story vai até ${STORY_SEG} segundos. Este tem ${Math.round(dur)}.`);
  avisar('Enviando…');
  const video = a.f.type.startsWith('video/'), arq = video ? a.f : await fotoPronta(a.f, 1600, area), balde = sb.storage.from('stories'); if (!arq) return;
  const path = `${U.id}/${Date.now()}.${extensao(arq)}`, up = await balde.upload(path, arq, { contentType: arq.type, cacheControl: '60' });
  if (up.error) return avisar('Não deu para enviar. Confira a internet.');
  const { error } = await sb.from('stories').insert({ tipo: video ? 'video' : 'foto', midia_path: path });
  if (error) { balde.remove([path]); return avisar(traduz(error)); }
  location.hash = '#feed'; await atualizar(); avisar('Seu story está no ar por 24 horas.');
}
// Arquivo de story que já saiu do ar: ninguém abre mais, e o aparelho do dono tira da pasta quando abre o app.
// shortcut: quem não volta ao app deixa o arquivo guardado (fechado para todos); se pesar, uma tarefa no servidor limpa.
async function limparStories() {
  if (!U || U.semPerfil) return;
  const de = U.id, balde = sb.storage.from('stories'), [no, arqs] = await Promise.all([sb.from('stories').select('midia_path').eq('autor', de), balde.list(de, { limit: 100 })]);
  if (no.error || arqs.error) return;
  const noAr = new Set(no.data.map(s => s.midia_path)); // 1 hora de folga: pode haver um envio em andamento
  const velhos = arqs.data.filter(a => parseInt(a.name, 10) < Date.now() - 36e5).map(a => `${de}/${a.name}`).filter(x => !noAr.has(x));
  if (velhos.length) await balde.remove(velhos);
}
const menuStory = s => abrirFolha('Opções do story', opcoes([['flag', 'Denunciar', `data-denunciar="story/${esc(s.id)}"`, true], ['ban', `Bloquear ${primeiroNome(s.autor)}`, `data-bloquear="${esc(s.autor)}"`, true]]));

// ---------- salvos e favoritos ----------
// Só o que está no feed (plano em dia), do mais novo para o mais velho; o número do Acesso Rápido é o total da mesma lista.
const LISTAS = {
  salvos: ['Salvos', 'Só você vê esta lista', 'bookmark', p => D.salvos.has(p.id), 'Nada salvo ainda. No feed, toque na fitinha embaixo do post para guardar aqui.'],
  favoritos: ['Favoritos', 'Os posts que você curtiu', 'heart', p => p.curtiu, 'Você ainda não curtiu nenhum post. Dois toques na foto curtem.'],
};
function telaLista(qual) {
  const [titulo, sub, icone, , nada] = LISTAS[qual];
  if (!U) return D.sessaoLida ? precisaEntrar(titulo, 'Entre na sua conta para ver esta lista.') : carregando(titulo, '#perfil');
  const posts = postsDe(qual).filter(LISTAS[qual][3]);
  return cabeca(titulo, { voltar: '#perfil', sub }) + (!D.listas.has(qual) ? '<p class="vazio">Carregando…</p>' : posts.length ? posts.map(postCard).join('') + botaoMais(qual) : vazio(icone, nada, '<a class="btn" href="#feed">Ver o feed</a>'));
}

// ---------- comentários que a pessoa deixou: tocar abre o post naquele comentário ----------
function telaMeusComentarios() {
  if (!U) return D.sessaoLida ? precisaEntrar('Comentários', 'Entre na sua conta para ver os seus comentários.') : carregando('Comentários', '#perfil');
  const lista = D.meusComs?.lista;
  return cabeca('Comentários', { voltar: '#perfil', sub: 'O que você comentou nos posts' }) + (!lista ? '<p class="vazio">Carregando…</p>' : !lista.length ? vazio('message-circle', 'Você ainda não comentou nenhum post.', '<a class="btn" href="#feed">Ver o feed</a>')
    : `<ul class="lista-notif">${lista.map(c => { const dono = pessoa(c.dono), mini = c.tipo === 'foto' && midiaSegura(c.midia_url);
      return `<li class="notif"><a class="notif-txt meu-com" href="#post/${esc(c.post)}?c=${esc(c.id)}">${retrato(dono, 44)}<span><strong>${esc(c.texto)}</strong><small>${c.resposta ? 'Resposta no' : 'No'} ${c.dono === U.id ? 'seu post' : `post de ${esc(dono.nome)}`} · há ${esc(quando(c.criado))}</small></span>${mini ? `<img class="notif-mini" src="${esc(mini)}" alt="" loading="lazy">` : ''}</a></li>`; }).join('')}</ul>`);
}

// ---------- um post só: link compartilhado, foto do portfólio e notificação ----------
let antesDoPost = '#feed'; // Voltar leva para a tela de onde o post abriu
function telaPost(id) {
  const chave = `post:${id}`, [p] = postsDe(chave), topo = cabeca('Publicação', { voltar: esc(antesDoPost) });
  if (UUID.test(id || '') && !(D.pronto && D.listas.has(chave))) return carregando('Publicação', esc(antesDoPost));
  return topo + (p ? postCard(p) : vazio('image', 'Este post não está mais no ar.', '<a class="btn" href="#feed">Ver o feed</a>'));
}

// ---------- vídeos em tela cheia ----------
let veioDe = '#feed'; // Fechar volta para a tela de onde o vídeo abriu
function telaReels() {
  const videos = postsDe('videos').filter(p => p.tipo === 'video' && p.midia && !D.escondidos.has(p.id));
  const vel = v => `${virgula(v)}x`, nomeVel = VELOCIDADES.find(([v]) => v === player.velocidade)[1];
  return `<div class="reels ${D.listas.get('videos')?.fim === false ? 'reels-mais' : ''}" id="reels">
    <div class="reels-topo"><strong>Vídeos</strong><div class="reels-ajustes">${!videos.length ? '' : `
      <button type="button" class="reels-bt ${player.som ? '' : 'reels-mudo'}" data-acao="som">${ic(player.som ? 'volume-2' : 'volume-x')}<span>${player.som ? 'Tirar som' : 'Ligar som'}</span></button>
      <button type="button" class="reels-bt" data-acao="vel-abrir" aria-expanded="${player.menu}" aria-label="Velocidade: ${nomeVel}">${ic('gauge')}<span>${vel(player.velocidade)}</span></button>`}
      <a class="reels-bt" href="${esc(veioDe)}">${ic('x')}<span>Fechar</span></a></div>
      ${player.menu ? `<div class="reels-vel" role="group" aria-label="Velocidade do vídeo">${VELOCIDADES.map(([v, nome]) =>
        `<button type="button" data-vel="${v}" aria-pressed="${v === player.velocidade}"><strong>${vel(v)}</strong>${nome}</button>`).join('')}</div>` : ''}</div>
    ${!D.pronto || !D.listas.has('videos') ? '<p class="reels-espera">Carregando…</p>' : !videos.length ? vazio('video', 'Nenhum vídeo ainda.') : videos.map((p, i) => {
      const a = pessoa(p.prof), meu = p.prof === U?.id, salvo = D.salvos.has(p.id);
      return `<article class="reel" id="reel-${p.id}" aria-label="Vídeo ${i + 1} de ${videos.length}: ${esc(a.nome)}">
        <div class="reel-player" data-fixo data-post="${esc(p.id)}" tabindex="0" role="button" aria-label="Pausar ou continuar o vídeo">
          <video class="reel-img" src="${esc(p.midia)}" muted playsinline loop preload="metadata" data-auto></video>
          <span class="reel-sinal s-parado" aria-hidden="true">${ic('play')}</span><span class="reel-sinal s-curtir" aria-hidden="true">${ic('heart-cheio')}</span>
          <span class="reel-sinal s-voltar" aria-hidden="true">${ic('chevrons-left')}5 s</span><span class="reel-sinal s-adiantar" aria-hidden="true">${ic('chevrons-right')}5 s</span>
          <span class="reel-sinal s-rapido" aria-hidden="true">2x${ic('chevrons-right')}</span></div>
        <div class="reel-info"><a class="reel-autor" href="${meu ? '#perfil' : `#prof/${p.prof}`}">${retrato(a, 40)}<strong>${esc(a.nome)}</strong> ${selo(a)}</a>
          <p>${esc(p.texto)}</p>${meu ? '' : `<a class="btn btn-mini" href="#chat/${p.prof}">${ic('message-circle')}Enviar mensagem</a>`}</div>
        <div class="reel-acoes">
          <button class="acao ${p.curtiu ? 'ativo' : ''}" data-curtir="${esc(p.id)}" aria-pressed="${p.curtiu}">${ic('heart')}<span>Curtir</span><small>${p.curtidas}</small></button>
          <button class="acao" data-comentar="${esc(p.id)}" aria-expanded="${abertos.has(p.id)}">${ic('message-circle')}<span>Comentar</span><small>${p.coms.length}</small></button>
          <button class="acao ${salvo ? 'ativo-salvo' : ''}" data-salvar="${esc(p.id)}" aria-pressed="${salvo}">${ic('bookmark')}<span>${salvo ? 'Salvo' : 'Salvar'}</span></button>
          <button class="acao" data-compartilhar="post/${esc(p.id)}" aria-haspopup="dialog">${ic('share-2')}<span>Compartilhar</span></button>
          <button class="acao" data-menu-post="${esc(p.id)}" aria-haspopup="dialog">${ic('ellipsis')}<span>Mais</span></button></div>
        <div class="reel-tempo" data-fixo><input type="range" min="0" max="1000" step="1" value="0" aria-label="Tempo do vídeo"><output aria-hidden="true"></output></div>
        ${abertos.has(p.id) ? `<div class="reel-comentarios">${comentariosPainel(p)}</div>` : ''}
      </article>`;
    }).join('')}</div>`;
}

// ---------- Ofertas da Semana ----------
function ofertaCard(o) {
  const a = pessoa(o.profissional), meu = o.profissional === U?.id, m = midiaSegura(o.midia_url);
  return `<article class="oferta"><a href="${meu ? '#perfil' : `#prof/${o.profissional}`}" class="oferta-link">
    <span class="oferta-foto">${m ? (o.midia_tipo === 'video' ? `<video src="${esc(m)}#t=0.1" preload="metadata" muted playsinline loop autoplay></video>` : `<img src="${esc(m)}" alt="" loading="lazy">`) : ic('tag', 'ic-grande')}
      ${o.desconto ? `<span class="oferta-desconto">-${Number(o.desconto)}%</span>` : ''}
      <span class="oferta-validade">${ic('clock')}Até ${esc(dataDeIso(o.valida_ate).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }))}</span></span>
    <span class="oferta-corpo"><strong>${esc(o.titulo)}</strong><small>${esc(o.texto)}</small><b class="oferta-preco">${o.desconto ? `${Number(o.desconto)}% de desconto` : o.preco == null ? '' : Number(o.preco) === 0 ? 'Grátis' : reais(Number(o.preco))}</b>
      <span class="oferta-autor">${retrato(a, 28)}<span><b>${esc(a.nome)}</b>${estrela(a)}</span></span></span></a></article>`;
}
function telaOfertas() {
  return cabeca('Ofertas da Semana', { sub: 'Aproveite descontos especiais!', cor: 'cabeca-laranja',
      direita: modo() === 'profissional' ? `<a class="cabeca-bt" href="#publicar/oferta">${ic('plus')}Publicar</a>` : `<span class="cabeca-ic">${ic('tag')}</span>` })
    + (D.ofertas.length ? `<div class="grade-ofertas">${D.ofertas.map(ofertaCard).join('')}</div>`
      : vazio('tag', D.pronto ? 'Nenhuma oferta esta semana.' : 'Carregando…', modo() === 'profissional' ? '<a class="btn" href="#publicar/oferta">Publicar oferta</a>' : ''));
}

// ---------- serviços e busca ----------
const meuBairro = () => U?.bairro || 'Centro';
const linhaProf = p => `<li><a href="#prof/${p.id}">${retrato(p, 56)}<span class="prof-info"><strong>${esc(p.nome)} ${selo(p)}</strong>
  <small>${esc(p.oficio)}</small><span class="prof-meta">${estrela(p)}<small>(${p.avaliacoes})</small><span>${ic('map-pin')}${p.km ? virgula(p.km) + ' km' : 'No seu bairro'}</span></span></span>
  ${p.aPartir ? `<span class="prof-preco"><small>a partir de</small><b>${reais(p.aPartir)}</b></span>` : ''}</a></li>`;
function telaServicos(arg) {
  if (arg) {
    const c = cat(arg); if (!c) return cabeca('Serviços', { voltar: '#servicos' }) + vazio('search', 'Categoria não encontrada.');
    const ps = sugerir(profs(), BAIRROS, { categoria: c.id, bairro: meuBairro() });
    return cabeca(esc(c.nome), { voltar: '#servicos' }) + `<div class="conteudo">
      <div class="chips" aria-label="Tipos de serviço">${c.subs.map(([s]) => `<span class="chip">${esc(s)}</span>`).join('')}</div>
      ${ps.length ? `<ul class="lista-profs">${ps.map(linhaProf).join('')}</ul>`
        : vazio('search', D.pronto ? 'Ainda não tem profissional desta categoria. Conhece alguém? Indique o ServiçosJá.' : 'Carregando…')}</div>`;
  }
  return cabeca('Todos os Serviços', { extra: `<label class="cabeca-busca"><span class="sr">Buscar serviços</span>${ic('search')}<input id="busca" type="search" placeholder="Buscar serviços..." autocomplete="off"></label>` })
    + `<div id="resultados"></div>
    <ul class="lista-cats">${CATEGORIAS.map(c => { const n = profs().filter(p => p.cat === c.id).length;
      return `<li><details><summary><span class="cat-ic" style="--h:${c.matiz}">${ic(c.icone)}</span><span class="cat-txt"><strong>${esc(c.nome)}</strong><small>${n ? `${n} profissiona${n > 1 ? 'is' : 'l'}` : `${c.subs.length} categorias`}</small></span>${ic('chevron-down', 'seta')}</summary>
      <div class="cat-grupos">${c.subs.map(([s, itens]) => `<details class="cat-sub"><summary><span>${esc(s)}</span><small>${itens.length}</small>${ic('chevron-down', 'seta')}</summary>
        <div class="cat-subs">${itens.map(i => `<a href="#servicos/${c.id}">${esc(i)}</a>`).join('')}</div></details>`).join('')}
        <a class="cat-todos" href="#servicos/${c.id}">Ver profissionais ${ic('chevron-right')}</a></div></details></li>`; }).join('')}</ul>`;
}

// Últimas pesquisas (só com conta). Conta como pesquisa: Enter, limpar o campo ou sair da tela, o que inclui tocar num resultado.
let buscaLonga = ''; // o que estava escrito antes de a pessoa apagar
function guardarBusca(termo = '') {
  const t = termo.trim(); buscaLonga = t; // apagar letra por letra depois do Enter não guarda os pedaços
  if (t.length < 2 || !U || U.semPerfil) return;
  const dono = U.id;
  fila = fila.then(() => U?.id === dono && sb.rpc('guardar_busca', { p_termo: t })).then(({ error }) => { if (error) console.warn(error.message); }, e => console.warn(e.message)); // na fila: a próxima leitura já vem com ela
}
function telaHistorico() {
  if (!U) return D.sessaoLida ? precisaEntrar('Histórico', 'Entre na sua conta para ver as suas pesquisas.') : carregando('Histórico', '#perfil');
  const lista = D.buscas;
  return cabeca('Histórico', { voltar: '#perfil', sub: 'Só você vê', direita: lista?.length ? '<button type="button" class="cabeca-pill" data-acao="limpar-buscas" aria-label="Limpar tudo">Limpar</button>' : '' })
    + (!lista ? '<p class="vazio">Carregando…</p>' : !lista.length ? vazio('history', 'Você ainda não pesquisou nada. O que você procurar em Serviços aparece aqui.', '<a class="btn" href="#servicos?buscar=1">Procurar serviço</a>')
      : `<ul class="lista-links lista-buscas">${lista.map(b => `<li><a href="#servicos?busca=${esc(encodeURIComponent(b.termo))}">${ic('history')}<span>${esc(b.termo)}</span></a><button type="button" class="busca-tirar" data-tirar-busca="${esc(b.id)}" aria-label="Tirar ${esc(b.termo)} do histórico">${ic('x')}</button></li>`).join('')}</ul>`);
}

// Quem pôs essa palavra nas suas (Seus dados): o banco devolve só de quem é, nunca a palavra. A pergunta sai quando a pessoa para de escrever.
let achados = { termo: null, ids: [], veio: false }, esperaBanco;
function esquecerAchados() { clearTimeout(esperaBanco); achados = { termo: null, ids: [], veio: false }; }
function perguntarAoBanco(t, r) {
  clearTimeout(esperaBanco);
  esperaBanco = setTimeout(async () => {
    const pedido = achados = { termo: t, ids: [], veio: false };
    const { data, error } = await sb.rpc('achar_por_palavra', { p_termos: [...new Set([t, r.certa])], p_iguais: r.iguais });
    if (error) console.warn(error.message); // sem o banco, vale o que o app já sabe
    if (achados !== pedido) return; // já é outra busca ou outra conta
    achados = { termo: t, ids: data || [], veio: true };
    const campo = $('#busca'); if (campo?.value.trim() === t) buscar(t);
  }, 300);
}
// js/busca.js decide quem aparece e em que ordem. shortcut: até 30 pessoas; passou disso, trazer aos poucos como o feed.
function buscar(txt) {
  const t = txt.trim(), out = $('#resultados'); if (!out) return;
  if (t.length < 2) { clearTimeout(esperaBanco); $('.lista-cats')?.removeAttribute('hidden'); out.innerHTML = ''; return; }
  const meu = achados.termo === t, r = procurar(t, profs(), meu ? achados.ids : []), pronto = D.pronto && meu && achados.veio;
  if (!meu) perguntarAoBanco(t, r);
  const profissao = l => `<li><a href="#servicos/${l.cat.id}"><span class="cat-ic" style="--h:${l.cat.matiz}">${ic(l.cat.icone)}</span><span>${esc(l.nome)} <small>${esc(l.cat.nome)}</small></span></a></li>`;
  const gente = lista => lista.map(p => `<li><a href="#prof/${p.id}">${retrato(p, 40)}<span>${esc(p.nome)} ${selo(p)} <small>${esc(p.oficio)}</small></span></a></li>`).join(''), recado = x => `<li class="vazio" role="status">${x}</li>`;
  const existe = ['certo', 'parte'].includes(r.nivel), nada = !r.gente.length && !existe;
  $('.lista-cats')?.toggleAttribute('hidden', !(nada && pronto));
  const area = r.gente.length || !existe || !pronto ? [] : sugerir(profs().filter(p => r.linhas.some(l => l.cat.id === p.cat)), BAIRROS, { bairro: meuBairro() }).slice(0, 4);
  out.innerHTML = `<ul class="lista-resultados">${existe ? r.linhas.slice(0, r.gente.length ? 3 : 6).map(profissao).join('') : ''}${gente(r.gente.slice(0, 30))}${
    r.gente.length ? '' : !pronto ? recado('Procurando…') : existe ? recado(`Ninguém daqui faz isso ainda.${area.length ? ' Da mesma área:' : ''}`) + gente(area)
      : recado(`Não achei “${esc(t)}”. ${r.linhas.length ? 'O mais perto que tem:' : 'Veja o que já tem no app:'}`) + r.linhas.slice(0, 6).map(profissao).join('')}</ul>`;
}

// ---------- perfil (do profissional e o seu), no desenho do Figma dela ----------
function perfilTopo(p, { capa, botao, numeros, local, nota, meu }) {
  const story = U && roda().find(r => r.autor === p.id); // com story no ar, a foto ganha o anel do feed e abre o story
  return `<section class="perfil"><div class="perfil-capa">${capa ? midiaHtml(capa, 900) : ''}<div class="perfil-topo"><button class="perfil-voltar" data-acao="voltar">Voltar</button><button type="button" class="perfil-voltar perfil-ic" data-compartilhar="prof/${esc(p.id)}" aria-haspopup="dialog" aria-label="Compartilhar perfil">${ic('share-2')}</button>
    ${meu ? `<a class="perfil-voltar" href="#config">${ic('settings')}Configurações</a>` : `<button type="button" class="perfil-voltar perfil-ic" data-menu-pessoa="${esc(p.id)}" aria-haspopup="dialog" aria-label="Mais opções do perfil">${ic('ellipsis-vertical')}</button>`}</div>${meu ? `<label class="perfil-foto-bt perfil-capa-bt">${ic('camera')}<input class="sr" type="file" id="arquivo-capa" accept="image/*" aria-label="Trocar a capa"></label>` : ''}</div>
    <div class="perfil-corpo">${meu ? '' : botaoSeguir(p.id)}<span class="perfil-foto">${story ? anel(story, 100, 'bolinha-perfil') : retrato(p, 112)}${meu ? `<label class="perfil-foto-bt">${ic('camera')}<input class="sr" type="file" id="arquivo-foto" accept="image/*" aria-label="${p.foto ? 'Trocar' : 'Pôr'} foto de perfil"></label>` : ''}</span>
      <h1>${esc(p.nome)} ${selo(p)}</h1>${p.oficio ? `<p class="perfil-oficio">${esc(p.oficio)}</p>` : ''}
      ${nota || ''}<p class="perfil-local">${local}</p>${botao}
      ${numeros ? `<dl class="numeros">${numeros.map(([t, v]) => `<div><dd>${v}</dd><dt>${t}</dt></div>`).join('')}</dl>` : ''}</div></section>`;
}
const galeria = posts => posts.some(x => x.midia) ? `<div class="galeria">${posts.filter(x => x.midia).map(x => `<a class="gal-item" href="#${x.tipo === 'video' ? 'reels' : 'post'}/${esc(x.id)}" aria-label="Abrir ${x.tipo === 'video' ? 'o vídeo' : 'a publicação'}: ${esc(x.texto.slice(0, 60))}">${midiaHtml(x, 360)}${x.tipo === 'video' || x.fotos.length ? `<span class="gal-play">${ic(x.fotos.length ? 'images' : 'play')}</span>` : ''}<span class="gal-conta">${ic('heart')}${x.curtidas}</span></a>`).join('')}</div>` : '';
// A capa que a pessoa escolheu; sem ela, a primeira foto do portfólio.
const capaDe = (p, chave) => p.capa ? { midia: p.capa } : postsDe(chave).find(x => x.midia);
// Quem ainda não escreveu a bio continua com a frase pronta; o preço aparece nos dois casos.
function bioDe(p) {
  const preco = p.aPartir ? `A partir de ${reais(p.aPartir)}${p.garantia ? `, com ${p.garantia >= 365 ? '1 ano' : p.garantia + ' dias'} de garantia` : ''}.` : '';
  return p.bio ? `<p class="perfil-bio">${esc(p.bio)}${preco ? `\n${preco}` : ''}</p>` : `<p class="perfil-bio">${esc(p.oficio)} no bairro ${esc(p.bairro)}, em Uberlândia. ${preco}</p>`;
}
const portfolio = (chave, nada) => !D.listas.has(chave) ? '<p class="vazio">Carregando…</p>' : (galeria(postsDe(chave)) || `<p class="vazio">${nada}</p>`) + botaoMais(chave);
function telaProf(id) {
  const p = pessoa(id);
  if (!p) return D.pronto ? cabeca('Perfil', { voltar: '#servicos' }) + vazio('user', 'Profissional não encontrado.') : carregando('Perfil');
  if (id === U?.id) { setTimeout(() => location.replace('#perfil')); return ''; }
  const chave = `pessoa:${id}`, avs = D.avaliacoes.filter(a => a.profissional === id);
  const km = distanciaKm(BAIRROS, meuBairro(), p.bairro);
  const podeAvaliar = U && D.agenda.some(a => a.cliente === U.id && a.profissional === id) && !avs.some(a => a.autor === U.id);
  return perfilTopo(p, {
    capa: capaDe(p, chave),
    nota: `<p class="perfil-nota">${estrela(p)} <span>(${p.avaliacoes} avaliações)</span></p>`,
    local: `<span>${ic('map-pin')}Bairro ${esc(p.bairro)} · ${km ? virgula(km) + ' km' : 'perto de você'}</span>`,
    botao: `<div class="perfil-botoes"><a class="btn btn-grande" href="#chat/${id}">${ic('message-circle')}Enviar mensagem</a>
      ${p.whatsapp ? `<a class="btn btn-grande btn-claro" href="${esc(linkWhatsapp(p.whatsapp, OLA_WHATS))}" target="_blank" rel="noopener">${ic('phone')}Chamar no WhatsApp</a>` : ''}</div>`,
    numeros: [['Publicações', D.listas.get(chave)?.total ?? 0], ['Seguidores', D.seguindo.filter(s => s.seguido === id).length], ['Seguindo', D.seguindo.filter(s => s.seguidor === id).length], ['Avaliações', p.avaliacoes]],
  }) + bioDe(p) + `
    <section class="bloco" aria-labelledby="t-port"><h2 id="t-port" class="bloco-titulo">${ic('briefcase')}Portfólio</h2>
      ${portfolio(chave, 'Ainda sem fotos no portfólio.')}</section>
    <section class="bloco" aria-labelledby="t-av"><div class="bloco-linha"><h2 id="t-av" class="bloco-titulo">${ic('star-cheia', 'estrela')}Avaliações (${p.avaliacoes})</h2>${p.avaliacoes ? `<span class="nota-grande">${virgula(p.nota.toFixed(1))}</span>` : ''}</div>
      ${podeAvaliar ? `<form id="form-avaliar" class="form cartao" data-prof="${id}"><p class="form-titulo">Como foi o serviço?</p>
        <label>Nota<select name="nota">${[5, 4, 3, 2, 1].map(n => `<option value="${n}">${n} estrela${n > 1 ? 's' : ''}</option>`).join('')}</select></label>
        <label>Comentário<input name="texto" maxlength="500" autocomplete="off"></label><button class="btn" type="submit">Mandar avaliação</button></form>` : ''}
      ${avs.length ? `<ul class="avaliacoes">${avs.map(a => { const n = pessoa(a.autor)?.nome || 'Cliente'; return `<li><span class="logo logo-roxo" style="--t:40px">${esc(iniciais(n))}</span><div><strong>${esc(n)}</strong> <span class="estrelas" role="img" aria-label="${a.nota} de 5 estrelas">${ic('star-cheia', 'estrela').repeat(a.nota)}</span>${a.texto ? `<p>${esc(a.texto)}</p>` : ''}</div></li>`; }).join('')}</ul>`
        : '<p class="vazio">Ainda sem avaliações. Só avalia quem fechou serviço pelo app.</p>'}</section>`;
}

const OLA_WHATS = 'Olá! Vi seu perfil no ServiçosJá.';

// ---------- chat com texto, áudio, orçamento e pagamento ----------
const conversaCom = id => D.msgs.filter(m => outroDe(m) === id);
let filtroChat = '';
function telaChatLista() {
  if (!U) return precisaEntrar('Conversas', 'Entre na sua conta para conversar com os profissionais.');
  const ids = [...new Set(D.msgs.slice().reverse().map(outroDe))].filter(id => pessoa(id).nome.toLowerCase().includes(filtroChat.toLowerCase()));
  const linha = id => {
    const ms = conversaCom(id), ult = ms[ms.length - 1], outro = pessoa(id), novas = ms.filter(m => m.para === U.id && !m.lida).length;
    const deMim = ult.de === U.id ? 'Você: ' : '';
    const resumo = ult.tipo === 'orcamento' ? `Orçamento: ${reais(Number(ult.orcamento?.valor) || 0)}${ult.orcamento?.pago ? ' · pago' : ''}` : deMim + (ult.tipo === 'audio' ? `Áudio (${mmss(ult.dur)})` : ult.tipo === 'foto' ? 'Foto' : ult.tipo === 'video' ? 'Vídeo' : ult.texto);
    return `<li><a href="#chat/${id}" class="${novas ? 'nao-lida' : ''}"><span class="avatar-online">${retrato(outro, 52)}</span>
      <span class="chat-txt"><strong>${esc(outro.nome)}</strong><small>${esc(resumo)}</small></span>
      <span class="chat-lado"><small>${esc(horaDe(ult.criado))}</small>${novas ? `<span class="conta-azul">${novas}</span>` : ''}</span></a></li>`;
  };
  return cabeca('Conversas', { direita: `<a class="cabeca-pill" href="#feed">Voltar</a>`, voltar: '',
      extra: `<label class="cabeca-busca"><span class="sr">Buscar conversas</span>${ic('search')}<input id="busca-chat" type="search" placeholder="Buscar conversas..." autocomplete="off" value="${esc(filtroChat)}"></label>` })
    + (!ids.length ? vazio('message-circle', filtroChat ? 'Nenhuma conversa com esse nome.' : !D.pronto ? 'Carregando…' : 'Nenhuma conversa ainda. Abra o perfil de um profissional e toque em “Enviar mensagem”.', filtroChat ? '' : '<a class="btn" href="#servicos">Procurar profissional</a>')
      : `<h2 class="secao-chat">Todas as conversas</h2><ul class="lista-chat">${ids.map(linha).join('')}</ul>`);
}

const orcValido = o => o && ehTexto(o.servico) && ehNum(Number(o.valor)) && ISO.test(o.data) && HORA.test(o.hora);
function bolhaOrc(m, souPro) {
  const o = m.orcamento, meu = m.de === U.id;
  if (!orcValido(o)) return '';
  return `<article class="orc ${meu ? 'orc-eu' : ''}"><header>${ic('receipt-text')}Orçamento</header>
    <p class="orc-servico">${esc(o.servico)}</p>
    <dl><div><dt>Dia</dt><dd>${esc(dataCurta(o.data))}, ${esc(o.hora)}</dd></div><div><dt>Valor</dt><dd class="orc-valor">${reais(Number(o.valor))}</dd></div></dl>
    ${o.pago ? `<p class="orc-pago">${ic('circle-check')}Pago · está na agenda</p>`
      : meu || souPro ? '<p class="orc-espera">Esperando o cliente aceitar e pagar</p>'
      : `<a class="btn" href="#pagar/${m.id}">Aceitar e pagar</a>`}</article>`;
}
const bolhaAudio = m => `<div class="msg msg-audio ${m.de === U.id ? 'msg-eu' : ''}"><div class="audio">
  <button class="audio-play" type="button" data-audio="${esc(m.id)}" data-path="${esc(m.audio_path)}" data-dur="${m.dur}" aria-label="Ouvir áudio de ${mmss(m.dur)}">${ic('play')}</button>
  <span class="audio-barra"><span class="audio-feito"></span></span><span class="audio-tempo">${mmss(m.dur)}</span></div><small>${esc(horaDe(m.criado))}</small></div>`;

// Foto e vídeo do chat: arquivo privado, aberto com link assinado; o banco só assina para as duas pessoas da conversa.
function bolhaMidia(m) {
  const url = D.midiaUrl.get(m.midia_path);
  return `<div class="msg msg-midia ${m.de === U.id ? 'msg-eu' : ''}">${!url ? '<span class="msg-espera">Carregando…</span>'
    : m.tipo === 'video' ? `<video src="${esc(url)}#t=0.1" controls playsinline preload="metadata"></video>`
    : `<button type="button" data-ver-foto="${esc(m.midia_path)}" aria-label="Abrir a foto"><img src="${esc(url)}" alt="Foto da conversa" width="240" height="240"></button>`}<small>${esc(horaDe(m.criado))}</small></div>`;
}

// Resposta a story: a miniatura abre o story enquanto ele está no ar.
function citaStory(m) {
  const s = storiesNoAr().find(x => x.id === m.story), url = s && D.storyUrl.get(s.id);
  const quem = m.de === U.id ? `Você respondeu ao story de ${primeiroNome(m.para)}` : 'Respondeu ao seu story';
  return url ? `<a class="msg-story" href="#story/${esc(s.autor)}?s=${esc(s.id)}">${s.tipo === 'video' ? `<video src="${esc(url)}#t=0.1" preload="metadata" muted playsinline></video>` : `<img src="${esc(url)}" alt="" width="48" height="72">`}<span>${quem}</span></a>`
    : `<span class="msg-story"><span>${quem}${s ? '' : ', que já saiu do ar'}</span></span>`;
}

let orcAberto = false;
function telaChat(id) {
  if (!U) return precisaEntrar('Conversa', 'Entre na sua conta para mandar mensagem.');
  const outro = pessoa(id);
  if (!outro || id === U.id) return D.pronto ? cabeca('Conversa', { voltar: '#chat' }) + vazio('message-circle', 'Conversa não encontrada.') : carregando('Conversa');
  const souPro = modo() === 'profissional', ms = conversaCom(id);
  marcarLidas(id);
  return `<header class="cabeca cabeca-chat"><div class="cabeca-linha"><a class="cabeca-voltar" href="#chat" aria-label="Voltar para conversas">${ic('arrow-left')}</a>
      <a class="chat-quem" ${outro.papel === 'profissional' ? `href="#prof/${id}"` : ''}><span class="avatar-online">${retrato(outro, 40)}</span><span><strong>${esc(outro.nome)}</strong><small>${esc(outro.oficio)} · ${esc(outro.bairro)}</small></span></a>
      <span class="chat-ics">${outro.whatsapp ? `<a class="cabeca-icbt" href="${esc(linkWhatsapp(outro.whatsapp, OLA_WHATS))}" target="_blank" rel="noopener" aria-label="Chamar no WhatsApp">${ic('phone')}</a>`
        : `<button class="cabeca-icbt" data-ligar aria-label="Ligar">${ic('phone')}</button>`}<button class="cabeca-icbt" data-menu-pessoa="${esc(id)}" aria-haspopup="dialog" aria-label="Mais opções da conversa">${ic('ellipsis-vertical')}</button></span></div></header>
    <div class="chat-corpo"><p class="chat-aviso">${ic('wallet')}${souPro ? 'Mande o orçamento aqui. O cliente paga pelo app e o serviço entra na agenda de vocês dois.' : 'O orçamento chega aqui na conversa e você paga pelo app, com Pix ou cartão.'}</p>
    <div class="mensagens" id="mensagens">${ms.length ? ms.map(m => m.tipo === 'orcamento' ? bolhaOrc(m, souPro)
      : m.tipo === 'audio' ? bolhaAudio(m) : m.midia_path ? bolhaMidia(m)
      : `<div class="msg ${m.de === U.id ? 'msg-eu' : ''}">${m.story ? citaStory(m) : ''}${esc(m.texto)}<small>${esc(horaDe(m.criado))}</small></div>`).join('') : '<p class="vazio">Diga o que você precisa. A resposta chega aqui.</p>'}</div>
    ${!souPro && !ms.some(m => m.de === U.id) ? `<div class="rapidas" aria-label="Mensagens prontas">${['Quero um orçamento', 'Tem horário esta semana?', 'Quanto fica a visita?'].map(t => `<button class="chip chip-bt" data-rapida="${t}">${t}</button>`).join('')}</div>` : ''}
    ${souPro ? `<div class="orc-novo"><button class="btn btn-claro" data-acao="orc-abrir" aria-expanded="${orcAberto}">${ic('receipt-text')}Mandar orçamento</button>
      ${orcAberto ? `<form id="form-orc" class="form cartao"><label>Serviço<input name="servico" required maxlength="120" placeholder="Ex.: conserto do fogão"></label>
        <div class="linha-2"><label>Dia<input name="data" type="date" required value="${hojeISO(1)}"></label><label>Hora<input name="hora" type="time" required value="14:00"></label></div>
        <label>Valor (R$)<input name="valor" type="number" min="1" step="1" required inputmode="numeric"></label>
        <button class="btn" type="submit">Mandar para ${esc(outro.nome.split(' ')[0])}</button></form>` : ''}</div>` : ''}</div>
    ${gravando?.id === id ? `<div class="chat-form chat-gravando" role="group" aria-label="Gravando áudio"><button class="btn btn-redondo btn-claro" type="button" data-acao="grav-cancelar" aria-label="Apagar áudio">${ic('trash-2')}</button>
      <span class="grav-ponto" aria-hidden="true"></span><span class="grav-txt" aria-live="off"><b id="grav-tempo">${mmss(segGravando())}</b>Gravando…</span>
      <button class="btn btn-redondo" type="button" data-acao="grav-enviar" aria-label="Enviar áudio">${ic('send')}</button></div>`
    : `<form id="form-chat" class="chat-form"><label class="btn btn-redondo btn-claro chat-anexo">${ic('camera')}<input class="sr" type="file" id="arquivo-chat" accept="image/*,video/*" aria-label="Mandar foto ou vídeo"></label><label class="sr" for="msg">Mensagem</label><input id="msg" name="msg" autocomplete="off" maxlength="2000" placeholder="Digite uma mensagem..."><button class="btn btn-redondo" type="button" data-acao="grav-comecar" aria-label="Gravar áudio">${ic('mic')}</button><button class="btn btn-redondo" type="submit" aria-label="Enviar">${ic('send')}</button></form>`}`;
}

function marcarLidas(id) {
  const novas = D.msgs.filter(m => m.de === id && m.para === U.id && !m.lida);
  if (!novas.length) return;
  novas.forEach(m => { m.lida = true; });
  sb.from('mensagens').update({ lida: true }).in('id', novas.map(m => m.id)).then(); // sem o then o pedido não sai
}

// Com o aviso ligado, o app escolhe o número da mensagem para dizer ao servidor qual avisar. Navegador antigo, sem randomUUID: manda sem avisar.
const novoId = () => AVISO_NO_CELULAR ? crypto.randomUUID?.() : null;
async function mandar(para, campos) {
  const id = novoId(), { error } = await sb.from('mensagens').insert({ ...(id && { id }), de: U.id, para, ...campos });
  if (error) { avisar(traduz(error)); return false; }
  avisarNoCelular('mensagem', id);
  await atualizar(); return true;
}

// A pessoa vê a foto ou o vídeo antes de mandar.
const previaAnexo = (f, url) => `<div class="folha-previa">${f.type.startsWith('video/') ? `<video src="${url}" controls playsinline></video>` : `<img src="${url}" alt="Foto escolhida">`}</div>`;
let anexo = null; // { f, url, para }
function escolherAnexo(f) {
  if (!/^(image|video)\//.test(f.type)) return avisar('Escolha uma foto ou um vídeo.');
  if (f.size > LIMITE_ARQUIVO) return avisar('Arquivo grande demais: até 20 MB.');
  const para = location.hash.split('/')[1], url = URL.createObjectURL(f); anexo = { f, url, para };
  abrirFolha(`Mandar para ${esc(pessoa(para)?.nome.split(' ')[0] || 'a conversa')}`, `${previaAnexo(f, url)}
    <button type="button" class="btn btn-grande" data-acao="mandar-anexo">${ic('send')}Enviar</button>`);
}
async function mandarAnexo() {
  const a = anexo; if (!a) return;
  fecharFolha(); avisar('Enviando…');
  const video = a.f.type.startsWith('video/'), arq = video ? a.f : await reduzirFoto(a.f, 1600).catch(() => a.f);
  const path = `${U.id}/${Date.now()}.${extensao(arq)}`, up = await sb.storage.from('conversas').upload(path, arq, { contentType: arq.type });
  if (up.error) return avisar('Não deu para enviar. Confira a internet.');
  if (await mandar(a.para, { tipo: video ? 'video' : 'foto', midia_path: path })) avisar(video ? 'Vídeo enviado.' : 'Foto enviada.');
}

// Áudio de verdade (parceira 14/12): o celular só abre o microfone em https (ou no localhost).
let gravando = null, relogioGrav = null;
const segGravando = () => Math.floor((Date.now() - gravando.inicio) / 1000);
function pararGravacao() {
  const g = gravando; gravando = null; clearInterval(relogioGrav);
  if (g) { g.stream.getTracks().forEach(t => t.stop()); if (g.rec.state !== 'inactive') g.rec.stop(); }
}
async function comecarGravacao() {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return avisar('Este navegador não grava áudio. Atualize o Chrome ou o Safari.');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch { return avisar('Libere o microfone para o site nas configurações do navegador.'); }
  pararGravacao();
  // mp4 primeiro: toca no iPhone e no Android; o webm do Chrome antigo não toca no iPhone.
  const mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined), partes = [];
  rec.ondataavailable = e => { if (e.data.size) partes.push(e.data); };
  rec.start();
  gravando = { id: location.hash.split('/')[1], inicio: Date.now(), rec, partes, stream }; render();
  relogioGrav = setInterval(() => {
    if (!gravando || location.hash !== '#chat/' + gravando.id) { pararGravacao(); return; }
    const t = $('#grav-tempo'); if (t) t.textContent = mmss(segGravando());
    if (segGravando() >= 300) umPorVez(enviarAudio); // 5 min, teto de um áudio
  }, 250);
}
async function enviarAudio() {
  const g = gravando; if (!g) return;
  const dur = Math.min(600, Math.max(1, segGravando()));
  const parou = new Promise(r => { g.rec.onstop = r; });
  pararGravacao(); render(); await parou;
  const tipo = (g.rec.mimeType || 'audio/webm').split(';')[0];
  const blob = new Blob(g.partes, { type: tipo });
  if (!blob.size) return avisar('O áudio saiu vazio. Segure um pouco mais e tente de novo.');
  const path = `${U.id}/${Date.now()}.${tipo.includes('mp4') ? 'm4a' : tipo.includes('ogg') ? 'ogg' : 'webm'}`;
  avisar('Enviando áudio…');
  const up = await sb.storage.from('audios').upload(path, blob, { contentType: tipo });
  if (up.error) return avisar('Não deu para enviar o áudio. Confira a internet.');
  if (await mandar(g.id, { tipo: 'audio', audio_path: path, dur })) avisar('Áudio enviado.');
}
// O play guarda o estado fora da bolha: mensagem nova redesenha o chat e o áudio continua de onde estava.
let tocando = null, relogioAudio = null;
function pintarBolha(id, s) {
  const b = document.querySelector(`[data-audio="${id}"]`); if (!b) return;
  const caixa = b.closest('.audio'), dur = Number(b.dataset.dur), rotulo = s == null ? `Ouvir áudio de ${mmss(dur)}` : 'Pausar áudio';
  caixa.querySelector('.audio-feito').style.width = s == null ? '0%' : `${Math.min(100, (s / dur) * 100)}%`;
  caixa.querySelector('.audio-tempo').textContent = mmss(s == null ? dur : Math.floor(s));
  if (b.getAttribute('aria-label') !== rotulo) { b.innerHTML = ic(s == null ? 'play' : 'pause'); b.setAttribute('aria-label', rotulo); }
}
function pararAudio() { clearInterval(relogioAudio); const t = tocando; tocando = null; if (t) { t.el.pause(); pintarBolha(t.id, null); } }
function pintarAudio() {
  if (!tocando) return;
  if (location.hash !== tocando.rota) return pararAudio();
  pintarBolha(tocando.id, tocando.el.currentTime);
}
function tocarAudio(b) {
  const mesmo = tocando?.id === b.dataset.audio;
  pararAudio(); if (mesmo) return;
  const url = D.audioUrl.get(b.dataset.path);
  if (!url) { avisar('Áudio ainda carregando. Toque de novo em instantes.'); atualizar(); return; }
  const el = new Audio(url);
  tocando = { rota: location.hash, id: b.dataset.audio, el };
  el.onended = pararAudio;
  const falhou = () => { pararAudio(); D.audioUrl.delete(b.dataset.path); atualizar(); avisar('Não deu para tocar. Toque de novo em instantes.'); };
  el.onerror = falhou;
  el.play().catch(e => { if (e?.name !== 'AbortError') falhou(); });
  pintarAudio(); relogioAudio = setInterval(pintarAudio, 100);
}

let formaPag = 'pix';
const orcamentoDe = mid => D.msgs.find(m => m.id === mid && m.tipo === 'orcamento' && orcValido(m.orcamento));
function telaPagar(mid) {
  if (!U) return precisaEntrar('Pagar o serviço', 'Entre na sua conta para pagar.');
  const m = orcamentoDe(mid), p = m && pessoa(m.de);
  const topo = cabeca('Pagar o serviço', { voltar: m ? `#chat/${m.de}` : '#chat' });
  if (!m || !p || m.para !== U.id) return topo + vazio('wallet', D.pronto ? 'Orçamento não encontrado.' : 'Carregando…', '<a class="btn" href="#chat">Voltar ao chat</a>');
  const o = m.orcamento, valor = Number(o.valor);
  if (o.pago) return topo + vazio('circle-check', 'Este serviço já foi pago e está na sua agenda.', '<a class="btn" href="#agenda">Ver agenda</a>');
  const d = dividirPagamento(valor, PRECOS.taxaApp);
  return topo + `<div class="conteudo">
    <div class="cartao resumo-pag">${retrato(p, 52)}<div><strong>${esc(p.nome)} ${selo(p)}</strong><p>${esc(o.servico)}</p><small>${ic('calendar-days')}${esc(dataCurta(o.data))}, ${esc(o.hora)}</small></div><p class="resumo-total"><span>Total</span><b class="resumo-valor">${reais(valor)}</b></p></div>
    <h2 class="titulo-secao">Como você quer pagar?</h2>
    <div class="formas" role="radiogroup" aria-label="Forma de pagamento">
      ${[['pix', 'qr-code', 'Pix', 'Na hora'], ['cartao', 'credit-card', 'Cartão de crédito', 'Em até 3 vezes']].map(([f, i, t, s]) => `<button role="radio" aria-checked="${formaPag === f}" data-forma="${f}">${ic(i)}<strong>${t}</strong><small>${s}</small></button>`).join('')}</div>
    <p class="nota-pag">${formaPag === 'pix' ? 'Ao confirmar, aparece o QR Code do Pix para pagar no app do seu banco.' : 'O número do cartão é digitado na tela segura do banco, nunca no chat.'}</p>
    <section class="cartao divisao" aria-labelledby="t-div"><h2 id="t-div" class="titulo-secao">Para onde vai o dinheiro</h2><dl>
      <div><dt>Você paga</dt><dd>${reais(d.cliente)}</dd></div>
      <div><dt>${esc(p.nome.split(' ')[0])} recebe</dt><dd>${reais(d.profissional)}</dd></div>
      <div><dt>ServiçosJá fica com</dt><dd>${reais(d.app)} <small>(${Math.round(PRECOS.taxaApp * 100)} % da parte do profissional)</small></dd></div></dl></section>
    <form id="form-pagar" class="form" data-msg="${esc(m.id)}"><label>Endereço do serviço<input name="endereco" required maxlength="200" autocomplete="street-address" placeholder="Rua, número e bairro"></label>
    <button class="btn btn-grande" type="submit">Pagar ${reais(valor)} · simulado</button></form>
    <p class="nota-pag">Versão de teste: nada é cobrado. O serviço entra na agenda de vocês dois.</p></div>`;
}

// ---------- agenda (mês do Lovable dela, cartões do Figma dela) ----------
let diaAgenda = hojeISO();
let mesAgenda = null; // [ano, mês] mostrado; null = o mês do dia escolhido
function telaAgenda() {
  if (!U) return precisaEntrar('Agenda', 'Entre na sua conta para ver seus serviços marcados.');
  const ref = dataDeIso(diaAgenda), [ano, mes] = mesAgenda ?? [ref.getFullYear(), ref.getMonth()];
  const { vazios, dias } = gradeMes(ano, mes);
  const iso = d => isoLocal(new Date(ano, mes, d));
  const doDia = D.agenda.filter(a => a.data === diaAgenda).sort((a, b) => a.hora.localeCompare(b.hora));
  const nomeMes = new Date(ano, mes, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).replace(/^./, c => c.toUpperCase());
  return cabeca('Agenda', { sub: nomeMes }) + `<div class="conteudo">
    <div class="calendario cartao"><div class="cal-mes"><button class="cal-nav" data-mes="-1" aria-label="Mês anterior">${ic('chevron-left')}</button><strong>${nomeMes}</strong><button class="cal-nav" data-mes="1" aria-label="Próximo mês">${ic('chevron-right')}</button></div>
      ${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(d => `<span class="cal-sem" aria-hidden="true">${d}</span>`).join('')}
      ${'<span></span>'.repeat(vazios)}
      ${Array.from({ length: dias }, (_, i) => { const d = iso(i + 1), tem = D.agenda.some(a => a.data === d);
        return `<button class="cal-dia ${d === hojeISO() ? 'hoje' : ''}" data-dia="${d}" aria-pressed="${d === diaAgenda}" aria-label="dia ${i + 1}${tem ? ', com compromisso' : ''}">${i + 1}${tem ? '<span class="ponto" aria-hidden="true"></span>' : ''}</button>`; }).join('')}
    </div>
    ${modo() === 'profissional' ? `<div class="orc-novo ag-novo"><button class="btn btn-claro" data-acao="ag-abrir" aria-expanded="${agAberta}">${ic('calendar-check')}Marcar serviço</button>
      ${agAberta ? `<form id="form-agenda" class="form cartao"><p class="form-titulo">Serviço combinado fora do app</p>
        <label>Cliente<input name="cliente_nome" required maxlength="80" autocomplete="off" placeholder="Nome de quem contratou"></label>
        <label>Serviço<input name="servico" required maxlength="120" placeholder="Ex.: troca de chuveiro"></label>
        <div class="linha-2"><label>Dia<input name="data" type="date" required value="${diaAgenda}"></label><label>Hora<input name="hora" type="time" required value="09:00"></label></div>
        <label>Endereço<input name="endereco" required maxlength="200" placeholder="Rua, número e bairro"></label>
        <label>Valor (R$)<input name="valor" type="number" min="0" step="0.01" required inputmode="decimal"></label>
        <label>Observação<input name="nota" maxlength="500" placeholder="Opcional"></label>
        <button class="btn" type="submit">Marcar na agenda</button></form>` : ''}</div>` : ''}
    <h2 class="titulo-secao">Compromissos de ${dataDeIso(diaAgenda).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}</h2>
    ${doDia.length ? doDia.map(a => { const contratei = a.cliente === U.id, com = a.cliente_nome || pessoa(contratei ? a.profissional : a.cliente)?.nome || 'Alguém';
      return `<article class="compromisso"><div class="comp-topo"><span class="comp-hora">${ic('clock')}${esc(a.hora.slice(0, 5))}</span>
        <span class="comp-acoes"><button class="comp-apagar" data-apagar="${esc(a.id)}" aria-label="Desmarcar">${ic('trash-2')}</button></span></div>
      <p class="comp-quem">${ic('user')}<span><strong>${esc(com)}</strong><small>${esc(a.servico)}</small></span></p>
      <p class="comp-linha">${ic('map-pin')}${esc(a.endereco)}</p>
      <p class="comp-valor">${ic('dollar-sign')}${centavos(a.valor)}<span class="tag ${contratei ? 'tag-cliente' : ''}">${contratei ? 'Você contratou' : 'Você atende'}</span></p>
      ${a.nota ? `<p class="comp-nota">${ic('file-text')}${esc(a.nota)}</p>` : ''}</article>`; }).join('')
      : `<p class="vazio">Nada marcado neste dia. Serviço pago pelo chat entra aqui sozinho.</p>`}</div>`;
}
let agAberta = false;

// ---------- publicar ----------
const OPCOES_PUB = () => [
  ['foto', 'image', 'Foto', 'Mostre seu trabalho', 'azul'],
  ['video', 'video', 'Vídeo / Reel', 'Apareça no feed em destaque', 'azul'],
  ['oferta', 'tag', 'Ofertas da Semana', `Promoção que vira destaque · ${centavos(PRECOS.oferta)}`, 'laranja'],
  ['notificacao', 'megaphone', 'Enviar notificação', `Notificar a todos · ${centavos(PRECOS.notificacao)}`, 'laranja'],
];
// Oferta e notificação ficam fora dos planos: qualquer prestador, quantas vezes quiser (parceira 17/12 18:00).
// Só saem com o Pix pago: o banco não deixa mais publicar direto (supabase/fase4-cobranca-21-12.sql).
const pagamentoAvulso = (valor, oQue) => PIX_LIGADO
  ? `<p class="nota-pag">Custa ${centavos(valor)}, pago por Pix. ${oQue} assim que o pagamento é confirmado.</p><button class="btn btn-grande" type="submit">${ic('qr-code')}Pagar ${centavos(valor)} com Pix</button>`
  : `<p class="nota-pag">Vai custar ${centavos(valor)} por Pix. A cobrança ainda não está ligada nesta versão de teste, então por enquanto não dá para publicar.</p>`;
let arquivoPub = null, previaPub = null; // arquivo escolhido na Nova Publicação
const MAX_FOTOS = 10, LIMITE_ARQUIVO = 20 * 1024 * 1024;
let fotosPub = []; // [{ f, url, corte }]: as fotos do post, na ordem em que vão aparecer; corte = { f, url } da cortada (f fica inteira, para cortar de novo)
const soltarFoto = x => [x, x.corte].forEach(y => y && URL.revokeObjectURL(y.url)), soltarFotos = () => { fotosPub.forEach(soltarFoto); fotosPub = []; };
const opIcone = (i, cor) => `<span class="op-ic op-${cor}">${ic(i)}</span>`;
function telaPublicar(tipo) {
  if (!U) return precisaEntrar('O que você quer publicar?', 'Entre na sua conta de profissional para publicar.');
  const opStory = `<li><label>${opIcone('circle-plus', 'azul')}<span class="op-txt"><strong>Story</strong><small>Foto ou vídeo que some em 24 horas</small></span>${escolherArquivoStory('Escolher foto ou vídeo para o story')}</label></li>`;
  if (modo() !== 'profissional') return cabeca('O que você quer publicar?') + `<div class="conteudo"><ul class="opcoes-pub">${opStory}</ul></div>` + vazio('camera', 'Post, vídeo e oferta são para quem presta serviço.', '<button class="btn" data-modo="profissional">Sou profissional</button>');
  const op = OPCOES_PUB().find(o => o[0] === tipo);
  if (!op) return cabeca('O que você quer publicar?') + `<div class="conteudo">
    <ul class="opcoes-pub">${opStory}${OPCOES_PUB().map(([id, i, nome, dica, cor, tag]) => `<li><a href="#publicar/${id}">${opIcone(i, cor)}<span class="op-txt"><strong>${nome}</strong><small>${dica}</small></span>${tag ? `<span class="tag tag-pro">${tag}</span>` : ''}</a></li>`).join('')}</ul>
    <p class="nota-pro">${assina() ? `${ic('badge-check')}Você é assinante ${NOME_PLANO[U.plano]}: seus posts aparecem no feed de todo mundo.` : `Foto e vídeo no feed são para assinantes. <a href="#planos">Conheça os planos</a>`}</p>
    <p class="nota-pag">Ofertas da Semana e notificações não fazem parte dos planos: qualquer profissional usa, quantas vezes quiser, por ${centavos(PRECOS.oferta)} cada.</p></div>`;
  const [id, , nome] = op;
  const escolher = (rotulo, aceita, dica) => `<div class="pub-linha"><h2>${rotulo}</h2><label class="btn btn-mini">${ic('image')}Escolher<input class="sr" type="file" id="arquivo-pub" accept="${aceita}"></label></div>
      ${previaPub ? `<div class="post-midia">${arquivoPub?.type.startsWith('video/') ? `<video src="${previaPub}" muted playsinline controls></video>` : `<img src="${previaPub}" alt="Prévia escolhida">`}</div>` : `<p class="vazio">${dica}</p>`}`;
  if (id === 'oferta') return cabeca(nome, { voltar: '#publicar', sub: 'Aparece em Ofertas da Semana para todo mundo' }) + `<form id="form-pub" class="form conteudo"><div class="cartao">
      ${escolher('Foto ou vídeo do produto', 'image/*,video/*', 'Escolha uma foto ou um vídeo de até 20 MB.')}
      <label>Nome da oferta<input name="titulo" required maxlength="80" placeholder="Ex.: Faxina completa"></label>
      <label>Desconto<select name="desconto">${[10, 15, 20, 25, 30, 40, 50, 60, 70].map(n => `<option value="${n}" ${n === 30 ? 'selected' : ''}>${n}% de desconto</option>`).join('')}</select></label>
      <label>Descrição<textarea name="texto" rows="3" required maxlength="300" placeholder="O que está incluso na oferta"></textarea></label>
      <label>Quantos dias fica no ar<select name="dias">${[1, 2, 3, 4, 5, 6, 7].map(n => `<option value="${n}" ${n === 7 ? 'selected' : ''}>${n} dia${n > 1 ? 's' : ''}${n === 7 ? ' (máximo)' : ''}</option>`).join('')}</select></label></div>
      ${pagamentoAvulso(PRECOS.oferta, 'A oferta entra no ar')}</form>`;
  if (id === 'notificacao') return cabeca(nome, { voltar: '#publicar', sub: 'Chega em Notificações de todo mundo que usa o app' }) + `<form id="form-pub" class="form conteudo"><div class="cartao">
      <label>Mensagem<textarea name="texto" rows="3" required maxlength="300" placeholder="Ex.: Esta semana tenho horário livre para faxina no Centro"></textarea></label>
      ${escolher('Foto pequena (opcional)', 'image/*', 'A foto aparece pequena, à direita da mensagem.')}</div>
      ${pagamentoAvulso(PRECOS.notificacao, 'A notificação sai para todos')}</form>`;
  if (!assina()) return cabeca(nome, { voltar: '#publicar' }) + vazio('lock', 'Publicar no feed é para assinantes do Básico ou do Pro. No Grátis você tem perfil, aparece na busca e recebe orçamento pelo chat.', '<a class="btn" href="#planos">Ver planos</a>');
  // Nova Publicação, como no Figma dela
  return `<form id="form-pub" class="nova-pub"><header class="cabeca"><div class="cabeca-linha"><a class="cabeca-voltar" href="#publicar" aria-label="Voltar">${ic('arrow-left')}</a>
      <div class="cabeca-titulo cabeca-centro"><h1>Nova Publicação</h1></div><button class="cabeca-pill pub-bt" type="submit">Publicar</button></div></header>
    <div class="pub-legenda"><label class="sr" for="legenda">Legenda</label><textarea id="legenda" name="texto" rows="3" maxlength="1000" placeholder="Escreva uma legenda para sua publicação..."></textarea>
      <div class="pub-linha"><small id="conta-legenda">0/1000 caracteres</small></div></div>
    <div class="pub-galeria"><div class="pub-linha"><h2>${id === 'video' ? 'Vídeo' : fotosPub.length > 1 ? `${fotosPub.length} fotos` : 'Fotos'}</h2>${fotosPub.length < MAX_FOTOS ? `<label class="btn btn-mini">${ic(id === 'video' ? 'video' : 'image')}${id === 'video' ? 'Escolher vídeo' : fotosPub.length ? 'Adicionar' : 'Escolher fotos'}<input class="sr" type="file" id="arquivo-pub" accept="${id === 'video' ? 'video/*' : 'image/*'}" ${id === 'video' ? '' : 'multiple'}></label>` : ''}</div>
      ${id === 'video' ? (previaPub ? `<div class="post-midia"><video src="${previaPub}" muted playsinline controls></video></div>` : '<p class="vazio">Escolha um vídeo de até 20 MB do seu celular.</p>')
        : fotosPub.length ? `<ol class="previas">${fotosPub.map((x, i) => `<li><img src="${(x.corte || x).url}" alt="Foto ${i + 1}${x.corte ? ', cortada' : ''}"><span class="carrossel-conta">${i + 1}</span><button type="button" class="previa-tirar" data-tirar-foto="${i}" aria-label="Tirar a foto ${i + 1}">${ic('x')}</button><button type="button" class="previa-tirar previa-cortar" data-cortar-foto="${i}" aria-haspopup="dialog" aria-label="Cortar a foto ${i + 1}">${ic('scissors')}</button></li>`).join('')}</ol><p class="nota-pag">Para cortar de novo, toque na tesoura.</p>`
        : `<p class="vazio">Escolha até ${MAX_FOTOS} fotos do seu celular. Com mais de uma, quem vê passa para o lado.</p>`}
      <p class="nota-pag">Assinante ${NOME_PLANO[U.plano]}: aparece no feed de todo mundo.</p></div></form>`;
}

// ---------- notificações (desenho do Figma dela) ----------
function telaNotificacoes() {
  if (!U) return precisaEntrar('Notificações', 'Entre na sua conta para ver quem comentou e seguiu você.');
  const visto = localStorage.getItem(VISTO) || '';
  const lista = notifs().sort((a, b) => (b.criado || '').localeCompare(a.criado || ''));
  if (D.pronto) localStorage.setItem(VISTO, new Date().toISOString());
  const linha = n => {
    const quem = pessoa(n.autor), nova = n.criado && n.criado > visto && n.autor !== U.id, post = D.nov.posts.get(n.post);
    if (n.tipo === 'lembrete') { const s = n.servico, com = s.cliente_nome || quem?.nome;
      return `<li class="notif ${nova ? 'notif-nova' : ''}"><span class="notif-av notif-curtida notif-lembrete" aria-hidden="true">${ic('calendar-check')}</span>
        <a class="notif-txt" data-acao="ver-hoje" href="#agenda"><p><strong>Hoje às ${esc(s.hora.slice(0, 5))}</strong> ${esc(s.servico)}${com ? `, com ${esc(com)}` : ''}</p><small>Lembrete do seu agendamento</small></a>
        <div class="notif-lado">${nova ? '<span class="ponto-novo" aria-label="não lida"></span>' : ''}</div></li>`; }
    if (!quem && n.tipo !== 'curtida') return '';
    const [icone, cor, txt] = { comentario: ['message-circle', 'b-verde', `${n.resposta ? 'respondeu você' : 'comentou'}: “${esc(n.texto)}”`], curtida: ['heart-cheio', 'b-vermelho', 'Seu post recebeu curtida nova'],
      seguiu: ['user-plus', 'b-azul', 'começou a seguir você'], aviso: ['megaphone', 'b-laranja', esc(n.texto)] }[n.tipo];
    // Aviso de prestador: a foto pequena fica à direita da mensagem, nunca embaixo (parceira 17/12 17:56).
    const mini = n.tipo === 'aviso' ? n.foto : post?.tipo === 'foto' ? midiaSegura(post.midia_url) : null;
    const corpo = `<p>${quem ? `<strong>${esc(quem.nome)}</strong> ` : ''}${txt}</p>${n.criado ? `<small>${esc(quando(n.criado))}</small>` : ''}`;
    return `<li class="notif ${nova ? 'notif-nova' : ''} ${n.tipo === 'aviso' ? 'notif-aviso' : ''}">${quem ? `<a class="notif-av" href="#prof/${esc(quem.id)}" aria-label="Perfil de ${esc(quem.nome)}">${retrato(quem, 52)}<span class="notif-badge ${cor}">${ic(icone)}</span></a>`
        : `<span class="notif-av notif-curtida" aria-hidden="true">${ic(icone)}</span>`}
      ${post ? `<a class="notif-txt" href="#post/${esc(post.id)}">${corpo}</a>` : `<div class="notif-txt">${corpo}</div>`}
      <div class="notif-lado">${mini ? `<img class="notif-mini" src="${esc(mini)}" alt="">` : ''}${nova ? '<span class="ponto-novo" aria-label="não lida"></span>' : ''}</div></li>`;
  };
  const chats = chatNaoLidas(); lerEstadoAviso();
  return cabeca('Notificações')
    + (['desligado', 'iphone'].includes(estadoAviso) ? `<a class="chat-aviso" href="#config/avisos">${ic('bell')}Receba o aviso mesmo com o app fechado</a>` : '')
    + (chats ? `<p class="chat-aviso"><a href="#chat">${ic('message-circle')}Você tem mensagem nova de ${chats} pessoa${chats > 1 ? 's' : ''} no Chat</a></p>` : '')
    + (lista.length ? `<ul class="lista-notif">${lista.map(linha).join('')}</ul>` : vazio('bell', 'Nada novo por aqui. Comentários, curtidas, seguidores, lembretes de serviço e avisos dos profissionais aparecem nesta tela.'));
}

// ---------- meu perfil e plano ----------
let modoConta = 'criar', papelCadastro = 'cliente';
const opcoesBairro = sel => Object.keys(BAIRROS).map(b => `<option ${b === sel ? 'selected' : ''}>${b}</option>`).join('');
const camposProf = (p = {}) => `<label>O que você faz<input name="oficio" required maxlength="80" value="${esc(p.oficio || '')}" placeholder="Ex.: Eletricista residencial"></label>
  <label>Categoria<select name="cat" required>${CATEGORIAS.map(c => `<option value="${c.id}" ${c.id === (CAT_ANTIGA[p.cat] || p.cat) ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></label>
  <label>Preço a partir de (R$)<input name="a_partir" type="number" min="0" step="1" inputmode="numeric" value="${p.aPartir || ''}" placeholder="Opcional"></label>`;
const escolhaPapel = () => `<label>Como vai usar<select name="papel"><option value="cliente">Quero contratar</option><option value="profissional" ${papelCadastro === 'profissional' ? 'selected' : ''}>Sou profissional</option></select></label>
  ${papelCadastro === 'profissional' ? camposProf() : ''}`;
function telaPerfil() {
  if (!D.sessaoLida) return carregando('Perfil');
  if (U?.semPerfil) return cabeca('Perfil') + `<div class="conteudo"><h2 class="titulo-secao">Falta pouco</h2><p class="sub">Sua conta (${esc(U.email)}) está criada. Complete o cadastro.</p>
    <form id="form-completar" class="form"><div class="cartao"><label>Seu nome<input name="nome" required minlength="2" maxlength="80" autocomplete="name"></label>
      <label>Bairro<select name="bairro">${opcoesBairro('Centro')}</select></label>${escolhaPapel()}</div><button class="btn btn-grande" type="submit">Salvar</button></form>
    <button class="btn btn-texto" data-acao="sair">${ic('log-out')}Sair</button><a class="btn btn-texto btn-perigo" href="#config/apagar">Apagar conta</a></div>`;
  if (!U) {
    const criar = modoConta === 'criar';
    return cabeca('Perfil') + `<div class="conteudo"><div class="abas" role="group" aria-label="Conta">${[['criar', 'Criar conta'], ['entrar', 'Já tenho conta']].map(([m, t]) => `<button data-conta="${m}" aria-pressed="${modoConta === m}">${t}</button>`).join('')}</div>
    <form id="form-conta" class="form"><div class="cartao">
      <label>E-mail<input name="email" type="email" required autocomplete="email" inputmode="email"></label>
      <label>Senha<input name="senha" type="password" required minlength="6" autocomplete="${criar ? 'new-password' : 'current-password'}" placeholder="${criar ? 'Pelo menos 6 caracteres' : ''}"></label>
      ${criar ? `<label>Seu nome<input name="nome" required minlength="2" maxlength="80" autocomplete="name" placeholder="Maria Aparecida"></label>
      <label>Bairro<select name="bairro">${opcoesBairro('Centro')}</select></label>${escolhaPapel()}
      <label class="aceite"><input type="checkbox" name="aceite" required><span>Li e aceito os termos de uso e a política de privacidade</span></label>
      <p class="nota-pag">Leia os <a href="#termos" target="_blank" rel="noopener">Termos de uso</a> e a <a href="#privacidade" target="_blank" rel="noopener">Política de privacidade</a> (abrem em outra aba).</p>` : ''}</div>
      <button class="btn btn-grande" type="submit">${criar ? 'Criar conta' : 'Entrar'}</button></form>
      ${criar || !SENHA_POR_EMAIL ? '' : '<a class="btn btn-texto btn-grande" href="#esqueci">Esqueci a senha</a>'}
      <p class="nota-pag">Versão de teste do ServiçosJá. Seu e-mail não aparece para ninguém.</p></div>`;
  }
  const me = eu(), chave = `pessoa:${U.id}`, total = ch => D.listas.get(ch)?.total ?? 0;
  return perfilTopo(me, {
    meu: true, capa: capaDe(me, chave),
    local: `<span>${ic('map-pin')}${esc(U.bairro)} · Uberlândia</span>`,
    botao: modo() === 'profissional' ? `<a class="btn btn-grande" href="#publicar">${ic('plus')}Publicar trabalho</a>` : `<a class="btn btn-grande" href="#servicos">${ic('search')}Procurar serviço</a>`,
    numeros: modo() === 'profissional' ? [['Publicações', total(chave)], ['Seguidores', D.seguindo.filter(s => s.seguido === U.id).length], ['Seguindo', D.seguindo.filter(s => s.seguidor === U.id).length], ['Trabalhos', D.agenda.filter(a => a.profissional === U.id).length]] : null,
  }) + (me.bio ? bioDe(me) : '<p class="perfil-bio"><a href="#config/dados">Escreva a sua bio</a></p>') + `<div class="alternar" role="radiogroup" aria-label="Como você usa o app">${alternar()}</div>
    <section class="bloco"><h2 class="bloco-titulo">Acesso Rápido</h2><div class="acesso">
      ${[['heart', 'Favoritos', total('favoritos'), '#favoritos'], ['history', 'Histórico', D.buscas?.length, '#historico'], ['bookmark', 'Salvos', total('salvos'), '#salvos'], ['message-circle', 'Comentários', D.meusComs?.total, '#comentarios']].map(([i, t, n, h]) => `<a href="${h}"><span class="acesso-ic">${ic(i)}${n ? `<span class="menu-conta">${n}</span>` : ''}</span>${t}</a>`).join('')}</div></section>
    ${modo() === 'profissional' ? `<section class="bloco"><h2 class="bloco-titulo">${ic('briefcase')}Portfólio</h2>${portfolio(chave, 'Você ainda não publicou. <a href="#publicar">Publicar agora</a>')}</section>` : ''}`;
}
const alternar = () => `<button role="radio" aria-checked="${modo() === 'cliente'}" data-modo="cliente">Quero contratar</button>
  <button role="radio" aria-checked="${modo() === 'profissional'}" data-modo="profissional">Sou profissional</button>`;

// ---------- senha: esqueci e trocar ----------
let senhaPedida = '';
function telaEsqueci() {
  return cabeca('Esqueci a senha', { voltar: '#perfil' }) + `<div class="conteudo">${senhaPedida ? `<div class="pix-fim pix-bom" role="status">${ic('circle-check')}<h2>Confira o seu e-mail</h2>
      <p>Se ${esc(senhaPedida)} tem conta aqui, a mensagem chega em alguns minutos. Toque no link dela para escolher a senha nova. Não achou? Olhe também o spam.</p><button class="btn btn-claro" data-acao="outro-email">Tentar outro e-mail</button></div>`
    : `<p class="sub">Diga o e-mail da sua conta. Mandamos um link para você escolher uma senha nova.</p>
    <form id="form-esqueci" class="form"><div class="cartao"><label>E-mail<input name="email" type="email" required autocomplete="email" inputmode="email"></label></div><button class="btn btn-grande" type="submit">Mandar o link</button></form>`}</div>`;
}
function telaNovaSenha() {
  if (!U) return D.sessaoLida ? precisaEntrar('Senha nova', 'Entre na sua conta para trocar a senha.') : carregando('Senha nova', '#perfil');
  return cabeca('Senha nova', { voltar: '#config' }) + `<form id="form-senha" class="form conteudo"><p class="sub">Escolha a senha nova da conta ${esc(U.email)}.</p><div class="cartao">
    <label>Senha nova<input name="senha" type="password" required minlength="6" autocomplete="new-password" placeholder="Pelo menos 6 caracteres"></label>
    <label>Repita a senha nova<input name="repete" type="password" required minlength="6" autocomplete="new-password"></label></div><button class="btn btn-grande" type="submit">Salvar senha</button></form>`;
}

// ---------- aviso no celular (item 55) ----------
let estadoAviso = null; // o que estadoDoAviso() respondeu; null = ainda não sabe, ou o aviso está desligado em js/config.js
function lerEstadoAviso() { if (AVISO_NO_CELULAR) estadoDoAviso().then(e => { if (e !== estadoAviso) { estadoAviso = e; render(); } }); }
// Acabou de marcar um serviço: é a hora de perguntar. O navegador só pede a permissão se a pessoa tocar em ligar.
function pedirLembrete() {
  if (AVISO_NO_CELULAR) estadoDoAviso().then(e => { estadoAviso = e;
    if (e === 'desligado' || e === 'iphone') abrirFolha('Quer que o celular lembre você?', `<p class="folha-txt">No dia do serviço ele toca e mostra a hora, mesmo com o app fechado. Também avisa quando chegar mensagem.</p>
      ${e === 'iphone' ? '<a class="btn btn-grande" href="#config/avisos">Ver como ligar no iPhone</a>' : `<button type="button" class="btn btn-grande" data-acao="ligar-aviso">${ic('bell')}Ligar avisos</button>`}<button type="button" class="btn btn-claro btn-grande" data-acao="fechar-folha">Agora não</button>`); });
}
function telaAvisos() {
  lerEstadoAviso();
  const caixa = (icone, titulo, txt, acao = '') => `<div class="conteudo"><div class="cartao tela-avisos">${ic(icone, 'ic-grande')}<h2>${titulo}</h2><p>${txt}</p>${acao}</div></div>`;
  return ({
    desligado: () => caixa('bell', 'Saiba na hora', 'O celular toca quando chegar mensagem, quando um cliente marcar um serviço e no dia do serviço, mesmo com o app fechado.', `<button type="button" class="btn btn-grande" data-acao="ligar-aviso">${ic('bell')}Ligar avisos</button><p class="nota-pag">O celular vai perguntar se você permite.</p>`),
    ligado: () => caixa('circle-check', 'Avisos ligados neste celular', 'Ele toca quando chegar mensagem, quando um cliente marcar um serviço e no dia do serviço.', '<button type="button" class="btn btn-claro btn-grande" data-acao="desligar-aviso">Desligar avisos</button>'),
    negado: () => caixa('bell', 'O celular está bloqueando os avisos', 'Para mudar, abra as configurações do navegador, procure Notificações e permita o ServiçosJá. Depois volte aqui.'),
    iphone: () => caixa('bell', 'No iPhone, primeiro ponha o app na tela inicial', 'O iPhone só toca para aplicativo que está na tela inicial.', `<ol class="passos"><li>No Safari, toque em ${ic('share')} <strong>Compartilhar</strong>.</li><li>Desça e toque em <strong>Adicionar à Tela de Início</strong>, depois em <strong>Adicionar</strong>.</li><li>Abra o ServiçosJá pelo ícone novo e entre na sua conta.</li><li>Volte nesta tela e toque em <strong>Ligar avisos</strong>.</li></ol><p class="nota-pag">Precisa do iOS 16.4 ou mais novo.</p>`),
    sem: () => caixa('bell', 'Este navegador não recebe avisos', 'Abra o ServiçosJá no Chrome do celular e volte nesta tela.'),
  }[estadoAviso] || (() => '<p class="vazio">Carregando…</p>'))();
}

// ---------- configurações: tudo num botão só, no alto do perfil ----------
// Palavras para acharem você: só a própria pessoa lê (supabase/fase9-busca-24-12.sql).
const MAX_PALAVRAS = 10;
const lerPalavras = txt => { const vistas = new Set(); return String(txt ?? '').split(/[\n,;]+/).map(p => p.trim().replace(/\s+/g, ' ')).filter(p => p.length > 1 && !vistas.has(p.toLowerCase()) && vistas.add(p.toLowerCase())); };
const campoPalavras = () => `<label>Palavras para acharem você<textarea name="palavras" id="palavras" rows="4" maxlength="500" autocapitalize="none" placeholder="Ex.: limpeza de vidro" aria-describedby="dica-palavras">${esc(D.palavras.join('\n'))}</textarea>
          <small class="dica" id="dica-palavras"><span id="conta-palavras"></span>, uma em cada linha. Só você vê esta lista. Quem procurar por uma delas acha o seu perfil.</small></label><div id="sugestoes-palavras"></div>`;
function pintarPalavras() {
  const campo = $('#palavras'); if (!campo) return;
  const f = campo.form, postas = lerPalavras(campo.value), { reconheceu, palavras } = sugestoes(f.oficio.value, f.cat.value), faltam = palavras.filter(p => !postas.some(x => x.toLowerCase() === p)).slice(0, 8);
  $('#conta-palavras').textContent = `${postas.length} de ${MAX_PALAVRAS}`;
  $('#sugestoes-palavras').innerHTML = faltam.length ? `<p class="nota-pag">${reconheceu ? 'As da sua profissão já valem sem você escrever. Toque se quiser deixar na lista:' : 'Toque nas que você faz:'}</p><div class="chips">${faltam.map(p => `<button type="button" class="chip chip-bt" data-palavra="${esc(p)}">${ic('plus')}${esc(p)}</button>`).join('')}</div>` : '';
}
const paiConfig = () => U ? '#config' : '#perfil'; // Planos, anúncio e termos também abrem sem conta
function telaConfig(arg) {
  const titulo = { dados: 'Seus dados', bloqueados: 'Pessoas bloqueadas', apagar: 'Apagar conta', ...(AVISO_NO_CELULAR && { avisos: 'Avisos no celular' }) }[arg] || 'Configurações', prof = modo() === 'profissional';
  if (!U) return D.sessaoLida ? precisaEntrar(titulo, 'Entre na sua conta para abrir as configurações.') : carregando(titulo, '#perfil');
  if (arg === 'dados') return cabeca(titulo, { voltar: '#config', sub: prof ? 'Aparecem no seu perfil e na busca' : 'Aparecem no seu perfil' }) + `<form id="form-dados" class="form conteudo"><div class="cartao"><label>Seu nome<input name="nome" required minlength="2" maxlength="80" value="${esc(U.nome)}"></label>
        <label>Bio<textarea name="bio" rows="4" maxlength="300" placeholder="${prof ? 'Ex.: Pinto casas há 12 anos. Atendo aos sábados e deixo tudo limpo.' : 'Conte um pouco sobre você'}">${esc(U.bio || '')}</textarea><small class="dica">Até 300 letras. Fica embaixo do seu nome, no perfil.</small></label>
        <label>Bairro<select name="bairro">${opcoesBairro(U.bairro)}</select></label>${prof ? camposProf(eu()) : ''}
        ${prof && bancoFase2 ? `<label>WhatsApp (opcional)<input name="whatsapp" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" value="${esc(U.whatsapp ? U.whatsapp.slice(2) : '')}" placeholder="(34) 99999-1234">
          <small class="dica">Fica visível para quem abrir o seu perfil. Deixe vazio para não mostrar.</small></label>` : ''}${prof && D.palavras ? campoPalavras() : ''}</div><button class="btn btn-grande" type="submit">Salvar</button></form>`;
  if (arg === 'avisos' && AVISO_NO_CELULAR) return cabeca(titulo, { voltar: '#config' }) + telaAvisos();
  if (arg === 'bloqueados') return cabeca(titulo, { voltar: '#config' }) + (!D.bloqueados ? '<p class="vazio">Carregando…</p>' : !D.bloqueados.length ? vazio('ban', 'Você não bloqueou ninguém. Para bloquear, toque nos três pontinhos do post, do perfil ou da conversa.')
    : `<ul class="lista-bloq">${D.bloqueados.map(b => `<li>${retrato({ id: b.id, nome: b.nome, foto: midiaSegura(b.foto_url) }, 48)}<strong>${esc(b.nome)}</strong><button type="button" class="btn btn-claro btn-mini" data-desbloquear="${esc(b.id)}">Desbloquear</button></li>`).join('')}</ul>`);
  if (arg === 'apagar') return cabeca(titulo, { voltar: U.semPerfil ? '#perfil' : '#config' }) + `<form id="form-apagar" class="form conteudo"><div class="cartao"><p><strong>Isto não tem volta.</strong></p>
      <p>Saem do ar o seu perfil, os posts, os stories, os comentários, as curtidas, a agenda, as avaliações, as suas palavras de busca e o histórico de pesquisas. As conversas somem também para quem falou com você. Se você tem plano, ele acaba agora.</p>
      <p>Ficam guardados, sem o seu nome, o registro dos pagamentos, porque a lei pede, e as denúncias que você fez.</p>
      <label>Para confirmar, escreva APAGAR<input name="confirma" required autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="10"></label></div>
      <button class="btn btn-grande btn-perigo-cheio" type="submit">${ic('trash-2')}Apagar minha conta</button><a class="btn btn-claro btn-grande" href="${U.semPerfil ? '#perfil' : '#config'}">Não apagar</a><p class="nota-pag">Conta: ${esc(U.email)}</p></form>`;
  const linhas = [
    ['config/dados', 'pencil', 'Seus dados'], ...(prof ? [['painel', 'trending-up', `Painel${ehPro() ? '' : ' · Pro'}`]] : []),
    ['planos', 'crown', assina() ? `Plano ${NOME_PLANO[U.plano]} ativo` : 'Planos'], ['anunciar', 'megaphone', 'Anunciar no ServiçosJá'],
    ...(AVISO_NO_CELULAR ? [['config/avisos', 'bell', 'Avisos no celular']] : []), ['nova-senha', 'lock', 'Trocar senha'], ['config/bloqueados', 'ban', 'Pessoas bloqueadas'],
    ['termos', 'file-text', 'Termos de uso'], ['privacidade', 'shield-check', 'Política de privacidade'],
  ];
  return cabeca(titulo, { voltar: '#perfil' }) + `<ul class="lista-links">${linhas.map(([h, i, nome]) => `<li><a href="#${h}">${ic(i)}<span>${nome}</span>${ic('chevron-right', 'seta')}</a></li>`).join('')}</ul>
    <div class="perfil-rodape"><button class="btn btn-claro" data-acao="sair">${ic('log-out')}Sair</button><a class="btn btn-texto btn-perigo" href="#config/apagar">Apagar conta</a><p class="nota-pag">Conta: ${esc(U.email)}</p></div>`;
}

let querPlano = null;
const precoPlano = id => PRECOS[id] == null ? 'R$ —' : reais(PRECOS[id]);
function telaPlanos() {
  const linhas = [
    ['Aparece no feed de todo mundo da região', true, true],
    ['Selo azul e na frente na lista e na busca', false, true],
    ['Painel: entregas do post, curtidas e visitas ao perfil', false, true],
  ];
  const plano = U?.plano || 'gratis';
  const marca = v => v ? `<span class="tem">${ic('check')}<span class="sr">Tem</span></span>` : '<span class="nao-tem"><span aria-hidden="true">—</span><span class="sr">Não tem</span></span>';
  const ate = U?.plano_ate ? new Date(U.plano_ate).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }) : '';
  const botao = id => plano === id ? `<span class="plano-atual">${ic('badge-check')}Seu plano${ate ? ` até ${esc(ate)}` : ''}</span>`
      + (ate && PIX_LIGADO ? `<button class="btn btn-texto btn-mini" data-acao="assinar" data-plano="${id}">Renovar</button>` : '')
    : `<button class="btn ${id === 'pro' ? '' : 'btn-claro'}" data-acao="assinar" data-plano="${id}">Assinar</button>`;
  return cabeca('Planos', { voltar: paiConfig() }) + `<div class="conteudo"><p class="sub">No Grátis você tem perfil, aparece na busca e recebe orçamento pelo chat. Para aparecer no feed de quem ainda não te conhece, escolha um plano.</p>
    <table class="tabela-planos"><caption class="sr">Básico e Pro lado a lado</caption>
      <thead><tr><td></td><th scope="col">Básico<small><b>${precoPlano('basico')}</b>por mês</small></th><th scope="col" class="col-pro">Pro ${selo({ pro: true })}<small><b>${precoPlano('pro')}</b>por mês</small></th></tr></thead>
      <tbody>${linhas.map(([t, b, p]) => `<tr><th scope="row">${t}</th><td>${marca(b)}</td><td class="col-pro">${marca(p)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td></td><td>${botao('basico')}</td><td class="col-pro">${botao('pro')}</td></tr></tfoot></table>
    ${ehPro() ? `<a class="btn btn-claro" href="#painel">${ic('trending-up')}Abrir meu painel</a>` : ''}
    <p class="nota-pag">Ofertas da Semana e notificações para todos não fazem parte dos planos: qualquer profissional publica, quantas vezes quiser, por ${centavos(PRECOS.oferta)} cada, em <a href="#publicar">Publicar</a>.</p>
    ${querPlano ? `<section class="cartao pagamento" aria-labelledby="t-pag"><h2 id="t-pag" class="titulo-secao">Assinar o ${NOME_PLANO[querPlano]}</h2>${pagamentoPlano()}</section>` : ''}</div>`;
}
// Planos publicitários: quem quer o banner na faixa Publicidade do feed (dados e cupom em js/patrocinadores.js).
let planoAnuncio = 'mes', cupomAnuncio = null, cupomErro = '';
function telaAnunciar() {
  const p = PLANOS_ANUNCIO.find(x => x.id === planoAnuncio) || PLANOS_ANUNCIO[0], c = contaAnuncio(p, cupomAnuncio);
  const convite = Object.values(CUPONS)[0]; // a faixa diz o que o cupom dá; sem cupom, ninguém ganha dias grátis
  return cabeca('Anuncie no ServiçosJá', { voltar: paiConfig() }) + `<div class="conteudo">
    <p class="sub">Seu banner aparece no feed, logo abaixo de Ofertas e Agenda, para quem procura serviço em Uberlândia.</p>
    ${convite ? `<div class="cartao anuncio-gratis">${ic('sparkles')}<p><strong>Recebeu um cupom?</strong><small>Ganha ${convite.diasGratis} dias grátis no feed e ${Math.round(convite.desconto * 100)}&nbsp;% de desconto no plano de 1 mês.</small></p></div>` : ''}
    <h2 class="titulo-secao">Escolha o plano</h2>
    <div class="formas planos-anuncio" role="radiogroup" aria-label="Plano do anúncio">
      ${PLANOS_ANUNCIO.map(x => `<button type="button" role="radio" aria-checked="${x.id === p.id}" data-plano-anuncio="${x.id}"><strong>${esc(x.nome)}</strong><b class="preco">${centavos(x.porMes)}</b><small>${x.meses > 1 ? `por mês, ${centavos(contaAnuncio(x, null).total).replace(' ', '&nbsp;')} no total` : esc(x.nota || '')}</small></button>`).join('')}</div>
    <h2 class="titulo-secao">Seu cupom</h2>
    <form id="form-cupom" class="form-comentario" novalidate><label class="sr" for="cupom">Código do cupom</label>
      <input id="cupom" name="cupom" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20" placeholder="Digite o código" aria-describedby="cupom-msg">
      <button class="btn btn-mini" type="submit">Aplicar</button></form>
    <p id="cupom-msg" class="cupom-msg ${cupomErro ? 'cupom-erro' : !cupomAnuncio ? '' : c.vale ? 'cupom-ok' : 'cupom-aviso'}" role="${cupomErro ? 'alert' : 'status'}">${cupomErro
      ? `${ic('x')}${esc(cupomErro)}` : !cupomAnuncio ? ''
      : c.vale ? `${ic('check')}Cupom ${esc(cupomAnuncio.codigo)}: ${c.diasGratis} dias grátis no feed e ${cupomAnuncio.preco != null ? `1º mês por ${centavos(c.primeiroMes)}` : `${Math.round(cupomAnuncio.desconto * 100)}&nbsp;% de desconto no 1º mês`}.`
      : `${ic('tag')}O cupom ${esc(cupomAnuncio.codigo)} vale só no plano de 1 mês.`}</p>
    <section class="cartao divisao" aria-labelledby="t-anuncio"><h2 id="t-anuncio" class="titulo-secao">Quanto você paga</h2><dl>
      ${c.diasGratis ? `<div><dt>Primeiros ${c.diasGratis} dias no feed</dt><dd>Grátis</dd></div>` : ''}
      ${p.meses > 1 ? `<div><dt>Por mês</dt><dd>${centavos(p.porMes)}</dd></div><div><dt>Total dos ${p.meses} meses</dt><dd>${centavos(c.total)}</dd></div>`
        : `<div><dt>${c.vale ? '1º mês' : '1 mês'}</dt><dd>${centavos(c.primeiroMes)}${c.vale ? `<small>com o cupom (era ${centavos(p.porMes)})</small>` : ''}</dd></div>`}</dl></section>
    ${!PIX_LIGADO ? `<button class="btn btn-grande" data-acao="anunciar">${ic('megaphone')}Quero anunciar</button>
    <p class="nota-pag">Versão de teste: nada é cobrado ainda.</p>`
    : !U ? '<a class="btn btn-grande" href="#perfil">Entrar ou criar conta para anunciar</a>'
    : `<form id="form-anuncio" class="form"><h2 class="titulo-secao">Seu banner</h2><div class="cartao">
      <div class="pub-linha"><h3>Imagem</h3><label class="btn btn-mini">${ic('image')}Escolher<input class="sr" type="file" id="arquivo-pub" accept="image/*"></label></div>
      ${previaPub ? `<img class="previa-banner" src="${previaPub}" alt="Prévia do banner">` : '<p class="vazio">Deitada, 760 por 340. O que passar disso é cortado.</p>'}
      <label>Nome da loja<input name="nome" required minlength="2" maxlength="40" autocomplete="organization"></label>
      <label>Site ou link do WhatsApp (opcional)<input name="link" type="url" maxlength="300" pattern="https://.+" title="Comece com https://" placeholder="https://"></label></div>
      <p class="nota-pag">O banner entra no feed assim que o Pix é confirmado.</p>
      <button class="btn btn-grande" type="submit">${ic('qr-code')}Pagar ${centavos(c.total)} com Pix</button></form>`}</div>`;
}
function pagamentoPlano() {
  const preco = reais(PRECOS[querPlano]);
  if (!PIX_LIGADO) return '<p>A cobrança por Pix ainda não está ligada nesta versão de teste. Para testar o feed, a equipe do ServiçosJá libera o plano na sua conta.</p>';
  if (!U) return `<p>Entre na sua conta para assinar.</p><a class="btn" href="#perfil">Entrar ou criar conta</a>`;
  return `<p>${preco} por 30 dias, pago por Pix. Não renova sozinho: quando acabar, você escolhe se paga de novo.</p>
    <button class="btn" data-acao="pix-plano">${ic('qr-code')}Gerar Pix de ${preco}</button>`;
}

// ---------- Pix (planos, oferta, notificação e anúncio), pela função "cobranca" ----------
// Quem libera é o servidor, quando o Mercado Pago confirma; esta tela só mostra o que está gravado na cobrança.
const PIX_DE = { // produto -> nome, o que acontece ao pagar, para onde ir depois, de onde veio
  basico: ['Plano Básico, 30 dias', 'Seu plano Básico está ativo.', '#planos', 'Ver meu plano', '#planos'],
  pro: ['Plano Pro, 30 dias', 'Seu plano Pro está ativo.', '#planos', 'Ver meu plano', '#planos'],
  oferta: ['Oferta da Semana', 'Sua oferta está no ar.', '#ofertas', 'Ver a oferta', '#publicar/oferta'],
  notificacao: ['Notificação para todos', 'Sua notificação saiu para todo mundo.', '#notificacoes', 'Ver a notificação', '#publicar/notificacao'],
  anuncio_1_mes: ['Anúncio de 1 mês', 'Seu banner está no feed.', '#feed', 'Ver no feed', '#anunciar'],
  anuncio_6_meses: ['Anúncio de 6 meses', 'Seu banner está no feed.', '#feed', 'Ver no feed', '#anunciar'],
};
const GUARDA_PIX = 'servicosja-pix'; // o celular pode recarregar a página enquanto a pessoa está no app do banco
let pix = null, esperaPix = null;
try { pix = JSON.parse(sessionStorage.getItem(GUARDA_PIX)); } catch { /* sem armazenamento, segue sem */ }
function mudarPix(novo) {
  pix = novo;
  try { pix && pix.estado !== 'gerando' ? sessionStorage.setItem(GUARDA_PIX, JSON.stringify(pix)) : sessionStorage.removeItem(GUARDA_PIX); } catch { /* idem */ }
  if (location.hash === '#pix') render();
}
function telaPix() {
  const titulo = 'Pagar com Pix';
  if (!U) return D.sessaoLida ? precisaEntrar(titulo, 'Entre na sua conta para ver o pagamento.') : carregando(titulo);
  if (!pix || pix.dono !== U.id) return cabeca(titulo, { voltar: '#perfil' }) + vazio('qr-code', 'Nenhum Pix aberto agora.', '<a class="btn" href="#publicar">Ir para Publicar</a>');
  const [nome, feito, ver, verTxt, volta] = PIX_DE[pix.pedido.produto];
  const fim = (icone, cls, h, txt, acoes) => cabeca(titulo, { voltar: volta, sub: nome }) + `<div class="conteudo pix-fim ${cls}" role="status">${ic(icone)}<h2>${h}</h2><p>${txt}</p>${acoes}</div>`;
  const outro = `<button class="btn btn-grande" data-acao="pix-de-novo">${ic('rotate-ccw')}Gerar outro Pix</button>`, confere = '<button class="btn btn-texto" data-acao="pix-conferir">Já paguei, conferir de novo</button>';
  if (pix.estado === 'gerando') return fim('qr-code', '', 'Gerando o seu Pix…', 'Leva alguns segundos.', '');
  if (pix.estado === 'erro') return fim('x', 'pix-ruim', 'O Pix não saiu', `${esc(pix.erro)} Nada foi cobrado.`, `<button class="btn btn-grande" data-acao="pix-de-novo">${ic('rotate-ccw')}Tentar de novo</button>${pix.anterior ? '<button class="btn btn-claro btn-grande" data-acao="pix-anterior">Voltar ao Pix aberto</button>' : ''}<a class="btn btn-texto" href="${volta}">Voltar e corrigir</a>`);
  if (pix.estado === 'paga') return fim('circle-check', 'pix-bom', 'Pagamento confirmado', feito, `<a class="btn btn-grande" href="${ver}">${verTxt}</a>`);
  if (pix.estado === 'vencida') return fim('clock', 'pix-ruim', 'Este Pix venceu', 'O código antigo não vale mais. Gere outro para continuar.', outro + confere);
  if (pix.estado === 'estornada') return fim('rotate-ccw', 'pix-ruim', 'Pagamento devolvido', 'O valor voltou para quem pagou e o que foi comprado saiu do ar.', outro);
  return cabeca(titulo, { voltar: volta, sub: nome }) + `<div class="conteudo pix">
    <p class="pix-valor"><strong>${centavos(pix.valor)}</strong><span>Vale até ${horaDe(pix.vence)}</span></p>
    <button class="btn btn-grande" data-acao="copiar-pix">${ic('qr-code')}Copiar código Pix</button>
    <p>No app do seu banco, escolha <b>Pix copia e cola</b> e cole o código. Depois volte aqui.</p>
    <p class="pix-espera" role="status"><span class="pix-ponto" aria-hidden="true"></span>Esperando o pagamento. Esta tela muda sozinha.</p>
    <div class="cartao pix-outro">${pix.qr_code_base64 ? `<h2 class="titulo-secao">Ou pague pelo QR Code</h2><p>Leia com o app do banco em outro celular.</p>
      <img class="pix-qr" src="data:image/png;base64,${esc(pix.qr_code_base64)}" width="220" height="220" alt="QR Code do Pix de ${centavos(pix.valor)}">` : ''}
      <label for="pix-codigo">Código Pix</label><textarea id="pix-codigo" class="pix-codigo" readonly rows="3">${esc(pix.qr_code)}</textarea></div>
    <button class="btn btn-texto" data-acao="pix-conferir">Já paguei, conferir agora</button></div>`;
}
// Recado em português que a função mandou; sem resposta dela, a culpa é da rede.
const erroDaFuncao = async e => (await e?.context?.json?.().catch(() => null))?.erro || 'Confira a internet.';
async function gerarPix(pedido) {
  if (!U) { location.hash = '#perfil'; return; }
  const dono = U.id, anterior = pix?.estado === 'aguardando' ? pix : pix?.anterior; // erro ao gerar outro não perde o Pix ainda aberto
  mudarPix({ estado: 'gerando', dono, pedido }); location.hash = '#pix';
  const { data, error } = await sb.functions.invoke('cobranca/pix', { body: pedido });
  if (U?.id !== dono) return; // saiu da conta no meio
  if (error || !data?.qr_code) return mudarPix({ estado: 'erro', dono, pedido, anterior, erro: await erroDaFuncao(error) });
  querPlano = null;
  mudarPix({ ...data, estado: 'aguardando', dono, pedido });
}
async function chegouPix(status) {
  if (!pix || status === pix.estado || !['paga', 'vencida', 'estornada'].includes(status)) return;
  mudarPix({ ...pix, estado: status });
  if (status === 'paga') { U = await quemEsta() ?? U; await atualizar(); }
}
// Pergunta ao Mercado Pago pela função (o aviso pode atrasar ou o Pix pode ter vencido).
async function conferirPix(calado) {
  const id = pix?.id; if (!id) return;
  const { data, error } = await sb.functions.invoke('cobranca/conferir', { body: { id } });
  if (pix?.id !== id) return;
  if (error) return calado || avisar(`Não deu para conferir. ${await erroDaFuncao(error)}`);
  await chegouPix(data.status);
  return data.status;
}
function esperarPix() { // lê a cobrança a cada 5 s enquanto a tela está aberta; a cada 30 s pergunta ao Mercado Pago (aviso perdido)
  let voltas = 0;
  esperaPix ??= setInterval(async () => {
    if (location.hash !== '#pix' || pix?.estado !== 'aguardando' || pix.dono !== U?.id) { clearInterval(esperaPix); esperaPix = null; return; }
    const { id, vence } = pix;
    if (new Date(vence) < new Date()) { if (await conferirPix() === 'aguardando' && pix?.id === id) await chegouPix('vencida'); return; }
    if (++voltas % 6 === 0) { await conferirPix(true); return; }
    const { data } = await sb.from('cobrancas').select('status').eq('id', id).maybeSingle();
    if (pix?.id === id) await chegouPix(data?.status);
  }, 5000);
}

// ---------- painel do Pro (parceira 17/12 17:54: "um painel pequeno mas direto") ----------
// Entrega = o post apareceu no feed daquela pessoa; a RLS só entrega estas linhas ao dono, e só no Pro.
const P = { entregas: [], visitas: [], curtiram: [], lido: false };
async function lerPainel() {
  const quem = U.id;
  const [en, vi, cu] = await Promise.all([
    sb.from('entregas').select('post,usuario,criado'),
    sb.from('visitas').select('visitante,dia,criado').order('criado', { ascending: false }),
    sb.rpc('quem_curtiu'), // o banco só responde ao dono Pro
  ]);
  if (quem !== U?.id) return;
  P.curtiram = cu.error ? [] : cu.data; P.entregas = en.error ? [] : en.data; P.visitas = vi.error ? [] : vi.data; P.lido = true;
}
const jaEntregue = new Set(), jaVisitou = new Set();
// Troca de conta na mesma aba: o painel e os registros da conta anterior não passam para a nova (achado do Codex 17/12).
const limparPainel = () => { P.entregas = []; P.visitas = []; P.curtiram = []; P.lido = false; jaEntregue.clear(); jaVisitou.clear(); entregues = []; };
// Entregue = o post apareceu na tela da pessoa, não só carregou.
let entregues = [], esperaEntrega;
const olheiroEntrega = new IntersectionObserver(es => {
  for (const e of es) {
    const id = e.target.id.replace(/^(post|reel)-/, '');
    if (e.isIntersecting && D.posts.get(id)?.prof !== U?.id && !jaEntregue.has(id)) { jaEntregue.add(id); entregues.push(id); }
  }
  if (!entregues.length) return;
  clearTimeout(esperaEntrega); const de = U?.id;
  esperaEntrega = setTimeout(() => { const ids = entregues; entregues = [];
    if (de && de === U?.id) sb.rpc('registrar_entregas', { p_posts: ids }).then(({ error }) => error && console.warn(error.message)); }, 600); // o banco ignora o repetido
}, { threshold: 0.2 });
function registrarEntregas() {
  olheiroEntrega.disconnect();
  if (U && !U.semPerfil) document.querySelectorAll('.post[id], .reel').forEach(x => olheiroEntrega.observe(x));
}
function registrarVisita(id) {
  if (!U || U.semPerfil || id === U.id || jaVisitou.has(id) || !pessoa(id)) return;
  jaVisitou.add(id);
  sb.rpc('registrar_visita', { p_perfil: id }).then(({ error }) => error && console.warn(error.message));
}
function telaPainel() {
  if (!U) return precisaEntrar('Painel', 'Entre na sua conta para ver o seu painel.');
  if (!ehPro()) return cabeca('Painel', { voltar: '#config' }) + vazio('trending-up', 'O painel é do plano Pro: para quantos perfis seu post foi entregue, quem recebeu, quem curtiu e quem visitou seu perfil.', '<a class="btn" href="#planos">Conheça o Pro</a>');
  if (!P.lido) return carregando('Painel', '#config');
  const chave = `pessoa:${U.id}`, meus = postsDe(chave);
  const perfis = new Set(P.entregas.map(e => e.usuario)), visitantes = [...new Set(P.visitas.map(v => v.visitante))];
  const nomes = ids => ids.map(pessoa).filter(Boolean).map(q => `<li><a href="#prof/${esc(q.id)}">${retrato(q, 32)}<span>${esc(q.nome)}</span></a></li>`).join('');
  const lista = (ids, vazioTxt) => ids.length ? `<ul class="painel-nomes">${nomes(ids)}</ul>` : `<p class="vazio">${vazioTxt}</p>`;
  const post = p => { const rec = [...new Set(P.entregas.filter(e => e.post === p.id).map(e => e.usuario))];
    return `<details class="painel-post"><summary>${p.midia ? midiaHtml(p, 56, 'painel-mini') : `<span class="painel-mini">${ic('image')}</span>`}
      <span class="painel-post-txt"><strong>${esc(p.texto || 'Publicação')}</strong><small>Entregue para ${rec.length} perfil${rec.length === 1 ? '' : 's'} · ${p.curtidas} curtida${p.curtidas === 1 ? '' : 's'}</small></span>${ic('chevron-down', 'seta')}</summary>
      <h3 class="painel-sub">Receberam</h3>${lista(rec, 'Ainda não apareceu no feed de ninguém.')}
      <h3 class="painel-sub">Curtiram</h3>${lista(P.curtiram.filter(c => c.post === p.id).map(c => c.usuario), 'Ninguém curtiu ainda.')}</details>`; };
  return cabeca('Painel', { voltar: '#config', sub: 'Plano Pro' }) + `<div class="conteudo">
    <dl class="numeros cartao">${[['Entregas', P.entregas.length], ['Perfis alcançados', perfis.size], ['Curtidas', P.curtiram.length], ['Visitas ao perfil', P.visitas.length]].map(([t, v]) => `<div><dd>${v}</dd><dt>${t}</dt></div>`).join('')}</dl>
    <section class="bloco"><h2 class="bloco-titulo">${ic('image')}Seus posts</h2>${meus.length ? meus.map(post).join('') + botaoMais(chave) : '<p class="vazio">Você ainda não publicou. <a href="#publicar">Publicar agora</a></p>'}</section>
    <section class="bloco"><h2 class="bloco-titulo">${ic('eye')}Quem visitou seu perfil</h2>${lista(visitantes, 'Ninguém visitou ainda.')}</section></div>`;
}

// ---------- termos e privacidade (RASCUNHO até os donos aprovarem) ----------
const TEXTOS = { termos: ['termos/termos-de-uso.md', 'Termos de uso'], privacidade: ['termos/privacidade.md', 'Política de privacidade'] };
const textos = {};
function telaTexto(qual) {
  const [arq, titulo] = TEXTOS[qual];
  if (!(qual in textos)) {
    textos[qual] = null;
    fetch(arq).then(r => r.ok ? r.text() : Promise.reject(r.status))
      .then(t => { textos[qual] = mdParaHtml(t); }, () => { delete textos[qual]; avisar('Não deu para abrir o texto. Confira a internet.'); })
      .then(() => { if (location.hash === '#' + qual) render(); });
  }
  return cabeca(titulo, { voltar: paiConfig() }) + `<div class="conteudo"><p class="rascunho">${ic('file-text')}<span><strong>Rascunho.</strong> Ainda não foi aprovado e pode mudar.</span></p>
    <article class="texto-legal">${textos[qual] ?? '<p class="vazio">Carregando…</p>'}</article></div>`;
}

// ---------- folha que sobe de baixo: três pontinhos, compartilhar, denunciar, bloquear, editar ----------
const folha = $('#folha');
const linkDe = rota => `${location.origin}${location.pathname}#${rota}`;
function abrirFolha(titulo, corpo) {
  folha.innerHTML = `<div class="folha-caixa"><header><h2 id="folha-titulo">${titulo}</h2><button type="button" class="folha-x" data-acao="fechar-folha" aria-label="Fechar">${ic('x')}</button></header>${corpo}</div>`;
  if (!folha.open) folha.showModal();
}
const fecharFolha = () => { if (folha.open) folha.close(); };
folha.addEventListener('close', () => { if (folha.open) return; /* o evento chega depois: outra folha já abriu */ folha.innerHTML = ''; if (anexo) { URL.revokeObjectURL(anexo.url); anexo = null; } });
folha.addEventListener('click', e => { if (e.target === folha) fecharFolha(); }); // tocou fora
// ---------- corte da foto: o mesmo quadro no story, na publicação, na capa e na foto de perfil ----------
// Capa e foto de perfil têm forma certa (app.css, .corte-<tipo>): a foto anda atrás do quadro. Story e publicação têm corte livre: a pessoa puxa as bordas.
const corteEhLivre = tipo => ['story', 'post'].includes(tipo);
const quadroDeCorte = (url, tipo, embaixo = '') => `<div class="corte-palco corte-${tipo}"><div class="corte" ${corteEhLivre(tipo) ? 'role="group" aria-label="Escolha a área da foto"' : 'tabindex="0" role="group" aria-label="Foto no quadro. As setas do teclado movem a foto."'}><img src="${url}" alt="Foto escolhida" draggable="false"></div>${embaixo}</div>
  ${corteEhLivre(tipo) ? '<p class="corte-zoom">Puxe os cantos ou as bordas</p>' : '<label class="corte-zoom"><span>Arraste a foto e aproxime com dois dedos</span><input type="range" min="1" max="4" step="0.01" value="1" aria-label="Aproximar a foto"></label>'}`;
function cortarNaFolha(tipo, falhou) {
  // Formato que este navegador não abre: ninguém postaria sem ver o que vai ao ar.
  $('#folha .corte img').addEventListener('error', () => { fecharFolha(); if (falhou) falhou(); else avisar('Não deu para abrir esta foto. Escolha outra.'); });
  return corteEhLivre(tipo) ? ligarCorteLivre($('#folha .corte')) : ligarCorte($('#folha .corte'), $('#folha .corte-zoom input'), true);
}
// usar(area): o que fazer com o pedaço escolhido (null = a pessoa não mexeu, ou quis a foto inteira).
function abrirCorte(f, tipo, { titulo, botao, embaixo, usar, inteira, nota, falhou }) {
  if (anexo) URL.revokeObjectURL(anexo.url); // a foto de antes na fila: a folha reabriu sem passar pelo 'close'
  const url = URL.createObjectURL(f); anexo = { f, url, usar };
  abrirFolha(titulo, `${nota ? `<p class="folha-txt" role="status">${nota}</p>` : ''}${quadroDeCorte(url, tipo, embaixo)}<div class="corte-bts">${inteira ? '<button type="button" class="btn btn-claro" data-acao="foto-inteira">Foto inteira</button>' : ''}<button type="button" class="btn" data-acao="usar-corte">${ic('check')}${botao}</button></div>`);
  anexo.corte = cortarNaFolha(tipo, falhou);
}
// As fotos do post, uma de cada vez: as recém-escolhidas ou a da tesoura. Fechar a folha para por ali, e as que faltam ficam inteiras.
// nota: o que a pessoa precisa saber; vai dentro da folha, porque o aviso ficaria atrás dela.
function cortarFotos(fila, nota = '', i = 0) {
  const x = fila[i], segue = nota => cortarFotos(fila, nota, i + 1);
  if (!fotosPub.includes(x)) return nota && avisar(nota); // acabou, ou a pessoa já saiu da publicação
  abrirCorte(x.f, 'post', { titulo: `Cortar a foto${fila.length > 1 ? ` ${i + 1} de ${fila.length}` : ''}`, botao: 'Usar assim', inteira: true, nota, usar: async area => {
    const f = area && await fotoPronta(x.f, 1600, area); if (area && !f) return;
    if (x.corte) URL.revokeObjectURL(x.corte.url);
    x.corte = f && { f, url: URL.createObjectURL(f) }; render(); segue();
  }, falhou: () => { fotosPub.splice(fotosPub.indexOf(x), 1); soltarFoto(x); render(); segue('Não deu para abrir uma foto, e ela ficou de fora. Escolha outra.'); } });
}
// Mostra a capa (ou a foto redonda) como fica no perfil antes de salvar.
function escolherDoPerfil(f, qual) {
  if (!f.type.startsWith('image/')) return avisar('Escolha uma foto.');
  const me = eu(), usar = area => enviarFoto(f, qual, area);
  abrirCorte(f, qual, qual === 'foto' ? { titulo: 'Foto de perfil', botao: 'Salvar foto', usar } : { titulo: 'Capa do perfil', botao: 'Salvar capa', usar,
    embaixo: `<div class="corte-perfil">${retrato(me, 102)}<strong>${esc(me.nome)}</strong><small>É assim que a capa aparece no seu perfil.</small></div>` });
}
const opcoes = linhas => `<ul class="folha-opcoes">${linhas.map(([icone, nome, dados, perigo]) => `<li><button type="button" class="${perigo ? 'perigo' : ''}" ${dados}>${ic(icone)}${nome}</button></li>`).join('')}</ul>`;
const primeiroNome = id => esc(pessoa(id)?.nome.split(' ')[0] || 'esta pessoa');
function menuPost(p) {
  const id = esc(p.id);
  abrirFolha('Opções do post', opcoes(p.prof === U?.id
    ? [['pencil', 'Editar texto', `data-editar="${id}"`], ['share-2', 'Compartilhar', `data-compartilhar="post/${id}"`], ['trash-2', 'Apagar post', `data-apagar-post="${id}"`, true]]
    : [['share-2', 'Compartilhar', `data-compartilhar="post/${id}"`], ['eye-off', 'Não mostrar mais', `data-esconder="${id}"`], ['flag', 'Denunciar', `data-denunciar="post/${id}"`, true], ['ban', `Bloquear ${primeiroNome(p.prof)}`, `data-bloquear="${esc(p.prof)}"`, true]]));
}
const menuPessoa = id => abrirFolha(esc(pessoa(id)?.nome || 'Opções'), opcoes([['share-2', 'Compartilhar perfil', `data-compartilhar="prof/${esc(id)}"`],
  ['flag', 'Denunciar', `data-denunciar="perfil/${esc(id)}"`, true], ['ban', `Bloquear ${primeiroNome(id)}`, `data-bloquear="${esc(id)}"`, true]]));
function folhaCompartilhar(rota) {
  const [tipo, id] = rota.split('/'), quem = pessoa(tipo === 'post' ? D.posts.get(id)?.prof : id)?.nome || '', link = linkDe(rota);
  const texto = tipo === 'post' ? `Olha este trabalho de ${quem} no ServiçosJá: ${link}` : `Conheça ${quem} no ServiçosJá: ${link}`;
  abrirFolha(tipo === 'post' ? 'Compartilhar post' : 'Compartilhar perfil', `<ul class="folha-opcoes"><li><a href="https://wa.me/?text=${encodeURIComponent(texto)}" target="_blank" rel="noopener" data-acao="fechar-folha">${ic('message-circle')}Mandar no WhatsApp</a></li>
    <li><button type="button" data-copiar="${esc(link)}">${ic('link')}Copiar link</button></li>
    ${navigator.share ? `<li><button type="button" data-mandar="${esc(texto)}">${ic('share-2')}Outros aplicativos</button></li>` : ''}</ul>`);
}
const MOTIVOS = [['golpe', 'Golpe ou cobrança falsa'], ['falso', 'Perfil ou trabalho falso'], ['ofensa', 'Ofensa ou ameaça'], ['nudez', 'Nudez ou sexo'], ['violencia', 'Violência ou perigo'], ['outro', 'Outro motivo']];
const folhaDenunciar = alvo => abrirFolha('Por que você quer denunciar?', '<p class="folha-txt">A pessoa não fica sabendo que foi você.</p>'
  + opcoes(MOTIVOS.map(([m, nome]) => ['flag', nome, `data-motivo="${m}" data-alvo="${esc(alvo)}"`])));
const folhaBloquear = id => abrirFolha(`Bloquear ${primeiroNome(id)}?`, `<p class="folha-txt">Vocês deixam de ver o perfil e os posts um do outro e não trocam mais mensagens. ${primeiroNome(id)} não recebe aviso.</p>
  <p class="folha-txt">Para desfazer: Perfil, Configurações, Pessoas bloqueadas.</p><button type="button" class="btn btn-grande btn-perigo-cheio" data-bloquear-sim="${esc(id)}">${ic('ban')}Bloquear</button><button type="button" class="btn btn-claro btn-grande" data-acao="fechar-folha">Cancelar</button>`);
const folhaEditar = p => abrirFolha('Editar texto', `<form id="form-editar" class="form" data-post="${esc(p.id)}"><label class="sr" for="editar-texto">Texto do post</label><textarea id="editar-texto" name="texto" rows="5" required maxlength="1000">${esc(p.texto)}</textarea><button class="btn btn-grande" type="submit">Salvar</button></form>`);
// Sem conta: leva para entrar, em vez de abrir uma opção que o banco recusaria.
function comConta() { if (U && !U.semPerfil) return true; fecharFolha(); avisar('Entre na sua conta primeiro.'); location.hash = '#perfil'; return false; }
// Tira da pasta pública os arquivos do post que saiu. O que falhar (sem internet) fica anotado no aparelho e sai na próxima vez que o app abrir.
const SOBRAS = 'servicosja-arquivos-a-apagar';
async function apagarFotos(urls = []) {
  const todos = [...new Set([...JSON.parse(localStorage.getItem(SOBRAS) || '[]'), ...urls.filter(Boolean).map(u => decodeURIComponent(u.slice(FOTOS_PUB.length)))])];
  const meus = todos.filter(x => x.startsWith(U?.id + '/')); if (!meus.length) return;
  localStorage.setItem(SOBRAS, JSON.stringify(todos));
  const { error } = await sb.storage.from('fotos').remove(meus);
  if (!error) localStorage.setItem(SOBRAS, JSON.stringify(todos.filter(x => !meus.includes(x))));
}
async function mudou(pedido, feito) { // grava, relê e avisa
  const { error } = await pedido; fecharFolha();
  if (error) { avisar(traduz(error)); return false; }
  await atualizar(); if (feito) avisar(feito); return true;
}

// ---------- roteador ----------
const TELAS = {
  feed: () => telaFeed(), reels: () => telaReels(), ofertas: () => telaOfertas(), servicos: arg => telaServicos(arg), prof: arg => telaProf(arg), post: arg => telaPost(arg), story: arg => telaStory(arg),
  chat: arg => arg ? telaChat(arg) : telaChatLista(), pagar: arg => telaPagar(arg), agenda: () => telaAgenda(), publicar: arg => telaPublicar(arg), notificacoes: () => telaNotificacoes(),
  perfil: () => telaPerfil(), salvos: () => telaLista('salvos'), favoritos: () => telaLista('favoritos'), comentarios: () => telaMeusComentarios(), historico: () => telaHistorico(), config: arg => telaConfig(arg), ...(SENHA_POR_EMAIL && { esqueci: () => telaEsqueci() }), 'nova-senha': () => telaNovaSenha(),
  pix: () => telaPix(), planos: () => telaPlanos(), anunciar: () => telaAnunciar(), painel: () => telaPainel(), termos: () => telaTexto('termos'), privacidade: () => telaTexto('privacidade'),
};
// Os vídeos começam na ordem em que estavam no feed; os próximos vêm do banco. Aberto por link, a lista nasce vazia e o banco preenche.
function abrirVideos(arg) {
  const doFeed = postsDe('feed').filter(p => p.tipo === 'video' && p.midia).map(p => p.id), ids = D.posts.has(arg) && !doFeed.includes(arg) ? [arg, ...doFeed] : doFeed;
  ids.length ? D.listas.set('videos', { ids, total: 0, fim: false }) : D.listas.delete('videos');
}
// Passa a tela velha para a nova mexendo só no que mudou: vídeo tocando não para nem pisca. Quem tem data-fixo cuida de si (video.js).
function ajustar(velho, novo) {
  if (velho.hasAttribute('data-fixo') && novo.hasAttribute('data-fixo')) return;
  if (velho.hasAttribute('data-limpar')) velho.reset(); // formulário já enviado
  for (const { name } of [...velho.attributes]) if (name !== 'open' && !novo.hasAttribute(name)) velho.removeAttribute(name);
  for (const { name, value } of novo.attributes) if (velho.getAttribute(name) !== value) velho.setAttribute(name, value);
  const filhos = [...novo.childNodes];
  filhos.forEach((n, i) => {
    if (n.id && [...velho.children].some(c => c.id === n.id)) while (velho.childNodes[i].id !== n.id) velho.childNodes[i].remove(); // saiu um post antes deste
    const v = velho.childNodes[i];
    if (!v) velho.append(n);
    else if (v.nodeName !== n.nodeName || (v.id || '') !== (n.id || '')) v.replaceWith(n);
    else if (n.nodeType === 1) ajustar(v, n);
    else if (v.nodeValue !== n.nodeValue) v.nodeValue = n.nodeValue;
  });
  while (velho.childNodes.length > filhos.length) velho.lastChild.remove();
}
let irParaCom = null; // comentário que a tela do post ainda precisa mostrar
const alturas = new Map(); // perfil ou lista -> onde a pessoa estava quando abriu um post do portfólio
function render() {
  esquecerOutraConta();
  const [n, arg, q] = rotaAtual();
  if (U?.semPerfil && n !== 'perfil' && n !== 'nova-senha' && !(n === 'config' && arg === 'apagar')) { location.hash = '#perfil'; return; } // cadastro pela metade: completa antes
  if (n !== 'publicar' && n !== 'anunciar' && previaPub) { URL.revokeObjectURL(previaPub); previaPub = null; arquivoPub = null; }
  if (n !== 'publicar') soltarFotos();
  // Voltou do post ou do vídeo para o perfil de onde ele abriu: cai na mesma altura.
  const altura = /^#(post|reels)\//.test(render.ultima) && [antesDoPost, veioDe].includes(location.hash) && alturas.get(location.hash) || 0;
  if (n !== 'reels') veioDe = location.hash || '#feed';
  if (n !== 'reels' && n !== 'post') antesDoPost = location.hash || '#feed';
  if (n !== 'story') antesDoStory = location.hash || '#feed';
  else if (render.ultima !== location.hash) { storyDeDentro = !!render.ultima; fechandoStory = false; }
  document.body.dataset.tela = n;
  const tela = $('#tela');
  const mesma = render.ultima === location.hash;
  const parcial = mesma && !!tela.querySelector('video, [data-fixo]'), tinhaReel = !!$('.reel');
  const rolagem = window.scrollY, rolReels = $('#reels')?.scrollTop;
  const busca = $('#busca')?.value; if (!mesma) { guardarBusca(busca); buscaLonga = ''; esquecerAchados(); }
  if (!mesma) {
    alturas.clear(); irParaCom = n === 'post' && q.get('c'); if (/^#(perfil|comentarios|prof\/)/.test(render.ultima)) alturas.set(render.ultima, rolagem);
    fecharFolha(); respondendo = null; player.menu = false;
    if (n === 'feed' && D.listas.has('feed')) D.listas.get('feed').velha = true; // voltou ao feed: mostra o que já tinha e pede de novo
    if (n === 'reels') abrirVideos(arg);
    if (n === 'post') abertos.add(arg); // aberto sozinho, o post já mostra os comentários
    if (n === 'esqueci') senhaPedida = '';
  }
  // Re-render na mesma tela guarda o que a pessoa está digitando.
  const ativo = document.activeElement;
  const enviado = ativo?.form?.hasAttribute('data-limpar');
  const digitando = mesma && !enviado && ativo?.id && ativo.matches('input:not([type=file]), textarea') ? [ativo.id, ativo.value] : null;
  const chave = c => `${c.form.id || c.form.className}|${c.form.dataset.post || ''}|${c.name}`;
  const caixa = c => c.type === 'checkbox'; // caixa guarda o marcado, não o value
  const campos = mesma ? new Map([...tela.querySelectorAll('form:not([data-limpar]) [name]:not([type=file])')].map(c => [chave(c), caixa(c) ? c.checked : c.value])) : null;
  if (parcial) { const nova = tela.cloneNode(false); nova.innerHTML = TELAS[n](arg); ajustar(tela, nova); } else tela.innerHTML = TELAS[n](arg);
  if (campos?.size) tela.querySelectorAll('form [name]:not([type=file])').forEach(c => { if (campos.has(chave(c))) c[caixa(c) ? 'checked' : 'value'] = campos.get(chave(c)); });
  if (digitando) { const el = document.getElementById(digitando[0]); if (el) { el.value = digitando[1]; el.focus(); } }
  const campoBusca = $('#busca'); if (campoBusca) { campoBusca.value = (mesma ? busca : q.get('busca')) || ''; buscar(campoBusca.value); }
  pintarPalavras();
  const leg = $('#legenda'); if (leg) $('#conta-legenda').textContent = `${leg.value.length}/1000 caracteres`;
  menu(n);
  if (n === 'chat' && arg) { const m = $('#mensagens'); if (m) m.scrollTop = m.scrollHeight; }
  if (n === 'reels') { const r = $('#reels'); if (!mesma || !tinhaReel) document.getElementById('reel-' + arg)?.scrollIntoView({ block: 'start' }); else if (!parcial) r.scrollTop = rolReels; }
  if (parcial) { /* nada saiu do lugar */ } else if (mesma) window.scrollTo(0, rolagem); else { window.scrollTo(0, altura); tela.focus({ preventScroll: true }); }
  if (!mesma && n === 'servicos' && !arg && q.get('buscar')) $('#busca')?.focus();
  if (irParaCom && document.getElementById('c-' + irParaCom)) { // de novo quando a foto ou o vídeo do post abre: ele empurra os comentários
    const mostrar = () => document.getElementById('c-' + q.get('c'))?.scrollIntoView({ block: 'center' }), midia = tela.querySelector('.post-midia img, .post-midia video'); irParaCom = null; mostrar();
    if (midia && !midia.complete && !midia.readyState) midia.addEventListener(midia.matches('video') ? 'loadedmetadata' : 'load', mostrar, { once: true });
  }
  render.ultima = location.hash;
  pintarAudio();
  cuidarVideos();
  cuidarStories(arg, q.get('s')); pintarVistas();
  if (n === 'pix') esperarPix();
  olheiroFim.disconnect(); tela.querySelectorAll('.mais, .reels-mais .reel:nth-last-child(-n+2)').forEach(x => olheiroFim.observe(x));
  if (D.pronto && (n === 'feed' || n === 'reels')) registrarEntregas();
  if (D.pronto && n === 'prof' && arg) registrarVisita(arg);
}

// ---------- ações ----------
let ocupado = false; // um envio por vez (toque duplo no celular não duplica mensagem)
async function umPorVez(fn) { if (ocupado) return; ocupado = true; try { await fn(); } catch (e) { console.error(e); avisar(traduz(e)); } finally { ocupado = false; } }
// Liga/desliga uma linha de tabela de ligação (curtidas, salvos, seguindo).
function alternarLinha(tabela, linha, tem) {
  if (!U) { avisar('Entre na sua conta primeiro.'); location.hash = '#perfil'; return; }
  umPorVez(async () => {
    const q = sb.from(tabela);
    const { error } = tem ? await Object.entries(linha).reduce((x, [k, v]) => x.eq(k, v), q.delete()) : await q.insert(linha);
    if (error) avisar(traduz(error));
    await atualizar();
  });
}

// Dois toques nunca descurtem; sem conta, leva para entrar.
const curtir = post => { const p = D.posts.get(post); if (!p?.curtiu) alternarLinha('curtidas', { post, usuario: U?.id }, false); return !!U; };
ligarGestos({ curtir, atualizar: () => atualizar(true) });
ligarVideos({
  curtir,
  redesenhar: () => render(),
  fecharPainel: post => { const tinha = abertos.delete(post); if (tinha) render(); return tinha; },
});
document.addEventListener('click', e => {
  if (e.target.closest('a[href="#feed"]') && $('.puxar')) { // já está no feed: sobe até o começo
    e.preventDefault(); return window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  const b = e.target.closest('button, a[data-acao]'); if (!b) return;
  const d = b.dataset;
  if (d.curtir) { const p = D.posts.get(d.curtir); alternarLinha('curtidas', { post: d.curtir, usuario: U?.id }, p?.curtiu); }
  else if (d.curtirCom) alternarLinha('curtidas_comentario', { comentario: d.curtirCom, usuario: U?.id }, b.getAttribute('aria-pressed') === 'true');
  else if (d.salvar) alternarLinha('salvos', { post: d.salvar, usuario: U?.id }, D.salvos.has(d.salvar));
  else if (d.seguir) alternarLinha('seguindo', { seguidor: U?.id, seguido: d.seguir }, segue(d.seguir));
  else if (d.comentar) { abertos.has(d.comentar) ? abertos.delete(d.comentar) : abertos.add(d.comentar); render(); document.getElementById('com-' + d.comentar)?.focus(); }
  else if (d.palavra) { const c = $('#palavras'), postas = lerPalavras(c.value); if (postas.length >= MAX_PALAVRAS) return avisar(`Já são ${MAX_PALAVRAS} palavras. Tire uma para pôr outra.`); c.value = [...postas, d.palavra].join('\n'); c.form.removeAttribute('data-limpar'); pintarPalavras(); }
  else if (d.menuPost) { const p = D.posts.get(d.menuPost); if (p) menuPost(p); }
  else if (d.menuPessoa) menuPessoa(d.menuPessoa);
  else if (d.menuStory) { const s = D.stories.find(x => x.id === d.menuStory); if (s) menuStory(s); }
  else if (d.acao === 'fechar-story') fecharStory();
  else if (d.curtirStory) curtirStory(b);
  else if (d.vistas) { abrirFolha('Quem viu seu story', `<div id="quem-viu" data-vistas="${esc(d.vistas)}">${listaVistas(d.vistas)}</div>`); atualizar(); }
  else if (d.acao === 'story-entrar') comConta();
  else if (d.acao === 'postar-story') umPorVez(postarStory);
  else if (d.apagarStory) umPorVez(async () => {
    const s = D.stories.find(x => x.id === d.apagarStory); if (!s || !confirm('Apagar este story? Ele sai do ar agora.')) return;
    if (!await mudou(sb.from('stories').delete().eq('id', s.id), 'Story apagado.')) return;
    D.stories = D.stories.filter(x => x.id !== s.id); sb.storage.from('stories').remove([s.midia_path]).then(); // sem internet, limparStories tira depois
  });
  else if (d.acao === 'ligar-aviso') umPorVez(async () => { await ligarAviso(); fecharFolha(); lerEstadoAviso(); });
  else if (d.acao === 'desligar-aviso') umPorVez(async () => { await desligarAviso(); lerEstadoAviso(); avisar('Avisos desligados neste celular.'); });
  else if (d.acao === 'ver-hoje') { diaAgenda = hojeISO(); mesAgenda = null; }
  else if (d.tirarBusca) umPorVez(() => mudou(sb.from('buscas').delete().eq('id', d.tirarBusca)));
  else if (d.acao === 'limpar-buscas') { if (confirm('Limpar todo o histórico de pesquisas?')) umPorVez(() => mudou(sb.from('buscas').delete().eq('usuario', U.id), 'Histórico limpo.')); }
  else if (d.compartilhar) folhaCompartilhar(d.compartilhar);
  else if (d.copiar) (navigator.clipboard?.writeText(d.copiar) ?? Promise.reject()).then(() => { fecharFolha(); avisar('Link copiado.'); }, () => abrirFolha('Copie o link', `<input readonly value="${esc(d.copiar)}" aria-label="Link">`));
  else if (d.mandar) { fecharFolha(); navigator.share({ text: d.mandar }).catch(() => { /* fechou sem escolher */ }); }
  else if (d.passar) { const trilho = b.parentElement.querySelector('.carrossel-trilho'); trilho.scrollBy({ left: Number(d.passar) * trilho.clientWidth, behavior: 'smooth' }); }
  else if (d.responder) { respondendo = { post: d.post, id: d.responder, nome: d.nome }; render(); document.getElementById('com-' + d.post)?.focus(); }
  else if (d.acao === 'nao-responder') { respondendo = null; render(); }
  else if (d.apagarCom) { if (confirm('Apagar este comentário? As respostas a ele saem junto.')) umPorVez(() => mudou(sb.from('comentarios').delete().eq('id', d.apagarCom), 'Comentário apagado.')); }
  else if (d.editar) { if (comConta()) folhaEditar(D.posts.get(d.editar)); }
  else if (d.apagarPost) umPorVez(async () => {
    const p = D.posts.get(d.apagarPost); if (!p || !confirm('Apagar este post? Curtidas e comentários saem junto e não tem volta.')) return;
    if (!await mudou(sb.from('posts').delete().eq('id', p.id), 'Post apagado.')) return;
    apagarFotos(p.fotos.length ? p.fotos : [p.midia]);
    if (['post', 'reels'].includes(rotaAtual()[0])) location.hash = antesDoPost;
  });
  else if (d.esconder) { if (comConta()) umPorVez(async () => {
    const { error } = await sb.from('ocultos').insert({ post: d.esconder }); fecharFolha();
    if (error && error.code !== '23505') return avisar(traduz(error)); // 23505: já estava escondido
    D.escondidos.add(d.esconder); render(); if (rotaAtual()[0] === 'reels') avisar('Este vídeo não aparece mais para você.');
  }); }
  else if (d.mostrar) umPorVez(async () => { const { error } = await sb.from('ocultos').delete().eq('post', d.mostrar); if (error) return avisar(traduz(error)); D.escondidos.delete(d.mostrar); render(); });
  else if (d.denunciar) { if (comConta()) folhaDenunciar(d.denunciar); }
  else if (d.motivo) umPorVez(async () => {
    const [tipo, alvo] = d.alvo.split('/'), { error } = await sb.from('denuncias').insert({ tipo, alvo, motivo: d.motivo }); fecharFolha();
    avisar(!error ? 'Denúncia enviada. Obrigado por avisar.' : error.code === '23505' ? 'Você já denunciou. Obrigado por avisar.' : traduz(error));
  });
  else if (d.bloquear) { if (comConta()) folhaBloquear(d.bloquear); }
  else if (d.bloquearSim) umPorVez(async () => {
    const nome = pessoa(d.bloquearSim)?.nome.split(' ')[0] || 'A pessoa'; fecharFolha();
    const { error } = await sb.from('bloqueios').insert({ bloqueado: d.bloquearSim });
    if (error && error.code !== '23505') return avisar(traduz(error));
    D.listas.delete('feed'); if (rotaAtual()[0] !== 'feed') location.hash = '#feed';
    await atualizar(); avisar(`${nome} foi bloqueado(a).`);
  });
  else if (d.desbloquear) umPorVez(() => mudou(sb.from('bloqueios').delete().eq('bloqueado', d.desbloquear), 'Desbloqueado. Vocês voltam a se ver.'));
  else if (d.verFoto) abrirFolha('Foto', `<div class="folha-foto"><img src="${esc(D.midiaUrl.get(d.verFoto) || '')}" alt="Foto da conversa, em tamanho grande"></div>`);
  else if (d.tirarFoto) { const [x] = fotosPub.splice(Number(d.tirarFoto), 1); if (x) soltarFoto(x); render(); }
  else if (d.cortarFoto) cortarFotos([fotosPub[d.cortarFoto]]);
  else if (d.acao === 'usar-corte' || d.acao === 'foto-inteira') umPorVez(() => { const a = anexo, area = d.acao === 'usar-corte' ? a.corte.area() : null; fecharFolha(); return a.usar(area); });
  else if (d.acao === 'fechar-folha') setTimeout(fecharFolha); // depois do clique: o link do WhatsApp precisa existir até abrir
  else if (d.acao === 'mandar-anexo') umPorVez(mandarAnexo);
  else if (d.acao === 'mais') carregarMais();
  else if (d.acao === 'outro-email') { senhaPedida = ''; render(); }
  else if (d.conta) { modoConta = d.conta; render(); }
  else if (d.modo) umPorVez(async () => {
    if (!U) { location.hash = '#perfil'; return; }
    const erro = await salvarPerfil(U.id, { ...U, papel: d.modo }); if (erro) return avisar(erro);
    U = await quemEsta(); await atualizar();
    avisar(d.modo === 'cliente' ? 'Modo de quem contrata.' : U.cat ? 'Modo profissional: publicar, ofertas e orçamentos.' : 'Complete seus dados de profissional para aparecer na busca.');
    if (d.modo === 'profissional' && !U.cat) location.hash = '#config/dados';
  });
  else if (d.dia) { diaAgenda = d.dia; mesAgenda = null; render(); }
  else if (d.mes) { const r = dataDeIso(diaAgenda), [a, m] = mesAgenda ?? [r.getFullYear(), r.getMonth()]; const x = new Date(a, m + Number(d.mes), 1); mesAgenda = [x.getFullYear(), x.getMonth()]; render(); }
  else if (d.forma) { formaPag = d.forma; render(); }
  else if ('ligar' in d) avisar('Este perfil não deixou WhatsApp. Converse por aqui no chat.');
  else if (d.rapida) umPorVez(() => mandar(location.hash.split('/')[1], { tipo: 'texto', texto: d.rapida }));
  else if (d.apagar) umPorVez(async () => {
    if (!confirm('Desmarcar este serviço da agenda de vocês dois?')) return;
    const { error } = await sb.from('agenda').delete().eq('id', d.apagar);
    if (error) return avisar(traduz(error));
    await atualizar(); avisar('Serviço desmarcado.');
  });
  else if (d.planoAnuncio) { planoAnuncio = d.planoAnuncio; render(); }
  else if (d.acao === 'anunciar') avisar('Versão de teste: a cobrança ainda não está ligada. A equipe do ServiçosJá coloca o seu anúncio no ar.');
  else if (d.patro) avisar('Este é um exemplo. Aqui entra o site ou o WhatsApp do patrocinador.');
  else if (d.acao === 'som') trocarSom();
  else if (d.acao === 'vel-abrir') { player.menu = !player.menu; render(); }
  else if (d.vel) trocarVelocidade(Number(d.vel));
  else if (d.acao === 'voltar') history.length > 1 ? history.back() : (location.hash = '#feed');
  else if (d.acao === 'orc-abrir') { orcAberto = !orcAberto; render(); }
  else if (d.acao === 'grav-comecar') comecarGravacao();
  else if (d.acao === 'grav-cancelar') { pararGravacao(); render(); avisar('Áudio apagado.'); }
  else if (d.acao === 'grav-enviar') umPorVez(enviarAudio);
  else if (d.audio) tocarAudio(b);
  else if (d.acao === 'assinar') { querPlano = d.plano; render(); $('.pagamento')?.scrollIntoView({ block: 'center' }); }
  else if (d.acao === 'pix-plano') umPorVez(() => gerarPix({ produto: querPlano }));
  else if (d.acao === 'pix-de-novo') umPorVez(() => gerarPix(pix.pedido));
  else if (d.acao === 'pix-anterior') mudarPix(pix.anterior);
  else if (d.acao === 'pix-conferir') umPorVez(async () => { if (['aguardando', 'vencida'].includes(await conferirPix())) avisar('O pagamento ainda não apareceu. Confira no app do banco.'); });
  else if (d.acao === 'copiar-pix') (navigator.clipboard?.writeText(pix.qr_code) ?? Promise.reject()).then(() => avisar('Código copiado. Agora cole no app do banco.'), () => { $('#pix-codigo')?.select(); avisar('Toque e segure o código para copiar.'); });
  else if (d.acao === 'ag-abrir') { agAberta = !agAberta; render(); }
  else if (d.acao === 'sair') umPorVez(async () => { limparPainel(); pararGravacao(); pararAudio(); mudarPix(null); if (AVISO_NO_CELULAR) await desligarAviso().catch(() => {}); await sair(); U = null; ouvirMensagens(); location.hash = '#perfil'; await atualizar(); avisar('Você saiu da conta.'); });
});

document.addEventListener('input', e => {
  e.target.form?.removeAttribute('data-limpar');
  if (e.target.id === 'busca') { const t = e.target.value.trim(); if (!t) { guardarBusca(buscaLonga); buscaLonga = ''; } else if (!buscaLonga.startsWith(t)) buscaLonga = t; buscar(e.target.value); }
  if (e.target.form?.id === 'form-dados' && ['palavras', 'oficio', 'cat'].includes(e.target.name)) pintarPalavras();
  if (e.target.id === 'busca-chat') { filtroChat = e.target.value; render(); }
  if (e.target.id === 'legenda') { const c = $('#conta-legenda'); if (c) c.textContent = `${e.target.value.length}/1000 caracteres`; }
  if (e.target.name === 'papel') { papelCadastro = e.target.value; render(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'busca') { guardarBusca(e.target.value); e.target.blur(); } }); // fecha o teclado e mostra os resultados
// A foto do celular tem MB: vai reduzida no próprio aparelho, já com o corte (area, de areaDoCorte) quando a pessoa escolheu um.
function reduzirFoto(f, lado, area) {
  return createImageBitmap(f).then(img => {
    const { x, y, l, a } = area || { x: 0, y: 0, l: img.width, a: img.height }, k = Math.min(1, lado / Math.max(l, a)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(l * k)); c.height = Math.max(1, Math.round(a * k));
    c.getContext('2d').drawImage(img, x, y, l, a, 0, 0, c.width, c.height);
    return new Promise((ok, erro) => c.toBlob(b => b ? ok(b) : erro(new Error('foto')), 'image/jpeg', 0.85));
  });
}
// Navegador que não reduz manda a original. Com corte, não: ela mostraria o que a pessoa tirou; avisa e devolve null.
const fotoPronta = (f, lado, area) => reduzirFoto(f, lado, area).catch(() => area ? (avisar('Não deu para cortar esta foto. Escolha outra.'), null) : f);
// qual: 'foto' (até 512 px) ou 'capa' (até 1.600). A anterior sai da pasta depois que a nova já vale.
async function enviarFoto(f, qual, area) {
  avisar('Enviando foto…');
  const capa = qual === 'capa', coluna = capa ? 'capa_url' : 'foto_url', antiga = midiaSegura(U[coluna]);
  const blob = await fotoPronta(f, capa ? 1600 : 512, area); if (!blob) return;
  if (blob.size > 5 * 1024 * 1024) return avisar('Foto grande demais: até 5 MB.');
  const path = `${U.id}/${capa ? 'capa' : 'perfil'}-${Date.now()}.${blob.type === 'image/jpeg' ? 'jpg' : (f.name.split('.').pop() || 'img').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5)}`;
  const up = await sb.storage.from('fotos').upload(path, blob, { contentType: blob.type });
  if (up.error) return avisar('Não deu para enviar a foto. Confira a internet.');
  const { error } = await sb.from('perfis').update({ [coluna]: sb.storage.from('fotos').getPublicUrl(path).data.publicUrl }).eq('id', U.id);
  if (error) { apagarFotos([sb.storage.from('fotos').getPublicUrl(path).data.publicUrl]); return avisar(traduz(error)); }
  apagarFotos([antiga]); U = await quemEsta(); await atualizar(); avisar(capa ? 'Capa atualizada.' : 'Foto de perfil atualizada.');
}

const extensao = arq => ({ 'image/jpeg': 'jpg' })[arq.type] || (String(arq.name || '').split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin';
document.addEventListener('change', e => {
  if (e.target.classList.contains('arquivo-story')) { const f = e.target.files?.[0]; e.target.value = ''; if (f) escolherStory(f); return; }
  if (e.target.id === 'arquivo-chat') { const f = e.target.files?.[0]; e.target.value = ''; if (f) escolherAnexo(f); return; }
  if (e.target.id === 'arquivo-pub' && e.target.multiple) { // fotos do post
    const novas = [...e.target.files].filter(f => f.type.startsWith('image/')), cabem = novas.filter(f => f.size <= LIMITE_ARQUIVO).slice(0, MAX_FOTOS - fotosPub.length);
    e.target.value = '';
    const fila = cabem.map(f => ({ f, url: URL.createObjectURL(f) })); fotosPub.push(...fila); render();
    return cortarFotos(fila, cabem.length === novas.length ? '' : fotosPub.length >= MAX_FOTOS ? `Cabem até ${MAX_FOTOS} fotos: as outras ficaram de fora.` : 'Foto grande demais ficou de fora: até 20 MB.');
  }
  if (e.target.id === 'arquivo-capa') { const f = e.target.files?.[0]; e.target.value = ''; if (f) escolherDoPerfil(f, 'capa'); return; }
  if (e.target.id === 'arquivo-foto') { const f = e.target.files?.[0]; e.target.value = ''; if (f) escolherDoPerfil(f, 'foto'); return; }
  if (e.target.id !== 'arquivo-pub') return;
  const f = e.target.files?.[0]; if (!f) return;
  if (f.size > LIMITE_ARQUIVO) { e.target.value = ''; return avisar('Arquivo grande demais: até 20 MB.'); }
  if (previaPub) URL.revokeObjectURL(previaPub);
  arquivoPub = f; previaPub = URL.createObjectURL(f); render();
});

// Foto ou vídeo para a pasta pública da pessoa (fotos/<id>/); devolve o link ou null (já avisou o erro).
async function subirMidia(arq, marca = '') {
  avisar('Enviando…');
  const path = `${U.id}/${Date.now()}${marca}.${extensao(arq)}`;
  const up = await sb.storage.from('fotos').upload(path, arq, { contentType: arq.type });
  if (up.error) { avisar('Não deu para enviar o arquivo. Confira a internet.'); return null; }
  return { url: sb.storage.from('fotos').getPublicUrl(path).data.publicUrl, video: String(arq.type).startsWith('video/') };
}

document.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, v = Object.fromEntries(new FormData(f));
  const t = s => String(s ?? '').trim();
  umPorVez(async () => {
    if (f.id === 'form-cupom') {
      cupomAnuncio = acharCupom(v.cupom, CUPONS);
      cupomErro = cupomAnuncio ? '' : t(v.cupom) ? 'Cupom não encontrado. Confira as letras e os números.' : 'Digite o código do cupom.';
      render();
    } else if (f.id === 'form-anuncio') {
      const link = t(v.link);
      if (!arquivoPub?.type.startsWith('image/')) return avisar('Escolha a imagem do banner.');
      if (t(v.nome).length < 2) return avisar('Escreva o nome da loja.');
      if (link && !linkPatro(link)) return avisar('O link precisa começar com https://');
      const m = await subirMidia(await reduzirFoto(arquivoPub, 1520).catch(() => arquivoPub)); if (!m) return;
      const plano = PLANOS_ANUNCIO.find(x => x.id === planoAnuncio), vale = contaAnuncio(plano, cupomAnuncio).vale;
      await gerarPix({ produto: plano.id === 'mes' ? 'anuncio_1_mes' : 'anuncio_6_meses', ...(vale && { cupom: cupomAnuncio.codigo }), dados: { nome: t(v.nome), link, imagem_url: m.url } });
    } else if (f.id === 'form-chat') {
      const texto = t(v.msg); if (!texto) return;
      f.setAttribute('data-limpar', '');
      if (!await mandar(location.hash.split('/')[1], { tipo: 'texto', texto })) f.removeAttribute('data-limpar');
    } else if (f.id === 'form-story') {
      const texto = t(v.texto); if (!texto) return;
      if (!await mandar(f.dataset.para, { tipo: 'texto', texto, story: f.dataset.story })) return;
      f.reset(); document.activeElement.blur(); avisar('Resposta enviada. A conversa está no chat.'); // o story volta a andar
    } else if (f.classList.contains('form-comentario')) {
      const texto = t(v.texto); if (!texto) return;
      f.setAttribute('data-limpar', '');
      const { error } = await sb.from('comentarios').insert({ post: f.dataset.post, autor: U.id, texto, ...(respondendo?.post === f.dataset.post && { resposta_a: respondendo.id }) });
      if (error) { f.removeAttribute('data-limpar'); return avisar(traduz(error)); }
      respondendo = null; await atualizar();
    } else if (f.id === 'form-editar') {
      const texto = t(v.texto); if (!texto) return avisar('Escreva o texto do post.');
      await mudou(sb.from('posts').update({ texto }).eq('id', f.dataset.post), 'Post editado.');
    } else if (f.id === 'form-esqueci') {
      const erro = await pedirSenha(t(v.email)); if (erro) return avisar(erro);
      senhaPedida = t(v.email); render();
    } else if (f.id === 'form-senha') {
      if (v.senha !== v.repete) return avisar('As duas senhas estão diferentes. Digite de novo.');
      const erro = await trocarSenha(v.senha); if (erro) return avisar(erro);
      location.hash = '#perfil'; avisar('Senha nova salva.');
    } else if (f.id === 'form-apagar') {
      if (t(v.confirma).toUpperCase() !== 'APAGAR') return avisar('Para confirmar, escreva APAGAR.');
      avisar('Apagando a conta…');
      const erro = await apagarConta(U.id);
      if (erro) { U = await quemEsta(); await atualizar(); return avisar(erro); }
      limparPainel(); pararGravacao(); pararAudio(); mudarPix(null); if (AVISO_NO_CELULAR) await desligarAviso().catch(() => {}); U = null; ouvirMensagens(); location.hash = '#perfil'; await atualizar(); avisar('Sua conta foi apagada.');
    } else if (f.id === 'form-orc') {
      const valor = Number(v.valor);
      if (!t(v.servico) || !ISO.test(v.data) || !HORA.test(v.hora) || !(valor > 0)) return avisar('Preencha serviço, dia, hora e valor.');
      f.setAttribute('data-limpar', '');
      if (await mandar(location.hash.split('/')[1], { tipo: 'orcamento', orcamento: { servico: t(v.servico), valor, data: v.data, hora: v.hora } })) { orcAberto = false; render(); }
    } else if (f.id === 'form-pagar') {
      const m = orcamentoDe(f.dataset.msg); if (!m || m.orcamento.pago || m.para !== U.id) return;
      const o = m.orcamento, endereco = t(v.endereco); if (!endereco) return avisar('Escreva o endereço do serviço.');
      const idAg = novoId(), ag = await sb.from('agenda').insert({ ...(idAg && { id: idAg }), cliente: U.id, profissional: m.de, data: o.data, hora: o.hora, servico: o.servico, endereco, valor: Number(o.valor),
        ...(bancoFase2 && { orcamento: m.id }) }); // o banco confere que o serviço é igual ao deste orçamento
      if (ag.error) return avisar(traduz(ag.error));
      avisarNoCelular('agenda', idAg);
      // quem recebeu o orçamento pode marcar a própria mensagem (política "quem recebe marca lida")
      await sb.from('mensagens').update({ orcamento: { ...o, pago: true }, lida: true }).eq('id', m.id);
      await sb.from('mensagens').insert({ de: U.id, para: m.de, tipo: 'texto', texto: `Aceitei e paguei ${reais(Number(o.valor))} (simulado). Está na agenda de nós dois.` });
      await atualizar(); diaAgenda = o.data; mesAgenda = null; addEventListener('hashchange', pedirLembrete, { once: true }); location.hash = '#agenda'; avisar('Pago (simulado). Está na sua agenda.');
    } else if (f.id === 'form-conta') {
      const dados = { ...v, email: t(v.email), nome: t(v.nome), oficio: t(v.oficio), bairro: v.bairro in BAIRROS ? v.bairro : 'Centro' };
      const r = modoConta === 'criar' ? await criarConta(dados) : await entrar(dados);
      if (r.erro) return avisar(r.erro);
      limparPainel(); U = r.usuario; ouvirMensagens(); await atualizar(); window.scrollTo(0, 0); avisar(modoConta === 'criar' ? 'Conta criada. Boas-vindas ao ServiçosJá!' : 'Pronto, você entrou.');
    } else if (f.id === 'form-agenda') {
      const valor = Number(v.valor);
      if (!t(v.cliente_nome) || !t(v.servico) || !t(v.endereco) || !ISO.test(v.data) || !HORA.test(v.hora) || !ehNum(valor)) return avisar('Preencha cliente, serviço, dia, hora, endereço e valor.');
      const { error } = await sb.from('agenda').insert({ cliente: null, cliente_nome: t(v.cliente_nome), profissional: U.id, data: v.data, hora: v.hora,
        servico: t(v.servico), endereco: t(v.endereco), valor, nota: t(v.nota) || null });
      if (error) return avisar(traduz(error));
      f.setAttribute('data-limpar', ''); agAberta = false; diaAgenda = v.data; mesAgenda = null;
      await atualizar(); avisar('Marcado na sua agenda.'); pedirLembrete();
    } else if (f.id === 'form-completar' || f.id === 'form-dados') {
      const dados = { ...(f.id === 'form-dados' && U), ...v, nome: t(v.nome), oficio: t(v.oficio ?? U.oficio), bairro: v.bairro in BAIRROS ? v.bairro : 'Centro', papel: v.papel || U.papel, ...('bio' in v && { bio: t(v.bio) }) };
      if ('whatsapp' in v) { dados.whatsapp = whatsappDe(v.whatsapp); if (dados.whatsapp === null) return avisar('Confira o WhatsApp: DDD e número, como (34) 99999-1234.'); }
      const palavras = 'palavras' in v && lerPalavras(v.palavras);
      if (palavras?.length > MAX_PALAVRAS) return avisar(`São até ${MAX_PALAVRAS} palavras. Tire ${palavras.length - MAX_PALAVRAS} para salvar.`);
      if (palavras && palavras.some(p => p.length > 40)) return avisar('Ponha uma palavra em cada linha. Cada uma tem até 40 letras.');
      const erro = f.id === 'form-completar' ? await completarPerfil(U.id, dados) : await salvarPerfil(U.id, dados);
      if (erro) return avisar(erro);
      if (palavras && palavras.join('\n') !== D.palavras?.join('\n')) { const { error } = await sb.rpc('guardar_palavras', { p_palavras: palavras }); if (error) return avisar('Os dados foram salvos, mas as palavras não. Toque em Salvar de novo.'); }
      f.setAttribute('data-limpar', ''); // a tela mostra o que ficou guardado
      U = await quemEsta(); ouvirMensagens(); await atualizar(); avisar('Dados salvos.');
    } else if (f.id === 'form-avaliar') {
      const { error } = await sb.from('avaliacoes').insert({ profissional: f.dataset.prof, autor: U.id, nota: Number(v.nota), texto: t(v.texto) || null });
      if (error) return avisar(traduz(error));
      await atualizar(); avisar('Obrigado pela avaliação.');
    } else if (f.id === 'form-pub') {
      const tipo = location.hash.split('/')[1];
      if (['oferta', 'notificacao'].includes(tipo) && !PIX_LIGADO) return; // Enter no campo envia mesmo sem botão
      if (tipo === 'oferta') {
        const desconto = Number(v.desconto), dias = Number(v.dias);
        if (!t(v.titulo) || !t(v.texto)) return avisar('Preencha o nome e a descrição da oferta.');
        if (!(desconto >= 1 && desconto <= 99) || !(dias >= 1 && dias <= 7)) return avisar('Escolha o desconto e os dias.');
        const m = arquivoPub ? await subirMidia(arquivoPub) : null;
        if (arquivoPub && !m) return;
        await gerarPix({ produto: 'oferta', dados: { titulo: t(v.titulo), texto: t(v.texto), desconto, dias, midia_url: m?.url ?? null, midia_tipo: m?.video ? 'video' : 'foto' } });
      } else if (tipo === 'notificacao') {
        if (!t(v.texto)) return avisar('Escreva a mensagem da notificação.');
        const m = arquivoPub ? await subirMidia(await reduzirFoto(arquivoPub, 256).catch(() => arquivoPub)) : null;
        if (arquivoPub && !m) return;
        await gerarPix({ produto: 'notificacao', dados: { texto: t(v.texto), foto_url: m?.url ?? null } });
      } else {
        if (!t(v.texto)) return avisar('Escreva uma legenda para sua publicação.');
        const video = tipo === 'video', arqs = video ? [arquivoPub].filter(Boolean) : fotosPub.map(x => (x.corte || x).f);
        if (!arqs.length) return avisar(`Escolha ${video ? 'o vídeo' : 'a foto'}.`);
        const urls = []; // uma por vez, na ordem; a foto do celular tem MB e aparece com até 1.600 px
        for (const a of arqs) { const m = await (video ? subirMidia(a) : subirMidia(await reduzirFoto(a, 1600).catch(() => a), '-inteira')); if (!m) { apagarFotos(urls); return; } urls.push(m.url); }
        const { error } = await sb.from('posts').insert({ autor: U.id, texto: t(v.texto), tipo: video ? 'video' : 'foto', midia_url: urls[0], ...(urls.length > 1 && { fotos: urls }) });
        if (error) { apagarFotos(urls); return avisar(traduz(error)); }
        D.listas.delete('feed'); location.hash = '#feed'; await atualizar(); avisar('Publicado no feed.');
      }
    }
  });
});

// Mensagem nova chega sozinha (chat ao vivo); a RLS só entrega o que é da pessoa.
let canal = null;
function ouvirMensagens() {
  if (canal) { sb.removeChannel(canal); canal = null; }
  if (!U || U.semPerfil) return;
  canal = sb.channel('mensagens-' + U.id)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'mensagens' }, () => atualizar())
    .subscribe();
}

window.addEventListener('hashchange', () => { render(); atualizar(); });
ouvirAviso(rota => { rota === location.hash ? atualizar() : location.hash = rota; });
render();
(async () => {
  U = await quemEsta(); D.sessaoLida = true;
  if (voltaDaSenha) location.replace(U && voltaDaSenha === 'ok' ? '#nova-senha' : '#esqueci'); // veio do link do e-mail
  ouvirMensagens();
  await atualizar();
  apagarFotos(); limparStories(); renovarAviso().catch(e => console.warn(e.message));
  if (voltaDaSenha === 'vencido') avisar('Este link venceu ou já foi usado. Peça outro.');
})();
