// Dados de EXEMPLO do protótipo (Uberlândia). Nomes, preços, notas e curtidas são inventados.

// Preços de lançamento (parceira: "se o app bombar os valores sobem"). Mudar aqui muda o app inteiro.
export const PRECOS = {
  basico: 5.99,         // plano Básico por mês (parceira 14/12 10:42; Jean 10:43: "A palavra da minha parceira é lei")
  pro: 9.99,            // plano Pro por mês (idem)
  oferta: 2,            // por Oferta da Semana, qualquer prestador, fora dos planos (parceira 17/12 18:00)
  notificacao: 2,       // por notificação para todos, qualquer prestador, fora dos planos (parceira 17/12 17:56: "2$")
  taxaApp: 0.10,        // parte do app, descontada do profissional (valor de exemplo)
};

// Ordem do feed (parceira ainda decide). soAssinantes: só quem paga aparece para todos.
// pesoPlano: plano mais caro sobe antes das curtidas; tudo 0 = só curtidas.
export const REGRA_FEED = {
  soAssinantes: true,
  pesoPlano: { gratis: 0, basico: 0, pro: 1 },  // parceira 14/12: o Pro tem mais exposição
};

// Lista igual à do protótipo da parceira (tela "Todos os Serviços", lida em 17/12 22:20): 15 categorias,
// 93 subcategorias e 202 serviços, na mesma ordem e com os mesmos nomes. subs: [subcategoria, [serviços]].
export const CATEGORIAS = [
  { id: 'consertos', icone: 'wrench', matiz: 35, nome: 'Assistência e Consertos', subs: [
    ['Assistência Técnica', ['Televisão', 'Ar Condicionado', 'Aparelho de Som', 'Video Game', 'Câmera', 'Aquecedor a Gás']],
    ['Eletrodomésticos', ['Lava Roupa', 'Geladeira e Freezer', 'Fogão e Cooktop', 'Micro-ondas', 'Lava Louças', 'Máquina de Costura']],
    ['Informática e Telefonia', ['Celular', 'Computador/Notebooks', 'Tablet', 'Impressora', 'Cabeamento e Redes']],
    ['Venda de Aparelhos', ['Novos', 'Usados']]] },
  { id: 'reformas', icone: 'paint-roller', matiz: 60, nome: 'Reformas e Reparos', subs: [
    ['Aluguel de Maquinarias', ['Todos os tipos de equipamentos']],
    ['Construção', ['Pedreiros', 'Arquitetos', 'Limpeza Pós Obras', 'Engenheiro', 'Marmoraria e Granitos', 'Poço Artesiano', 'Remoção de Entulho', 'Design de Interiores']],
    ['Instalações', ['Segurança Eletrônica', 'Automação Residencial', 'Instalações de Eletrônicos', 'Antenista', 'Toldos e Coberturas', 'Cerca Elétrica', 'Serpentina']],
    ['Casa', ['Decorador', 'Montador de Móveis', 'Paisagista', 'Jardinagem', 'Piscina', 'Redes de Proteção', 'Coifas e Exaustores', 'Instalação de Papel de Parede', 'Banheira', 'Instalador de Cortinas', 'Cortinas Sob Medida', 'Calhas de Rufos', 'Serralheiro', 'Corretor', 'Arquiteto', 'Designer de Interiores', 'Painéis Solares', 'Estofados', 'Móveis']],
    ['Reformas e Reparos', ['Eletricista', 'Gesso e Drywall', 'Pintor', 'Vidraceiro', 'Vidraçaria', 'Serralheria e Solda', 'Encanador', 'Gás', 'Pavimentação']],
    ['Serviços Gerais', ['Dedetizador', 'Desentupidor', 'Marceneiro', 'Marido de Aluguel', 'Chaveiro', 'Mudanças e Carretos', 'Tapeceiro', 'Impermeabilizador', 'Desinfecção']]] },
  { id: 'eletricista', icone: 'zap', matiz: 85, nome: 'Eletricista', subs: [
    ['Instalação, Conserto ou Manutenção', ['Serviços elétricos em geral']],
    ['Fiação Elétrica', ['Instalação e manutenção de fiação']],
    ['Instalação de Ventilador de Teto', ['Montagem e instalação']]] },
  { id: 'domesticos', icone: 'house', matiz: 200, nome: 'Serviços Domésticos', subs: [
    ['Diarista', ['Limpeza residencial']],
    ['Limpeza de Piscina', ['Manutenção e limpeza']],
    ['Limpeza de Estofados e Tapetes', ['Limpeza profissional']],
    ['Babá', ['Cuidado infantil']],
    ['Cozinheira', ['Preparo de refeições']]] },
  { id: 'automoveis', icone: 'car', matiz: 250, nome: 'Automóveis', subs: [
    ['Lavajato', ['Lavagem completa', 'Lavagem a seco']],
    ['Funilaria', ['Reparos de lataria']],
    ['Guincho', ['Reboque 24h']],
    ['Borracharia', ['Troca de pneus', 'Alinhamento e balanceamento']],
    ['Mecânica Geral', ['Serviços mecânicos completos']],
    ['Insulfilme/Vidraçaria Automotiva', ['Instalação de insulfilme', 'Troca de vidros']],
    ['Polimento e Limpeza', ['Polimento automotivo', 'Limpeza detalhada']],
    ['Transportes', ['Motoboy', 'Van Escolar', 'Van Empresarial', 'Fretes']]] },
  { id: 'saude', icone: 'heart-pulse', matiz: 15, nome: 'Saúde', subs: [
    ['Dentista', ['Odontologia geral']],
    ['Enfermeira/Cuidador', ['Cuidados domiciliares']],
    ['Psicólogo', ['Terapia e consultas']],
    ['Doula', ['Acompanhamento gestacional']],
    ['Nutricionista', ['Planos alimentares']],
    ['Veterinário', ['Cuidados veterinários']],
    ['Médico', ['Consultas médicas']],
    ['Quiropraxia', ['Tratamentos quiropráticos']],
    ['Terapia Alternativa', ['Acupuntura', 'Reiki', 'Aromaterapia']],
    ['Fonoaudióloga', ['Terapia da fala']],
    ['Fisioterapeuta', ['Fisioterapia e reabilitação']],
    ['Personal Trainer', ['Treinamento personalizado']]] },
  { id: 'beleza', icone: 'scissors', matiz: 330, nome: 'Beleza', subs: [
    ['Manicure', ['Manicure e unhas']],
    ['Pedicure', ['Pedicure e pés']],
    ['Lash Designer e Sobrancelha', ['Extensão de cílios', 'Design de sobrancelha', 'Micropigmentação']],
    ['Podóloga', ['Tratamento de pés']],
    ['Cabeleireiro', ['Cortes e penteados']],
    ['Barbeiro', ['Cortes masculinos']],
    ['Visagista', ['Consultoria de imagem']],
    ['Maquiador', ['Maquiagem profissional']],
    ['Esteticista', ['Tratamentos estéticos']],
    ['Bronzeamento', ['Bronzeamento artificial']],
    ['Harmonização', ['Harmonização facial']]] },
  { id: 'vendas', icone: 'shopping-bag', matiz: 290, nome: 'Vendas', subs: [
    ['Eletrônicos', ['Venda de eletrônicos']],
    ['Eletrodomésticos', ['Venda de eletrodomésticos']],
    ['Veículos', ['Automóveis', 'Motos', 'Caminhões', 'Van', 'Bicicleta']],
    ['Imóveis', ['Casas', 'Apartamentos', 'Chácara', 'Rancho', 'Fazenda']],
    ['Locações', ['Salão de Festas', 'Casa', 'Apartamento', 'Studio', 'Kitnet', 'Sala Comercial']]] },
  { id: 'negocios', icone: 'briefcase', matiz: 230, nome: 'Negócios e Especializados', subs: [
    ['Advogado', ['Consultoria jurídica']],
    ['Contador', ['Contabilidade']],
    ['Assessor de Investimentos', ['Consultoria financeira']],
    ['Fotógrafo', ['Fotografia profissional']],
    ['Gráfica', ['Serviços gráficos']],
    ['Costuras', ['Serviços de costura']]] },
  { id: 'ensino', icone: 'graduation-cap', matiz: 265, nome: 'Ensino', subs: [
    ['Aulas de Idiomas', ['Inglês', 'Espanhol', 'Francês', 'Outros idiomas']],
    ['Aulas de Música', ['Instrumentos', 'Canto']],
    ['Pré Vestibular/Pré ENEM', ['Preparatório para vestibular']],
    ['Professor Particular', ['Reforço escolar']],
    ['Concursos', ['Preparatório para concursos']]] },
  { id: 'eventos', icone: 'party-popper', matiz: 350, nome: 'Eventos', subs: [
    ['Floricultura', ['Arranjos florais']],
    ['Buffet', ['Aniversário', 'Casamento', 'Chá de Bebê', 'Corporativo', 'Formatura', 'Outros']],
    ['Churrasqueiro', ['Churrasco para eventos']],
    ['Bartenders', ['Drinks e coquetéis']],
    ['Confeitaria', ['Bolos e doces']],
    ['Equipe e Suporte', ['Recepcionistas', 'Cerimonialistas']],
    ['Equipamentos para Festa', ['Brinquedos', 'Entretenimento e Jogos', 'Mesas e Cadeiras']],
    ['Garçons e Copeiras', ['Serviço de mesa']],
    ['Segurança', ['Segurança para eventos']],
    ['Local para Eventos', ['Casas', 'Chácaras', 'Fazenda', 'Restaurante', 'Salão de Festas']],
    ['Carros de Casamento', ['Locação de veículos']],
    ['Organização de Eventos', ['Planejamento completo']],
    ['Serviços Complementares', ['Decoração', 'Fotógrafo', 'Brindes e Lembrancinhas', 'Florista']]] },
  { id: 'informatica', icone: 'laptop', matiz: 215, nome: 'Informática', subs: [
    ['TI', ['Suporte técnico']],
    ['Programador', ['Desenvolvimento de software']],
    ['Designer Gráfico', ['Design gráfico']],
    ['Marketing', ['Marketing digital']]] },
  { id: 'artistico', icone: 'palette', matiz: 140, nome: 'Artístico', subs: [
    ['Artesanatos', ['Trabalhos artesanais']],
    ['Pinturas', ['Pinturas artísticas']],
    ['Músicos', ['Apresentações musicais']]] },
  { id: 'esportes', icone: 'trophy', matiz: 110, nome: 'Esportes', subs: [
    ['Professor de Futebol', ['Aulas de futebol']],
    ['Professor de Tênis', ['Aulas de tênis']],
    ['Professor de Beach Tênis', ['Aulas de beach tênis']],
    ['Professor de Vôleibol', ['Aulas de vôlei']],
    ['Professor de Natação', ['Aulas de natação']],
    ['Professor de Lutas', ['Boxe', 'Muay Thai', 'Jiu-Jitsu', 'Karatê', 'Judô']]] },
  { id: 'outros', icone: 'phone', matiz: 180, nome: 'Outros', subs: [
    ['Influencer', ['Marketing de influência']],
    ['Freelancer', ['Trabalhos freelance']]] },
];
// Locações saiu da lista dela como categoria (agora fica dentro de Vendas e de Eventos): perfil salvo com ela abre Eventos.
export const CAT_ANTIGA = { locacoes: 'eventos' };

// Coordenadas aproximadas em km a partir do Centro (só para medir distância no exemplo).
export const BAIRROS = {
  'Centro': [0, 0], 'Martins': [-1.5, 1], 'Brasil': [1.5, 1.8], 'Saraiva': [1, -2.5],
  'Tibery': [3.5, 2.5], 'Santa Mônica': [4, -1], 'Umuarama': [2.5, 4.5], 'Custódio Pereira': [5, 1.5],
  'Segismundo Pereira': [5.5, -2.5], 'Jardim Patrícia': [-5, 3], 'Luizote de Freitas': [-7, 1],
  'Planalto': [-6, -2], 'Granada': [1, -6], 'Laranjeiras': [0, -7.5],
};

// cat: categoria principal · aPartir: menor preço em R$ · orcamento: o que ele manda no chat do exemplo.
// pro: assinante Pro (selo, na frente). basico: assinante Básico (entra no feed, sem selo). Nenhum dos dois: Grátis.
export const PROFISSIONAIS = [
  { id: 'p1', foto: '1695927621677-ec96e048dce2', nome: 'Carlos Henrique', oficio: 'Técnico de fogão e geladeira', cat: 'consertos', bairro: 'Brasil', nota: 4.9, avaliacoes: 87, pro: true, aPartir: 120, garantia: 90, orcamento: { servico: 'Conserto do fogão (limpeza dos injetores e regulagem)', valor: 180 } },
  { id: 'p2', nome: 'Refrigeração Tibery', oficio: 'Geladeira e ar-condicionado', cat: 'consertos', bairro: 'Tibery', nota: 4.6, avaliacoes: 142, pro: false, basico: true, aPartir: 150, garantia: 60, orcamento: { servico: 'Carga de gás da geladeira', valor: 240 } },
  { id: 'p3', foto: '1535643302794-19c3804b874b', nome: 'Seu Joaquim', oficio: 'Técnico de eletrodomésticos', cat: 'consertos', bairro: 'Saraiva', nota: 4.8, avaliacoes: 31, pro: false, aPartir: 90, garantia: 30, orcamento: { servico: 'Conserto de máquina de lavar', valor: 160 } },
  { id: 'p5', foto: '1530983822321-fcac2d3c0f06', nome: 'Marcos Elétrica', oficio: 'Eletricista residencial', cat: 'eletricista', bairro: 'Martins', nota: 4.9, avaliacoes: 203, pro: true, aPartir: 80, garantia: 180, orcamento: { servico: 'Troca do quadro de luz com disjuntor DR', valor: 450 } },
  { id: 'p6', foto: '1626790890768-4c246c6417cd', nome: 'Rafa Pinturas', oficio: 'Pintor e cimento queimado', cat: 'reformas', bairro: 'Jardim Patrícia', nota: 4.7, avaliacoes: 49, pro: true, aPartir: 25, garantia: 90, orcamento: { servico: 'Pintura da sala (até 20 m²)', valor: 650 } },
  { id: 'p15', nome: 'Piso Certo Udi', oficio: 'Piso vinílico e laminado', cat: 'reformas', bairro: 'Santa Mônica', nota: 4.8, avaliacoes: 76, pro: false, basico: true, aPartir: 35, garantia: 365, orcamento: { servico: 'Piso vinílico no quarto (12 m²)', valor: 540 } },
  { id: 'p7', foto: '1704749301600-29be53d0f534', nome: 'Dona Cida', oficio: 'Diarista', cat: 'domesticos', bairro: 'Luizote de Freitas', nota: 5.0, avaliacoes: 64, pro: true, aPartir: 150, garantia: 0, orcamento: { servico: 'Faxina completa (casa de 2 quartos)', valor: 180 } },
  { id: 'p8', nome: 'Limpa Bem Udi', oficio: 'Limpeza residencial', cat: 'domesticos', bairro: 'Umuarama', nota: 4.4, avaliacoes: 112, pro: false, aPartir: 160, garantia: 0, orcamento: { servico: 'Limpeza pós-obra', valor: 320 } },
  { id: 'p9', nome: 'Festa Feliz Locações', oficio: 'Pula-pula, mesas e cadeiras', cat: 'eventos', bairro: 'Custódio Pereira', nota: 4.8, avaliacoes: 95, pro: false, basico: true, aPartir: 120, garantia: 0, orcamento: { servico: 'Pula-pula + 10 mesas no sábado', valor: 250 } },
  { id: 'p10', foto: '1709675155252-f00141380412', nome: 'Thiago Celulares', oficio: 'Conserto de celular e PC', cat: 'informatica', bairro: 'Centro', nota: 4.5, avaliacoes: 176, pro: true, aPartir: 60, garantia: 90, orcamento: { servico: 'Troca de tela de celular', valor: 220 } },
  { id: 'p11', nome: 'Auto Mecânica Planalto', oficio: 'Mecânico', cat: 'automoveis', bairro: 'Planalto', nota: 4.6, avaliacoes: 88, pro: false, aPartir: 100, garantia: 90, orcamento: { servico: 'Revisão com troca de óleo', valor: 350 } },
  { id: 'p12', foto: '1656473031961-9d5d9ee19f40', nome: 'Bia Unhas e Cabelo', oficio: 'Manicure e cabeleireira', cat: 'beleza', bairro: 'Segismundo Pereira', nota: 4.9, avaliacoes: 251, pro: true, aPartir: 35, garantia: 0, orcamento: { servico: 'Pé e mão em casa', valor: 70 } },
  { id: 'p13', foto: '1527154341204-319eeba2d06e', nome: 'Pedro Reforço', oficio: 'Professor de matemática', cat: 'ensino', bairro: 'Granada', nota: 4.8, avaliacoes: 22, pro: false, aPartir: 50, garantia: 0, orcamento: { servico: '4 aulas de reforço', valor: 200 } },
  { id: 'p14', nome: 'Elétrica Laranjeiras', oficio: 'Eletricista', cat: 'eletricista', bairro: 'Laranjeiras', nota: 4.2, avaliacoes: 39, pro: false, aPartir: 70, garantia: 90, orcamento: { servico: 'Instalação de chuveiro', valor: 95 } },
  { id: 'p16', nome: 'Frete Rápido Udi', oficio: 'Frete, carreto e mudança', cat: 'automoveis', bairro: 'Tibery', nota: 4.8, avaliacoes: 64, pro: true, aPartir: 90, garantia: 0, orcamento: { servico: 'Frete de geladeira e fogão (até 10 km)', valor: 150 } },
];

// Posts dos profissionais. tipo 'video': no protótipo é uma foto em movimento lento (vídeo de exemplo).
export const POSTS = [
  { id: 'f2', foto: '1758101755915-462eddc23f57', prof: 'p5', tipo: 'video', texto: 'Quadro de luz antigo trocado por um com disjuntor DR. Agora o chuveiro não desarma mais.', curtidas: 112, comentarios: 14, salvos: 31, quando: 'há 2 h' },
  { id: 'f5', foto: '1679018179962-06922435f6bc', prof: 'p6', tipo: 'video', texto: 'Parede da sala em duas demãos, sem respingo no piso. Do lixamento ao acabamento.', curtidas: 96, comentarios: 11, salvos: 27, quando: 'há 3 h' },
  { id: 'f1', foto: '1607324772107-8ad6740ca195', prof: 'p1', tipo: 'foto', texto: 'Fogão de 4 bocas com chama amarela e cheiro de gás. Era o injetor entupido: limpeza e regulagem, funcionando no mesmo dia.', curtidas: 48, comentarios: 6, salvos: 12, quando: 'há 5 h' },
  { id: 'f6', foto: '1624574470112-46944be68409', prof: 'p15', tipo: 'video', texto: 'Piso vinílico no quarto em uma manhã, sem quebra-quebra e sem poeira.', curtidas: 134, comentarios: 22, salvos: 45, quando: 'ontem' },
  { id: 'f3', foto: '1758273238415-01ec03d9ef27', prof: 'p7', tipo: 'foto', texto: 'Faxina pós-obra no Luizote: vidro, piso e rejunte. Agenda aberta para a semana que vem.', curtidas: 73, comentarios: 9, salvos: 19, quando: 'ontem' },
  { id: 'f7', foto: '1690749138086-7422f71dc159', prof: 'p12', tipo: 'video', texto: 'Esmaltação em gel que dura 3 semanas. Atendo em casa no Segismundo e região.', curtidas: 88, comentarios: 17, salvos: 38, quando: 'ontem' },
  { id: 'f4', foto: '1550041473-d296a3a8a18a', prof: 'p10', tipo: 'foto', texto: 'Tela de celular trocada em 1 hora, com 90 dias de garantia.', curtidas: 35, comentarios: 3, salvos: 6, quando: 'há 2 dias' },
  { id: 'f8', foto: '1587527901949-ab0341697c1e', prof: 'p6', tipo: 'foto', texto: 'Banheiro entregue: cimento queimado na parede do box e pintura do teto.', curtidas: 61, comentarios: 8, salvos: 22, quando: 'há 3 dias' },
  { id: 'f9', foto: '1542013936693-884638332954', prof: 'p3', tipo: 'foto', texto: 'Torneira pingando há meses: troca do reparo, 20 minutos.', curtidas: 12, comentarios: 1, salvos: 2, quando: 'há 3 dias' },
];

export const COMENTARIOS = {
  f2: [['Rosângela M.', 'O meu desarma direto, vou te chamar.'], ['Paulo H.', 'Serviço limpo, parabéns.']],
  f6: [['Kátia S.', 'Quanto fica o metro?'], ['Piso Certo Udi', 'Kátia, te chamei no chat com o valor.']],
  f1: [['Lúcia F.', 'Arrumou o meu também, recomendo.']],
};

export const AVALIACOES = [
  { nome: 'Maria Aparecida', nota: 5, texto: 'Chegou no horário, explicou o que era e deixou tudo limpo.' },
  { nome: 'João Batista', nota: 5, texto: 'Preço justo e combinado antes pelo chat. Pagar pelo app deu segurança.' },
  { nome: 'Sueli R.', nota: 4, texto: 'Bom serviço. Remarcou uma vez, mas avisou antes.' },
];

// Faixa de lojas patrocinadas do início (desenho da parceira no Figma; nomes de loja como no desenho dela, dados de exemplo).
export const PATROCINADAS = [
  { id: 's1', loja: 'Tintas Coral', texto: 'Até 30% OFF em todas as cores', cor: 'laranja' },
  { id: 's2', loja: 'Casa de Construção', texto: 'Materiais de qualidade com entrega grátis', cor: 'azul' },
];

// Ofertas da Semana (patrocinadas pelos profissionais). regiao: 'Uberlândia' ou 'Brasil'.
export const OFERTAS = [
  { id: 'o1', foto: '1679018179962-06922435f6bc', prof: 'p6', titulo: '50% OFF em Pinturas Residenciais', texto: 'Pintura completa com material incluso', desconto: 50, validade: 'Válido até domingo', preco: 390, regiao: 'Uberlândia' },
  { id: 'o2', foto: '1587527901949-ab0341697c1e', prof: 'p15', titulo: 'Piso Vinílico - Desconto Especial', texto: 'Instalação completa no mesmo dia', desconto: 30, validade: 'Válido por 3 dias', preco: 45, regiao: 'Uberlândia' },
  { id: 'o3', foto: '1758101755915-462eddc23f57', prof: 'p5', titulo: 'Instalação Elétrica com 20% OFF', texto: 'Serviços elétricos residenciais', desconto: 20, validade: 'Válido esta semana', preco: 120, regiao: 'Uberlândia' },
  { id: 'o4', foto: '1765947384850-d072fd884477', prof: 'p9', titulo: 'Pula-pula + 10 mesas', texto: 'Fim de semana inteiro, entrega e busca', desconto: 40, validade: 'Válido por 5 dias', preco: 250, regiao: 'Uberlândia' },
  { id: 'o5', foto: '1523413307857-ef24c53571ae', prof: 'p15', titulo: 'Revestimento com 10% OFF', texto: 'Atende por vídeo em todo o Brasil', desconto: 10, validade: 'Válido por 7 dias', preco: 60, regiao: 'Brasil' },
];

// Notificações de exemplo, nos tipos do Figma dela. As pagas aparecem como "Patrocinado".
export const NOTIFICACOES = [
  { id: 'n1', tipo: 'patrocinada', prof: 'p6', titulo: '50% OFF em Pinturas!', desconto: 50, texto: 'Pintura residencial e comercial com desconto especial', foto: '1679018179962-06922435f6bc', quando: 'Agora' },
  { id: 'n2', tipo: 'salvou', quem: '5 pessoas', texto: 'salvaram sua publicação', foto: '1679018179962-06922435f6bc', quando: '5 min atrás' },
  { id: 'n3', tipo: 'seguiu', quem: 'Carlos Oliveira', texto: 'começou a te seguir', quando: '15 min atrás' },
  { id: 'n4', tipo: 'avaliou', quem: 'Maria Costa', texto: 'avaliou você', nota: 5, comentario: 'Trabalho impecável! Super recomendo!', quando: '1 hora atrás' },
  { id: 'n5', tipo: 'patrocinada', prof: 'p7', titulo: 'Faxina com 20% OFF', desconto: 20, texto: '2 faxinas livres na terça, casa de até 2 quartos', foto: '1758273238415-01ec03d9ef27', quando: '2 horas atrás' },
  { id: 'n6', tipo: 'curtiu', quem: 'Pedro Santos', texto: 'curtiu sua publicação', foto: '1607324772107-8ad6740ca195', quando: '3 horas atrás' },
  { id: 'n7', tipo: 'seguiu', quem: 'Julia Mendes', texto: 'começou a te seguir', quando: '4 horas atrás' },
];

// Conversas que já existem quando o app abre (como no Figma dela: uma fixada, as outras embaixo).
export const CONVERSAS_EXEMPLO = {
  p7: { fixada: true, novas: 2, msgs: [{ de: 'eu', texto: 'Dona Cida, a casa ficou um brinco!', hora: '09:12' }, { de: 'ele', texto: 'Obrigada pelo excelente trabalho de indicação!', hora: '09:20' }] },
  p12: { novas: 0, msgs: [{ de: 'eu', texto: 'Bia, tem horário amanhã?', hora: '10:02' }, { de: 'ele', texto: 'Pode vir amanhã às 14h?', hora: '10:05' }] },
  p10: { novas: 1, msgs: [{ de: 'ele', texto: 'Sua tela chegou, pode buscar quando quiser.', hora: 'Ontem' }] },
};

// "Galeria do celular" de exemplo na tela Nova Publicação (fotos do Unsplash).
export const GALERIA = ['1679018179962-06922435f6bc', '1624574470112-46944be68409', '1587527901949-ab0341697c1e', '1758101755915-462eddc23f57', '1607324772107-8ad6740ca195', '1758273238415-01ec03d9ef27', '1690749138086-7422f71dc159', '1523413307857-ef24c53571ae', '1542013936693-884638332954'];

// Clientes de exemplo para quando você usa o app como profissional.
export const CLIENTES = [
  { id: 'c1', nome: 'Maria Aparecida', bairro: 'Centro', endereco: 'Rua Olegário Maciel, 210 - Centro', pedido: 'Oi! Meu fogão está com a chama amarela e cheiro de gás. Você consegue vir esta semana?' },
  { id: 'c2', nome: 'João Batista', bairro: 'Santa Mônica', endereco: 'Av. Segismundo Pereira, 1500 - Santa Mônica', pedido: 'Boa tarde, preciso trocar o chuveiro. Quanto fica?' },
];

// Agenda de exemplo (dia relativo a hoje). papel: 'profissional' = você atende; 'cliente' = você contratou.
export const AGENDA_EXEMPLO = [
  { dia: 0, hora: '10:00', papel: 'profissional', com: 'Maria Silva', servico: 'Pintura da sala, marmorizado', endereco: 'Rua das Flores, 123 - Vila Marana', valor: 350 },
  { dia: 0, hora: '15:30', papel: 'profissional', com: 'Luciana Souza', servico: 'Geladeira sem gelar', endereco: 'Rua Tiradentes, 88 - Saraiva', valor: 220 },
  { dia: 2, hora: '09:30', papel: 'profissional', com: 'João Batista', servico: 'Troca de chuveiro', endereco: 'Av. Segismundo Pereira, 1500 - Santa Mônica', valor: 120 },
];

// Painel do assinante Pro (parceira 14/12): quem viu, curtiu e salvou o perfil, e os últimos 7 dias (do mais antigo até hoje). Exemplo.
export const VISITAS_EXEMPLO = [
  { nome: 'Maria Aparecida', bairro: 'Centro', acao: 'visitou', quando: 'há 12 min' },
  { nome: 'Juliana Ramos', bairro: 'Santa Mônica', acao: 'salvou', quando: 'há 40 min' },
  { nome: 'João Batista', bairro: 'Santa Mônica', acao: 'curtiu', quando: 'há 1 h' },
  { nome: 'Patrícia Lima', bairro: 'Tibery', acao: 'visitou', quando: 'há 3 h' },
  { nome: 'Rogério Alves', bairro: 'Brasil', acao: 'visitou', quando: 'ontem' },
  { nome: 'Camila Souza', bairro: 'Umuarama', acao: 'curtiu', quando: 'ontem' },
];
export const DESEMPENHO = { alcance: [120, 148, 132, 190, 176, 240, 268], cliques: [14, 19, 16, 27, 22, 35, 41], visitas: 58, curtidas: 96, salvos: 31, buscas: 37 };
