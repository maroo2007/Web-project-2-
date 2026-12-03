// Demo content for MuseQuest. The museums are fictional demo tenants; the
// history in the riddles is real and kept to well-established facts.
export const museums = [
  {
    slug: 'nile-valley',
    name: 'Nile Valley Museum',
    city: 'Giza',
    country: 'Egypt',
    description: 'A demo museum of pharaonic Egypt, from the first kings to the Ptolemies.',
    artifacts: [
      { code: 'NVM-001', name: 'Colossal statue of Ramesses II', era: 'New Kingdom', gallery: 'Grand Hall', description: 'Ramesses II ruled for 66 years and is often called Ramesses the Great.' },
      { code: 'NVM-002', name: 'Golden funerary mask (replica)', era: 'New Kingdom', gallery: 'Boy King Gallery', description: 'A replica of the mask found on the mummy of the young king in tomb KV62.' },
      { code: 'NVM-003', name: 'Limestone stela with the ankh', era: 'Middle Kingdom', gallery: 'Writing Room', description: 'Offering stelae often show the ankh held out to the dead.' },
      { code: 'NVM-004', name: 'Timeline wall of the kingdoms', era: 'All periods', gallery: 'Grand Staircase', description: 'Egyptologists group three thousand years of history into kingdoms and periods.' },
      { code: 'NVM-005', name: 'Heart scarab of a priest', era: 'New Kingdom', gallery: 'Afterlife Gallery', description: 'Heart scarabs were placed over the heart of the mummy.' },
      { code: 'NVM-006', name: 'Narmer Palette (cast)', era: 'Early Dynastic', gallery: 'First Kings', description: 'A ceremonial palette carved around 3100 BC.' },
      { code: 'NVM-007', name: 'Set of canopic jars', era: 'Late Period', gallery: 'Afterlife Gallery', description: 'Canopic jars held the organs removed during mummification.' },
      { code: 'NVM-008', name: 'Rosetta Stone (cast)', era: 'Ptolemaic', gallery: 'Writing Room', description: 'A decree of 196 BC that became the key to reading hieroglyphs.' },
    ],
    quests: [
      {
        title: "The Pharaoh's Secret",
        summary: 'Follow five clues across the museum and open the secret chamber.',
        difficulty: 'medium',
        steps: [
          { artifact: 'NVM-001', title: 'Dynasty of the giant', kind: 'choice', prompt: 'Ramesses II belonged to which dynasty?', hint: 'He is the most famous of the Ramesside kings of the New Kingdom.', points: 100, answers: [['18th Dynasty', false], ['19th Dynasty', true], ['20th Dynasty', false], ['26th Dynasty', false]] },
          { artifact: 'NVM-002', title: 'The boy king', kind: 'text', prompt: 'In 1922 Howard Carter found the nearly intact tomb of which king? Type his name.', hint: 'He became king as a child and his mask is solid gold.', points: 120, answers: [['tutankhamun', true], ['tutankhamen', true], ['tutankhaten', true]] },
          { artifact: 'NVM-003', title: 'The key of life', kind: 'text', prompt: 'The ankh hieroglyph stands for one idea. Type it in one word.', hint: 'Gods hold it to the nose of the king to give him breath.', points: 120, answers: [['life', true]] },
          { artifact: 'NVM-004', title: 'Ages of Egypt', kind: 'order', prompt: 'Put these ages of Egyptian history in order, earliest first.', hint: 'The pyramids of Giza belong to the earliest age in this list.', points: 160, answers: [['Old Kingdom', true], ['Middle Kingdom', true], ['New Kingdom', true], ['Late Period', true]] },
          { artifact: 'NVM-005', title: 'The rising sun', kind: 'choice', prompt: 'The scarab beetle was linked to which god of the rising sun?', hint: 'His name comes from the word for "to come into being".', points: 160, answers: [['Khepri', true], ['Anubis', false], ['Thoth', false], ['Sobek', false]] },
        ],
      },
      {
        title: 'Scribes and Stones',
        summary: 'Three riddles about how Egyptians wrote, and how we learned to read them again.',
        difficulty: 'hard',
        steps: [
          { artifact: 'NVM-006', title: 'Two lands, one crown', kind: 'choice', prompt: 'The Narmer Palette is usually read as showing what event?', hint: 'Narmer wears the white crown on one side and the red crown on the other.', points: 150, answers: [['The unification of Upper and Lower Egypt', true], ['The building of the Great Pyramid', false], ['The death of Cleopatra', false]] },
          { artifact: 'NVM-008', title: 'Three scripts', kind: 'order', prompt: 'The Rosetta Stone repeats one decree in three scripts. Order them from top to bottom of the stone.', hint: 'The sacred script sits at the top and the language of the Ptolemaic court at the bottom.', points: 200, answers: [['Hieroglyphic', true], ['Demotic', true], ['Ancient Greek', true]] },
          { artifact: 'NVM-007', title: 'Guardians of the organs', kind: 'text', prompt: 'How many canopic jars were usually placed in a burial? Type the number.', hint: 'One for each of the Four Sons of Horus.', points: 150, answers: [['4', true], ['four', true]] },
        ],
      },
    ],
  },
  {
    slug: 'pharos-maritime',
    name: 'Pharos Maritime Museum',
    city: 'Alexandria',
    country: 'Egypt',
    description: 'A demo museum of the harbour city founded by Alexander the Great.',
    artifacts: [
      { code: 'PMM-001', name: 'Model of the Pharos lighthouse', era: 'Ptolemaic', gallery: 'Harbour Hall', description: 'The lighthouse stood at the entrance of the great harbour of Alexandria.' },
      { code: 'PMM-002', name: 'Coin of Ptolemy I', era: 'Ptolemaic', gallery: 'Treasury', description: 'Ptolemy I was a general of Alexander who founded a dynasty.' },
      { code: 'PMM-003', name: 'Sunken sphinx from the harbour', era: 'Ptolemaic', gallery: 'Underwater Finds', description: 'Divers have recovered statues from the drowned royal quarter.' },
    ],
    quests: [
      {
        title: 'Light over the Harbour',
        summary: 'A short trail about the wonder that guided ships into Alexandria.',
        difficulty: 'easy',
        steps: [
          { artifact: 'PMM-001', title: 'A wonder of the world', kind: 'choice', prompt: 'The Pharos of Alexandria is counted among which famous list?', hint: 'The Great Pyramid is on the same list.', points: 80, answers: [['The Seven Wonders of the Ancient World', true], ['The Twelve Labours of Heracles', false], ['The Nine Muses', false]] },
          { artifact: 'PMM-002', title: 'Founder of a dynasty', kind: 'text', prompt: 'Ptolemy I served as a general under which conqueror? Type his first name.', hint: 'The city itself is named after him.', points: 80, answers: [['alexander', true]] },
          { artifact: 'PMM-003', title: 'Under the waves', kind: 'choice', prompt: 'Why are many statues from the royal quarter found underwater today?', hint: 'The coastline itself moved.', points: 100, answers: [['Earthquakes and subsidence sank part of the coast', true], ['They were thrown in as offerings', false], ['They fell from passing ships', false]] },
        ],
      },
    ],
  },
  {
    slug: 'nubian-heritage',
    name: 'Nubian Heritage House',
    city: 'Aswan',
    country: 'Egypt',
    description: 'A demo museum of Nubia, the land of gold on Egypt’s southern Nile.',
    artifacts: [
      { code: 'NHH-001', name: 'Model of Abu Simbel', era: 'New Kingdom', gallery: 'Temples Room', description: 'Ramesses II carved two temples into the cliffs at Abu Simbel.' },
      { code: 'NHH-002', name: 'Statue of a Kushite king', era: 'Third Intermediate Period', gallery: 'Kingdom of Kush', description: 'Kings from Kush ruled Egypt as its 25th Dynasty.' },
    ],
    quests: [
      {
        title: 'Temples that Moved',
        summary: 'Two clues about Nubia and the rescue of its monuments.',
        difficulty: 'medium',
        steps: [
          { artifact: 'NHH-001', title: 'Moving a mountain', kind: 'choice', prompt: 'In the 1960s the Abu Simbel temples were cut apart and moved. Why?', hint: 'A new dam was about to create a huge lake.', points: 120, answers: [['To save them from the lake of the Aswan High Dam', true], ['To display them in Cairo', false], ['Because of an earthquake', false]] },
          { artifact: 'NHH-002', title: 'Kings from the south', kind: 'choice', prompt: 'Kings from Kush ruled Egypt as which dynasty?', hint: 'It came just before the 26th.', points: 120, answers: [['25th Dynasty', true], ['12th Dynasty', false], ['18th Dynasty', false]] },
        ],
      },
    ],
  },
];

export const visitorNames = [
  'Nour Hassan', 'Omar Khaled', 'Laila Mostafa', 'Youssef Adel', 'Mariam Fathy', 'Karim Samir', 'Hana Ibrahim', 'Ziad Tarek',
  'Salma Reda', 'Ali Mahmoud', 'Farida Nabil', 'Mostafa Ayman', 'Jana Sherif', 'Adam Wael', 'Rana Hossam', 'Seif Magdy',
  'Malak Essam', 'Hassan Amr', 'Dina Raafat', 'Tamer Gamal', 'Lina Fouad', 'Yassin Hany', 'Habiba Osama', 'Khaled Saad',
  'Amira Lotfy', 'Marwan Yehia', 'Nada Ashraf', 'Ibrahim Zaki', 'Sara Medhat', 'Ahmed Fawzy',
];
