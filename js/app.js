import { CATEGORIAS, CAT_ANTIGA, BAIRROS, PRECOS, REGRA_FEED } from './dados.js';
import { pesoDestaque, sugerir, ordenarFeed, dividirPagamento, reais, distanciaKm, isoLocal, dataDeIso, gradeMes, planoVale, whatsappDe, linkWhatsapp, mdParaHtml, acharCupom, contaAnuncio, mmss, haQuanto } from './logica.js';
import { sb, traduz, quemEsta, criarConta, entrar, sair, completarPerfil, salvarPerfil, lerPerfis, bancoFase2 } from './conta.js';
import { SUPABASE_URL, COBRANCA_LIGADA } from './config.js';
import { PATROCINADORES, PLANOS_ANUNCIO, CUPONS } from './patrocinadores.js';
import { player, VELOCIDADES, ligarVideos, cuidarVideos, trocarSom, trocarVelocidade } from './video.js';
import { ligarGestos } from './gestos.js';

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
// shortcut: carrega tudo de uma vez (cabe no teste, até algumas centenas de perfis e posts); com mais gente, paginar.
const D = { pessoas: new Map(), posts: [], ofertas: [], avisos: [], anuncios: [], avaliacoes: [], seguindo: [], salvos: new Set(), msgs: [], agenda: [], audioUrl: new Map(), pronto: false, sessaoLida: false };

const pessoaDe = r => { const plano = planoVale(r); return { id: r.id, nome: r.nome, bairro: r.bairro, papel: r.papel, oficio: r.oficio || (r.papel === 'profissional' ? 'Profissional' : 'Cliente'),
  cat: CAT_ANTIGA[r.cat] || r.cat, aPartir: Number(r.a_partir) || 0, garantia: r.garantia_dias || 0, plano, pro: plano === 'pro', basico: plano === 'basico',
  foto: midiaSegura(r.foto_url), whatsapp: whatsappDe(r.whatsapp) || null, nota: 0, avaliacoes: 0 }; };
const pessoa = id => D.pessoas.get(id);
const profs = () => [...D.pessoas.values()].filter(p => p.papel === 'profissional');

async function recarregar() {
  const [pe, po, of, av, se, sa, me, ag, avs, anu] = await Promise.all([
    lerPerfis(),
    sb.from('posts').select('id,autor,texto,tipo,midia_url,criado,curtidas(usuario),comentarios(id,autor,texto,criado)').order('criado', { ascending: false }),
    sb.from('ofertas').select('*').order('criado', { ascending: false }),
    sb.from('avaliacoes').select('id,profissional,autor,nota,texto,criado').order('criado', { ascending: false }),
    sb.from('seguindo').select('seguidor,seguido'),
    U ? sb.from('salvos').select('post') : { data: [] },
    U ? sb.from('mensagens').select('*').order('criado') : { data: [] },
    U ? sb.from('agenda').select('*').order('data') : { data: [] },
    sb.from('avisos').select('*').order('criado', { ascending: false }),
    sb.from('anuncios').select('nome,imagem_url,link').order('publicada'),
  ]);
  const erro = [pe, po, of, av, se, sa, me, ag].find(r => r.error);
  if (erro) { avisar(traduz(erro.error)); return; }
  D.pessoas = new Map(pe.data.map(r => [r.id, pessoaDe(r)]));
  for (const a of av.data) { const p = pessoa(a.profissional); if (p) { p.nota = (p.nota * p.avaliacoes + a.nota) / (p.avaliacoes + 1); p.avaliacoes++; } }
  D.posts = po.data.filter(p => pessoa(p.autor)).map(p => ({ id: p.id, prof: p.autor, tipo: p.tipo, texto: p.texto, midia: midiaSegura(p.midia_url), criado: p.criado,
    curtidas: p.curtidas.length, curtiram: p.curtidas.map(c => c.usuario), curtiu: !!U && p.curtidas.some(c => c.usuario === U.id),
    coms: p.comentarios.sort((a, b) => a.criado.localeCompare(b.criado)).map(c => ({ ...c, nome: pessoa(c.autor)?.nome || 'Alguém' })) }));
  D.ofertas = of.data.filter(o => pessoa(o.profissional));
  D.avisos = avs.error ? [] : avs.data.filter(a => pessoa(a.autor)); // sem a fase 3 no banco, a tela segue sem avisos
  D.anuncios = anu.error ? [] : anu.data; // idem, sem a fase 4
  D.avaliacoes = av.data;
  D.seguindo = se.data;
  D.salvos = new Set(sa.data.map(s => s.post));
  D.msgs = me.data.filter(m => pessoa(m.de) && pessoa(m.para));
  D.agenda = ag.data;
  const faltam = D.msgs.filter(m => m.tipo === 'audio' && !D.audioUrl.has(m.audio_path)).map(m => m.audio_path);
  // Link assinado já pronto: no iPhone o áudio só toca se o play sair direto do toque, sem esperar a rede.
  if (faltam.length) { const { data } = await sb.storage.from('audios').createSignedUrls(faltam, 24 * 3600); (data || []).forEach(s => s.signedUrl && D.audioUrl.set(s.path, s.signedUrl)); }
  if (U && planoVale(U) === 'pro' && location.hash.startsWith('#painel')) await lerPainel();
  D.pronto = true;
}
// Em fila: cada pedido lê o banco depois de ser feito (pegar carona numa leitura já em andamento devolvia dado velho).
let fila = Promise.resolve();
function atualizar(ordemNova = false) {
  fila = fila.then(recarregar).then(() => { if (ordemNova) ordemTela = []; render(); }).catch(e => { console.error(e); avisar(traduz(e)); }); // erro não trava a fila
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
const ABA_DA_ROTA = { reels: 'feed', ofertas: 'feed', chat: 'feed', notificacoes: 'feed', pagar: 'feed', prof: 'servicos', pix: 'perfil', salvos: 'perfil', favoritos: 'perfil', config: 'perfil', planos: 'perfil', anunciar: 'perfil', painel: 'perfil', termos: 'perfil', privacidade: 'perfil' };
const outroDe = m => m.de === U.id ? m.para : m.de;
const naoLidas = () => U ? D.msgs.filter(m => m.para === U.id && !m.lida) : [];
const chatNaoLidas = () => new Set(naoLidas().map(m => m.de)).size;
const VISTO = 'servicosja-notif-visto';
const notifs = () => U ? D.posts.filter(p => p.prof === U.id).flatMap(p => p.coms.filter(c => c.autor !== U.id).map(c => ({ ...c, post: p })))
  .concat(D.seguindo.filter(s => s.seguido === U.id).map(s => ({ seguiu: s.seguidor })))
  .concat(D.avisos.map(a => ({ aviso: true, autor: a.autor, texto: a.texto, foto: midiaSegura(a.foto_url), criado: a.criado }))) : [];
const notifNovas = () => notifs().filter(n => n.criado && n.criado > (localStorage.getItem(VISTO) || '') && n.autor !== U.id).length; // o próprio aviso não conta como novo
function menu(rota) {
  const atual = ABA_DA_ROTA[rota] || rota;
  if (menu.atual === atual) return; menu.atual = atual; // refazer a barra no meio de um toque perdia o toque
  $('#menu').innerHTML = ABAS.map(([id, nome, icone]) =>
    `<a href="#${id}" class="menu-item ${id === 'publicar' ? 'menu-centro' : ''}" ${atual === id ? 'aria-current="page"' : ''}>
      <span class="menu-ic">${ic(icone)}</span><span class="menu-txt">${nome}</span></a>`).join('');
}
const botaoTopo = (rota, nome, icone, n) => `<a class="cabeca-icbt" href="#${rota}" aria-label="${nome}${n ? `, ${n} nova${n > 1 ? 's' : ''}` : ''}">${ic(icone)}${n ? `<span class="menu-conta" aria-hidden="true">${n}</span>` : ''}</a>`;

// ---------- início ----------
const abertos = new Set(); // posts com comentários abertos
const planoDe = p => pessoa(p.prof)?.plano || 'gratis';
const postsDoFeed = () => [...D.posts.filter(p => p.prof === U?.id), ...ordenarFeed(D.posts.filter(p => p.prof !== U?.id), planoDe, REGRA_FEED)];
// A ordem de quando a tela abriu: curtir muda o lugar do post no feed e trocaria o vídeo debaixo do dedo. Post novo entra no fim.
let ordemTela = [];
function postsNaTela() {
  const lugar = p => { const i = ordemTela.indexOf(p.id); return i < 0 ? ordemTela.length : i; };
  const posts = postsDoFeed().sort((a, b) => lugar(a) - lugar(b));
  ordemTela = posts.map(p => p.id);
  return posts;
}
const segue = id => !!U && D.seguindo.some(s => s.seguidor === U.id && s.seguido === id);
const botaoSeguir = id => `<button class="seguir ${segue(id) ? 'seguindo' : ''}" data-seguir="${esc(id)}" aria-pressed="${segue(id)}">${segue(id) ? 'Seguindo' : 'Seguir'}</button>`;

function comentariosPainel(p) {
  return `<div class="comentarios">${p.coms.length ? `<ul>${p.coms.map(c => `<li><strong>${esc(c.nome)}</strong> ${esc(c.texto)}</li>`).join('')}</ul>` : '<p class="vazio">Seja a primeira pessoa a comentar.</p>'}
    ${U ? `<form class="form-comentario" data-post="${esc(p.id)}"><label class="sr" for="com-${esc(p.id)}">Escreva um comentário</label>
      <input id="com-${esc(p.id)}" name="texto" autocomplete="off" maxlength="500" placeholder="Escreva um comentário" required><button class="btn btn-mini" type="submit">Enviar</button></form>`
      : '<p class="vazio"><a href="#perfil">Entre</a> para comentar.</p>'}</div>`;
}

function postCard(p) {
  const autor = pessoa(p.prof), meu = p.prof === U?.id;
  const salvo = D.salvos.has(p.id);
  const linkAutor = meu ? '#perfil' : `#prof/${p.prof}`;
  const midia = !p.midia ? '' : p.tipo === 'video'
    ? `<a class="post-midia midia-video" data-fixo href="#reels/${p.id}" aria-label="Assistir o vídeo de ${esc(autor.nome)} em tela cheia">${midiaHtml(p, 900, '', 'loop data-auto')}<span class="play">${ic('play')}</span><span class="midia-tag">${ic('video')}Vídeo</span></a>`
    : `<div class="post-midia post-foto" data-fixo data-foto="${esc(p.id)}">${midiaHtml(p, 900)}<span class="reel-sinal s-curtir" aria-hidden="true">${ic('heart-cheio')}</span></div>`;
  return `<article class="post" id="post-${esc(p.id)}">
    <header class="post-topo"><a href="${linkAutor}" tabindex="-1" aria-hidden="true">${retrato(autor, 48)}</a>
      <div class="post-quem"><a class="post-autor" href="${linkAutor}">${esc(autor.nome)}</a> ${selo(autor)}<small>${esc(autor.oficio)}</small>
        <small class="post-meta">${estrela(autor)}<span>${ic('map-pin')}${esc(autor.bairro)} · Uberlândia</span></small></div>
      ${meu ? '' : botaoSeguir(p.prof)}</header>
    ${meu && !assina() ? `<p class="so-voce">${ic('lock')}<span>Seu plano acabou: este post não aparece para os outros. <a href="#planos">Ver planos</a></span></p>` : ''}
    ${midia}
    <div class="post-acoes">
      <button class="acao ${p.curtiu ? 'ativo' : ''}" data-curtir="${esc(p.id)}" aria-pressed="${p.curtiu}" aria-label="Curtir, ${p.curtidas} curtidas">${ic('heart')}<span>${p.curtidas}</span></button>
      <button class="acao" data-comentar="${esc(p.id)}" aria-expanded="${abertos.has(p.id)}" aria-label="Comentar, ${p.coms.length} comentários">${ic('message-circle')}<span>${p.coms.length}</span></button>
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
  const posts = postsNaTela();
  return `<header class="topo"><a href="#feed" class="marca" aria-label="ServiçosJá, início"><img src="img/marca-branca.png" alt="" width="30" height="22"><span class="marca-nome">Serviços<span>Já</span></span></a><nav class="topo-ics" aria-label="Conversas e avisos">${botaoTopo('chat', 'Chat', 'message-circle', chatNaoLidas())}${botaoTopo('notificacoes', 'Notificações', 'bell', notifNovas())}</nav></header>
    <div class="puxar" aria-hidden="true">${ic('rotate-ccw')}</div>
    <div class="feed-busca"><a class="campo-busca" href="#servicos?buscar=1">${ic('search')}<span>Procure por serviços, profissão...</span></a></div>
    <div class="atalhos"><a class="atalho atalho-ofertas" href="#ofertas">${ic('tag', 'atalho-ic')}<span><strong>Ofertas</strong><small>Descontos especiais</small></span>${ic('chevron-right', 'atalho-seta')}</a>
      <a class="atalho atalho-agenda" href="#agenda">${ic('calendar-days', 'atalho-ic')}<span><strong>Agenda</strong><small>Seus agendamentos</small></span>${ic('chevron-right', 'atalho-seta')}</a></div>
    ${faixaPatrocinadores()}
    <section class="feed" aria-labelledby="t-feed"><div class="feed-cabeca"><h2 id="t-feed">Feed de Serviços</h2><span class="tendencia" role="img" aria-label="Em alta">${ic('trending-up')}</span></div>
      ${!D.pronto ? '<p class="vazio">Carregando…</p>' : posts.length ? posts.map(postCard).join('')
        : vazio('image', 'Ainda não há publicações. Os profissionais assinantes mostram o trabalho aqui.', '<a class="btn" href="#servicos">Procurar profissional</a>')}</section>`;
}

// ---------- salvos e favoritos ----------
// Só o que está no feed (plano em dia), do mais novo para o mais velho; o número do Acesso Rápido conta a mesma lista.
const LISTAS = {
  salvos: ['Salvos', 'Só você vê esta lista', 'bookmark', p => D.salvos.has(p.id), 'Nada salvo ainda. No feed, toque na fitinha embaixo do post para guardar aqui.'],
  favoritos: ['Favoritos', 'Os posts que você curtiu', 'heart', p => p.curtiu, 'Você ainda não curtiu nenhum post. Dois toques na foto curtem.'],
};
const postsDaLista = qual => postsDoFeed().filter(LISTAS[qual][3]).sort((a, b) => b.criado.localeCompare(a.criado));
function telaLista(qual) {
  const [titulo, sub, icone, , nada] = LISTAS[qual];
  if (!U) return D.sessaoLida ? precisaEntrar(titulo, 'Entre na sua conta para ver esta lista.') : carregando(titulo, '#perfil');
  const posts = postsDaLista(qual);
  return cabeca(titulo, { voltar: '#perfil', sub }) + (!D.pronto ? '<p class="vazio">Carregando…</p>' : posts.length ? posts.map(postCard).join('') : vazio(icone, nada, '<a class="btn" href="#feed">Ver o feed</a>'));
}

// ---------- vídeos em tela cheia ----------
let veioDe = '#feed'; // Fechar volta para a tela de onde o vídeo abriu
function telaReels() {
  const videos = postsNaTela().filter(p => p.tipo === 'video' && p.midia);
  const vel = v => `${virgula(v)}x`, nomeVel = VELOCIDADES.find(([v]) => v === player.velocidade)[1];
  return `<div class="reels" id="reels">
    <div class="reels-topo"><strong>Vídeos</strong><div class="reels-ajustes">${!videos.length ? '' : `
      <button type="button" class="reels-bt ${player.som ? '' : 'reels-mudo'}" data-acao="som">${ic(player.som ? 'volume-2' : 'volume-x')}<span>${player.som ? 'Tirar som' : 'Ligar som'}</span></button>
      <button type="button" class="reels-bt" data-acao="vel-abrir" aria-expanded="${player.menu}" aria-label="Velocidade: ${nomeVel}">${ic('gauge')}<span>${vel(player.velocidade)}</span></button>`}
      <a class="reels-bt" href="${esc(veioDe)}">${ic('x')}<span>Fechar</span></a></div>
      ${player.menu ? `<div class="reels-vel" role="group" aria-label="Velocidade do vídeo">${VELOCIDADES.map(([v, nome]) =>
        `<button type="button" data-vel="${v}" aria-pressed="${v === player.velocidade}"><strong>${vel(v)}</strong>${nome}</button>`).join('')}</div>` : ''}</div>
    ${!D.pronto ? '<p class="reels-espera">Carregando…</p>' : !videos.length ? vazio('video', 'Nenhum vídeo ainda.') : videos.map((p, i) => {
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
          <a class="acao" href="${meu ? '#perfil' : `#prof/${p.prof}`}">${ic('user')}<span>Perfil</span></a></div>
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

function buscar(txt) {
  const t = txt.trim().toLowerCase(), out = $('#resultados'); if (!out) return;
  $('.lista-cats')?.toggleAttribute('hidden', t.length >= 2);
  if (t.length < 2) { out.innerHTML = ''; return; }
  const cats = [];
  CATEGORIAS.forEach(c => new Set([c.nome, ...c.subs.flat(2)]).forEach(s => { if (s.toLowerCase().includes(t)) cats.push([c, s === c.nome ? '' : s]); }));
  const ps = profs().filter(p => (p.nome + ' ' + p.oficio).toLowerCase().includes(t)).sort((a, b) => pesoDestaque(b) - pesoDestaque(a)); // Pro, depois Básico, na frente
  out.innerHTML = `<ul class="lista-resultados">${cats.slice(0, 6).map(([c, s]) => `<li><a href="#servicos/${c.id}"><span class="cat-ic" style="--h:${c.matiz}">${ic(c.icone)}</span><span>${esc(s || c.nome)} <small>${esc(c.nome)}</small></span></a></li>`).join('')}
    ${ps.slice(0, 4).map(p => `<li><a href="#prof/${p.id}">${retrato(p, 40)}<span>${esc(p.nome)} ${selo(p)} <small>${esc(p.oficio)}</small></span></a></li>`).join('')}
    ${!cats.length && !ps.length ? '<li class="vazio">Nada com esse nome ainda.</li>' : ''}</ul>`;
}

// ---------- perfil (do profissional e o seu), no desenho do Figma dela ----------
function perfilTopo(p, { capa, botao, numeros, local, nota, meu }) {
  return `<section class="perfil"><div class="perfil-capa">${capa ? midiaHtml(capa, 900) : ''}<div class="perfil-topo"><button class="perfil-voltar" data-acao="voltar">Voltar</button>${meu ? `<a class="perfil-voltar" href="#config">${ic('settings')}Configurações</a>` : ''}</div></div>
    <div class="perfil-corpo">${meu ? '' : botaoSeguir(p.id)}<span class="perfil-foto">${retrato(p, 112)}${meu ? `<label class="perfil-foto-bt">${ic('camera')}<input class="sr" type="file" id="arquivo-foto" accept="image/*" aria-label="${p.foto ? 'Trocar' : 'Pôr'} foto de perfil"></label>` : ''}</span>
      <h1>${esc(p.nome)} ${selo(p)}</h1>${p.oficio ? `<p class="perfil-oficio">${esc(p.oficio)}</p>` : ''}
      ${nota || ''}<p class="perfil-local">${local}</p>${botao}
      ${numeros ? `<dl class="numeros">${numeros.map(([t, v]) => `<div><dd>${v}</dd><dt>${t}</dt></div>`).join('')}</dl>` : ''}</div></section>`;
}
const galeria = posts => posts.some(x => x.midia) ? `<div class="galeria">${posts.filter(x => x.midia).map(x => `<${x.tipo === 'video' ? `a href="#reels/${x.id}"` : 'span'} class="gal-item">${midiaHtml(x, 360)}${x.tipo === 'video' ? `<span class="gal-play">${ic('play')}</span>` : ''}<span class="gal-conta">${ic('heart')}${x.curtidas}</span></${x.tipo === 'video' ? 'a' : 'span'}>`).join('')}</div>` : '';
function telaProf(id) {
  const p = pessoa(id);
  if (!p) return D.pronto ? cabeca('Perfil', { voltar: '#servicos' }) + vazio('user', 'Profissional não encontrado.') : carregando('Perfil');
  if (id === U?.id) { setTimeout(() => location.replace('#perfil')); return ''; }
  const posts = D.posts.filter(x => x.prof === id), avs = D.avaliacoes.filter(a => a.profissional === id);
  const km = distanciaKm(BAIRROS, meuBairro(), p.bairro);
  const podeAvaliar = U && D.agenda.some(a => a.cliente === U.id && a.profissional === id) && !avs.some(a => a.autor === U.id);
  return perfilTopo(p, {
    capa: posts.find(x => x.midia),
    nota: `<p class="perfil-nota">${estrela(p)} <span>(${p.avaliacoes} avaliações)</span></p>`,
    local: `<span>${ic('map-pin')}Bairro ${esc(p.bairro)} · ${km ? virgula(km) + ' km' : 'perto de você'}</span>`,
    botao: `<div class="perfil-botoes"><a class="btn btn-grande" href="#chat/${id}">${ic('message-circle')}Enviar mensagem</a>
      ${p.whatsapp ? `<a class="btn btn-grande btn-claro" href="${esc(linkWhatsapp(p.whatsapp, OLA_WHATS))}" target="_blank" rel="noopener">${ic('phone')}Chamar no WhatsApp</a>` : ''}</div>`,
    numeros: [['Publicações', posts.length], ['Seguidores', D.seguindo.filter(s => s.seguido === id).length], ['Seguindo', D.seguindo.filter(s => s.seguidor === id).length], ['Avaliações', p.avaliacoes]],
  }) + `<p class="perfil-bio">${esc(p.oficio)} no bairro ${esc(p.bairro)}, em Uberlândia.${p.aPartir ? ` A partir de ${reais(p.aPartir)}${p.garantia ? `, com ${p.garantia >= 365 ? '1 ano' : p.garantia + ' dias'} de garantia` : ''}.` : ''}</p>
    <section class="bloco" aria-labelledby="t-port"><h2 id="t-port" class="bloco-titulo">${ic('briefcase')}Portfólio</h2>
      ${galeria(posts) || '<p class="vazio">Ainda sem fotos no portfólio.</p>'}</section>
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
    const resumo = ult.tipo === 'orcamento' ? `Orçamento: ${reais(Number(ult.orcamento?.valor) || 0)}${ult.orcamento?.pago ? ' · pago' : ''}` : deMim + (ult.tipo === 'audio' ? `Áudio (${mmss(ult.dur)})` : ult.texto);
    return `<li><a href="#chat/${id}" class="${novas ? 'nao-lida' : ''}"><span class="avatar-online">${retrato(outro, 52)}</span>
      <span class="chat-txt"><strong>${esc(outro.nome)}</strong><small>${esc(resumo)}</small></span>
      <span class="chat-lado"><small>${esc(horaDe(ult.criado))}</small>${novas ? `<span class="conta-azul">${novas}</span>` : ''}</span></a></li>`;
  };
  return cabeca('Conversas', { direita: `<a class="cabeca-pill" href="#feed">Voltar</a>`, voltar: '',
      extra: `<label class="cabeca-busca"><span class="sr">Buscar conversas</span>${ic('search')}<input id="busca-chat" type="search" placeholder="Buscar conversas..." autocomplete="off" value="${esc(filtroChat)}"></label>` })
    + (!ids.length ? vazio('message-circle', filtroChat ? 'Nenhuma conversa com esse nome.' : 'Nenhuma conversa ainda. Abra o perfil de um profissional e toque em “Enviar mensagem”.', filtroChat ? '' : '<a class="btn" href="#servicos">Procurar profissional</a>')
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
        : `<button class="cabeca-icbt" data-ligar aria-label="Ligar">${ic('phone')}</button>`}</span></div></header>
    <div class="chat-corpo"><p class="chat-aviso">${ic('wallet')}${souPro ? 'Mande o orçamento aqui. O cliente paga pelo app e o serviço entra na agenda de vocês dois.' : 'O orçamento chega aqui na conversa e você paga pelo app, com Pix ou cartão.'}</p>
    <div class="mensagens" id="mensagens">${ms.length ? ms.map(m => m.tipo === 'orcamento' ? bolhaOrc(m, souPro)
      : m.tipo === 'audio' ? bolhaAudio(m)
      : `<div class="msg ${m.de === U.id ? 'msg-eu' : ''}">${esc(m.texto)}<small>${esc(horaDe(m.criado))}</small></div>`).join('') : '<p class="vazio">Diga o que você precisa. A resposta chega aqui.</p>'}</div>
    ${!souPro && !ms.some(m => m.de === U.id) ? `<div class="rapidas" aria-label="Mensagens prontas">${['Quero um orçamento', 'Tem horário esta semana?', 'Quanto fica a visita?'].map(t => `<button class="chip chip-bt" data-rapida="${t}">${t}</button>`).join('')}</div>` : ''}
    ${souPro ? `<div class="orc-novo"><button class="btn btn-claro" data-acao="orc-abrir" aria-expanded="${orcAberto}">${ic('receipt-text')}Mandar orçamento</button>
      ${orcAberto ? `<form id="form-orc" class="form cartao"><label>Serviço<input name="servico" required maxlength="120" placeholder="Ex.: conserto do fogão"></label>
        <div class="linha-2"><label>Dia<input name="data" type="date" required value="${hojeISO(1)}"></label><label>Hora<input name="hora" type="time" required value="14:00"></label></div>
        <label>Valor (R$)<input name="valor" type="number" min="1" step="1" required inputmode="numeric"></label>
        <button class="btn" type="submit">Mandar para ${esc(outro.nome.split(' ')[0])}</button></form>` : ''}</div>` : ''}</div>
    ${gravando?.id === id ? `<div class="chat-form chat-gravando" role="group" aria-label="Gravando áudio"><button class="btn btn-redondo btn-claro" type="button" data-acao="grav-cancelar" aria-label="Apagar áudio">${ic('trash-2')}</button>
      <span class="grav-ponto" aria-hidden="true"></span><span class="grav-txt" aria-live="off"><b id="grav-tempo">${mmss(segGravando())}</b>Gravando…</span>
      <button class="btn btn-redondo" type="button" data-acao="grav-enviar" aria-label="Enviar áudio">${ic('send')}</button></div>`
    : `<form id="form-chat" class="chat-form"><label class="sr" for="msg">Mensagem</label><input id="msg" name="msg" autocomplete="off" maxlength="2000" placeholder="Digite uma mensagem..."><button class="btn btn-redondo" type="button" data-acao="grav-comecar" aria-label="Gravar áudio">${ic('mic')}</button><button class="btn btn-redondo" type="submit" aria-label="Enviar">${ic('send')}</button></form>`}`;
}

function marcarLidas(id) {
  const novas = D.msgs.filter(m => m.de === id && m.para === U.id && !m.lida);
  if (!novas.length) return;
  novas.forEach(m => { m.lida = true; });
  sb.from('mensagens').update({ lida: true }).in('id', novas.map(m => m.id)).then(); // sem o then o pedido não sai
}

async function mandar(para, campos) {
  const { error } = await sb.from('mensagens').insert({ de: U.id, para, ...campos });
  if (error) { avisar(traduz(error)); return false; }
  await atualizar(); return true;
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
function telaPublicar(tipo) {
  if (!U) return precisaEntrar('O que você quer publicar?', 'Entre na sua conta de profissional para publicar.');
  if (modo() !== 'profissional') return cabeca('O que você quer publicar?') + vazio('camera', 'Publicar é para quem presta serviço: fotos, vídeos e ofertas do seu trabalho.', '<button class="btn" data-modo="profissional">Sou profissional</button>');
  const op = OPCOES_PUB().find(o => o[0] === tipo);
  if (!op) return cabeca('O que você quer publicar?') + `<div class="conteudo">
    <ul class="opcoes-pub">${OPCOES_PUB().map(([id, i, nome, dica, cor, tag]) => `<li><a href="#publicar/${id}"><span class="op-ic op-${cor}">${ic(i)}</span><span class="op-txt"><strong>${nome}</strong><small>${dica}</small></span>${tag ? `<span class="tag tag-pro">${tag}</span>` : ''}</a></li>`).join('')}</ul>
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
    <div class="pub-galeria"><div class="pub-linha"><h2>${id === 'video' ? 'Vídeo' : 'Foto'}</h2><label class="btn btn-mini">${ic(id === 'video' ? 'video' : 'image')}Escolher${id === 'video' ? ' vídeo' : ' foto'}<input class="sr" type="file" id="arquivo-pub" accept="${id === 'video' ? 'video/*' : 'image/*'}"></label></div>
      ${previaPub ? `<div class="post-midia">${id === 'video' ? `<video src="${previaPub}" muted playsinline controls></video>` : `<img src="${previaPub}" alt="Prévia da foto escolhida">`}</div>` : `<p class="vazio">Escolha ${id === 'video' ? 'um vídeo de até 20 MB' : 'uma foto'} do seu celular.</p>`}
      <p class="nota-pag">Assinante ${NOME_PLANO[U.plano]}: aparece no feed de todo mundo.</p></div></form>`;
}

// ---------- notificações (desenho do Figma dela) ----------
function telaNotificacoes() {
  if (!U) return precisaEntrar('Notificações', 'Entre na sua conta para ver quem comentou e seguiu você.');
  const visto = localStorage.getItem(VISTO) || '';
  const lista = notifs().sort((a, b) => (b.criado || '').localeCompare(a.criado || ''));
  if (D.pronto) localStorage.setItem(VISTO, new Date().toISOString());
  const linha = n => {
    const quem = pessoa(n.seguiu || n.autor), nova = n.criado && n.criado > visto && n.autor !== U.id;
    if (!quem) return '';
    // Aviso de prestador: a foto pequena fica à direita da mensagem, nunca embaixo (parceira 17/12 17:56).
    const mini = n.aviso ? n.foto : n.post?.midia && n.post.tipo === 'foto' ? n.post.midia : null;
    const txt = n.seguiu ? 'começou a seguir você' : n.aviso ? esc(n.texto) : `comentou: “${esc(n.texto)}”`;
    return `<li class="notif ${nova ? 'notif-nova' : ''} ${n.aviso ? 'notif-aviso' : ''}"><a class="notif-av" href="#prof/${esc(quem.id)}" aria-label="Perfil de ${esc(quem.nome)}">${retrato(quem, 52)}<span class="notif-badge ${n.seguiu ? 'b-azul' : n.aviso ? 'b-laranja' : 'b-verde'}">${ic(n.seguiu ? 'user-plus' : n.aviso ? 'megaphone' : 'message-circle')}</span></a>
      <div class="notif-txt"><p><strong>${esc(quem.nome)}</strong> ${txt}</p>${n.criado ? `<small>${esc(quando(n.criado))}</small>` : ''}</div>
      <div class="notif-lado">${mini ? `<img class="notif-mini" src="${esc(mini)}" alt="">` : ''}${nova ? '<span class="ponto-novo" aria-label="não lida"></span>' : ''}</div></li>`;
  };
  const chats = chatNaoLidas();
  return cabeca('Notificações')
    + (chats ? `<p class="chat-aviso"><a href="#chat">${ic('message-circle')}Você tem mensagem nova de ${chats} pessoa${chats > 1 ? 's' : ''} no Chat</a></p>` : '')
    + (lista.length ? `<ul class="lista-notif">${lista.map(linha).join('')}</ul>` : vazio('bell', 'Nada novo por aqui. Comentários, seguidores e avisos dos profissionais aparecem nesta tela.'));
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
    <button class="btn btn-texto" data-acao="sair">${ic('log-out')}Sair</button></div>`;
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
      <p class="nota-pag">Versão de teste do ServiçosJá. Seu e-mail não aparece para ninguém.</p></div>`;
  }
  const me = eu(), meus = D.posts.filter(p => p.prof === U.id);
  return perfilTopo(me, {
    meu: true,
    local: `<span>${ic('map-pin')}${esc(U.bairro)} · Uberlândia</span>`,
    botao: modo() === 'profissional' ? `<a class="btn btn-grande" href="#publicar">${ic('plus')}Publicar trabalho</a>` : `<a class="btn btn-grande" href="#servicos">${ic('search')}Procurar serviço</a>`,
    numeros: modo() === 'profissional' ? [['Publicações', meus.length], ['Seguidores', D.seguindo.filter(s => s.seguido === U.id).length], ['Seguindo', D.seguindo.filter(s => s.seguidor === U.id).length], ['Trabalhos', D.agenda.filter(a => a.profissional === U.id).length]] : null,
  }) + `<div class="alternar" role="radiogroup" aria-label="Como você usa o app">${alternar()}</div>
    <section class="bloco"><h2 class="bloco-titulo">Acesso Rápido</h2><div class="acesso">
      ${[['heart', 'Favoritos', postsDaLista('favoritos').length, '#favoritos'], ['history', 'Histórico', D.agenda.length, '#agenda'], ['bookmark', 'Salvos', postsDaLista('salvos').length, '#salvos']].map(([i, t, n, h]) => `<a href="${h}"><span class="acesso-ic">${ic(i)}${n ? `<span class="menu-conta">${n}</span>` : ''}</span>${t}</a>`).join('')}</div></section>
    ${modo() === 'profissional' ? `<section class="bloco"><h2 class="bloco-titulo">${ic('briefcase')}Portfólio</h2>${galeria(meus) || '<p class="vazio">Você ainda não publicou. <a href="#publicar">Publicar agora</a></p>'}</section>` : ''}`;
}
const alternar = () => `<button role="radio" aria-checked="${modo() === 'cliente'}" data-modo="cliente">Quero contratar</button>
  <button role="radio" aria-checked="${modo() === 'profissional'}" data-modo="profissional">Sou profissional</button>`;

// ---------- configurações: tudo num botão só, no alto do perfil ----------
const paiConfig = () => U ? '#config' : '#perfil'; // Planos, anúncio e termos também abrem sem conta
function telaConfig(arg) {
  const titulo = arg === 'dados' ? 'Seus dados' : 'Configurações', prof = modo() === 'profissional';
  if (!U) return D.sessaoLida ? precisaEntrar(titulo, 'Entre na sua conta para abrir as configurações.') : carregando(titulo, '#perfil');
  if (arg === 'dados' && prof) return cabeca(titulo, { voltar: '#config', sub: 'Aparecem no seu perfil e na busca' }) + `<form id="form-dados" class="form conteudo"><div class="cartao"><label>Seu nome<input name="nome" required minlength="2" maxlength="80" value="${esc(U.nome)}"></label>
        <label>Bairro<select name="bairro">${opcoesBairro(U.bairro)}</select></label>${camposProf(eu())}
        ${bancoFase2 ? `<label>WhatsApp (opcional)<input name="whatsapp" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" value="${esc(U.whatsapp ? U.whatsapp.slice(2) : '')}" placeholder="(34) 99999-1234">
          <small class="dica">Fica visível para quem abrir o seu perfil. Deixe vazio para não mostrar.</small></label>` : ''}</div><button class="btn btn-grande" type="submit">Salvar</button></form>`;
  const linhas = [
    ...(prof ? [['config/dados', 'pencil', 'Seus dados'], ['painel', 'trending-up', `Painel${ehPro() ? '' : ' · Pro'}`]] : []),
    ['planos', 'crown', assina() ? `Plano ${NOME_PLANO[U.plano]} ativo` : 'Planos'], ['anunciar', 'megaphone', 'Anunciar no ServiçosJá'],
    ['termos', 'file-text', 'Termos de uso'], ['privacidade', 'shield-check', 'Política de privacidade'],
  ];
  return cabeca(titulo, { voltar: '#perfil' }) + `<ul class="lista-links">${linhas.map(([h, i, nome]) => `<li><a href="#${h}">${ic(i)}<span>${nome}</span>${ic('chevron-right', 'seta')}</a></li>`).join('')}</ul>
    <div class="perfil-rodape"><button class="btn btn-claro" data-acao="sair">${ic('log-out')}Sair</button><p class="nota-pag">Conta: ${esc(U.email)}</p></div>`;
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
const P = { entregas: [], visitas: [], lido: false };
async function lerPainel() {
  const [en, vi] = await Promise.all([
    sb.from('entregas').select('post,usuario,criado'),
    sb.from('visitas').select('visitante,dia,criado').order('criado', { ascending: false }),
  ]);
  P.entregas = en.error ? [] : en.data; P.visitas = vi.error ? [] : vi.data; P.lido = true;
}
const jaEntregue = new Set(), jaVisitou = new Set();
// Troca de conta na mesma aba: o painel e os registros da conta anterior não passam para a nova (achado do Codex 17/12).
const limparPainel = () => { P.entregas = []; P.visitas = []; P.lido = false; jaEntregue.clear(); jaVisitou.clear(); };
// shortcut: registra ao desenhar o feed (todos os posts aparecem de uma vez); com paginação, registrar só o que entra na tela.
function registrarEntregas() {
  if (!U || U.semPerfil) return;
  const novos = postsDoFeed().filter(p => p.prof !== U.id && !jaEntregue.has(p.id));
  if (!novos.length) return;
  novos.forEach(p => jaEntregue.add(p.id));
  sb.rpc('registrar_entregas', { p_posts: novos.map(p => p.id) }).then(({ error }) => error && console.warn(error.message)); // o banco ignora o repetido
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
  const meus = D.posts.filter(p => p.prof === U.id);
  const perfis = new Set(P.entregas.map(e => e.usuario)), visitantes = [...new Set(P.visitas.map(v => v.visitante))];
  const nomes = ids => ids.map(pessoa).filter(Boolean).map(q => `<li><a href="#prof/${esc(q.id)}">${retrato(q, 32)}<span>${esc(q.nome)}</span></a></li>`).join('');
  const lista = (ids, vazioTxt) => ids.length ? `<ul class="painel-nomes">${nomes(ids)}</ul>` : `<p class="vazio">${vazioTxt}</p>`;
  const post = p => { const rec = [...new Set(P.entregas.filter(e => e.post === p.id).map(e => e.usuario))];
    return `<details class="painel-post"><summary>${p.midia ? midiaHtml(p, 56, 'painel-mini') : `<span class="painel-mini">${ic('image')}</span>`}
      <span class="painel-post-txt"><strong>${esc(p.texto || 'Publicação')}</strong><small>Entregue para ${rec.length} perfil${rec.length === 1 ? '' : 's'} · ${p.curtidas} curtida${p.curtidas === 1 ? '' : 's'}</small></span>${ic('chevron-down', 'seta')}</summary>
      <h3 class="painel-sub">Receberam</h3>${lista(rec, 'Ainda não apareceu no feed de ninguém.')}
      <h3 class="painel-sub">Curtiram</h3>${lista(p.curtiram, 'Ninguém curtiu ainda.')}</details>`; };
  return cabeca('Painel', { voltar: '#config', sub: 'Plano Pro' }) + `<div class="conteudo">
    <dl class="numeros cartao">${[['Entregas', P.entregas.length], ['Perfis alcançados', perfis.size], ['Curtidas', meus.reduce((s, p) => s + p.curtidas, 0)], ['Visitas ao perfil', P.visitas.length]].map(([t, v]) => `<div><dd>${v}</dd><dt>${t}</dt></div>`).join('')}</dl>
    <section class="bloco"><h2 class="bloco-titulo">${ic('image')}Seus posts</h2>${meus.length ? meus.map(post).join('') : '<p class="vazio">Você ainda não publicou. <a href="#publicar">Publicar agora</a></p>'}</section>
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

// ---------- roteador ----------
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
function render() {
  const [rota, qs] = (location.hash.slice(1) || 'feed').split('?');
  const q = new URLSearchParams(qs || '');
  const [nome, arg] = rota.split('/');
  const telas = {
    feed: telaFeed, reels: telaReels, ofertas: telaOfertas, servicos: () => telaServicos(arg), prof: () => telaProf(arg),
    chat: () => arg ? telaChat(arg) : telaChatLista(), pagar: () => telaPagar(arg), agenda: telaAgenda,
    publicar: () => telaPublicar(arg), notificacoes: telaNotificacoes, perfil: telaPerfil, salvos: () => telaLista('salvos'), favoritos: () => telaLista('favoritos'), config: () => telaConfig(arg), pix: telaPix, planos: telaPlanos, anunciar: telaAnunciar, painel: telaPainel,
    termos: () => telaTexto('termos'), privacidade: () => telaTexto('privacidade'),
  };
  const n = telas[nome] ? nome : 'feed';
  if (U?.semPerfil && n !== 'perfil') { location.hash = '#perfil'; return; } // cadastro pela metade: completa antes
  if (n !== 'publicar' && n !== 'anunciar' && previaPub) { URL.revokeObjectURL(previaPub); previaPub = null; arquivoPub = null; }
  if (n !== 'reels') veioDe = location.hash || '#feed';
  document.body.dataset.tela = n;
  const tela = $('#tela');
  const mesma = render.ultima === location.hash;
  const parcial = mesma && !!tela.querySelector('video, [data-fixo]'), tinhaReel = !!$('.reel');
  const rolagem = window.scrollY, rolReels = $('#reels')?.scrollTop;
  if (!mesma) { ordemTela = []; player.menu = false; }
  // Re-render na mesma tela guarda o que a pessoa está digitando.
  const ativo = document.activeElement;
  const enviado = ativo?.form?.hasAttribute('data-limpar');
  const digitando = mesma && !enviado && ativo?.id && ativo.matches('input:not([type=file]), textarea') ? [ativo.id, ativo.value] : null;
  const chave = c => `${c.form.id || c.form.className}|${c.form.dataset.post || ''}|${c.name}`;
  const caixa = c => c.type === 'checkbox'; // caixa guarda o marcado, não o value
  const campos = mesma ? new Map([...tela.querySelectorAll('form:not([data-limpar]) [name]:not([type=file])')].map(c => [chave(c), caixa(c) ? c.checked : c.value])) : null;
  if (parcial) { const nova = tela.cloneNode(false); nova.innerHTML = telas[n](); ajustar(tela, nova); } else tela.innerHTML = telas[n]();
  if (campos?.size) tela.querySelectorAll('form [name]:not([type=file])').forEach(c => { if (campos.has(chave(c))) c[caixa(c) ? 'checked' : 'value'] = campos.get(chave(c)); });
  if (digitando) { const el = document.getElementById(digitando[0]); if (el) { el.value = digitando[1]; el.focus(); if (digitando[0] === 'busca') buscar(digitando[1]); } }
  const leg = $('#legenda'); if (leg) $('#conta-legenda').textContent = `${leg.value.length}/1000 caracteres`;
  menu(n);
  if (n === 'chat' && arg) { const m = $('#mensagens'); if (m) m.scrollTop = m.scrollHeight; }
  if (n === 'reels') { const r = $('#reels'); if (!mesma || !tinhaReel) document.getElementById('reel-' + arg)?.scrollIntoView({ block: 'start' }); else if (!parcial) r.scrollTop = rolReels; }
  if (parcial) { /* nada saiu do lugar */ } else if (mesma) window.scrollTo(0, rolagem); else { window.scrollTo(0, 0); tela.focus({ preventScroll: true }); }
  if (!mesma && n === 'servicos' && !arg && q.get('buscar')) $('#busca')?.focus();
  render.ultima = location.hash;
  pintarAudio();
  cuidarVideos();
  if (n === 'pix') esperarPix();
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
const curtir = post => { const p = D.posts.find(x => x.id === post); if (!p?.curtiu) alternarLinha('curtidas', { post, usuario: U?.id }, false); return !!U; };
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
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.curtir) { const p = D.posts.find(x => x.id === d.curtir); alternarLinha('curtidas', { post: d.curtir, usuario: U?.id }, p?.curtiu); }
  else if (d.salvar) alternarLinha('salvos', { post: d.salvar, usuario: U?.id }, D.salvos.has(d.salvar));
  else if (d.seguir) alternarLinha('seguindo', { seguidor: U?.id, seguido: d.seguir }, segue(d.seguir));
  else if (d.comentar) { abertos.has(d.comentar) ? abertos.delete(d.comentar) : abertos.add(d.comentar); render(); document.getElementById('com-' + d.comentar)?.focus(); }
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
  else if (d.acao === 'sair') umPorVez(async () => { limparPainel(); pararGravacao(); pararAudio(); mudarPix(null); await sair(); U = null; ouvirMensagens(); location.hash = '#perfil'; await atualizar(); avisar('Você saiu da conta.'); });
});

document.addEventListener('input', e => {
  e.target.form?.removeAttribute('data-limpar');
  if (e.target.id === 'busca') buscar(e.target.value);
  if (e.target.id === 'busca-chat') { filtroChat = e.target.value; render(); }
  if (e.target.id === 'legenda') { const c = $('#conta-legenda'); if (c) c.textContent = `${e.target.value.length}/1000 caracteres`; }
  if (e.target.name === 'papel') { papelCadastro = e.target.value; render(); }
});
// Foto de perfil: reduzida no aparelho a 512 px (a foto do celular tem MB e aparece em 44 a 112 px).
function reduzirFoto(f, lado = 512) {
  return createImageBitmap(f).then(img => {
    const k = Math.min(1, lado / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return new Promise((ok, erro) => c.toBlob(b => b ? ok(b) : erro(new Error('foto')), 'image/jpeg', 0.85));
  });
}
async function enviarFoto(f) {
  if (!f.type.startsWith('image/')) return avisar('Escolha uma foto.');
  avisar('Enviando foto…');
  const blob = await reduzirFoto(f).catch(() => f); // navegador que não reduz manda a original
  if (blob.size > 5 * 1024 * 1024) return avisar('Foto grande demais: até 5 MB.');
  const path = `${U.id}/perfil-${Date.now()}.${blob.type === 'image/jpeg' ? 'jpg' : (f.name.split('.').pop() || 'img').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5)}`;
  const up = await sb.storage.from('fotos').upload(path, blob, { contentType: blob.type });
  if (up.error) return avisar('Não deu para enviar a foto. Confira a internet.');
  const { error } = await sb.from('perfis').update({ foto_url: sb.storage.from('fotos').getPublicUrl(path).data.publicUrl }).eq('id', U.id);
  if (error) return avisar(traduz(error));
  U = await quemEsta(); await atualizar(); avisar('Foto de perfil atualizada.');
}

document.addEventListener('change', e => {
  if (e.target.id === 'arquivo-foto') { const f = e.target.files?.[0]; e.target.value = ''; if (f) umPorVez(() => enviarFoto(f)); return; }
  if (e.target.id !== 'arquivo-pub') return;
  const f = e.target.files?.[0]; if (!f) return;
  if (f.size > 20 * 1024 * 1024) { e.target.value = ''; return avisar('Arquivo grande demais: até 20 MB.'); }
  if (previaPub) URL.revokeObjectURL(previaPub);
  arquivoPub = f; previaPub = URL.createObjectURL(f); render();
});

// Foto ou vídeo para a pasta pública da pessoa (fotos/<id>/); devolve o link ou null (já avisou o erro).
async function subirMidia(arq) {
  avisar('Enviando…');
  const ext = arq.type === 'image/jpeg' && !arq.name ? 'jpg' : (String(arq.name || '').split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin';
  const path = `${U.id}/${Date.now()}.${ext}`;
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
    } else if (f.classList.contains('form-comentario')) {
      const texto = t(v.texto); if (!texto) return;
      f.setAttribute('data-limpar', '');
      const { error } = await sb.from('comentarios').insert({ post: f.dataset.post, autor: U.id, texto });
      if (error) { f.removeAttribute('data-limpar'); return avisar(traduz(error)); }
      await atualizar();
    } else if (f.id === 'form-orc') {
      const valor = Number(v.valor);
      if (!t(v.servico) || !ISO.test(v.data) || !HORA.test(v.hora) || !(valor > 0)) return avisar('Preencha serviço, dia, hora e valor.');
      f.setAttribute('data-limpar', '');
      if (await mandar(location.hash.split('/')[1], { tipo: 'orcamento', orcamento: { servico: t(v.servico), valor, data: v.data, hora: v.hora } })) { orcAberto = false; render(); }
    } else if (f.id === 'form-pagar') {
      const m = orcamentoDe(f.dataset.msg); if (!m || m.orcamento.pago || m.para !== U.id) return;
      const o = m.orcamento, endereco = t(v.endereco); if (!endereco) return avisar('Escreva o endereço do serviço.');
      const ag = await sb.from('agenda').insert({ cliente: U.id, profissional: m.de, data: o.data, hora: o.hora, servico: o.servico, endereco, valor: Number(o.valor),
        ...(bancoFase2 && { orcamento: m.id }) }); // o banco confere que o serviço é igual ao deste orçamento
      if (ag.error) return avisar(traduz(ag.error));
      // quem recebeu o orçamento pode marcar a própria mensagem (política "quem recebe marca lida")
      await sb.from('mensagens').update({ orcamento: { ...o, pago: true }, lida: true }).eq('id', m.id);
      await sb.from('mensagens').insert({ de: U.id, para: m.de, tipo: 'texto', texto: `Aceitei e paguei ${reais(Number(o.valor))} (simulado). Está na agenda de nós dois.` });
      await atualizar(); diaAgenda = o.data; mesAgenda = null; location.hash = '#agenda'; avisar('Pago (simulado). Está na sua agenda.');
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
      await atualizar(); avisar('Marcado na sua agenda.');
    } else if (f.id === 'form-completar' || f.id === 'form-dados') {
      const dados = { ...v, nome: t(v.nome), oficio: t(v.oficio), bairro: v.bairro in BAIRROS ? v.bairro : 'Centro', papel: v.papel || 'profissional' };
      if ('whatsapp' in v) { dados.whatsapp = whatsappDe(v.whatsapp); if (dados.whatsapp === null) return avisar('Confira o WhatsApp: DDD e número, como (34) 99999-1234.'); }
      const erro = f.id === 'form-completar' ? await completarPerfil(U.id, dados) : await salvarPerfil(U.id, dados);
      if (erro) return avisar(erro);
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
        if (!arquivoPub) return avisar(`Escolha ${tipo === 'video' ? 'o vídeo' : 'a foto'}.`);
        const m = await subirMidia(arquivoPub); if (!m) return;
        const { error } = await sb.from('posts').insert({ autor: U.id, texto: t(v.texto), tipo: tipo === 'video' ? 'video' : 'foto', midia_url: m.url });
        if (error) return avisar(traduz(error));
        await atualizar(); location.hash = '#feed'; avisar('Publicado no feed.');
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
render();
(async () => {
  U = await quemEsta(); D.sessaoLida = true;
  ouvirMensagens();
  await atualizar();
})();
