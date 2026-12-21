// Ficha técnica "Padrão Técnico" de cada peça: como é feita e quais materiais usa.
// Indexada pelo slug do produto; categorias servem de fallback para peças novas.

export interface CraftRow {
  label: string;
  detail: string;
  tag: string;
}

const BY_SLUG: Record<string, CraftRow[]> = {
  'jaqueta-bomber-scorpio-obsidian': [
    { label: 'Nylon Balístico Italiano 280g', detail: 'Tecido acetinado de alta tenacidade, resistente a abrasão e com corte arquitetural.', tag: 'Têxtil' },
    { label: 'Forro Cetim Crimson', detail: 'Forro integral em cetim vermelho-escorpião para deslizar fácil sobre outras camadas.', tag: 'Forro' },
    { label: 'Zíper Gunmetal Bidirecional', detail: 'Ferragem metálica escovada que abre por cima e por baixo para ajustar o caimento.', tag: 'Ferragem' },
    { label: 'Bordado Tonal nas Costas', detail: 'Emblema BACCHI bordado tom sobre tom e bolso utilitário com zíper na manga.', tag: 'Acabamento' },
  ],
  'jaqueta-couro-moto-veneno': [
    { label: 'Couro Full-Grain Bovino', detail: 'Camada superior íntegra da pele, que ganha pátina e caráter com o uso.', tag: 'Couro' },
    { label: 'Curtimento Vegetal Matte', detail: 'Processo com taninos naturais e acabamento fosco profundo, sem brilho plástico.', tag: 'Ateliê' },
    { label: 'Ferragens Zamac Black', detail: 'Zíperes e botões em liga de zinco com acabamento preto fosco escovado.', tag: 'Ferragem' },
    { label: 'Recortes Ergonômicos', detail: 'Painéis anatômicos nos ombros e pesponto oculto carmesim na gola interna.', tag: 'Modelagem' },
  ],
  'moletom-heavyweight-nocturne-520g': [
    { label: 'Algodão Egípcio 520gsm', detail: 'Fibra longa em gramatura ultra-pesada, peluciada por dentro para toque macio.', tag: 'Têxtil' },
    { label: 'Capuz Duplo Estruturado', detail: 'Duas camadas de malha que mantêm a forma do capuz sem precisar de cordão.', tag: 'Modelagem' },
    { label: 'Barra Canelada Firme', detail: 'Ribana de alta recuperação nos punhos e na barra que não laceia com o tempo.', tag: 'Acabamento' },
    { label: 'Bordado em Alto Relevo', detail: 'Assinatura do escorpião BACCHI bordada em relevo no peito.', tag: 'Detalhe' },
  ],
  'camiseta-oversized-scorpion-crest': [
    { label: 'Algodão Pima Peruano 280g', detail: 'Fio extra-longo pré-encolhido, com toque sedoso e pouca formação de bolinhas.', tag: 'Têxtil' },
    { label: 'Gola Canelada de 3cm', detail: 'Gola alta em ribana reforçada que não deforma nem abre após as lavagens.', tag: 'Acabamento' },
    { label: 'Modelagem Oversized', detail: 'Ombro caído e corpo amplo estruturado, a silhueta signature da marca.', tag: 'Modelagem' },
    { label: 'Silk Emborrachado HD', detail: 'Estampa do Escorpião Carmesim em silk de alta definição com toque emborrachado.', tag: 'Estampa' },
  ],
  'camiseta-boxy-knit-aracnideo': [
    { label: 'Algodão Mercerizado 78%', detail: 'Fio tratado para mais brilho, resistência e cor mais profunda.', tag: 'Têxtil' },
    { label: 'Poliamida Técnica 22%', detail: 'Fibra que dá estrutura à malha, evita amassados e acelera a secagem.', tag: 'Performance' },
    { label: 'Textura Micro-Waffle', detail: 'Malha tricotada em relevo que respira e mantém o toque frio na pele.', tag: 'Tricô' },
    { label: 'Corte Boxy Cropped', detail: 'Ombro levemente deslocado e etiqueta metálica vermelha aplicada na barra.', tag: 'Modelagem' },
  ],
  'camiseta-manga-longa-eclipse': [
    { label: 'Algodão Modal 95%', detail: 'Jersey pesado de toque fluido que acompanha o corpo como segunda pele.', tag: 'Têxtil' },
    { label: 'Elastano Premium 5%', detail: 'Elasticidade em quatro direções com recuperação total da forma.', tag: 'Performance' },
    { label: 'Costura Flatlock Carmesim', detail: 'Costuras planas aparentes em fio vermelho, sem atrito na pele.', tag: 'Ateliê' },
    { label: 'Ideal para Sobreposição', detail: 'Manga longa ajustada que fica bem sozinha ou por baixo de jaquetas.', tag: 'Styling' },
  ],
  'bota-combat-monolith-sole': [
    { label: 'Couro Box Italiano', detail: 'Cabedal em couro box preto polido, firme e fácil de manter brilhando.', tag: 'Couro' },
    { label: 'Solado Tratorado 4.5cm', detail: 'Borracha de alta densidade com cravos profundos para aderência em qualquer piso.', tag: 'Solado' },
    { label: 'Zíper Lateral Oculto', detail: 'Calce rápido sem desamarrar, escondido na costura lateral do cano.', tag: 'Função' },
    { label: 'Puxador Vermelho BACCHI', detail: 'Alça traseira reforçada com detalhe na cor assinatura da marca.', tag: 'Detalhe' },
  ],
  'sneaker-low-top-phantom-v2': [
    { label: 'Nobuck Premium', detail: 'Couro lixado de toque aveludado nas áreas de estrutura do cabedal.', tag: 'Couro' },
    { label: 'Mesh Balístico', detail: 'Painéis de tela técnica resistente que garantem ventilação durante o dia.', tag: 'Têxtil' },
    { label: 'Entressola EVA Sculpted', detail: 'Amortecimento de alta densidade com desenho escultórico e leve.', tag: 'Conforto' },
    { label: 'Assinatura no Calcanhar', detail: 'Detalhe vermelho BACCHI aplicado no contraforte traseiro.', tag: 'Detalhe' },
  ],
  'bolsa-crossbody-tactical-leather': [
    { label: 'Couro Granulado Impermeável', detail: 'Couro com textura granulada e tratamento que repele água e manchas.', tag: 'Couro' },
    { label: 'Fivela Magnética Fidlock', detail: 'Engate rápido em alumínio anodizado que fecha com uma mão só.', tag: 'Ferragem' },
    { label: 'Interior Acolchoado', detail: 'Compartimento interno protegido e forrado em vermelho escarlate.', tag: 'Forro' },
    { label: 'Bolso Antifurto', detail: 'Bolso traseiro escondido junto ao corpo para documentos e celular.', tag: 'Função' },
  ],
  'anel-signet-escorpiao-prata-negra': [
    { label: 'Prata 925 Maciça', detail: 'Peça fundida inteira em prata de lei, sem partes ocas.', tag: 'Metal' },
    { label: 'Banho de Ródio Negro', detail: 'Camada de ródio escovado que escurece a prata e protege contra oxidação.', tag: 'Acabamento' },
    { label: 'Baixo-Relevo do Escorpião', detail: 'Emblema BACCHI gravado em baixo-relevo na face do signet.', tag: 'Ourivesaria' },
    { label: 'Esmalte Carmesim', detail: 'Ponto esmaltado à mão em vermelho e aro polido internamente para conforto.', tag: 'Detalhe' },
  ],
  'oculos-sol-noctis-acetato': [
    { label: 'Acetato Mazzucchelli', detail: 'Acetato italiano em preto absoluto, esculpido e polido à mão.', tag: 'Armação' },
    { label: 'Lentes Escuras UV400', detail: 'Bloqueio total de raios UVA e UVB com leve reflexo carmesim.', tag: 'Proteção' },
    { label: 'Armação Geométrica', detail: 'Desenho angular que mantém a proporção em diferentes formatos de rosto.', tag: 'Design' },
    { label: 'Case Rígido em Couro', detail: 'Acompanha estojo rígido em couro preto para transporte seguro.', tag: 'Acessório' },
  ],
};

const BY_CATEGORY: Record<string, CraftRow[]> = {
  jaquetas: [
    { label: 'Matéria-prima Selecionada', detail: 'Tecidos e couros escolhidos para caimento estruturado e durabilidade.', tag: 'Têxtil' },
    { label: 'Ferragens Escovadas', detail: 'Zíperes e botões metálicos com acabamento fosco.', tag: 'Ferragem' },
  ],
  camisetas: [
    { label: 'Algodão de Fibra Longa', detail: 'Malha pré-encolhida que mantém forma e cor após as lavagens.', tag: 'Têxtil' },
    { label: 'Gola Reforçada', detail: 'Ribana de alta recuperação que não deforma com o uso.', tag: 'Acabamento' },
  ],
  calcados: [
    { label: 'Cabedal Premium', detail: 'Couros e telas técnicas resistentes ao uso diário.', tag: 'Couro' },
    { label: 'Solado de Alta Densidade', detail: 'Amortecimento e aderência pensados para longas jornadas.', tag: 'Solado' },
  ],
  acessorios: [
    { label: 'Materiais Nobres', detail: 'Metais, couros e acetatos escolhidos para durar.', tag: 'Ateliê' },
    { label: 'Acabamento Manual', detail: 'Detalhes finalizados à mão com a assinatura carmesim BACCHI.', tag: 'Detalhe' },
  ],
};

export function getCraftRows(slug: string, category: string): CraftRow[] {
  return BY_SLUG[slug] ?? BY_CATEGORY[category] ?? [];
}
