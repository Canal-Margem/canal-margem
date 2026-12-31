/**
 * Banco de imagens do site.
 *
 * Todo conteúdo referencia fotos por chave (`cover: metro-interior`), nunca por URL.
 * Para trocar uma foto por material próprio, basta alterar `src` aqui — por exemplo
 * para `/images/metro-interior.jpg` dentro de `public/`.
 *
 * Fontes mistas: Unsplash (licença Unsplash) e Wikimedia Commons (licença de cada arquivo na
 * página indicada em `creditUrl`). Crédito e autoria exibidos no site; confira a licença
 * na página do arquivo antes de reutilizar.
 *
 * Regra permanente: análise nova nasce com foto nova e única entre as análises. O campo
 * `assuntos` de cada foto precisa conter o `coverAssunto` declarado pela análise;
 * `tests/unit/fotos-analises.test.ts` barra capa repetida ou assunto ausente, e o
 * `audit:public` barra `og:image` repetida entre análises publicadas (rascunhos fora do
 * sitemap dependem só do unitário).
 */

export type Photo = {
  src: string;
  alt: string;
  credit: string;
  /** Link para a página do autor ou da foto original. */
  creditUrl?: string;
  /** Ponto focal (CSS object-position) para recortes. */
  focus?: string;
  /** Assuntos da imagem; a análise declara `coverAssunto` e ele precisa estar aqui. */
  assuntos: string[];
};

const unsplash = (id: string) => `https://images.unsplash.com/${id}`;

export const photos = {
  'metro-interior': {
    src: unsplash('photo-1570018490900-6983c72ded22'),
    alt: 'Passageiros apertados dentro de um vagão de metrô, um deles segura a barra de apoio',
    assuntos: ['transporte', 'trajeto', 'cidade'],
    credit: 'Heron Rossato',
    creditUrl: 'https://unsplash.com/@heronrossato',
    focus: '50% 40%',
  },
  'estacao-lotada': {
    src: unsplash('photo-1635509644020-cadfe77e8040'),
    alt: 'Plataforma de trem tomada por uma multidão de passageiros ao lado de um trem parado',
    assuntos: ['transporte', 'cidade', 'trabalho'],
    credit: 'Ray Alves',
    creditUrl: 'https://unsplash.com/@rayalvessouza_',
    focus: '50% 50%',
  },
  'vagao-trem': {
    src: unsplash('photo-1605367177286-f3d4789c47a0'),
    alt: 'Passageiros de máscara em pé e sentados no corredor de um trem metropolitano',
    assuntos: ['transporte'],
    credit: 'Dennis Siqueira',
    creditUrl: 'https://unsplash.com/@densiq',
  },
  'ponto-onibus-chuva': {
    src: unsplash('photo-1700677002203-4f6211b9250c'),
    alt: 'Vista do alto de um ponto de ônibus lotado em dia de chuva, com dezenas de guarda-chuvas abertos',
    assuntos: ['transporte', 'cidade'],
    credit: 'Gustavo Nacht',
    creditUrl: 'https://unsplash.com/@gnacht',
  },
  'avenida-paulista': {
    src: unsplash('photo-1572894234976-d961418c709d'),
    alt: 'Vista aérea de uma avenida larga cercada de prédios altos em São Paulo',
    assuntos: ['cidade'],
    credit: 'Bianca Monteiro',
    creditUrl: 'https://unsplash.com/@biancafmonteiro',
  },
  'multidao-rua': {
    src: unsplash('photo-1732494664037-5bbeda7d579d'),
    alt: 'Pessoas caminhando em uma rua movimentada do centro, entre prédios altos',
    assuntos: ['cidade'],
    credit: 'Darwin Boaventura',
    creditUrl: 'https://unsplash.com/@darwinboaventura',
  },
  'retrato-chapeu': {
    src: unsplash('photo-1503164412421-0512323df4e7'),
    alt: 'Homem de chapéu olha para a câmera em um retrato em preto e branco',
    assuntos: ['trabalho'],
    credit: 'Angelo Sartori',
    creditUrl: 'https://unsplash.com/@angelosartori',
    focus: '50% 30%',
  },
  'fachada-trabalho': {
    src: unsplash('photo-1565118387387-add70a563efe'),
    alt: 'Trabalhador suspenso em uma plataforma na fachada de um prédio alto',
    assuntos: ['trabalho', 'construcao'],
    credit: 'Guilherme Cunha',
    creditUrl: 'https://unsplash.com/@guiccunha',
  },
  obra: {
    src: unsplash('photo-1489514354504-1653aa90e34e'),
    alt: 'Operário de uniforme laranja caminhando sobre a estrutura de uma laje em construção',
    assuntos: ['trabalho', 'construcao', 'salario'],
    credit: 'Guilherme Cunha',
    creditUrl: 'https://unsplash.com/@guiccunha',
  },
  maos: {
    src: unsplash('photo-1499152701974-8a37869fea68'),
    alt: 'Mãos calejadas abertas, com as palmas voltadas para cima, em preto e branco',
    assuntos: ['cuidado', 'trabalho'],
    credit: 'Om Prakash Sethia',
    creditUrl: 'https://unsplash.com/@om_07',
  },
  'feira-peixe': {
    src: unsplash('photo-1750601455084-6099277a6817'),
    alt: 'Vendedor de chapéu limpando peixes sobre uma bancada de madeira em um mercado',
    assuntos: ['alimentos', 'inflacao', 'feira', 'precos'],
    credit: 'Paulo Mateus Oliveira Guerra',
    creditUrl: 'https://unsplash.com/@paulomateus',
  },
  'mercado-paulista': {
    src: unsplash('photo-1774127421469-1bc575001f9c'),
    alt: 'Vista do alto de um mercado em São Paulo, com bancas e pessoas no corredor',
    assuntos: ['comercio', 'alimentos', 'cidade'],
    credit: 'Willian Reis',
    creditUrl:
      'https://unsplash.com/photos/bustling-indoor-market-with-stalls-and-shoppers-j8deK7ZkIOU',
  },
  'onibus-centro': {
    src: unsplash('photo-1638280459638-c1186f39af32'),
    alt: 'Ônibus atravessa um cruzamento cercado por edifícios no centro de São Paulo',
    assuntos: ['transporte', 'cidade'],
    credit: 'Bianca Neves',
    creditUrl:
      'https://unsplash.com/photos/a-red-bus-driving-down-a-street-next-to-tall-buildings-mVBNdc1dKX0',
    focus: '50% 70%',
  },
  'morro-casas': {
    src: unsplash('photo-1545692770-f0029a91f3ba'),
    alt: 'Casas de alvenaria sem reboco empilhadas na encosta de um morro',
    assuntos: ['moradia', 'cidade'],
    credit: 'Dee Sid',
    creditUrl: 'https://unsplash.com/@deesid',
  },
  'vendedor-rua': {
    src: unsplash('photo-1725287958846-ea502ce60cb2'),
    alt: 'Pessoas em volta de um carrinho de comida de rua em uma calçada',
    assuntos: ['comercio', 'trabalho', 'alimentacao'],
    credit: 'Darwin Boaventura',
    creditUrl: 'https://unsplash.com/@darwinboaventura',
  },
  'motorista-onibus': {
    src: unsplash('photo-1570299135572-3a10aa26de2d'),
    alt: 'Motorista de ônibus ao volante, visto de trás, durante o trajeto',
    assuntos: ['transporte', 'servico-publico'],
    credit: 'Heron Rossato',
    creditUrl: 'https://unsplash.com/@heronrossato',
  },
  'trabalhador-retrato': {
    src: unsplash('photo-1770471464243-b45fc9de384b'),
    alt: 'Homem de boné e camiseta sorrindo de lado, ao ar livre',
    assuntos: ['trabalho', 'descanso'],
    credit: 'Marcelo Magalhães',
    creditUrl: 'https://unsplash.com/@marcelomagalhaes',
    focus: '40% 35%',
  },
  transito: {
    src: unsplash('photo-1700680010066-f02c3e31d9e5'),
    alt: 'Rua estreita congestionada de carros entre edifícios altos, vista de cima',
    assuntos: ['transporte', 'cidade'],
    credit: 'Gustavo Nacht',
    creditUrl: 'https://unsplash.com/@gnacht',
  },
  'loterica-noite': {
    src: unsplash('photo-1779372554920-e9f6c12eb811'),
    alt: 'Mulher passa em frente a uma casa lotérica iluminada à noite',
    assuntos: ['consumo', 'dinheiro'],
    credit: 'Darwin Boaventura',
    creditUrl: 'https://unsplash.com/@darwinboaventura',
  },
  'faixa-pedestre': {
    src: unsplash('photo-1494331390069-dc208a0de112'),
    alt: 'Pessoa atravessando uma faixa de pedestres vazia, em preto e branco',
    assuntos: ['cidade', 'servico-publico'],
    credit: 'Davidson Luna',
    creditUrl: 'https://unsplash.com/@davidsonluna',
  },
  'escada-metro': {
    src: unsplash('photo-1735074850922-408e8e9ae4c7'),
    alt: 'Escada rolante de uma estação de metrô com paredes de azulejo',
    assuntos: ['transporte', 'cidade'],
    credit: 'Darwin Boaventura',
    creditUrl: 'https://unsplash.com/@darwinboaventura',
  },
  'sombras-calcada': {
    src: unsplash('photo-1747683334388-7af4a1822fcf'),
    alt: 'Duas pessoas caminham por uma calçada cortada por sol e sombra',
    assuntos: ['descanso', 'cidade'],
    credit: 'Darwin Boaventura',
    creditUrl: 'https://unsplash.com/@darwinboaventura',
  },
  'congresso-nacional': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d0/Brazilian_National_Congress.jpg/1280px-Brazilian_National_Congress.jpg',
    alt: 'Fachada do Congresso Nacional, em Brasília, com as duas torres e as cúpulas do Senado e da Câmara',
    assuntos: ['congresso', 'politica'],
    credit: 'Eurico Zimbres',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Brazilian_National_Congress.jpg',
  },
  'banco-central': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/Edif%C3%ADcio_%22Sede%22_do_Banco_Central_do_Brasil_em_Bras%C3%ADlia.jpg/1280px-Edif%C3%ADcio_%22Sede%22_do_Banco_Central_do_Brasil_em_Bras%C3%ADlia.jpg',
    alt: 'Edifício-sede do Banco Central do Brasil, em Brasília, visto entre árvores',
    assuntos: ['politica-economica', 'banco-central'],
    focus: '50% 45%',
    credit: 'Banco Central do Brasil',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Edif%C3%ADcio_%22Sede%22_do_Banco_Central_do_Brasil_em_Bras%C3%ADlia.jpg',
  },
  'ministerio-fazenda': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/Imagens_de_Bras%C3%ADlia_%2852652558481%29.jpg/1280px-Imagens_de_Bras%C3%ADlia_%2852652558481%29.jpg',
    alt: 'Fachada do Ministério da Fazenda, na Esplanada dos Ministérios, em Brasília',
    assuntos: ['divida', 'fazenda'],
    credit: 'Agência Senado  from Brasilia, Brazil',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Imagens_de_Bras%C3%ADlia_(52652558481).jpg',
  },
  'plenaria-camara': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8d/Plen%C3%A1rio_do_Congresso_%2849527905572%29.jpg/1280px-Plen%C3%A1rio_do_Congresso_%2849527905572%29.jpg',
    alt: 'Plenário da Câmara dos Deputados durante sessão, com parlamentares entre as bancadas',
    assuntos: ['orcamento', 'congresso'],
    credit: 'Jonas Pereira/Agência Senado',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Plen%C3%A1rio_do_Congresso_(49527905572).jpg',
  },
  'tribuna-senado': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/17/Plen%C3%A1rio_do_Senado_%2847310717942%29.jpg/1280px-Plen%C3%A1rio_do_Senado_%2847310717942%29.jpg',
    alt: 'Senadores na mesa diretora durante sessão no plenário do Senado Federal, em Brasília',
    assuntos: ['orcamento', 'politica'],
    credit: 'Roque de Sá/Agência Senado',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Plen%C3%A1rio_do_Senado_(47310717942).jpg',
  },
  'fabrica-goiana': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/94/Polo_automotivo_FCA.Jeep_GOIANA_%28PE%29.jpg/1280px-Polo_automotivo_FCA.Jeep_GOIANA_%28PE%29.jpg',
    alt: 'Vista aérea do polo automotivo da Jeep em Goiana (PE), com galpões industriais e vias internas',
    assuntos: ['industria', 'emprego'],
    credit: '(Foto: Rafael Neddermeyer/FOTOS PÚBLICAS)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Polo_automotivo_FCA.Jeep_GOIANA_(PE).jpg',
  },
  'greve-geral': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/Greve_Geral_30_em_S%C3%A3o_Paulo_-_35252398840.jpg/1280px-Greve_Geral_30_em_S%C3%A3o_Paulo_-_35252398840.jpg',
    alt: 'Manifestantes com bandeiras durante ato de greve geral na avenida Paulista, em São Paulo',
    assuntos: ['sindicato', 'trabalho'],
    credit: 'PT Brasil',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Greve_Geral_30_em_S%C3%A3o_Paulo_-_35252398840.jpg',
  },
  'pedagio-dutra': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bc/PEDAGIO_ROD_._PRES_.DUTRA-MOREIRA_CESAR_PINDAMONHANGABA_-_SP_-_panoramio.jpg/1280px-PEDAGIO_ROD_._PRES_.DUTRA-MOREIRA_CESAR_PINDAMONHANGABA_-_SP_-_panoramio.jpg',
    alt: 'Praça de pedágio da rodovia Presidente Dutra, com cabines de cobrança ao longo da pista',
    assuntos: ['concessao', 'infraestrutura'],
    credit: 'ROBINSONROY',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:PEDAGIO_ROD_._PRES_.DUTRA-MOREIRA_CESAR_PINDAMONHANGABA_-_SP_-_panoramio.jpg',
  },
  'predio-bretagne': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/Edif%C3%ADcio_Bretagne%2C_Jo%C3%A3o_Artacho_Jurado_%285877784141%29.jpg/1280px-Edif%C3%ADcio_Bretagne%2C_Jo%C3%A3o_Artacho_Jurado_%285877784141%29.jpg',
    alt: 'Fachada de edifício residencial de vários andares em Higienópolis, São Paulo',
    assuntos: ['moradia', 'aluguel'],
    credit: 'Arte Fora do Museu',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Edif%C3%ADcio_Bretagne,_Jo%C3%A3o_Artacho_Jurado_(5877784141).jpg',
  },
  'fila-enem': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a3/SEGUNDO_DIA_DE_PROVAS_DO_ENEM_2017_%2826591509109%29.jpg/1280px-SEGUNDO_DIA_DE_PROVAS_DO_ENEM_2017_%2826591509109%29.jpg',
    alt: 'Candidatos em fila na calçada para o segundo dia de provas do Enem 2017, no Rio de Janeiro',
    assuntos: ['educacao', 'origem'],
    credit: 'Agência Brasil Fotografias',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:SEGUNDO_DIA_DE_PROVAS_DO_ENEM_2017_(26591509109).jpg',
  },
  'agencia-caixa': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/51/Ag%C3%AAncia_da_Caixa_em_Vi%C3%A7osa.jpg/1280px-Ag%C3%AAncia_da_Caixa_em_Vi%C3%A7osa.jpg',
    alt: 'Fila de pessoas na calçada em frente a uma agência da Caixa Econômica Federal',
    assuntos: ['credito', 'banco'],
    credit: 'Mateus S. Figueiredo',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Ag%C3%AAncia_da_Caixa_em_Vi%C3%A7osa.jpg',
  },
  'frutas-mercado': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/41/Fruits_in_Municipal_S%C3%A3o_Paulo_Market%2C_Brazil.jpg/1280px-Fruits_in_Municipal_S%C3%A3o_Paulo_Market%2C_Brazil.jpg',
    alt: 'Frutas empilhadas em banca do Mercado Municipal de São Paulo, com etiquetas de preço escritas à mão',
    assuntos: ['alimentos', 'precos'],
    credit: 'Wilfredo Rodríguez (Wilfredor)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Fruits_in_Municipal_S%C3%A3o_Paulo_Market,_Brazil.jpg',
  },
  'vendedores-rio': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/25/Market_vendors_in_Rio_de_Janeiro%2C_Brazil.jpg/1280px-Market_vendors_in_Rio_de_Janeiro%2C_Brazil.jpg',
    alt: 'Vendedores em banca de queijos de um mercado no Rio de Janeiro atendem clientes',
    assuntos: ['trabalho', 'comercio'],
    credit: 'Wilfredo Rodríguez (Wilfredor)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Market_vendors_in_Rio_de_Janeiro,_Brazil.jpg',
  },
  'entregador-app': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/65/Mundo_de_entrega_-_Giulia_Lozano_-_Entregador_de_Ifood.jpg/1280px-Mundo_de_entrega_-_Giulia_Lozano_-_Entregador_de_Ifood.jpg',
    alt: 'Entregador de aplicativo de jaqueta vermelha ao lado de sua motocicleta, em rua de São Paulo',
    assuntos: ['aplicativos', 'trabalho'],
    credit: 'Giulia Lozano',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Mundo_de_entrega_-_Giulia_Lozano_-_Entregador_de_Ifood.jpg',
  },
  'familia-mesa': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fa/Family_eating_meal.jpg/1280px-Family_eating_meal.jpg',
    alt: 'Família reunida à mesa de jantar em casa, servindo-se de travessas de comida',
    assuntos: ['familia', 'casa'],
    credit: 'National Cancer Institute',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Family_eating_meal.jpg',
  },
  'carteira-trabalho': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/99/Carteiradetrabalho.jpg/1280px-Carteiradetrabalho.jpg',
    alt: 'Carteiras de trabalho azuis empilhadas sobre uma mesa, com pessoas sendo atendidas ao fundo',
    assuntos: ['salario', 'trabalho'],
    credit: 'Marcello Casal Jr/ABr',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Carteiradetrabalho.jpg',
  },
  'condominios-barra': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/97/Barra_da_tijuca_condo.jpg/1280px-Barra_da_tijuca_condo.jpg',
    alt: 'Condomínios de luxo com piscinas e quadras de tênis na Barra da Tijuca, Rio de Janeiro, perto da praia',
    assuntos: ['patrimonio', 'moradia'],
    credit: 'Pedu0303',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Barra_da_tijuca_condo.jpg',
  },
  'marcha-sindical': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/32/Trade_union_demonstration_in_Brasilia.jpg/1280px-Trade_union_demonstration_in_Brasilia.jpg',
    alt: 'Marcha de centrais sindicais com balões da CUT e da Força Sindical e multidão em avenida de Brasília',
    assuntos: ['sindicato', 'trabalho'],
    credit: 'Agência Brasil',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Trade_union_demonstration_in_Brasilia.jpg',
  },
  'malecon-havana': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/AvMalecon-LaHabanaCuba-04735.jpg/1280px-AvMalecon-LaHabanaCuba-04735.jpg',
    alt: 'Carro antigo azul-turquesa trafega pela avenida Malecón, em Havana, com o mar e prédios ao fundo',
    assuntos: ['cuba', 'havana'],
    credit: 'Ezarate/Wikimedia Commons (CC BY-SA 4.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:AvMalecon-LaHabanaCuba-04735.jpg',
  },
  'guerra-e-soberania': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/92/Anti-war_protest_and_march_-_6247060627.jpg/1280px-Anti-war_protest_and_march_-_6247060627.jpg',
    alt: 'Manifestantes caminham em uma marcha contra a guerra com faixas pedindo a saída das tropas do Afeganistão e empregos, não guerra',
    assuntos: ['guerra', 'protesto', 'soberania'],
    credit: 'Fibonacci Blue/Wikimedia Commons (CC BY 2.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Anti-war_protest_and_march_-_6247060627.jpg',
    focus: '50% 55%',
  },
  'havana-anos-1940': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c6/Caf%C3%A9_Vista_Alegre._San_Lazaro_y_Belaquain._Havana_Cuba_1940s.jpg/1280px-Caf%C3%A9_Vista_Alegre._San_Lazaro_y_Belaquain._Havana_Cuba_1940s.jpg',
    alt: 'Avenida movimentada de Havana nos anos 1940, com carros antigos, ônibus e letreiros de cinema e refrigerante nas fachadas',
    assuntos: ['cuba', 'havana', 'historia'],
    credit: 'Autor desconhecido/Wikimedia Commons (domínio público)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Caf%C3%A9_Vista_Alegre._San_Lazaro_y_Belaquain._Havana_Cuba_1940s.jpg',
    focus: '50% 50%',
  },
  'havana-ponto-onibus': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6b/A_bus_stop_%28Havana%2C_Cuba%29._-_panoramio.jpg/1280px-A_bus_stop_%28Havana%2C_Cuba%29._-_panoramio.jpg',
    alt: 'Pessoas esperam em uma calçada de Havana junto a uma passarela com placas para Malecón e Ave Puerto, com carros passando na avenida',
    assuntos: ['cuba', 'havana', 'transporte'],
    credit: 'Alexander Berezhnoy/Wikimedia Commons (CC BY 3.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:A_bus_stop_(Havana,_Cuba)._-_panoramio.jpg',
    focus: '50% 50%',
  },
  'havana-2025': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/45/2025-06_-_La_Habana_56.jpg/1280px-2025-06_-_La_Habana_56.jpg',
    alt: 'Jardim em Havana com árvores, bancos de pedra, piso de tijolos e uma bandeira cubana',
    assuntos: ['cuba', 'havana', 'cidade'],
    credit: 'BenjiPill/Wikimedia Commons (CC BY-SA 4.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:2025-06_-_La_Habana_56.jpg',
    focus: '50% 50%',
  },
  'smartphone-tela': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Blackview_A60_Smartphone_Android_mobile_phone_front_face_logged_in_screen.jpg/1280px-Blackview_A60_Smartphone_Android_mobile_phone_front_face_logged_in_screen.jpg',
    alt: 'Smartphone Blackview com a tela inicial acesa após login, apoiado em uma superfície clara',
    assuntos: ['desinformacao', 'tecnologia', 'redes'],
    credit: 'Acabashi/Wikimedia Commons (CC BY-SA 4.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Blackview_A60_Smartphone_Android_mobile_phone_front_face_logged_in_screen.jpg',
    focus: '50% 50%',
  },
  'chavez-che-havana': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/Hugo_Ch%C3%A1vez_homage_in_La_Habana%2C_Cuba.JPG/1280px-Hugo_Ch%C3%A1vez_homage_in_La_Habana%2C_Cuba.JPG',
    alt: 'Cartazes em uma rua de Havana com Hugo Chávez ao lado de Che Guevara',
    assuntos: ['cuba', 'venezuela', 'historia'],
    credit: 'Eggenbergurbock23/Wikimedia Commons (CC BY-SA 3.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Hugo_Ch%C3%A1vez_homage_in_La_Habana,_Cuba.JPG',
    focus: '50% 50%',
  },
  'f-35-edwards': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/F-35_at_Edwards.jpg/1280px-F-35_at_Edwards.jpg',
    alt: 'Caça F-35 Lightning II em operação na base aérea de Edwards, nos Estados Unidos',
    assuntos: ['estados-unidos', 'militar', 'industria'],
    credit: 'U.S. Air Force/Senior Airman Julius Delos Reyes (domínio público)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:F-35_at_Edwards.jpg',
    focus: '50% 50%',
  },
  'pentagono-cerimonia': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9d/201112-Z-DZ751-1020.jpg/1280px-201112-Z-DZ751-1020.jpg',
    alt: 'Militares e convidados durante cerimônia de promoção no Pentágono, em Arlington, Virgínia',
    assuntos: ['estados-unidos', 'militar', 'pentagono'],
    credit: 'Chief National Guard Bureau/Wikimedia Commons (CC BY 2.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:201112-Z-DZ751-1020.jpg',
    focus: '50% 50%',
  },
  'embaixada-eua-havana': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/23/Ambasadejo_de_Usono_en_Kubo_01.jpg/1280px-Ambasadejo_de_Usono_en_Kubo_01.jpg',
    alt: 'Fachada da embaixada dos Estados Unidos em Havana em reforma, com andaimes e mastro de bandeiras atrás do muro, vista da avenida',
    assuntos: ['cuba', 'havana', 'estados-unidos'],
    credit: 'RG72/Wikimedia Commons (CC BY-SA 4.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Ambasadejo_de_Usono_en_Kubo_01.jpg',
    focus: '50% 50%',
  },
  'terceirizacao-quem-contrata-quem': {
    src: 'https://upload.wikimedia.org/wikipedia/commons/9/92/Constru%C3%A7%C3%A3o_da_escadaria_da_Igreja.jpg',
    alt: 'Fotografia histórica de trabalhadores na construção de uma escadaria de igreja, com pedras e andaimes',
    assuntos: ['trabalho', 'construcao'],
    credit: 'Cristiano Eluno/Wikimedia Commons (CC BY-SA 4.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Constru%C3%A7%C3%A3o_da_escadaria_da_Igreja.jpg',
  },
  'energia-eletrica-quem-paga-a-luz': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c5/Electricity_meter_-_30_May_2026.jpg/1280px-Electricity_meter_-_30_May_2026.jpg',
    alt: 'Medidor de energia elétrica fixado em uma parede, com mostrador e fios visíveis',
    assuntos: ['custo-de-vida', 'energia'],
    credit: 'Aethonatic/Wikimedia Commons (CC0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Electricity_meter_-_30_May_2026.jpg',
  },
  'combustivel-quem-decide-o-preco': {
    src: 'https://upload.wikimedia.org/wikipedia/commons/9/93/Alcohol_fuel_pump_in_Brazil.jpg',
    alt: 'Bomba de combustível de etanol em um posto brasileiro',
    assuntos: ['custo-de-vida', 'combustivel'],
    credit: 'Natecull/Wikimedia Commons (CC BY-SA 2.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Alcohol_fuel_pump_in_Brazil.jpg',
  },
  'alimentacao-fora-quem-pode-almocar': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8a/Almoco_no_Sesc_Consolacao_%285107629539%29.jpg/1280px-Almoco_no_Sesc_Consolacao_%285107629539%29.jpg',
    alt: 'Pessoas almoçam em mesas de um refeitório no Sesc Consolação, em São Paulo',
    assuntos: ['custo-de-vida', 'alimentacao'],
    credit: 'Monica Kaneko/Wikimedia Commons (CC BY-SA 2.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Almoco_no_Sesc_Consolacao_(5107629539).jpg',
  },
  'celular-e-internet-essencial-ou-luxo': {
    src: 'https://upload.wikimedia.org/wikipedia/commons/c/c8/Celulares_%286765838907%29.jpg',
    alt: 'Vários celulares de modelos diferentes alinhados lado a lado sobre uma superfície clara',
    assuntos: ['custo-de-vida', 'tecnologia'],
    credit: 'lubasi/Wikimedia Commons (CC BY-SA 2.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Celulares_(6765838907).jpg',
  },
  'divida-domestica-quanto-da-renda-vai-ao-banco': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b5/A_woman_sits_comfortably_at_her_laptop%2C_holding_her_credit_card_up_for_an_online_transaction.jpg/1280px-A_woman_sits_comfortably_at_her_laptop%2C_holding_her_credit_card_up_for_an_online_transaction.jpg',
    alt: 'Mulher sentada diante de um notebook segura um cartão de crédito',
    assuntos: ['custo-de-vida', 'credito'],
    credit: 'Shixart1985/Wikimedia Commons (CC BY 2.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:A_woman_sits_comfortably_at_her_laptop,_holding_her_credit_card_up_for_an_online_transaction.jpg',
  },
  'deficit-habitacional-o-que-o-numero-mede': {
    src: 'https://upload.wikimedia.org/wikipedia/commons/a/ae/Conjunto_habitacional_em_Monte_Santo_%28Bahia%29.jpg',
    alt: 'Conjunto de casas de um empreendimento habitacional em Monte Santo, na Bahia',
    assuntos: ['habitacao', 'moradia'],
    credit: 'Maria Hsu/Wikimedia Commons (CC BY 2.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Conjunto_habitacional_em_Monte_Santo_(Bahia).jpg',
  },
  'imoveis-vazios-por-que-tantos': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/Casa_abandonada_do_horto.jpg/1280px-Casa_abandonada_do_horto.jpg',
    alt: 'Casa abandonada com vegetação crescendo ao redor, em uma rua do Horto',
    assuntos: ['habitacao', 'moradia'],
    credit: 'Jayme Tosi Neto/Wikimedia Commons (CC BY-SA 4.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Casa_abandonada_do_horto.jpg',
  },
  'ocupacoes-e-despejos-quem-tem-direito-de-ficar': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/00/Fam%C3%ADlia_na_ocupa%C3%A7%C3%A3o_Nova_Palestina%2C_do_Movimento_dos_Trabalhadores_Sem-Teto_%28MTST%29%2C_em_2018.jpg/1280px-Fam%C3%ADlia_na_ocupa%C3%A7%C3%A3o_Nova_Palestina%2C_do_Movimento_dos_Trabalhadores_Sem-Teto_%28MTST%29%2C_em_2018.jpg',
    alt: 'Família posa em uma ocupação por moradia do MTST em São Paulo, com casas e barracos ao fundo',
    assuntos: ['habitacao', 'moradia'],
    credit: 'Tuane Fernandes/FARPA/CIDH/Wikimedia Commons (CC BY 2.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Fam%C3%ADlia_na_ocupa%C3%A7%C3%A3o_Nova_Palestina,_do_Movimento_dos_Trabalhadores_Sem-Teto_(MTST),_em_2018.jpg',
  },
  'minha-casa-minha-vida-para-quem-funciona': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/Minha_Casa%2C_Minha_Vida_em_Eun%C3%A1polis_%28Bahia%29.jpg/1280px-Minha_Casa%2C_Minha_Vida_em_Eun%C3%A1polis_%28Bahia%29.jpg',
    alt: 'Fileira de casas recém-entregues do Programa Minha Casa, Minha Vida em Eunápolis, na Bahia',
    assuntos: ['habitacao', 'moradia'],
    credit: 'Secom Bahia/Wikimedia Commons (CC BY 2.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Minha_Casa,_Minha_Vida_em_Eun%C3%A1polis_(Bahia).jpg',
  },
  'financiamento-da-casa-propria-quem-paga-o-juro': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/87/Agencia_Banco_Santander_de_Telemaco_Borba.jpg/1280px-Agencia_Banco_Santander_de_Telemaco_Borba.jpg',
    alt: 'Fachada de uma agência bancária do Santander em Telêmaco Borba, no Paraná',
    assuntos: ['habitacao', 'credito'],
    credit: 'Simplus Menegati/Wikimedia Commons (CC BY-SA 4.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Agencia_Banco_Santander_de_Telemaco_Borba.jpg',
  },
  'corticos-e-aluguel-informal-a-moradia-fora-do-contrato': {
    src: 'https://upload.wikimedia.org/wikipedia/commons/b/b9/A_corti%C3%A7o_in_Bela_Vista_Centro%2C_S%C3%A3o_Paulo%2C_Brazil.jpg',
    alt: 'Interior de um cortiço na Bela Vista, região central de São Paulo, com divisórias e objetos domésticos',
    assuntos: ['habitacao', 'moradia'],
    credit: 'Zé Carlos Barretta/Wikimedia Commons (CC BY 2.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:A_corti%C3%A7o_in_Bela_Vista_Centro,_S%C3%A3o_Paulo,_Brazil.jpg',
  },
  'locacao-social-quem-entra-na-fila': {
    src: 'https://upload.wikimedia.org/wikipedia/commons/2/2c/Conjunto_Residencial_Mendes_de_Moraes_%28Pedregulho%29.jpg',
    alt: 'Vista do Conjunto Residencial Mendes de Moraes, o Pedregulho, no Rio de Janeiro, com blocos curvos e área aberta',
    assuntos: ['habitacao', 'moradia'],
    credit: 'Ann Chou/Wikimedia Commons (CC BY-SA 2.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Conjunto_Residencial_Mendes_de_Moraes_(Pedregulho).jpg',
  },
  'regularizacao-fundiaria-titulo-resolve': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/Favela_Paraisopolis_Sao_Paulo_2014_A.jpg/1280px-Favela_Paraisopolis_Sao_Paulo_2014_A.jpg',
    alt: 'Vista aérea da Favela Paraisópolis, em São Paulo, com casas de alvenaria e ruas estreitas',
    assuntos: ['habitacao', 'moradia'],
    credit: 'Roberto Rocco (TU Delft)/Wikimedia Commons (CC BY-SA 4.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Favela_Paraisopolis_Sao_Paulo_2014_A.jpg',
  },
  'saneamento-agua-e-esgoto-como-fronteira': {
    src: 'https://upload.wikimedia.org/wikipedia/commons/2/20/Liga%C3%A7%C3%B5es_clandestinas_em_dutos_de_%C3%A1gua.jpg',
    alt: "Tubulação de água com ligações clandestinas e poça d'água sobre o solo úmido",
    assuntos: ['cidade', 'saneamento'],
    credit: 'Bragascc/Wikimedia Commons (CC BY-SA 4.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Liga%C3%A7%C3%B5es_clandestinas_em_dutos_de_%C3%A1gua.jpg',
  },
  'lixo-e-catadores-quem-cuida-da-cidade': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/41/Catador_de_papel.jpg/1280px-Catador_de_papel.jpg',
    alt: 'Catador de papel empurra uma carroça carregada de material reciclável em Brasília',
    assuntos: ['cidade', 'trabalho'],
    credit: 'Antônio Cruz/Agência Brasil/Wikimedia Commons (CC BY 3.0 BR)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Catador_de_papel.jpg',
  },
  'calor-e-sombra-quem-tem-arvore-na-rua': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bf/Avenida_Brasil_BeloHorizonte.JPG/1280px-Avenida_Brasil_BeloHorizonte.JPG',
    alt: 'Avenida Brasil, em Belo Horizonte, com árvores formando sombra sobre as calçadas e a pista',
    assuntos: ['cidade', 'clima'],
    credit: 'Andrevruas/Wikimedia Commons (CC BY 3.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Avenida_Brasil_BeloHorizonte.JPG',
  },
  'quanto-ganha-quem-roda-por-app': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/A_man_carrying_takeaway_delivery_packages.jpg/1280px-A_man_carrying_takeaway_delivery_packages.jpg',
    alt: 'Homem segura três caixas de pizza e um saco de entrega, olhando para a câmera',
    assuntos: ['tecnologia-e-trabalho', 'entrega'],
    credit: 'Meanwell Packaging/Wikimedia Commons (CC BY 2.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:A_man_carrying_takeaway_delivery_packages.jpg',
  },
  'motorista-e-entregador-empregado-ou-autonomo': {
    src: 'https://upload.wikimedia.org/wikipedia/commons/b/b6/Moto-t%C3%A1xis_em_Campina_grande.jpg',
    alt: 'Motociclistas de moto-táxi aguardam passageiros em Campina Grande, na Paraíba',
    assuntos: ['tecnologia-e-trabalho', 'transporte'],
    credit: 'Bruno Coutinho Araújo/Wikimedia Commons (CC BY-SA 3.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Moto-t%C3%A1xis_em_Campina_grande.jpg',
  },
  'quem-decide-a-nota-e-o-bloqueio': {
    src: 'https://upload.wikimedia.org/wikipedia/commons/7/75/A_Deliveroo_cyclist_in_London%2C_UK.jpg',
    alt: 'Ciclista com mochila de entrega da Deliveroo pedala por uma rua de Londres',
    assuntos: ['tecnologia-e-trabalho', 'aplicativos'],
    credit: 'Môsieur J./Wikimedia Commons (CC BY 2.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:A_Deliveroo_cyclist_in_London,_UK.jpg',
  },
  'custos-do-trabalho-por-app-quem-paga': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/21/2016_04_11_Bici_de_transport_DHL_a_Val%C3%A8ncia.jpg/1280px-2016_04_11_Bici_de_transport_DHL_a_Val%C3%A8ncia.jpg',
    alt: 'Ciclista usa uma bicicleta de carga com caixa da DHL em Valência, na Espanha',
    assuntos: ['tecnologia-e-trabalho', 'entrega'],
    credit: 'Pacopac/Wikimedia Commons (CC BY-SA 4.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:2016_04_11_Bici_de_transport_DHL_a_Val%C3%A8ncia.jpg',
  },
  'tempo-logado-e-espera-quando-o-app-paga': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/A_Takeaway_Bag_being_Delivered_through_a_Car_Window.jpg/1280px-A_Takeaway_Bag_being_Delivered_through_a_Car_Window.jpg',
    alt: 'Mão segura uma sacola de papel de comida pela janela de um carro',
    assuntos: ['tecnologia-e-trabalho', 'entrega'],
    credit: 'Meanwell Packaging/Wikimedia Commons (CC BY 2.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:A_Takeaway_Bag_being_Delivered_through_a_Car_Window.jpg',
  },
  'dados-e-vigilancia-o-que-o-app-sabe': {
    src: 'https://upload.wikimedia.org/wikipedia/commons/e/e5/Closed-circuit_television_%28CCTV%29_cameras.jpg',
    alt: 'Câmeras de segurança instaladas na borda do telhado de um prédio',
    assuntos: ['tecnologia-e-trabalho', 'vigilancia'],
    credit: 'Fourhazzy/Wikimedia Commons (CC0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Closed-circuit_television_(CCTV)_cameras.jpg',
  },
  'ia-e-automacao-os-empregos-de-quem': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9b/FANUC_6-axis_welding_robots.jpg/1280px-FANUC_6-axis_welding_robots.jpg',
    alt: 'Robôs industriais de solda de seis eixos da FANUC em uma linha de produção',
    assuntos: ['tecnologia-e-trabalho', 'automacao'],
    credit: 'Phasmatisnox/Wikimedia Commons (CC BY 3.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:FANUC_6-axis_welding_robots.jpg',
  },
  'teletrabalho-quem-paga-o-escritorio-em-casa': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/Business_woman_at_home_in_her_bedroom_working_on_her_laptop._%2851236863108%29.jpg/1280px-Business_woman_at_home_in_her_bedroom_working_on_her_laptop._%2851236863108%29.jpg',
    alt: 'Mulher trabalha em um notebook sobre a cama em casa',
    assuntos: ['tecnologia-e-trabalho', 'teletrabalho'],
    credit: 'Nenad Stojkovic/Wikimedia Commons (CC BY 2.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Business_woman_at_home_in_her_bedroom_working_on_her_laptop._(51236863108).jpg',
  },
  'imposto-de-renda-quem-paga-e-quem-deixa-de-pagar': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/Imposto_de_Renda%2C_Museu_do_Colono_%282022-368%29.jpg/1280px-Imposto_de_Renda%2C_Museu_do_Colono_%282022-368%29.jpg',
    alt: 'Comprovante histórico de cálculo de imposto de renda datado de 1966, sobre uma mesa',
    assuntos: ['tributacao', 'impostos'],
    credit: 'Ana Motta/Museu do Colono (Midiateca Capixaba)/Wikimedia Commons (CC BY-SA 4.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Imposto_de_Renda,_Museu_do_Colono_(2022-368).jpg',
  },
  'heranca-e-patrimonio-quanto-o-estado-cobra': {
    src: 'https://upload.wikimedia.org/wikipedia/commons/9/94/1931_Title_Documents_%2817238362448%29.jpg',
    alt: 'Documentos de títulos de propriedade de 1931 sobre uma mesa',
    assuntos: ['tributacao', 'patrimonio'],
    credit: 'Tony Webster/Wikimedia Commons (CC BY 2.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:1931_Title_Documents_(17238362448).jpg',
  },
  'renuncia-fiscal-e-sonegacao-o-que-se-deixa-de-arrecadar': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/df/Facturas.jpg/1280px-Facturas.jpg',
    alt: 'Conjunto de faturas e documentos fiscais sobre uma superfície clara',
    assuntos: ['tributacao', 'impostos'],
    credit: 'Voiper2010/Wikimedia Commons (CC BY-SA 4.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Facturas.jpg',
  },
  'reforma-tributaria-do-consumo-quem-ganha-com-o-cashback': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f6/Assa%C3%AD_Bangu_.jpg/1280px-Assa%C3%AD_Bangu_.jpg',
    alt: 'Bandeira do Brasil hasteada em frente ao supermercado Assaí em Bangu, no Rio de Janeiro',
    assuntos: ['tributacao', 'consumo'],
    credit: 'BielMaximo/Wikimedia Commons (CC BY-SA 3.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Assa%C3%AD_Bangu_.jpg',
  },
  'icms-e-guerra-fiscal-quem-paga-o-incentivo': {
    src: 'https://upload.wikimedia.org/wikipedia/commons/4/40/Rodovia-dos-Bandeirantes-Santa-B%C3%A1rbara-d%27Oeste-SP.JPG',
    alt: "Pista da Rodovia dos Bandeirantes em Santa Bárbara d'Oeste, interior de São Paulo",
    assuntos: ['tributacao', 'transporte'],
    credit: 'Felipeattilio/Wikimedia Commons (CC BY-SA 3.0)',
    creditUrl:
      "https://commons.wikimedia.org/wiki/File:Rodovia-dos-Bandeirantes-Santa-B%C3%A1rbara-d'Oeste-SP.JPG",
  },
  'grandes-fortunas-por-que-o-imposto-nao-existe': {
    src: 'https://upload.wikimedia.org/wikipedia/commons/9/98/1991_Alloy_Yachts_106_Maxi_Yacht_by_Don_Ramey_Logan.jpg',
    alt: 'Iate de luxo com velas erguidas no mar',
    assuntos: ['tributacao', 'riqueza'],
    credit:
      'Don Ramey Logan/Wikimedia Commons (CC BY-SA 4.0) — 1991 Alloy Yachts 106 Maxi Yacht by Don Ramey Logan.jpg',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:1991_Alloy_Yachts_106_Maxi_Yacht_by_Don_Ramey_Logan.jpg',
  },
  'bolsa-familia-quanto-pesa-na-renda': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9c/Bolsa_Fam%C3%ADlia_%2815227288778%29.jpg/1280px-Bolsa_Fam%C3%ADlia_%2815227288778%29.jpg',
    alt: 'Mulher segura um cartão do programa Bolsa Família diante do rosto',
    assuntos: ['vida-cotidiana', 'renda'],
    credit: 'Jefferson Rudy/Agência Senado/Wikimedia Commons (CC BY 2.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Bolsa_Fam%C3%ADlia_(15227288778).jpg',
  },
  'otan-quem-paga-a-conta-da-alianca-militar': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a4/Heralds-50th-NATO_%284618941079%29.jpg/1280px-Heralds-50th-NATO_%284618941079%29.jpg',
    alt: 'Militares em cerimônia dos 50 anos da Otan com bandeiras e uniformes de gala',
    assuntos: ['guerra-e-soberania', 'militar'],
    credit: 'The United States Army Band/Wikimedia Commons (CC BY 2.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Heralds-50th-NATO_(4618941079).jpg',
  },
  'cesta-basica-quanto-custa-viver': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/Ala_Supermercado_S%C3%A3o_Crist%C3%B3v%C3%A3o.jpg/1280px-Ala_Supermercado_S%C3%A3o_Crist%C3%B3v%C3%A3o.jpg',
    alt: 'Fachada amarela de um supermercado Ala com carros estacionados em frente',
    assuntos: ['custo-de-vida', 'alimentacao'],
    credit: 'KittyTeggie/Wikimedia Commons (CC0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Ala_Supermercado_S%C3%A3o_Crist%C3%B3v%C3%A3o.jpg',
  },
  'salario-real-o-reajuste-repoe-a-perda': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d0/20_Brazilian_Real_banknote_featuring_a_Golden_Lion_Tamarin_monkey.jpg/1280px-20_Brazilian_Real_banknote_featuring_a_Golden_Lion_Tamarin_monkey.jpg',
    alt: 'Cédula de 20 reais brasileiros com a imagem de um mico-leão-dourado',
    assuntos: ['custo-de-vida', 'salario'],
    credit: 'Oleg Yunakov/Wikimedia Commons (CC BY-SA 4.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:20_Brazilian_Real_banknote_featuring_a_Golden_Lion_Tamarin_monkey.jpg',
  },
  'favelas-como-o-estado-conta-e-intervem': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0e/Favela_at_Campo_Limpo%2C_Sao_Paulo.jpg/1280px-Favela_at_Campo_Limpo%2C_Sao_Paulo.jpg',
    alt: 'Casas de uma favela em Campo Limpo, em São Paulo, vistas de uma rua movimentada',
    assuntos: ['habitacao', 'moradia'],
    credit: 'Slyronit/Wikimedia Commons (CC BY-SA 4.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Favela_at_Campo_Limpo,_Sao_Paulo.jpg',
  },
  'sindicato-de-entregador-negociar-com-algoritmo': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b1/Wolt-_%C3%A9s_Foodpanda-fut%C3%A1r_%28Budapest%2C_Harminckettesek_tere%29.jpg/1280px-Wolt-_%C3%A9s_Foodpanda-fut%C3%A1r_%28Budapest%2C_Harminckettesek_tere%29.jpg',
    alt: 'Dois entregadores de aplicativo com mochilas térmicas da Wolt e da Foodpanda em uma calçada',
    assuntos: ['tecnologia-e-trabalho', 'entrega'],
    credit: 'Sir Morosus/Wikimedia Commons (CC BY-SA 4.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Wolt-_%C3%A9s_Foodpanda-fut%C3%A1r_(Budapest,_Harminckettesek_tere).jpg',
  },
  'bases-militares-quem-hospeda-a-forca-dos-eua': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/49/A_U.S._Air_Force_C-17_Globemaster_III_aircraft_assigned_to_the_37th_Airlift_Squadron_takes_off_from_Ramstein_Air_Base_in_Germany_Sept_140905-F-IM476-003.jpg/1280px-A_U.S._Air_Force_C-17_Globemaster_III_aircraft_assigned_to_the_37th_Airlift_Squadron_takes_off_from_Ramstein_Air_Base_in_Germany_Sept_140905-F-IM476-003.jpg',
    alt: 'Avião militar C-17 Globemaster III decola de uma pista ao entardecer',
    assuntos: ['guerra-e-soberania', 'militar'],
    credit: 'SrA Damon Kasberg/U.S. Air Force/Wikimedia Commons (Public domain)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:A_U.S._Air_Force_C-17_Globemaster_III_aircraft_assigned_to_the_37th_Airlift_Squadron_takes_off_from_Ramstein_Air_Base_in_Germany_Sept_140905-F-IM476-003.jpg',
  },
  'rotatividade-por-que-a-porta-gira': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/Homens_de_azul_%2814238000951%29.jpg/1280px-Homens_de_azul_%2814238000951%29.jpg',
    alt: 'Três trabalhadores de uniforme azul e capacete em um canteiro de obras',
    assuntos: ['trabalho', 'construcao'],
    credit: 'Cícero R. C. Omena/Wikimedia Commons (CC BY 2.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:Homens_de_azul_(14238000951).jpg',
  },
  'acidentes-de-transito-quem-morre-nas-ruas': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Traffic_Accident_in_Avenue_Los_Teques-Caracas.jpg/1280px-Traffic_Accident_in_Avenue_Los_Teques-Caracas.jpg',
    alt: 'Motocicleta caída na pista após acidente de trânsito em uma avenida de Caracas, com pessoas e veículos ao redor',
    assuntos: ['cidade', 'transito'],
    credit: 'Wilfredo Rodríguez (Wilfredor)/Wikimedia Commons (CC0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Traffic_Accident_in_Avenue_Los_Teques-Caracas.jpg',
  },
  'caminhar-e-pedalar-a-cidade-para-quem': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/16/Avenida_Paulista%2C_S%C3%A3o_Paulo_%283243_16%29.jpg/1280px-Avenida_Paulista%2C_S%C3%A3o_Paulo_%283243_16%29.jpg',
    alt: 'Multidão espera para atravessar na faixa de pedestres da Avenida Paulista, em São Paulo, ao anoitecer',
    assuntos: ['cidade', 'mobilidade'],
    credit: 'Wilfredo Rodríguez (Wilfredor)/Wikimedia Commons (CC0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Avenida_Paulista,_S%C3%A3o_Paulo_(3243_16).jpg',
  },
  'praca-parque-e-lazer-quem-acessa': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/63/A_park_at_Sao_Paulo.jpg/1280px-A_park_at_Sao_Paulo.jpg',
    alt: 'Parque arborizado cercado por edifícios e avenidas em São Paulo',
    assuntos: ['cidade', 'lazer'],
    credit: 'Slyronit/Wikimedia Commons (CC BY-SA 4.0)',
    creditUrl: 'https://commons.wikimedia.org/wiki/File:A_park_at_Sao_Paulo.jpg',
  },
  'quem-mora-onde-segregacao-e-distancia': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/Hillside_neighbourhood_near_the_Serra_da_Cantareira%2C_north_of_S%C3%A3o_Paulo.jpg/1280px-Hillside_neighbourhood_near_the_Serra_da_Cantareira%2C_north_of_S%C3%A3o_Paulo.jpg',
    alt: 'Casas de um bairro na encosta da Serra da Cantareira, na zona norte de São Paulo',
    assuntos: ['cidade', 'moradia'],
    credit: 'Wilfredo Rodríguez (Wilfredor)/Wikimedia Commons (CC0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Hillside_neighbourhood_near_the_Serra_da_Cantareira,_north_of_S%C3%A3o_Paulo.jpg',
  },
  'tarifa-zero-quem-paga-o-onibus': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/%C3%94nibus_do_transporte_coletivo_urbano_de_Coronel_Fabriciano_MG.JPG/1280px-%C3%94nibus_do_transporte_coletivo_urbano_de_Coronel_Fabriciano_MG.JPG',
    alt: 'Ônibus do transporte coletivo urbano parado em um ponto de Coronel Fabriciano, em Minas Gerais',
    assuntos: ['cidade', 'transporte'],
    credit: 'HVL/Wikimedia Commons (CC BY 4.0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:%C3%94nibus_do_transporte_coletivo_urbano_de_Coronel_Fabriciano_MG.JPG',
  },
  'trilhos-e-periferia-onde-o-investimento-chega': {
    src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bf/Trem_estacionado_na_Esta%C3%A7%C3%A3o_Estudantes.jpg/1280px-Trem_estacionado_na_Esta%C3%A7%C3%A3o_Estudantes.jpg',
    alt: 'Trem da CPTM com portas abertas na plataforma da Estação Estudantes',
    assuntos: ['cidade', 'transporte'],
    credit: 'Tetizeraz/Wikimedia Commons (CC0)',
    creditUrl:
      'https://commons.wikimedia.org/wiki/File:Trem_estacionado_na_Esta%C3%A7%C3%A3o_Estudantes.jpg',
  },
} as const satisfies Record<string, Photo>;

export type PhotoKey = keyof typeof photos;

export const photoKeys = Object.keys(photos) as [PhotoKey, ...PhotoKey[]];

export function getPhoto(key: PhotoKey): Photo {
  return photos[key];
}

/** Gera URL redimensionada quando a origem suporta parâmetros (Unsplash). */
export function photoUrl(photo: Photo, width: number, height?: number): string {
  if (!photo.src.startsWith('https://images.unsplash.com/')) return photo.src;
  const params = new URLSearchParams({
    w: String(width),
    q: '72',
    auto: 'format',
    fit: 'crop',
  });
  if (height) params.set('h', String(height));
  return `${photo.src}?${params}`;
}
