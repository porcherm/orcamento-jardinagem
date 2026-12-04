/**
 * Fotos do catálogo (passo Plantas). Cada item tem uma foto real em img/catalogo/<id>.jpg,
 * recortada em 240×240, tirada do Wikimedia Commons com licença livre.
 * As licenças CC BY / CC BY-SA pedem crédito ao autor: por isso a lista abaixo
 * aparece em "Créditos das fotos", no fim do passo Plantas.
 *
 * Para trocar ou incluir uma foto: salve img/catalogo/<id>.jpg, atualize a entrada aqui
 * e a lista ARQUIVOS do sw.js (o teste tests/service-worker.test.js avisa se esquecer).
 */

/** @typedef {{autor: string, licenca: string, fonte: string}} CreditoDaFoto */

/** @type {Readonly<Record<string, CreditoDaFoto>>} por id do item do catálogo */
export const FOTOS_DO_CATALOGO = Object.freeze({
  'grama-esmeralda': {
    autor: 'Michael Rivera',
    licenca: 'CC BY-SA 4.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:University_of_Georgia,_Research_and_Education_Garden_grass_3.JPG',
  },
  'grama-sao-carlos': {
    autor: 'Forest & Kim Starr',
    licenca: 'CC BY 3.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Starr_040812-0041_Axonopus_compressus.jpg',
  },
  'grama-batatais': {
    autor: '',
    licenca: 'Domínio público',
    fonte: 'https://commons.wikimedia.org/wiki/File:Paspalum_notatum.jpg',
  },
  'grama-bermuda': {
    autor: 'Bidgee',
    licenca: 'CC BY-SA 3.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Cynodon_dactylon_2.jpg',
  },
  'grama-santo-agostinho': {
    autor: 'Stickpen',
    licenca: 'Domínio público',
    fonte: 'https://commons.wikimedia.org/wiki/File:Staugustinegrass.JPG',
  },
  'grama-coreana': {
    autor: 'Gihan Jayaweera',
    licenca: 'CC BY-SA 3.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Zoysia_matrella_at_Peradeniya_Botanical_Garden.jpg',
  },
  moreia: {
    autor: 'Sanjay Acharya',
    licenca: 'CC BY-SA 4.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Fortnight_Lily_flower.jpg',
  },
  agapanto: {
    autor: 'Victorrocha',
    licenca: 'CC BY-SA 3.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Agapanthus_Postbloom.jpg',
  },
  primavera: {
    autor: 'Forest & Kim Starr',
    licenca: 'CC BY 3.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Starr_030418-0061_Bougainvillea_spectabilis.jpg',
  },
  hibisco: {
    autor: 'Andy / Andrew Fogg from near Cambridge, UK',
    licenca: 'CC BY 2.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Hibiscus_Brilliant.jpg',
  },
  clusia: {
    autor: 'Sigried',
    licenca: 'CC BY-SA 3.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Clusia_fluminensis.jpg',
  },
  buxinho: {
    autor: 'Juan de Vojníkov',
    licenca: 'CC BY-SA 3.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Vrtbovsk%C3%A1_zahrada,_buxus_prvn%C3%ADho_parteru.JPG',
  },
  azaleia: {
    autor: 'Lany pirna',
    licenca: 'CC BY-SA 4.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Rhododendron_simsii-bunga_2-Lany_pirna.jpg',
  },
  camelia: {
    autor: 'Fir0002',
    licenca: 'CC BY-SA 3.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Camellia_japonica_%27Pink_Perfection%27.jpg',
  },
  clivia: {
    autor: 'JMK',
    licenca: 'CC BY-SA 3.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Clivia_miniata,_blomme_en_vrugte,_Manie_van_der_Schijff_BT,_a.jpg',
  },
  aspidistra: {
    autor: 'KENPEI',
    licenca: 'CC BY-SA 3.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Aspidistra_elatior1.jpg',
  },
  asplenio: {
    autor: 'Obsidian Soul',
    licenca: 'CC0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Asplenium_nidus_(Bukidnon,_Philippines)_02.jpg',
  },
  samambaia: {
    autor: 'Homer Edward Price',
    licenca: 'CC BY 2.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Boston_Fern_(2873392811).png',
  },
  lanterninha: {
    autor: 'f99aq',
    licenca: 'CC BY-SA 2.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Abutilon_megapotamicum2500604731.jpg',
  },
  'topete-de-cardeal': {
    autor: 'Forestowlet',
    licenca: 'CC0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Calliandra_brevipes_01.JPG',
  },
  petunia: {
    autor: 'Rocksmoker 007',
    licenca: 'CC BY-SA 3.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:PetuniaFlower.JPG',
  },
  geranio: {
    autor: 'Andreas Dobler',
    licenca: 'CC BY-SA 3.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Pelargonium_flower.jpg',
  },
  'amor-perfeito': {
    autor: 'Osnat Ravid Amir',
    licenca: 'CC BY-SA 4.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:PansyScan_(cropped).jpg',
  },
  begonia: {
    autor: 'Dinkum',
    licenca: 'CC0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Begonia_semperflorens_1.JPG',
  },
  gazania: {
    autor: 'Alvesgaspar',
    licenca: 'CC BY 2.5',
    fonte: 'https://commons.wikimedia.org/wiki/File:Gazania_rigens-2.jpg',
  },
  zinia: {
    autor: 'Ermell',
    licenca: 'CC BY-SA 4.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Zinnienbl%C3%BCte_Zinnia_elegans_stack15_20190722-RM-7222254.jpg',
  },
  hortensia: {
    autor: 'belvedere04',
    licenca: 'CC BY 4.0',
    fonte:
      'https://commons.wikimedia.org/wiki/File:(Natural)_Hydrangea_macrophylla,_Iwafune,_Isumi,_Chiba,_Japan_2.jpg',
  },
  roseira: {
    autor: 'Roozitaa',
    licenca: 'CC BY-SA 3.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Rosa_Peace_1945.jpg',
  },
  tagetes: {
    autor: 'Joydeep',
    licenca: 'CC BY-SA 3.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Tagetes_patula_05012015_(1).jpg',
  },
  verbena: {
    autor: 'Kızıl',
    licenca: 'CC BY-SA 4.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Verbena_hybrida%E2%80%93IMG_6604_02.jpg',
  },
  'margarida-do-campo': {
    autor: 'Andrés González',
    licenca: 'CC BY-SA 3.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Aspilia_montevidensis_poster_Uruguay.jpg',
  },
  'lirio-dos-ventos': {
    autor: 'Bageense',
    licenca: 'CC BY 4.0',
    fonte:
      'https://commons.wikimedia.org/wiki/File:Carapitaia_(nome_prov._de_origem_tupi),_Zephyranthes_candida_02.jpg',
  },
  'grama-preta': {
    autor: 'Shabicht',
    licenca: 'CC0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Japonska_ka%C4%8Dja_brada.jpg',
  },
  'grama-amendoim': {
    autor: 'Vitor dos Santos',
    licenca: 'CC BY 4.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Arachis_repens_-_Vitor_dos_Santos_-_349258280.jpeg',
  },
  liriope: {
    autor: 'Qwert1234',
    licenca: 'CC BY-SA 3.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Liriope_muscari_4.JPG',
  },
  'trapoeraba-roxa': {
    autor: 'O Tupinólogo',
    licenca: 'CC BY 4.0',
    fonte:
      'https://commons.wikimedia.org/wiki/File:Trapoeraba-roxa_(do_tupi_*tarapoeraba)_em_Bag%C3%A9,_RS,_Brasil_-_55378584901.jpg',
  },
  'bacopa-amarela': {
    autor: 'Nativeplants garden',
    licenca: 'CC BY-SA 4.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Mecardonia_procumbens_2.jpg',
  },
  'verbena-vermelha': {
    autor: 'Diego Delso',
    licenca: 'CC BY-SA 3.0',
    fonte:
      'https://commons.wikimedia.org/wiki/File:Margarita_punz%C3%B3_(Glandularia_peruviana),_jard%C3%ADn_del_molino,_Sierra_de_San_Felipe,_Set%C3%BAbal,_Portugal,_2012-05-11,_DD_0201.JPG',
  },
  'capim-barba-de-bode': {
    autor: 'Denibranco',
    licenca: 'CC BY-SA 4.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Capim-barba-de-bode.jpg',
  },
  'falso-iris-azul': {
    autor: 'Vitorperrut555',
    licenca: 'CC BY-SA 4.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Neomarica_caerulea_in_Nova_Friburgo.jpg',
  },
  'casca-de-pinus': {
    autor: 'Luksongm MWLLOPPEE',
    licenca: 'CC0',
    fonte:
      'https://commons.wikimedia.org/wiki/File:HK_%E4%B8%AD%E7%92%B0_Central_%E6%B0%91%E8%80%80%E8%A1%97_Man_Yiu_Street_%E6%81%92%E5%9F%BA%E5%9C%B0%E7%94%A2_Henderson_Land_Development_Central_Yards_%E8%A1%8C%E4%BA%BA%E5%A4%A9%E6%A9%8B_footbridge_pine_bark_chips_texture_March_2026_N13P_01.jpg',
  },
  'pedras-decorativas': {
    autor: 'Z3lvs',
    licenca: 'CC0',
    fonte:
      'https://commons.wikimedia.org/wiki/File:Gravel_court_with_moss-covered_stones,_Sand_and_Stone_Garden,_Portland_Japanese_Garden.jpg',
  },
  'seixos-naturais': {
    autor: 'Sovxx',
    licenca: 'CC BY-SA 4.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Gravel_in_river_in_Alaska.jpg',
  },
  'brita-branca': {
    autor: 'Shixart1985',
    licenca: 'CC BY 2.0',
    fonte:
      'https://commons.wikimedia.org/wiki/File:A_vibrant_garden_corner_showcases_neatly_trimmed_bushes_surrounded_by_white_stones_and_mulch.jpg',
  },
  'terra-vegetal': {
    autor: 'Shixart1985',
    licenca: 'CC BY 2.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Child_hand_are_holding_black_garden_soil_in_closeup.jpg',
  },
  substrato: {
    autor: 'Neslihan Gunaydin',
    licenca: 'CC0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Trowel.jpg',
  },
  'humus-de-minhoca': {
    autor: 'Red58bill',
    licenca: 'CC BY 3.0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Worm.casts.jpg',
  },
  'adubo-organico': {
    autor: 'Ksd5',
    licenca: 'CC0',
    fonte: 'https://commons.wikimedia.org/wiki/File:Compost_pile.JPG',
  },
});

/** @param {string} id @returns {string|null} caminho da foto, ou null se o item não tem foto */
export const caminhoDaFoto = (id) => (Object.hasOwn(FOTOS_DO_CATALOGO, id) ? `img/catalogo/${id}.jpg` : null);
