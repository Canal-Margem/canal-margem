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
