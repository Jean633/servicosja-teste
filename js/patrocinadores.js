// Publicidade do feed (parceira 17/12: 19:27 área para anunciantes; 19:39 título "Publicidade", nenhum escondido;
// 20:04 "seja mais fiel a esta imagem": 2 banners baixos lado a lado, logo abaixo de Ofertas e Agenda, com o feed
// já na primeira tela). Referência: gerente-master/pendentes/servicosja-real-16-12/ref-parceira-2004.png.
// Os 2 abaixo são EXEMPLOS: os banners recortados da imagem de referência que ela mesma montou.
// shortcut: lista neste arquivo, sem painel de admin; para pôr um anunciante de verdade, troque aqui e publique.
// Cabem 2 na tela; com mais, a grade cresce para baixo (nenhum fica escondido) e empurra o feed.
// Anúncio pago pela tela #anunciar não entra aqui: vem da tabela anuncios (supabase/fase4-cobranca-21-12.sql) e aparece na frente destes.
// imagem: banner pronto do anunciante, 2,25 x 1 (ex.: 760 x 340 px), em img/ ou link https.
// link: só https:// (site) ou https://wa.me/55... (WhatsApp); vazio = mostra o aviso de exemplo.
export const PATROCINADORES = [
  { nome: 'Loja de Ferramentas', frase: 'Qualidade e preço justo!', imagem: 'img/anuncio-exemplo-ferramentas.jpg', link: '', exemplo: true },
  { nome: 'Piscinas OK', frase: 'Sua piscina com qualidade!', imagem: 'img/anuncio-exemplo-piscinas.jpg', link: '', exemplo: true },
];

// Planos publicitários (parceira 18/12, imagem "Planos Publicitários"; 20/12 10:41 cupom "30% no 1 mes").
// O anual (R$ 24,90/mês) fica fora até medir as visitas. Tela #anunciar. Preço do anúncio só muda aqui.
export const PLANOS_ANUNCIO = [
  { id: 'mes', nome: '1 mês', porMes: 39.90, meses: 1, nota: 'Sem renovação' },
  { id: 'semestre', nome: '6 meses', porMes: 29.90, meses: 6 },
];
// Cupom que a parceira manda a quem quiser (20/12 12:02 a 12:05): quem usa ganha os dias grátis no feed e o desconto,
// só nos planos da lista (o de 6 meses fica fora). Sem cupom, preço cheio e sem dias grátis. Para trocar o código, mude aqui e publique.
// Aqui é só o que a tela mostra: quem confere cupom e preço é o servidor (supabase/functions/cobranca/catalogo.js); mude nos dois, o npm test compara.
// TESTEPIX1 (22/12): teste do Pix, 1º mês a R$ 1,00. O servidor só aceita na conta de quem testa; nas outras, recusa.
export const CUPONS = { BEMVINDO30: { desconto: 0.30, diasGratis: 7, planos: ['mes'] }, TESTEPIX1: { preco: 1.00, diasGratis: 7, planos: ['mes'] } };
