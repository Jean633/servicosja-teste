// Faixa de patrocinadores do feed (parceira 17/12 19:27: "uma area destinada à publicidades", lojas de tintas, piscinas,
// ferramentas e afins; 19:39: título "Publicidade", todos visíveis sem arrastar, com imagem). Os 4 abaixo são EXEMPLOS fictícios.
// shortcut: cabem 4 inteiros na tela do celular (grade 2x2); com mais anúncios a grade cresce para baixo, sem esconder nenhum.
// shortcut: lista neste arquivo, sem painel de admin; para pôr um patrocinador de verdade, troque aqui e publique.
// Cobrança de patrocinador não existe (preço fica com o Jean).
// arte: desenho de exemplo feito por código (pingos, ondas, listras, bola); imagem: link https de uma foto real, no lugar da arte.
// link: só https:// (site) ou https://wa.me/55... (WhatsApp); vazio = mostra o aviso de exemplo.
export const PATROCINADORES = [
  { nome: 'Tintas Arco Forte', arte: 'pingos', frase: 'Tinta, massa e rolo com entrega no mesmo dia', botao: 'Ver loja', icone: 'paint-roller', matiz: 25, link: '', exemplo: true },
  { nome: 'Piscinas Água Viva', arte: 'ondas', frase: 'Cloro, filtro e manutenção da sua piscina', botao: 'Ver loja', icone: 'sparkles', matiz: 200, link: '', exemplo: true },
  { nome: 'Casa das Ferramentas', arte: 'listras', frase: 'Furadeira, chave e parafuso para a sua obra', botao: 'Ver loja', icone: 'wrench', matiz: 0, link: '', exemplo: true },
  { nome: 'Esporte Total', arte: 'bola', frase: 'Material esportivo para o seu time e a sua academia', botao: 'Ver loja', icone: 'trophy', matiz: 140, link: '', exemplo: true },
];
