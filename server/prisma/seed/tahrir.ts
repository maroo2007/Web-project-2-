// Second museum for the demo (master doc 10.7 item 3). Six well-known pieces on
// display at the Egyptian Museum in Tahrir. Riddles and hints are original;
// zones are general gallery names that should be confirmed on site.

export interface SeedStop {
  id: string;
  name: string;
  zone: string;
  riddle: string;
  hint: string;
  facts: string;
  period?: string;
  material?: string;
  accept: string[];
  sources?: { title: string; url: string }[];
}

export const TAHRIR = {
  slug: 'egyptian-museum-tahrir',
  name: 'Egyptian Museum (Tahrir)',
  city: 'Cairo',
  description:
    "Egypt's first national antiquities museum, on Tahrir Square in downtown Cairo, open since 1902. Its ground floor walks from the first kings to the pyramid age. " +
    'Demo content: the riddles and gallery zones for this museum are sample data for the MuseQuest demo and still need to be checked on a visit.',
  trail: {
    title: 'Faces of the First Kings',
    description: 'Walk the ground floor from the dawn of the pharaohs to the people of the pyramid age.',
    badge: 'Faces of the First Kings',
  },
};

export const TAHRIR_STOPS: SeedStop[] = [
  {
    id: 'narmer-palette',
    name: 'Narmer Palette',
    zone: 'Ground floor, entrance hall (Early Dynastic)',
    riddle:
      'My kind was made for grinding make-up, but I was far too grand for that. On one face a king in a tall white crown strikes an enemy; on the other he wears the red crown and inspects rows of the defeated. Two long-necked beasts twist their necks around the circle at my centre. Whose palette am I?',
    hint: 'I am a flat grey-green stone slab carved for the king many call the first to rule both lands.',
    facts:
      'A two-sided siltstone palette about 64 cm tall, found at Hierakonpolis in 1897-98 by James Quibell and Frederick Green. King Narmer wears the white crown on one side and the red crown on the other, and it is often read as an early record of the union of Upper and Lower Egypt, around 3100 BC.',
    period: 'Early Dynastic Period, about 3100 BC',
    material: 'Siltstone',
    accept: ['Narmer Palette', 'narmer', 'palette of narmer', 'لوحة نارمر', 'صلاية نارمر', 'نارمر'],
    sources: [{ title: 'Wikipedia, Narmer Palette', url: 'https://en.wikipedia.org/wiki/Narmer_Palette' }],
  },
  {
    id: 'djoser-statue',
    name: 'Djoser',
    zone: 'Ground floor, Old Kingdom galleries',
    riddle:
      'For more than four thousand years I sat alone in a sealed stone room beside the first great pyramid, looking out through two small holes in the wall. Thieves dug out my crystal eyes long ago, so I stare back at you with empty sockets under a heavy wig and a royal headcloth. Who am I?',
    hint: 'My architect Imhotep built my step-shaped pyramid at Saqqara.',
    facts:
      'Painted limestone seated statue about 1.4 m tall, found in 1924-25 in the serdab beside the Step Pyramid at Saqqara, the oldest large stone building in Egypt, designed by Imhotep. A replica now sits in the serdab; the original was redisplayed on the museum ground floor.',
    period: 'Old Kingdom, 3rd Dynasty',
    material: 'Painted limestone',
    accept: ['Djoser', 'zoser', 'netjerikhet', 'statue of djoser', 'زوسر', 'جسر', 'زوسر نتجريخت'],
    sources: [{ title: 'Wikipedia, Djoser', url: 'https://en.wikipedia.org/wiki/Djoser' }],
  },
  {
    id: 'menkaure-triad',
    name: 'Menkaure Triad',
    zone: 'Ground floor, Old Kingdom galleries',
    riddle:
      'Three of us stand together in dark polished stone. In the middle is a king in the tall white crown; beside him a goddess wears cow horns around a sun disk, and on his other side a lady stands for one province of Egypt. My king built the smallest of the three great pyramids at Giza. Name him.',
    hint: 'The third and smallest pyramid at Giza belongs to my king.',
    facts:
      "Greywacke group statues found in 1908 by George Reisner in Menkaure's valley temple at Giza. Each shows the king between the goddess Hathor and a goddess standing for one of Egypt's provinces (nomes). Cairo holds three complete triads and Boston a fourth.",
    period: 'Old Kingdom, 4th Dynasty',
    material: 'Greywacke',
    accept: ['Menkaure Triad', 'menkaure', 'mycerinus', 'menkaura', 'triad of menkaure', 'منقرع', 'منكاورع', 'ثالوث منقرع'],
    sources: [{ title: 'Wikipedia, Menkaure', url: 'https://en.wikipedia.org/wiki/Menkaure' }],
  },
  {
    id: 'rahotep-nofret',
    name: 'Rahotep and Nofret',
    zone: 'Ground floor, Old Kingdom galleries',
    riddle:
      'We are a couple who have sat side by side for about 4,600 years. He has reddish-brown skin and a thin moustache; she has pale skin, a heavy wig and a band of flowers in her hair. Our inlaid eyes look so alive that the workmen who found us at Meidum are said to have run away. Who are we?',
    hint: 'He was a prince, she was his wife, and our names are painted in black beside our heads.',
    facts:
      'Two painted limestone seated statues found in 1871 by Auguste Mariette in their tomb at Meidum. Rahotep was a prince, probably a son of King Sneferu, and Nofret was his wife. Their eyes are inlaid with quartz and rock crystal.',
    period: 'Old Kingdom, 4th Dynasty',
    material: 'Painted limestone',
    accept: ['Rahotep and Nofret', 'rahotep nofret', 'rahotep', 'nofret', 'rahotep and nefret', 'رع حتب ونفرت', 'رع حتب', 'نفرت'],
    sources: [{ title: 'Wikipedia, Rahotep', url: 'https://en.wikipedia.org/wiki/Rahotep' }],
  },
  {
    id: 'seneb-family',
    name: 'Seneb and his family',
    zone: 'Ground floor, Old Kingdom galleries',
    riddle:
      "I was a short man with a tall career at the royal court. In my family portrait I sit cross-legged on a bench, my wife puts her arm around me, and our two children stand in the space where a taller man's legs would hang. Who am I?",
    hint: 'My name sounds like the old word for healthy, and I am a dwarf official from Giza.',
    facts:
      "Painted limestone group from Seneb's tomb at Giza, found by Hermann Junker in 1926-27. Seneb, a dwarf who held posts at court, sits beside his wife Senetites; their son and daughter stand below him, which balances the group.",
    period: 'Old Kingdom, 4th or 5th Dynasty',
    material: 'Painted limestone',
    accept: ['Seneb', 'seneb and his family', 'seneb family', 'dwarf seneb', 'سنب', 'القزم سنب'],
    sources: [{ title: 'Wikipedia, Seneb', url: 'https://en.wikipedia.org/wiki/Seneb' }],
  },
  {
    id: 'sheikh-el-balad',
    name: 'Sheikh el-Balad',
    zone: 'Ground floor, Old Kingdom galleries',
    riddle:
      'I am carved from wood, not stone, and I stride forward with a walking staff. When the diggers lifted me out of the sand at Saqqara they burst out laughing: I looked exactly like the headman of their own village. By what nickname have I been called ever since?',
    hint: 'My real name was Ka-aper, a priest, but my Arabic nickname means "the village chief".',
    facts:
      "A wooden statue of the lector priest Ka-aper from his tomb at Saqqara, found by Auguste Mariette's workers in 1860. They named it Sheikh el-Balad, the village headman, because it looked like their own. The eyes are inlaid with copper, quartz and crystal.",
    period: 'Old Kingdom, 5th Dynasty',
    material: 'Sycamore wood',
    accept: ['Sheikh el-Balad', 'sheikh el balad', 'shaykh al-balad', 'sheikh al balad', 'ka-aper', 'kaaper', 'شيخ البلد', 'كاعبر'],
    sources: [{ title: 'Wikipedia, Ka-aper', url: 'https://en.wikipedia.org/wiki/Ka-aper' }],
  },
];

/** Extra details for the GEM stops (gem-riddles.json has no period or material). */
export const GEM_PERIODS: Record<string, string> = {
  'hanging-obelisk': 'New Kingdom, 19th Dynasty',
  'ramesses-ii-colossus': 'New Kingdom, 19th Dynasty',
  'merneptah-column': 'New Kingdom, 19th Dynasty',
  'heracleion-king': 'Ptolemaic Period',
  'heracleion-queen': 'Ptolemaic Period',
  'senusret-i-ten': 'Middle Kingdom, 12th Dynasty',
  'senusret-iii': 'Middle Kingdom, 12th Dynasty',
  hatshepsut: 'New Kingdom, 18th Dynasty',
  'thutmose-iii': 'New Kingdom, 18th Dynasty',
  'akhenaten-head': 'New Kingdom, 18th Dynasty (Amarna Period)',
  'amenhotep-iii': 'New Kingdom, 18th Dynasty',
  'seti-i': 'New Kingdom, 19th Dynasty',
  'ramesses-iii-standard': 'New Kingdom, 20th Dynasty',
  'seti-ii-standard': 'New Kingdom, 19th Dynasty',
  caracalla: 'Roman Period, 3rd century AD',
  sekhmet: 'New Kingdom',
  ptah: 'New Kingdom',
  're-horakhty': 'New Kingdom',
  anat: 'New Kingdom',
  'amenemhat-iii-sphinx': 'Middle Kingdom, 12th Dynasty',
  khafre: 'Old Kingdom, 4th Dynasty',
  'nefer-scribe': 'Old Kingdom',
  mut: 'New Kingdom',
  'tut-guardians': 'New Kingdom, 18th Dynasty',
  selket: 'New Kingdom, 18th Dynasty',
  anubis: 'New Kingdom, 18th Dynasty',
};

/** How hard each stop is in the simulated demo activity (0 easy .. 1 hard). */
export const DIFFICULTY: Record<string, number> = {
  'merneptah-column': 0.5,
  'heracleion-queen': 0.45,
  'senusret-iii': 0.75,
  'seti-ii-standard': 0.65,
  caracalla: 0.4,
  're-horakhty': 0.55,
  anat: 0.65,
  'nefer-scribe': 0.6,
  mut: 0.4,
  'sheikh-el-balad': 0.5,
  'seneb-family': 0.45,
};

/** Stops where a visitor might type the right name with the wrong number (CLOSE). */
export const ORDINAL_STOPS = new Set([
  'ramesses-ii-colossus',
  'heracleion-king',
  'senusret-i-ten',
  'senusret-iii',
  'thutmose-iii',
  'amenhotep-iii',
  'seti-i',
  'ramesses-iii-standard',
  'seti-ii-standard',
  'amenemhat-iii-sphinx',
]);
