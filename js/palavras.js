// As palavras que fazem a busca achar cada ofício, do jeito que o povo fala. É tudo público: a palavra particular de cada
// profissional fica no banco (supabase/fase9-busca-24-12.sql) e nunca vem para cá.
//
// Cada linha é um ofício: [onde ele está no catálogo (js/dados.js), as palavras, separadas por vírgula].
// Onde: 'categoria|subcategoria|serviço'. Sem o serviço, o ofício vale para a subcategoria inteira: quem faz "eletrodomésticos" também
// aparece para "geladeira". Com o serviço vazio ('saude|Terapia Alternativa|'), fica ali, mas não se mistura com os vizinhos.
// Não precisa escrever: sem acento, plural, masculino e feminino, verbo (pintar, pintor) nem erro de digitação; js/busca.js entende.
// A expressão mais específica ganha: "limpeza de piscina" não traz a diarista, "comprar geladeira" não traz o conserto.
// O terceiro, quando existe, é quem também faz: o eletricista instala ventilador, mas quem só instala ventilador não troca chuveiro.
// Palavra que sozinha não diz o ofício (casa, conserto, aula, obra) só entra acompanhada.
export const OFICIOS = [
  // ---------- Assistência e Consertos ----------
  [['consertos|Assistência Técnica'], 'assistência técnica, conserto de eletrônicos, técnico em eletrônica, eletrônica, conserto de aparelho'],
  [['consertos|Assistência Técnica|Televisão'], 'televisão, tv, conserto de tv, técnico de tv, tela de tv, tv não liga, smart tv, televisor'],
  [['consertos|Assistência Técnica|Ar Condicionado'], 'ar condicionado, instalar ar condicionado, limpeza de ar condicionado, conserto de ar condicionado, ar não gela, ar pingando, split, climatização, refrigeração, carga de gás, higienização de ar condicionado'],
  [['consertos|Assistência Técnica|Aparelho de Som'], 'aparelho de som, som, caixa de som, conserto de som, amplificador, rádio'],
  [['consertos|Assistência Técnica|Video Game'], 'video game, videogame, playstation, xbox, nintendo, controle de video game, console'],
  [['consertos|Assistência Técnica|Câmera'], 'câmera, câmera fotográfica, máquina fotográfica, conserto de câmera, lente de câmera'],
  [['consertos|Assistência Técnica|Aquecedor a Gás'], 'aquecedor, aquecedor a gás, boiler, aquecedor de água, água não esquenta'],
  [['consertos|Eletrodomésticos'], 'eletrodomésticos, conserto de eletrodomésticos, técnico de eletrodomésticos, linha branca'],
  [['consertos|Eletrodomésticos|Lava Roupa'], 'máquina de lavar, máquina de lavar roupa, lava roupa, lavadora, tanquinho, secadora de roupa, lava e seca, máquina não centrifuga'],
  [['consertos|Eletrodomésticos|Geladeira e Freezer'], 'geladeira, geladeira vazando, freezer, refrigerador, geladeira não gela, frigobar, câmara fria, refrigeração, carga de gás'],
  [['consertos|Eletrodomésticos|Fogão e Cooktop'], 'fogão, cooktop, forno, fogão a gás, boca do fogão, forno elétrico'],
  [['consertos|Eletrodomésticos|Micro-ondas'], 'micro-ondas, microondas, conserto de micro-ondas'],
  [['consertos|Eletrodomésticos|Lava Louças'], 'lava louças, máquina de lavar louça, lavadora de louça'],
  [['consertos|Eletrodomésticos|Máquina de Costura'], 'máquina de costura, conserto de máquina de costura, overloque, máquina de costurar'],
  [['consertos|Informática e Telefonia|Celular'], 'celular, conserto de celular, tela de celular, tela quebrada, bateria de celular, trocar bateria, iphone, smartphone, telefone, celular não carrega, celular molhado'],
  [['consertos|Informática e Telefonia|Computador/Notebooks', 'informatica|TI'], 'computador, notebook, pc, formatar computador, técnico de informática, informática, suporte técnico, computador lento, vírus no computador, ti, suporte de ti, servidor, help desk, tela de notebook, assistência de computador'],
  [['consertos|Informática e Telefonia|Tablet'], 'tablet, ipad, tela de tablet, conserto de tablet'],
  [['consertos|Informática e Telefonia|Impressora'], 'impressora, cartucho, toner, impressora não imprime, conserto de impressora'],
  [['consertos|Informática e Telefonia|Cabeamento e Redes'], 'cabeamento, rede, wi-fi, wifi, internet, roteador, instalar internet, internet lenta, cabo de rede, rede de computadores'],
  [['consertos|Venda de Aparelhos', 'vendas|Eletrônicos'], 'eletrônicos, loja de eletrônicos, venda de eletrônicos, aparelhos novos, aparelhos usados, comprar celular, vender celular, celular novo, celular usado, celular seminovo, loja de celular, comprar tv, comprar notebook, comprar computador, comprar tablet, comprar video game, notebook usado, tv usada, capinha de celular'],

  // ---------- Reformas e Reparos ----------
  [['reformas|Aluguel de Maquinarias'], 'aluguel de máquinas, betoneira, aluguel de betoneira, andaime, aluguel de equipamentos, locação de equipamentos, aluguel de ferramentas, escavadeira, retroescavadeira, trator, compactador de solo, empilhadeira, gerador de energia, maquinário'],
  [['reformas|Construção|Pedreiros'], 'pedreiro, construção, reforma, mão de obra, mestre de obras, servente de pedreiro, alvenaria, reboco, muro, contrapiso, piso, azulejo, azulejista, porcelanato, piso laminado, piso vinílico, construtora, construir casa, reformar banheiro, telhado, goteira, laje, concreto, infiltração, assentar piso, arrumar telhado'],
  [['reformas|Construção|Arquitetos', 'reformas|Casa|Arquiteto'], 'arquiteto, arquitetura, planta de casa, projeto de casa, projeto arquitetônico, planta baixa, projeto de reforma'],
  [['reformas|Construção|Limpeza Pós Obras'], 'limpeza pós obra, limpeza de obra, limpeza depois da obra, faxina pós obra, limpeza depois da reforma'],
  [['reformas|Construção|Engenheiro'], 'engenheiro, engenheiro civil, engenharia, cálculo estrutural, projeto estrutural, laudo de engenharia, laudo técnico'],
  [['reformas|Construção|Marmoraria e Granitos'], 'marmoraria, mármore, granito, marmorista, pia de granito, bancada de mármore, bancada de granito, soleira'],
  [['reformas|Construção|Poço Artesiano'], 'poço artesiano, poço, furar poço, perfuração de poço, bomba de poço'],
  [['reformas|Construção|Remoção de Entulho'], 'entulho, remoção de entulho, tirar entulho, retirada de entulho, caçamba, aluguel de caçamba, bota fora'],
  [['reformas|Construção|Design de Interiores', 'reformas|Casa|Designer de Interiores'], 'design de interiores, designer de interiores, projeto de interiores, decoração de interiores, decorador de interiores, ambientação'],
  [['reformas|Casa|Decorador'], 'decorador, decoração, decoração de casa, decorar casa, decoração de interiores, decoração de quarto'],
  [['reformas|Instalações|Segurança Eletrônica'], 'câmera de segurança, segurança eletrônica, câmera, alarme, cftv, interfone, monitoramento, portão eletrônico, motor de portão, fechadura eletrônica, vídeo porteiro, instalar câmera'],
  [['reformas|Instalações|Automação Residencial'], 'automação residencial, automação, casa inteligente, alexa, interruptor inteligente, lâmpada inteligente'],
  [['reformas|Instalações|Instalações de Eletrônicos'], 'instalar tv, tv na parede, suporte de tv, instalação de eletrônicos, instalar som, home theater, instalador de som'],
  [['reformas|Instalações|Antenista'], 'antenista, antena, instalar antena, parabólica, tv a cabo, sinal de tv, antena digital'],
  [['reformas|Instalações|Toldos e Coberturas'], 'toldo, cobertura, pergolado, policarbonato, cobertura de garagem, telhado de policarbonato, lona de toldo'],
  [['reformas|Instalações|Cerca Elétrica'], 'cerca elétrica, cerca, concertina, conserto de cerca elétrica'],
  [['reformas|Instalações|Serpentina'], 'serpentina, serpentina de fogão a lenha, serpentina de água quente, chopeira, instalar serpentina'],
  [['reformas|Casa|Montador de Móveis'], 'montador de móveis, montador, montar móveis, montagem de móveis, desmontar móveis, montar guarda-roupa, montar armário, montar cama'],
  [['reformas|Casa|Jardinagem', 'reformas|Casa|Paisagista'], 'jardineiro, jardinagem, jardim, paisagista, paisagismo, cortar grama, grama, podar árvore, cortar árvore, poda, roçagem, roçar lote, capina, limpar lote, lote sujo, limpar terreno, limpar quintal, limpar jardim, jardim vertical'],
  [['domesticos|Limpeza de Piscina', 'reformas|Casa|Piscina'], 'piscina, piscineiro, limpeza de piscina, limpar piscina, tratamento de piscina, manutenção de piscina, água verde, bomba de piscina, instalar piscina'],
  [['reformas|Casa|Redes de Proteção'], 'rede de proteção, tela de proteção, rede, rede para gato, rede na janela, rede na varanda, rede de varanda, tela na janela, tela mosquiteira'],
  [['reformas|Casa|Coifas e Exaustores'], 'coifa, exaustor, depurador, limpeza de coifa, instalar coifa, conserto de coifa'],
  [['reformas|Casa|Instalação de Papel de Parede'], 'papel de parede, instalar papel de parede, adesivo de parede, colocar papel na parede'],
  [['reformas|Casa|Banheira'], 'banheira, hidromassagem, banheira de hidromassagem, conserto de banheira, ofurô'],
  [['reformas|Casa|Instalador de Cortinas', 'reformas|Casa|Cortinas Sob Medida'], 'cortina, persiana, instalar cortina, varão, trilho de cortina, cortina sob medida, blackout'],
  [['reformas|Casa|Calhas de Rufos'], 'calha, rufo, calheiro, instalar calha, limpar calha, conserto de calha'],
  [['reformas|Reformas e Reparos|Serralheria e Solda', 'reformas|Casa|Serralheiro'], 'serralheiro, serralheria, solda, soldador, portão, portão de ferro, conserto de portão, grade, grade de janela, estrutura metálica, corrimão, ferreiro, esquadria'],
  [['vendas|Imóveis', 'reformas|Casa|Corretor'], 'corretor, corretor de imóveis, imobiliária, imóvel, comprar casa, casa à venda, vender casa, comprar apartamento, apartamento à venda, terreno, chácara, chácara à venda, rancho, fazenda, sítio, lote, financiar casa'],
  [['reformas|Casa|Painéis Solares'], 'energia solar, painel solar, placa solar, fotovoltaica, instalar energia solar, aquecedor solar'],
  [['reformas|Serviços Gerais|Tapeceiro', 'reformas|Casa|Estofados'], 'tapeceiro, tapeçaria, estofador, estofado, estofamento, sofá, reforma de sofá, reforma de estofado, forrar sofá, sofá rasgado, forrar cadeira, trocar tecido do sofá, reformar cadeira, conserto de sofá'],
  [['reformas|Serviços Gerais|Marceneiro', 'reformas|Casa|Móveis'], 'marceneiro, marcenaria, móveis, móveis planejados, móveis sob medida, armário, armário planejado, cozinha planejada, guarda-roupa, carpinteiro, carpintaria, conserto de móveis, porta de madeira, reforma de móveis'],
  [['eletricista|Instalação de Ventilador de Teto'], 'ventilador de teto, ventilador, instalar ventilador, conserto de ventilador, trocar ventilador', 'eletricista|Instalação, Conserto ou Manutenção'],
  [['eletricista|Instalação, Conserto ou Manutenção', 'eletricista|Fiação Elétrica', 'reformas|Reformas e Reparos|Eletricista'], 'eletricista, elétrica, instalação elétrica, fiação, fiação elétrica, fio, chuveiro, chuveiro queimado, trocar chuveiro, disjuntor, sem energia, queda de energia, falta de energia, curto-circuito, tomada, trocar tomada, interruptor, quadro de luz, padrão de luz, lustre, lâmpada, luz, luz piscando, sem luz, choque elétrico'],
  [['reformas|Reformas e Reparos|Gesso e Drywall'], 'gesso, gesseiro, drywall, forro de gesso, forro, sanca, parede de gesso, divisória, rebaixamento de teto'],
  [['reformas|Reformas e Reparos|Pintor'], 'pintor, pintura, pintar, pintar parede, pintar casa, pintura de parede, pintor de parede, pintura residencial, textura, grafiato, massa corrida, cimento queimado, pintar portão'],
  [['reformas|Reformas e Reparos|Vidraceiro', 'reformas|Reformas e Reparos|Vidraçaria'], 'vidraceiro, vidraçaria, vidro, vidro quebrado, trocar vidro, box de banheiro, box, espelho, janela de vidro, porta de vidro, vidro temperado, blindex, fechamento de varanda'],
  [['reformas|Reformas e Reparos|Encanador'], 'encanador, encanamento, hidráulica, bombeiro hidráulico, vazamento, vazando, caça vazamento, cano, cano estourado, torneira, torneira pingando, trocar torneira, pia, pia entupida, ralo, descarga, vaso sanitário, privada entupida, registro, sifão, caixa d’água, limpeza de caixa d’água, falta de água'],
  [['reformas|Reformas e Reparos|Gás'], 'gás, gasista, instalação de gás, vazamento de gás, cheiro de gás, tubulação de gás, mangueira de gás, botijão'],
  [['reformas|Reformas e Reparos|Pavimentação'], 'pavimentação, asfalto, bloquete, paver, piso intertravado, calçada, calçamento, terraplanagem'],
  [['reformas|Serviços Gerais|Dedetizador'], 'dedetizador, dedetização, dedetizadora, praga, controle de pragas, barata, matar barata, formiga, cupim, rato, escorpião, percevejo, carrapato, pernilongo, pombo, descupinização, desratização'],
  [['reformas|Serviços Gerais|Desentupidor'], 'desentupidor, desentupir, desentupidora, desentupimento, entupido, pia entupida, privada entupida, vaso entupido, ralo entupido, esgoto, esgoto entupido, fossa, limpa fossa, caixa de gordura'],
  [['reformas|Serviços Gerais|Marido de Aluguel'], 'marido de aluguel, faz tudo, faço de tudo, reparos, pequenos reparos, reparos em casa, manutenção residencial, manutenção predial, furar parede, pendurar quadro, serviços gerais em casa'],
  [['reformas|Serviços Gerais|Chaveiro'], 'chaveiro, chave, cópia de chave, fechadura, trocar fechadura, abrir porta, porta trancada, trancado para fora, perdi a chave, chave do carro, abrir carro, cofre'],
  [['reformas|Serviços Gerais|Mudanças e Carretos', 'automoveis|Transportes|Fretes'], 'frete, fretista, carreto, carreteiro, mudança, fazer mudança, caminhão de mudança, transporte de móveis, caminhão baú, ajudante de mudança, levar móveis, levar geladeira, buscar móveis, transportadora'],
  [['reformas|Serviços Gerais|Impermeabilizador'], 'impermeabilização, impermeabilizador, impermeabilizar sofá, impermeabilizar laje, manta asfáltica, infiltração, umidade na parede'],
  [['reformas|Serviços Gerais|Desinfecção'], 'desinfecção, desinfetar, sanitização, higienização de ambiente, descontaminação'],

  // ---------- Serviços Domésticos ----------
  [['domesticos|Diarista'], 'diarista, faxina, faxineira, faxineiro, empregada, empregada doméstica, doméstica, limpeza, limpar, limpeza de casa, limpar casa, limpeza residencial, limpeza pesada, limpeza de apartamento, limpeza de escritório, limpeza comercial, faxina pós obra, arrumadeira, arrumar casa, passadeira, passar roupa, lavadeira, mensalista, ajudante do lar, secretária do lar, cuidar da casa, limpar vidro, limpar janela, limpar banheiro'],
  [['domesticos|Limpeza de Estofados e Tapetes'], 'limpeza de sofá, limpar sofá, sofá sujo, sofá manchado, lavar sofá, lavagem de sofá, higienização de sofá, higienização de estofados, limpeza de estofados, sofá, tapete, limpeza de tapete, limpar tapete, lavar tapete, carpete, limpeza de colchão, limpar colchão, lavar colchão, higienização de colchão, limpar estofado, limpeza a seco'],
  [['domesticos|Babá'], 'babá, babysitter, baby sitter, cuidar de criança, cuidadora de criança, olhar criança, cuidar de bebê, cuidadora infantil, folguista de babá, monitora infantil'],
  [['domesticos|Cozinheira'], 'cozinheira, cozinheiro, cozinhar, comida, comida caseira, marmita, marmita fitness, refeição, almoço, chef, personal chef, comida congelada, fazer comida'],

  // ---------- Automóveis ----------
  [['automoveis|Lavajato'], 'lavajato, lava jato, lava rápido, lavar carro, lavagem de carro, limpar carro, limpeza de carro, lavar moto, lavagem a seco, lavagem de automóvel'],
  [['automoveis|Funilaria'], 'funilaria, funileiro, lataria, lanternagem, lanterneiro, martelinho de ouro, amassado, carro amassado, carro batido, pintura de carro, pintar carro, arranhão no carro, para-choque'],
  [['automoveis|Guincho'], 'guincho, reboque, guincho 24 horas, guincheiro, rebocar carro, carro quebrado, carro parado, socorro na estrada'],
  [['automoveis|Borracharia'], 'borracharia, borracheiro, pneu, pneu furado, trocar pneu, remendo de pneu, calibrar pneu, alinhamento, balanceamento, roda, roda amassada'],
  [['automoveis|Mecânica Geral'], 'mecânico, mecânica, oficina, oficina mecânica, conserto de carro, arrumar carro, carro não liga, carro não pega, troca de óleo, óleo, freio, motor do carro, embreagem, suspensão, revisão do carro, bateria de carro, auto elétrica, eletricista de carro, eletricista automotivo, ar condicionado de carro, injeção eletrônica, radiador, escapamento, mecânico de moto, conserto de moto'],
  [['automoveis|Insulfilme/Vidraçaria Automotiva'], 'insulfilm, insulfilme, película, película de carro, vidro do carro, trocar vidro do carro, vidraçaria automotiva, parabrisa, para-brisa, vidro trincado do carro'],
  [['automoveis|Polimento e Limpeza'], 'polimento, polir carro, estética automotiva, cristalização, vitrificação, higienização de carro, limpeza de banco de carro, limpeza detalhada, polimento de farol, espelhamento, enceramento'],
  [['automoveis|Transportes|Motoboy'], 'motoboy, motoqueiro, entregador, entrega, entrega de moto, mototáxi, moto táxi, delivery, moto entrega'],
  [['automoveis|Transportes|Van Escolar'], 'van escolar, transporte escolar, perua escolar, tio da van, van, levar criança para escola'],
  [['automoveis|Transportes|Van Empresarial'], 'van, van empresarial, transporte de funcionários, transporte executivo, fretamento, aluguel de van, van para viagem, excursão, van para aeroporto'],

  // ---------- Saúde ----------
  [['saude|Dentista'], 'dentista, dente, dor de dente, odontologia, odontólogo, aparelho nos dentes, ortodontista, canal no dente, clareamento, clareamento dental, limpeza de dente, implante dentário, prótese dentária, dentadura, extração de dente, arrancar dente, siso'],
  [['saude|Enfermeira/Cuidador'], 'enfermeira, enfermeiro, enfermagem, técnica de enfermagem, cuidador, cuidadora, cuidador de idosos, cuidar de idoso, idoso, acompanhante de idoso, acompanhante hospitalar, home care, curativo, aplicar injeção, aplicar soro'],
  [['saude|Psicólogo'], 'psicólogo, psicologia, terapia, terapeuta, psicoterapia, psicanalista, ansiedade, depressão, terapia de casal, psicólogo infantil'],
  [['saude|Doula'], 'doula, parto, parto humanizado, parteira, gestante, grávida, gravidez, amamentação, acompanhar parto'],
  [['saude|Nutricionista'], 'nutricionista, nutrição, dieta, emagrecer, emagrecimento, perder peso, plano alimentar, reeducação alimentar, nutri'],
  [['saude|Veterinário'], 'veterinário, veterinária, médico veterinário, clínica veterinária, médico de cachorro, cachorro doente, gato doente, castração, castrar cachorro, castrar gato, vacina de cachorro, vacina de gato, animal doente'],
  [['saude|Médico'], 'médico, médica, clínico geral, clínica médica, consulta médica, consulta, doutor, pressão alta, febre, médico em casa, pediatra, cardiologista, dermatologista, ginecologista, ortopedista, oftalmologista, psiquiatra'],
  [['saude|Quiropraxia'], 'quiropraxia, quiropraxista, quiroprata, coluna, estalar coluna, dor na coluna, dor nas costas, ajuste de coluna, hérnia de disco'],
  [['saude|Terapia Alternativa'], 'terapia alternativa, terapia holística, terapeuta holístico, terapias integrativas'],
  [['saude|Terapia Alternativa|Acupuntura'], 'acupuntura, acupunturista, agulha, ventosa, auriculoterapia'],
  [['saude|Terapia Alternativa|Reiki'], 'reiki, reikiano, limpeza energética, alinhamento de chakras'],
  [['saude|Terapia Alternativa|Aromaterapia'], 'aromaterapia, aromaterapeuta, óleos essenciais, florais'],
  [['saude|Terapia Alternativa|'], 'massagem, massagista, massoterapia, massoterapeuta, massagem relaxante, massagem nas costas'],
  [['saude|Fonoaudióloga'], 'fonoaudióloga, fonoaudiólogo, fonoaudiologia, fono, atraso na fala, terapia da fala, criança que não fala, fala errado, gagueira, língua presa'],
  [['saude|Fisioterapeuta'], 'fisioterapeuta, fisioterapia, fisio, reabilitação, pilates, rpg, dor nas costas, dor na coluna, dor no joelho, dor no ombro'],
  [['saude|Personal Trainer'], 'personal trainer, personal, treino, treinador, treinar em casa, musculação, academia, malhar, educação física, professor de educação física, emagrecer'],

  // ---------- Beleza ----------
  [['beleza|Manicure'], 'manicure, unha, fazer unha, pé e mão, unha em gel, unha de gel, unha de fibra, alongamento de unha, esmalte, esmaltação, cutícula, nail designer, unha decorada, francesinha, fazer a mão'],
  [['beleza|Pedicure'], 'pedicure, pé, pé e mão, unha do pé, fazer o pé, spa dos pés, cuidar dos pés'],
  [['beleza|Lash Designer e Sobrancelha|Extensão de cílios'], 'cílios, extensão de cílios, alongamento de cílios, lash, lash designer, lash lifting, volume russo, cílios postiços'],
  [['beleza|Lash Designer e Sobrancelha|Design de sobrancelha'], 'sobrancelha, design de sobrancelha, designer de sobrancelha, tirar sobrancelha, henna, sobrancelha de henna'],
  [['beleza|Lash Designer e Sobrancelha|Micropigmentação'], 'micropigmentação, micropigmentadora, micropigmentação de sobrancelha, sobrancelha fio a fio, maquiagem definitiva, micropigmentação labial'],
  [['beleza|Podóloga'], 'podóloga, podólogo, podologia, unha encravada, calo, calo no pé, micose na unha, pé diabético, frieira, rachadura no pé'],
  [['beleza|Cabeleireiro'], 'cabeleireiro, cabeleireira, cabelo, corte de cabelo, corte feminino, corte infantil, salão de beleza, salão, escova, progressiva, alisamento, luzes, luzes no cabelo, mechas, tintura, pintar cabelo, penteado, hidratação no cabelo, trança, trancista, botox capilar'],
  [['beleza|Barbeiro'], 'barbeiro, barbearia, barba, fazer a barba, corte masculino, corte de cabelo, corte de cabelo masculino, corte infantil, degradê, corte na máquina'],
  [['beleza|Visagista'], 'visagista, visagismo, consultoria de imagem, consultora de imagem, coloração pessoal, personal stylist, consultora de estilo, análise de cor'],
  [['beleza|Maquiador'], 'maquiador, maquiadora, maquiagem, maquiar, maquiagem de noiva, maquiagem para festa, make, automaquiagem'],
  [['beleza|Esteticista'], 'esteticista, estética, limpeza de pele, depilação, depiladora, depilação a laser, depilação com cera, drenagem linfática, massagem modeladora, massagem redutora, peeling, criolipólise, celulite'],
  [['beleza|Bronzeamento'], 'bronzeamento, bronze, bronzear, bronze natural, bronzeamento a jato, bronzeamento artificial, marquinha, marquinha de fita'],
  [['beleza|Harmonização'], 'harmonização facial, harmonização, botox, toxina botulínica, preenchimento labial, preenchimento, ácido hialurônico, bioestimulador de colágeno'],

  // ---------- Vendas ----------
  [['vendas|Eletrodomésticos'], 'eletrodomésticos, venda de eletrodomésticos, loja de eletrodomésticos, comprar geladeira, vender geladeira, geladeira nova, geladeira usada, comprar fogão, fogão usado, comprar freezer, comprar máquina de lavar, máquina de lavar usada, comprar micro-ondas'],
  [['vendas|Veículos'], 'veículos, concessionária, venda de veículos, revenda de veículos'],
  [['vendas|Veículos|Automóveis'], 'automóvel, comprar carro, vender carro, venda de carros, carro usado, carro seminovo, carro novo, carro à venda, loja de carros'],
  [['vendas|Veículos|Motos'], 'comprar moto, vender moto, moto usada, moto nova, moto à venda, loja de motos'],
  [['vendas|Veículos|Caminhões'], 'comprar caminhão, vender caminhão, caminhão usado, caminhão à venda'],
  [['vendas|Veículos|Van'], 'comprar van, vender van, van usada, van à venda'],
  [['vendas|Veículos|Bicicleta'], 'bicicleta, bike, comprar bicicleta, loja de bicicleta, bicicletaria, bicicleta usada'],
  [['vendas|Locações'], 'aluguel, locação, aluguel de imóvel, imóvel para alugar, alugar imóvel'],
  [['vendas|Locações|Salão de Festas'], 'salão de festas, alugar salão, aluguel de salão, salão para alugar'],
  [['vendas|Locações|Casa'], 'alugar casa, aluguel de casa, casa para alugar'],
  [['vendas|Locações|Apartamento'], 'alugar apartamento, aluguel de apartamento, apartamento para alugar'],
  [['vendas|Locações|Studio'], 'studio, estúdio, alugar studio, studio mobiliado'],
  [['vendas|Locações|Kitnet'], 'kitnet, quitinete, alugar kitnet, aluguel de kitnet'],
  [['vendas|Locações|Sala Comercial'], 'sala comercial, alugar sala, ponto comercial, loja para alugar, escritório para alugar'],

  // ---------- Negócios e Especializados ----------
  [['negocios|Advogado'], 'advogado, advogada, advocacia, jurídico, consultoria jurídica, processo, divórcio, pensão alimentícia, inventário, causa trabalhista, advogado trabalhista, direito do consumidor, aposentadoria, inss'],
  [['negocios|Contador'], 'contador, contadora, contabilidade, imposto de renda, declarar imposto, abrir empresa, abrir mei, mei, cnpj, nota fiscal, escritório de contabilidade'],
  [['negocios|Assessor de Investimentos'], 'assessor de investimentos, investimento, investir, investir dinheiro, consultor financeiro, consultoria financeira, planejamento financeiro, bolsa de valores, renda fixa, aplicar dinheiro, previdência privada'],
  [['negocios|Fotógrafo', 'eventos|Serviços Complementares|Fotógrafo'], 'fotógrafo, fotógrafa, fotografia, foto, tirar foto, ensaio fotográfico, ensaio de gestante, book, newborn, fotógrafo de casamento, filmagem, filmar festa, videomaker, foto de produto, álbum de fotos'],
  [['negocios|Gráfica'], 'gráfica, impressão, imprimir, cartão de visita, banner, panfleto, folder, adesivo, convite, convite de casamento, plotagem, sublimação, camiseta personalizada, xerox'],
  [['negocios|Costuras'], 'costureira, costureiro, costura, costurar, alfaiate, ajuste de roupa, ajuste de calça, reforma de roupa, apertar roupa, conserto de roupa, barra de calça, bainha, trocar zíper, roupa sob medida, vestido de noiva, vestido de festa, uniforme'],

  // ---------- Ensino ----------
  [['ensino|Aulas de Idiomas'], 'idiomas, aula de idiomas, professor de idiomas, curso de idiomas, aula de línguas'],
  [['ensino|Aulas de Idiomas|Inglês'], 'inglês, aula de inglês, professor de inglês, curso de inglês, conversação em inglês'],
  [['ensino|Aulas de Idiomas|Espanhol'], 'espanhol, aula de espanhol, professor de espanhol, curso de espanhol'],
  [['ensino|Aulas de Idiomas|Francês'], 'francês, aula de francês, professor de francês, curso de francês'],
  [['ensino|Aulas de Idiomas|Outros idiomas'], 'alemão, italiano, japonês, mandarim, chinês, coreano, libras, língua de sinais, português para estrangeiros'],
  [['ensino|Aulas de Música'], 'aula de música, professor de música, escola de música'],
  [['ensino|Aulas de Música|Instrumentos'], 'violão, aula de violão, professor de violão, guitarra, piano, teclado, bateria, violino, cavaquinho, saxofone, flauta, ukulele, aprender a tocar'],
  [['ensino|Aulas de Música|Canto'], 'canto, aula de canto, professor de canto, técnica vocal, aprender a cantar, preparador vocal'],
  [['ensino|Pré Vestibular/Pré ENEM'], 'enem, vestibular, cursinho, pré vestibular, pré enem, redação, aula de redação, curso para enem, preparatório para enem'],
  [['ensino|Professor Particular'], 'professor particular, aula particular, reforço escolar, reforço, explicadora, dever de casa, lição de casa, tarefa da escola, matemática, aula de matemática, professor de matemática, aula de português, aula de física, física, química, aula de química, alfabetização, pedagoga'],
  [['ensino|Concursos'], 'concurso, concurso público, aula para concurso, curso para concurso, preparatório para concurso, estudar para concurso, apostila de concurso'],

  // ---------- Eventos ----------
  [['eventos|Floricultura', 'eventos|Serviços Complementares|Florista'], 'floricultura, florista, flores, flor, buquê, buquê de noiva, arranjo de flores, arranjo floral, coroa de flores, rosas, orquídea'],
  [['eventos|Buffet'], 'buffet, bufê, buffet infantil, buffet de casamento, buffet para formatura, comida para festa, festa de aniversário, festa infantil, festa de 15 anos, salgados, salgadinho, salgadeira, coffee break, jantar, catering, chá de bebê, festa da empresa'],
  [['eventos|Churrasqueiro'], 'churrasqueiro, churrasco, fazer churrasco, churrasco para festa, churrasco em casa, assador, assar carne, costela no chão, buffet de churrasco'],
  [['eventos|Bartenders'], 'bartender, barman, drink, drinks para festa, coquetel, bar para festa, open bar, barista, caipirinha'],
  [['eventos|Confeitaria'], 'confeitaria, confeiteira, confeiteiro, bolo, boleira, bolo de aniversário, bolo de casamento, bolo de pote, doces, docinho, doceira, brigadeiro, torta, sobremesa, cake designer'],
  [['eventos|Equipe e Suporte'], 'equipe para evento, equipe para festa, staff'],
  [['eventos|Equipe e Suporte|Recepcionistas'], 'recepcionista, recepcionista para evento, promotora de eventos, hostess'],
  [['eventos|Equipe e Suporte|Cerimonialistas'], 'cerimonialista, cerimonial, assessoria de casamento, assessora de casamento, mestre de cerimônias, celebrante'],
  [['eventos|Equipamentos para Festa'], 'aluguel para festa, equipamento para festa, locação para festa, aluguel de som, som para festa, iluminação de festa, material para festa'],
  [['eventos|Equipamentos para Festa|Brinquedos'], 'pula pula, cama elástica, brinquedo inflável, inflável, brinquedo para festa, aluguel de brinquedos, tobogã, piscina de bolinhas, castelinho'],
  [['eventos|Equipamentos para Festa|Entretenimento e Jogos'], 'animador de festa, animação de festa, recreação, recreador, palhaço, mágico, aluguel de jogos, totó, mesa de sinuca, fliperama, karaokê'],
  [['eventos|Equipamentos para Festa|Mesas e Cadeiras'], 'mesa e cadeira, aluguel de mesas, aluguel de cadeiras, cadeira para festa, mesa para festa, tenda, aluguel de tenda, aluguel de louça, toalha de mesa'],
  [['eventos|Garçons e Copeiras'], 'garçom, garçonete, copeira, copeiro, garçom para festa, servir mesa, servir festa'],
  [['eventos|Segurança'], 'segurança, segurança para festa, segurança de evento, segurança particular, vigia, vigia noturno, vigilante, porteiro, guarda, guarda-costas'],
  [['eventos|Local para Eventos'], 'espaço para eventos, espaço para festa, local para festa, local para casamento, lugar para festa, salão de festas, salão para festa, casa de festas, chácara, chácara para festa, alugar chácara, chácara com piscina, sítio para festa, fazenda para casamento, área de lazer, restaurante para evento'],
  [['eventos|Carros de Casamento'], 'carro de casamento, carro de noiva, limusine, carro antigo para casamento, carro clássico, alugar carro para casamento, fusca de casamento'],
  [['eventos|Organização de Eventos'], 'organizador de eventos, organização de eventos, organizar festa, organização de festa, organizar casamento, planejar festa, planejar casamento, evento, produtor de eventos, produção de eventos, assessoria de eventos'],
  [['eventos|Serviços Complementares|Decoração'], 'decoração de festa, decoradora de festa, decoração, decoração de aniversário, decoração de casamento, decoração infantil, decorar festa, balão, arco de balão, painel de festa, pegue e monte'],
  [['eventos|Serviços Complementares|Brindes e Lembrancinhas'], 'lembrancinha, brinde, brindes personalizados, lembrancinha de aniversário, lembrança de casamento, caneca personalizada'],

  // ---------- Informática ----------
  [['informatica|Programador'], 'programador, programação, desenvolvedor, desenvolvedor de software, software, site, criar site, fazer site, aplicativo, criar aplicativo, loja virtual, sistema para empresa, landing page'],
  [['informatica|Designer Gráfico'], 'designer gráfico, designer, design, logo, logomarca, logotipo, criar logo, identidade visual, arte para instagram, arte digital, edição de foto, edição de vídeo, editor de vídeo'],
  [['informatica|Marketing'], 'marketing, marketing digital, tráfego pago, gestor de tráfego, social media, redes sociais, cuidar do instagram, google ads, anúncio no instagram, divulgar minha empresa, divulgação, propaganda, publicidade'],

  // ---------- Artístico ----------
  [['artistico|Artesanatos'], 'artesanato, artesã, artesão, crocheteira, bordadeira, crochê, tricô, bordado, amigurumi, macramê, biscuit, cerâmica, peça artesanal, presente artesanal, laço de cabelo'],
  [['artistico|Pinturas'], 'pinturas artísticas, pintura, pintura em tela, pintor de quadros, artista plástico, artista, quadro, quadro pintado, retrato, desenho, desenhista, caricatura, grafite, mural, arte na parede'],
  [['artistico|Músicos'], 'músico, cantor, cantora, banda, banda para casamento, música ao vivo, cantor para festa, dj, show, dupla sertaneja, sertanejo, pagode, violonista, pianista, saxofonista'],

  // ---------- Esportes ----------
  [['esportes|Professor de Futebol'], 'futebol, professor de futebol, aula de futebol, escolinha de futebol, treinador de futebol, futsal, treino de goleiro'],
  [['esportes|Professor de Tênis'], 'tênis, professor de tênis, aula de tênis, treinador de tênis, aprender tênis'],
  [['esportes|Professor de Beach Tênis'], 'beach tênis, beach tennis, professor de beach tênis, aula de beach tênis, beach'],
  [['esportes|Professor de Vôleibol'], 'vôlei, voleibol, professor de vôlei, aula de vôlei, vôlei de praia, treinador de vôlei, futevôlei'],
  [['esportes|Professor de Natação'], 'natação, professor de natação, aula de natação, nadar, aprender a nadar, natação infantil, natação para bebê, hidroginástica'],
  [['esportes|Professor de Lutas'], 'luta, aula de luta, professor de luta, artes marciais, academia de luta'],
  [['esportes|Professor de Lutas|Boxe'], 'boxe, aula de boxe, professor de boxe, boxeador'],
  [['esportes|Professor de Lutas|Muay Thai'], 'muay thai, aula de muay thai, professor de muay thai, kickboxing'],
  [['esportes|Professor de Lutas|Jiu-Jitsu'], 'jiu-jitsu, jiujitsu, aula de jiu-jitsu, professor de jiu-jitsu'],
  [['esportes|Professor de Lutas|Karatê'], 'karatê, caratê, aula de karatê, professor de karatê'],
  [['esportes|Professor de Lutas|Judô'], 'judô, aula de judô, professor de judô, judoca'],
  [['esportes|Professor de Lutas|'], 'capoeira, taekwondo, mma, krav maga, defesa pessoal'],

  // ---------- Outros ----------
  [['outros|Influencer'], 'influencer, influenciador, influenciadora digital, blogueira, tiktoker, youtuber, criador de conteúdo, publi, divulgação no instagram, parceria com influencer'],
  [['outros|Freelancer'], 'freelancer, freelance, freela, bico, diária, trabalho avulso, trabalho temporário, ajudante, ajudante geral'],
];

// Sozinhas acham; junto de outra palavra que diz o ofício, cedem: "reformar cozinha" é pedreiro, "faxina barata" é diarista.
export const CEDEM = 'barata, vazando, cozinhar, aluguel, locação, consulta, bateria, show, evento, luz, som, reparos, ajudante, bico, diária, rede, móveis, internet, telefone, '
  + 'salão, terapia, foto, comida, entrega, cobertura, forro, registro, chácara, fazenda, sítio, rancho, terreno, lote, idoso, piso, quadro, desenho, retrato, infiltração, roda, pé, artista, '
  + 'vidro, espelho, agulha, processo, adesivo, convite, impressão, uniforme, jantar, almoço, refeição, servidor, câmera, limpeza a seco';

// O que ainda não está no catálogo e o que ele tem de mais perto. Só aparece quando a busca não acha nada, e a tela diz que é o mais perto.
export const PERTO = [
  [['beleza|Lash Designer e Sobrancelha|Micropigmentação', 'artistico|Pinturas'], 'tatuador, tatuagem, piercing, body piercing'],
  [['saude|Veterinário'], 'pet shop, banho e tosa, tosador, adestrador, passeador de cachorro, hotel para cachorro, cachorro, gato, pet, ração'],
  [['automoveis|Transportes|Motoboy', 'automoveis|Transportes|Van Empresarial', 'reformas|Serviços Gerais|Mudanças e Carretos'], 'motorista, motorista particular, taxista, táxi, uber, caminhoneiro, piloto'],
  [['negocios|Costuras', 'reformas|Serviços Gerais|Tapeceiro'], 'sapateiro, conserto de sapato, sapato, mala, bolsa'],
  [['consertos|Assistência Técnica', 'artistico|Artesanatos'], 'relojoeiro, conserto de relógio, relógio, joalheiro, joia, ourives, ótica, óculos'],
  [['domesticos|Cozinheira', 'eventos|Confeitaria', 'eventos|Buffet'], 'padeiro, padaria, pão, pizza, pizzaiolo, lanche, hambúrguer, pastel, açaí, sushi'],
  [['eventos|Segurança', 'negocios|Advogado'], 'detetive, detetive particular, investigador, cobrança'],
  [['ensino|Aulas de Idiomas', 'ensino|Professor Particular'], 'tradutor, tradução, intérprete, revisor de texto, tcc'],
  [['saude|Personal Trainer', 'saude|Fisioterapeuta', 'saude|Terapia Alternativa'], 'yoga, ioga, meditação, dança, professor de dança, zumba, balé, ginástica, corrida'],
  [['saude|Médico', 'saude|Enfermeira/Cuidador'], 'farmácia, farmacêutico, remédio, exame de sangue, laboratório, biomédica'],
  [['negocios|Contador', 'negocios|Advogado'], 'despachante, documento, cartório, seguro de carro, seguro de vida, empréstimo, consórcio'],
  [['saude|Terapia Alternativa', 'saude|Psicólogo'], 'cartomante, tarô, astrólogo, mapa astral, vidente, benzedeira, coach, hipnose'],
  [['domesticos|Diarista', 'negocios|Costuras'], 'lavanderia, tinturaria'],
  [['ensino|Professor Particular', 'saude|Fonoaudióloga', 'saude|Psicólogo'], 'psicopedagoga, autismo, tdah'],
];
