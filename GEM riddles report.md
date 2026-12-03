# MuseQuest at the GEM: statues and riddles

Research for the MuseQuest trails at the Grand Egyptian Museum in Giza. The museum opened officially on 1 November 2025. Each stop is one statue or monument. The player stands in front of it, reads the riddle, and types the statue's name. The facts in each riddle are on the piece itself or on its label, so a player who looks closely can solve it.

There are 26 stops in three trails. The same data is in `gem-riddles.json` in this folder, ready to load into the site.

## Before you build

The Grand Staircase holds around 60 large pieces, and the most detailed public list of them is a visitor review from March 2024. The museum has moved things since the full opening. Stops marked **check** have a confirmed GEM location in at least one source, but the exact spot (or whether it is still out) should be confirmed in person. One visit with phones taking photos of each label would settle all of them. Stops marked **high** are confirmed by several sources.

Two pieces need extra care. The Anubis Shrine was in the Tahrir museum until the Tutankhamun collection moved, and no source I found shows it in the GEM rooms by name. The Amun and Mut dyad I found details for is catalogued at the Tahrir museum; Wikipedia lists a Karnak dyad of the pair at the GEM, which is probably the same piece.

## Answer matching

- Lowercase, trim, remove punctuation and the words: the, king, queen, god, goddess, statue, of.
- Treat 'ii' and '2', 'iii' and '3' as the same, and Ramses/Ramesses/Rameses as the same.
- Arabic: remove diacritics and treat أ/إ/آ/ا as the same letter.
- If the player gets the name right but the number wrong (Ramesses II on the Ramesses III stop), say 'Close, which one?' instead of 'Wrong'.

Every stop has an `accept` list with English spellings and Arabic names. Several kings share a name (Ramesses II and III, Senusret I and III, Seti I and II), so the number has to match.

## Trail 1: Welcome to the GEM

Start outside under the floating obelisk and meet the giants of the Grand Hall.

### 1.1 The Hanging Obelisk

Where: Entrance plaza (outside). Confidence: **high**.

> Most of my kind stand on the ground. I float above it on four columns, and you can walk right underneath me. Look down through the glass at my base and you'll see a king's name that stayed hidden for thousands of years. What am I?

Hint (costs the bonus): I'm a tall, pointed stone pillar that came here from Tanis in the Delta.

Answer: **The Hanging Obelisk**. Also accept: hanging obelisk, obelisk, obelisk of ramesses ii, obelisk of ramses ii, المسلة المعلقة, المسلة, مسلة.

About the piece: Pink granite, about 16 m tall and about 87 tons. Made for Ramesses II and brought from Tanis (San el-Hagar, Sharqia), where it lay broken in two. His cartouche on the base is shown under a glass floor.

Sources: [Scientific Reports (2023), the world's first elevated obelisk](https://www.nature.com/articles/s41598-023-29092-z); [My Egypt Travel, top artifacts beyond Tutankhamun](https://www.myegypttravel.com/egypt-travel-tips-expert-advice-essential-guides/top-10-must-see-artifacts-at-the-grand-egyptian-museum-beyond-tutankhamun/); [The Past, visiting the GEM main galleries](https://the-past.com/review/travel/the-grand-egyptian-museum-visiting-the-main-galleries/)

### 1.2 Ramesses II

Where: Grand Hall (atrium). Confidence: **high**.

> I was found in six pieces at Memphis in 1820. In 1955 they put me back together and stood me in front of Cairo's main train station, and that square still carries my name. In 2006 I crossed the city standing up on two trucks, and this museum was built around me. Who am I?

Hint (costs the bonus): The square in front of Ramses railway station is named after me.

Answer: **Ramesses II**. Also accept: ramesses ii, ramses ii, rameses ii, ramesses, ramses, ramses the great, ramesses the great, رمسيس الثاني, رمسيس.

About the piece: Red granite, about 11 m tall, about 83 tons, around 3,200 years old. Found at Mit Rahina (ancient Memphis), moved to Bab al-Hadid / Ramses Square, then to Giza in 2006, then into the GEM atrium in January 2018.

Sources: [National Geographic, moving the Ramses colossus](https://www.nationalgeographic.com/history/article/colossus-ramses-statue-move-cairo-egypt-museum); [Wikipedia, Statue of Ramesses II](https://en.wikipedia.org/wiki/Statue_of_Ramesses_II); [Wikipedia, Grand Egyptian Museum](https://en.wikipedia.org/wiki/Grand_Egyptian_Museum)

### 1.3 Merneptah

Where: Grand Hall. Confidence: **check**.

> My father ruled for 66 years and had so many sons that I was only number thirteen, yet I'm the one who became king. This pink granite column from Heliopolis celebrates my win over the Libyans. Who am I?

Hint (costs the bonus): My father is the giant standing in this hall. My name starts with Mer-.

Answer: **Merneptah**. Also accept: merneptah, merenptah, mernptah, مرنبتاح, مرنپتاح.

About the piece: Victory column of Merneptah, pink granite, 5.6 m tall, from Heliopolis. It stood at the Cairo Citadel before moving to the GEM.

Sources: [Egyptian Gazette, GEM's epic journey part 3](https://egyptian-gazette.com/egypt/gems-epic-journey-part-3-of-6-majestic-welcome-from-king-ramses-ii/)

### 1.4 Ptolemy II

Where: Grand Hall. Confidence: **check**.

> I spent more than a thousand years under the sea off Abu Qir, until divers pulled me out of the sunken city of Thonis-Heracleion in 2000. Nothing carved on me says who I am, but the experts' best guess is the Greek-blooded king of Egypt who married his own sister. Who am I?

Hint (costs the bonus): My family came to power after Alexander the Great died. My name starts with Ptol-.

Answer: **Ptolemy II**. Also accept: ptolemy ii, ptolemy, ptolemy philadelphus, ptolemy ii philadelphus, بطليموس الثاني, بطليموس.

About the piece: Granite, about 5 m tall, no inscription. Found in Abu Qir Bay about 6.5 km off Alexandria by Franck Goddio's team (IEASM) with the Egyptian ministry. Toured Europe and the US from 2016. Probably Ptolemy II Philadelphus.

Sources: [Egypt Today, two royal statues placed at the GEM](https://www.egypttoday.com/Article/4/91289/Two-royal-statues-placed-in-GEM's-Great-Staircase); [Hilti Foundation, Thonis-Heracleion statues at the GEM](https://hiltifoundation.org/stories/goddios-finds-on-display-gem); [Egyptian Gazette, GEM's epic journey part 3](https://egyptian-gazette.com/egypt/gems-epic-journey-part-3-of-6-majestic-welcome-from-king-ramses-ii/)

### 1.5 Arsinoe II

Where: Grand Hall. Confidence: **check**.

> I came out of the sea next to my husband, who was also my brother. On my head: a sun disk, two feathers and two cow horns, the crown of the goddess Isis. My left foot steps forward under a dress so thin you can see through it. Who am I?

Hint (costs the bonus): Look at the queen next to Ptolemy II. My name starts with Ars-.

Answer: **Arsinoe II**. Also accept: arsinoe ii, arsinoe, arsinoë, arsinoe ii philadelphus, أرسينوي الثانية, أرسينوي, ارسينوي.

About the piece: Granite, about 4.9 m tall, from Thonis-Heracleion. Shown dressed as Isis. Probably Arsinoe II, who was worshipped as a protector of sailors.

Sources: [Egypt Today, two royal statues placed at the GEM](https://www.egypttoday.com/Article/4/91289/Two-royal-statues-placed-in-GEM's-Great-Staircase); [Egyptian Gazette, GEM's epic journey part 3](https://egyptian-gazette.com/egypt/gems-epic-journey-part-3-of-6-majestic-welcome-from-king-ramses-ii/)

## Trail 2: Kings on the Stairs

Climb the Grand Staircase from the Middle Kingdom to Rome, then meet the gods on the upper landings.

### 2.1 Senusret I

Where: Grand Staircase, royal image section. Confidence: **high**.

> Count me: there are ten of me here, all seated, all the same young king, set out in a triangle of four, three, two and one. Diggers found all ten together in a pit by my pyramid temple at Lisht in 1894. Who am I?

Hint (costs the bonus): Middle Kingdom, and I'm the first king with this name.

Answer: **Senusret I**. Also accept: senusret i, senwosret i, sesostris i, senusert i, سنوسرت الأول, سنوسرت.

About the piece: Ten seated limestone statues, each a little different. Found at Lisht in 1894, moved to the Tahrir museum in 1895 and to the GEM in May 2020.

Sources: [Egypt Today, GEM receives 10 statues of Senusret I](https://www.egypttoday.com/Article/4/87891/Grand-Egyptian-Museum-receives-346-artefacts-including-10-statues-of); [Hannah Pethen, Grand Staircase review (2024)](https://hannahpethen.com/2024/03/28/grand-egyptian-museum-grand-staircase-review/); [My Egypt Travel, top artifacts beyond Tutankhamun](https://www.myegypttravel.com/egypt-travel-tips-expert-advice-essential-guides/top-10-must-see-artifacts-at-the-grand-egyptian-museum-beyond-tutankhamun/)

### 2.2 Senusret III

Where: Grand Staircase, royal image section. Confidence: **check**.

> Find the king standing between two giants who sit. My portraits are famous for a tired face with heavy eyelids, and I pushed Egypt's border far south into Nubia. Who am I?

Hint (costs the bonus): Same family name as the ten statues near me, but I'm number three.

Answer: **Senusret III**. Also accept: senusret iii, senwosret iii, sesostris iii, senusert iii, سنوسرت الثالث.

About the piece: Standing statue of Senusret III placed between a colossal seated pair of a late Middle Kingdom king (Senusret III or Amenemhat IV). Ramesses II later took that pair for himself, and Merneptah's cartouches are on it.

Sources: [Hannah Pethen, Grand Staircase review (2024)](https://hannahpethen.com/2024/03/28/grand-egyptian-museum-grand-staircase-review/); [Egyptian Gazette, GEM's epic journey part 3](https://egyptian-gazette.com/egypt/gems-epic-journey-part-3-of-6-majestic-welcome-from-king-ramses-ii/)

### 2.3 Hatshepsut

Where: Grand Staircase, royal image section. Confidence: **high**.

> I was a woman who ruled Egypt as king, so my sculptors gave me a king's kilt and a false beard. After I died someone tried to wipe me out of history, and one of my statues on these stairs now carries his name. Who am I?

Hint (costs the bonus): My temple is cut into the cliffs at Deir el-Bahari in Luxor.

Answer: **Hatshepsut**. Also accept: hatshepsut, hatshepset, hatchepsut, حتشبسوت.

About the piece: 18th Dynasty, ruled around 1470 BCE. Her statue stands on a tall plinth so its headdress rises above Thutmose III's. A statue next to it was carved for her and later reinscribed for Thutmose III.

Sources: [Hannah Pethen, Grand Staircase review (2024)](https://hannahpethen.com/2024/03/28/grand-egyptian-museum-grand-staircase-review/); [National Geographic, 5 highlights of the GEM](https://www.nationalgeographic.com/travel/article/highlights-of-egypts-new-grand-egyptian-museum); [My Egypt Travel, top artifacts beyond Tutankhamun](https://www.myegypttravel.com/egypt-travel-tips-expert-advice-essential-guides/top-10-must-see-artifacts-at-the-grand-egyptian-museum-beyond-tutankhamun/)

### 2.4 Thutmose III

Where: Grand Staircase, royal image section. Confidence: **check**.

> I was a little boy when I became king, so my stepmother ruled beside me for about twenty years. Then I became Egypt's greatest general. You'll find me seated here, and also on a statue that was first made for her. Who am I?

Hint (costs the bonus): My stepmother is Hatshepsut. My name starts with Thut-.

Answer: **Thutmose III**. Also accept: thutmose iii, tuthmosis iii, thutmosis iii, thutmose, تحتمس الثالث, تحتمس.

About the piece: Seated statue on the right side of the staircase, plus a statue first carved for Hatshepsut and reinscribed for him.

Sources: [Hannah Pethen, Grand Staircase review (2024)](https://hannahpethen.com/2024/03/28/grand-egyptian-museum-grand-staircase-review/)

### 2.5 Akhenaten

Where: Grand Staircase, royal image section. Confidence: **high**.

> Long face, long chin, full lips. I pushed aside Egypt's many gods for a single sun disk and moved the capital to a brand-new city in the desert. Only my giant head is here, lit from below. Who am I?

Hint (costs the bonus): My city was Amarna, and my wife was Nefertiti.

Answer: **Akhenaten**. Also accept: akhenaten, akhenaton, amenhotep iv, ikhnaton, إخناتون, اخناتون.

About the piece: Colossal head of Akhenaten, set apart from the other royal statues on the staircase and lit by LEDs from below.

Sources: [Hannah Pethen, Grand Staircase review (2024)](https://hannahpethen.com/2024/03/28/grand-egyptian-museum-grand-staircase-review/); [The Past, visiting the GEM main galleries](https://the-past.com/review/travel/the-grand-egyptian-museum-visiting-the-main-galleries/); [Cairo 360, the GEM staircase](https://www.cairo360.com/article/arts-culture/aligning-with-royal-demands-a-voyage-through-the-grand-egyptian-museums-staircase/)

### 2.6 Amenhotep III

Where: Grand Staircase, royal image section. Confidence: **check**.

> I sit here in black granite. I was Akhenaten's father, and the two huge seated giants that tourists in Luxor call the Colossi of Memnon are really me, guarding what's left of my temple. Who am I?

Hint (costs the bonus): Amen-something, the third. My wife was Queen Tiye.

Answer: **Amenhotep III**. Also accept: amenhotep iii, amenophis iii, amenhotep, أمنحتب الثالث, امنحتب الثالث.

About the piece: Black granite seated statue on the staircase. His mortuary temple was at Kom el-Hetan on Luxor's west bank.

Sources: [Hannah Pethen, Grand Staircase review (2024)](https://hannahpethen.com/2024/03/28/grand-egyptian-museum-grand-staircase-review/); [Cairo 360, the GEM staircase](https://www.cairo360.com/article/arts-culture/aligning-with-royal-demands-a-voyage-through-the-grand-egyptian-museums-staircase/)

### 2.7 Seti I

Where: Grand Staircase. Confidence: **check**.

> I'm carved in pink granite here. My tomb is the longest in the Valley of the Kings and one of the most beautifully painted, and my son grew up to be the giant waiting for you in the Grand Hall. Who am I?

Hint (costs the bonus): My son is Ramesses II.

Answer: **Seti I**. Also accept: seti i, sethi i, seti, sethos i, سيتي الأول, سيتي.

About the piece: Pink granite statue of Seti I in the staircase's royal section.

Sources: [Egyptian Gazette, GEM's epic journey part 3](https://egyptian-gazette.com/egypt/gems-epic-journey-part-3-of-6-majestic-welcome-from-king-ramses-ii/); [Cairo 360, the GEM staircase](https://www.cairo360.com/article/arts-culture/aligning-with-royal-demands-a-voyage-through-the-grand-egyptian-museums-staircase/)

### 2.8 Ramesses III

Where: Grand Staircase, royal image section. Confidence: **check**.

> I'm holding a tall pole topped with a god's emblem. In my reign I beat back the Sea Peoples, and later some of the women and officials of my own palace plotted to kill me. Who am I?

Hint (costs the bonus): Same name as the giant in the Grand Hall, but I'm number three.

Answer: **Ramesses III**. Also accept: ramesses iii, ramses iii, rameses iii, رمسيس الثالث.

About the piece: One of three Ramesside standard-bearer statues on the staircase (with Merneptah and Seti II).

Sources: [Hannah Pethen, Grand Staircase review (2024)](https://hannahpethen.com/2024/03/28/grand-egyptian-museum-grand-staircase-review/)

### 2.9 Seti II

Where: Grand Staircase, royal image section. Confidence: **check**.

> I'm a standard bearer too, but this statue was first made for a rival called Amenmesse. I had my name carved on it afterwards. My father was Merneptah and my grandfather was Ramesses II. Who am I?

Hint (costs the bonus): I share my name with Ramesses II's father, but I'm number two.

Answer: **Seti II**. Also accept: seti ii, sethi ii, sethos ii, سيتي الثاني.

About the piece: Standard-bearer statue at the front of the group, usurped from Amenmesse.

Sources: [Hannah Pethen, Grand Staircase review (2024)](https://hannahpethen.com/2024/03/28/grand-egyptian-museum-grand-staircase-review/)

### 2.10 Caracalla

Where: Grand Staircase, royal image section. Confidence: **check**.

> I wasn't Egyptian, and I never wore this crown in real life. I was a Roman emperor, but here they carved me as a pharaoh. In Rome you can still visit the huge public baths with my name on them. Who am I?

Hint (costs the bonus): The latest king on the staircase. My name starts with Car-.

Answer: **Caracalla**. Also accept: caracalla, emperor caracalla, كاراكلا, كركلا.

About the piece: Statue of the Roman emperor Caracalla (ruled 198 to 217 CE) shown as a pharaoh.

Sources: [Hannah Pethen, Grand Staircase review (2024)](https://hannahpethen.com/2024/03/28/grand-egyptian-museum-grand-staircase-review/)

### 2.11 Sekhmet

Where: Grand Staircase, king and the gods section. Confidence: **check**.

> Woman's body, lioness's head. When Ra got angry with people he sent me to punish them, and the only way to stop me was to get me drunk on beer dyed red like blood. Here I sit between two statues of my husband. Who am I?

Hint (costs the bonus): Goddess of war and of healing, wife of Ptah.

Answer: **Sekhmet**. Also accept: sekhmet, sakhmet, sachmet, سخمت.

About the piece: Seated granite Sekhmet between two colossal Ptah statues. A second seated Sekhmet from Kom el-Hetan stands behind the second landing.

Sources: [Hannah Pethen, Grand Staircase review (2024)](https://hannahpethen.com/2024/03/28/grand-egyptian-museum-grand-staircase-review/); [Cairo 360, the GEM staircase](https://www.cairo360.com/article/arts-culture/aligning-with-royal-demands-a-voyage-through-the-grand-egyptian-museums-staircase/)

### 2.12 Ptah

Where: Grand Staircase, king and the gods section. Confidence: **check**.

> I'm the god of Memphis and the patron of builders and craftsmen. I wear a tight skullcap and hold a staff, and there are two of me here with my lioness wife sitting between us. Who am I?

Hint (costs the bonus): Four letters, starts with P.

Answer: **Ptah**. Also accept: ptah, بتاح.

About the piece: Two colossal Ptah statues from Memphis (Mit Rahina). The Egyptian Gazette also mentions a sandstone Ptah.

Sources: [Hannah Pethen, Grand Staircase review (2024)](https://hannahpethen.com/2024/03/28/grand-egyptian-museum-grand-staircase-review/); [Egyptian Gazette, GEM's epic journey part 3](https://egyptian-gazette.com/egypt/gems-epic-journey-part-3-of-6-majestic-welcome-from-king-ramses-ii/); [Cairo 360, the GEM staircase](https://www.cairo360.com/article/arts-culture/aligning-with-royal-demands-a-voyage-through-the-grand-egyptian-museums-staircase/)

### 2.13 Re-Horakhty

Where: Grand Staircase, king and the gods section. Confidence: **check**.

> I'm the sun god in falcon form, and my name means 'Ra, Horus of the two horizons'. In this pair statue from Kom el-Hetan I share the stone with Amenhotep III. Who am I?

Hint (costs the bonus): My name joins Ra and Horus.

Answer: **Re-Horakhty**. Also accept: re-horakhty, ra-horakhty, re horakhty, ra horakhty, rehorakhty, raharakhty, horakhty, رع حور آختي, رع حور اختي.

About the piece: Pair statue of Amenhotep III and Re-Horakhty from Kom el-Hetan.

Sources: [Hannah Pethen, Grand Staircase review (2024)](https://hannahpethen.com/2024/03/28/grand-egyptian-museum-grand-staircase-review/); [Cairo 360, the GEM staircase](https://www.cairo360.com/article/arts-culture/aligning-with-royal-demands-a-voyage-through-the-grand-egyptian-museums-staircase/)

### 2.14 Anat

Where: Grand Staircase, king and the gods section. Confidence: **check**.

> I'm a warrior goddess who came to Egypt from Canaan and Syria. Ramesses II liked me so much that he named one of his daughters 'daughter of me'. Here I sit beside him in a pair statue from Tanis. Who am I?

Hint (costs the bonus): His daughter was called Bint-...

Answer: **Anat**. Also accept: anat, anath, عنات.

About the piece: Pair statue of Ramesses II and the goddess Anat from Tanis. His daughter Bintanat's name means 'daughter of Anat'.

Sources: [Hannah Pethen, Grand Staircase review (2024)](https://hannahpethen.com/2024/03/28/grand-egyptian-museum-grand-staircase-review/)

### 2.15 Amenemhat III

Where: Grand Staircase. Confidence: **high**.

> Lion's body, king's face, all cut from one block of black granite. My pyramid temple at Hawara had so many rooms that Greek visitors called it the Labyrinth. Who am I?

Hint (costs the bonus): Middle Kingdom, Amen-em-something, the third.

Answer: **Amenemhat III**. Also accept: amenemhat iii, amenemhet iii, amenemes iii, أمنمحات الثالث, امنمحات الثالث.

About the piece: Black granite sphinx of Amenemhat III, carved from a single block.

Sources: [My Egypt Travel, top artifacts beyond Tutankhamun](https://www.myegypttravel.com/egypt-travel-tips-expert-advice-essential-guides/top-10-must-see-artifacts-at-the-grand-egyptian-museum-beyond-tutankhamun/); [Egyptian Gazette, GEM's epic journey part 3](https://egyptian-gazette.com/egypt/gems-epic-journey-part-3-of-6-majestic-welcome-from-king-ramses-ii/); [Wikipedia, Grand Egyptian Museum](https://en.wikipedia.org/wiki/Grand_Egyptian_Museum)

## Trail 3: Galleries and the Boy King

From the pyramid builders to Tutankhamun's tomb.

### 3.1 Khafre

Where: Main galleries, Old Kingdom. Confidence: **check**.

> My statues here have lost their heads. They came from the valley temple next to my pyramid, the second biggest at Giza, and a lot of people think the Great Sphinx was given my face. Who am I?

Hint (costs the bonus): My father was Khufu.

Answer: **Khafre**. Also accept: khafre, khafra, chephren, khephren, خفرع.

About the piece: Headless statues of Khafre from his valley temple at Giza.

Sources: [Wikipedia, Grand Egyptian Museum](https://en.wikipedia.org/wiki/Grand_Egyptian_Museum)

### 3.2 Nefer

Where: Main galleries, Old Kingdom. Confidence: **check**.

> I'm no king, just a scribe from Abusir in the 5th Dynasty. I sit cross-legged with a papyrus open on my lap and my eyes wide open. My name means 'good' or 'beautiful'. Who am I?

Hint (costs the bonus): A short name, five letters, starts with N.

Answer: **Nefer**. Also accept: nefer, scribe nefer, the scribe nefer, نفر.

About the piece: Small painted limestone seated scribe from Abusir, 5th Dynasty (around 2450 to 2325 BCE).

Sources: [Al Majalla, the GEM: ancient answers](https://en.majalla.com/node/328065/culture-social-affairs/grand-egyptian-museum-ancient-answers-contemporary-questions)

### 3.3 Mut

Where: Main galleries, New Kingdom. Confidence: **check**.

> I sit on a big throne beside my husband Amun, one hand on my knee and the other resting on him. We were found smashed at Karnak and pieced back together. Who am I?

Hint (costs the bonus): Three letters. My name means 'mother'.

Answer: **Mut**. Also accept: mut, goddess mut, amun and mut, موت.

About the piece: Monumental dyad of Amun and Mut from Karnak. A dyad of the pair inscribed for Horemheb was rebuilt from 79 fragments; check that this is the same piece before quoting the number.

Sources: [Wikipedia, Grand Egyptian Museum](https://en.wikipedia.org/wiki/Grand_Egyptian_Museum); [Egypt Museum, statues of Amun and Mut](https://egypt-museum.com/statues-of-amun-and-mut/)

### 3.4 Tutankhamun

Where: Tutankhamun galleries. Confidence: **high**.

> Two of me stood guard face to face at the door of my burial chamber, each as tall as a man, with black skin and gold clothes. The black isn't my real skin, it's the color of the Nile's soil and of being reborn. Howard Carter found us in 1922. Who am I?

Hint (costs the bonus): The boy king with the golden mask.

Answer: **Tutankhamun**. Also accept: tutankhamun, tutankhamen, tutankhamon, king tut, tut, توت عنخ آمون, توت عنخ امون, توت.

About the piece: Two life-size guardian (ka) statues, wood coated in black resin and gilded, about 1.92 m tall. One wears the nemes headcloth and one the khat. They hold a mace and a staff and were found wrapped in linen.

Sources: [Egyptian Museum Cairo, Ka statue of Tutankhamun](https://egyptianmuseumcairo.eg/artefacts/statue-of-the-ka-of-tutankhamun); [Egypt Day Tours, Tutankhamun collection at the GEM](https://egyptdaytours.com/tutankhamun-collection-gem/); [Wikipedia, Grand Egyptian Museum](https://en.wikipedia.org/wiki/Grand_Egyptian_Museum)

### 3.5 Selket

Where: Tutankhamun galleries. Confidence: **high**.

> Four golden goddesses stand around the young king's canopic shrine with their arms spread out to protect his organs. I'm the one with a scorpion on my head. Who am I?

Hint (costs the bonus): My sisters here are Isis, Nephthys and Neith.

Answer: **Selket**. Also accept: selket, serket, selqet, serqet, سرقت, سلكت.

About the piece: Four gilded goddesses (Isis, Nephthys, Neith and Selket) around Tutankhamun's canopic shrine.

Sources: [Egypt Day Tours, Tutankhamun collection at the GEM](https://egyptdaytours.com/tutankhamun-collection-gem/)

### 3.6 Anubis

Where: Tutankhamun galleries. Confidence: **check**.

> I'm a black jackal lying on top of a gilded chest, ears up, eyes made of calcite and obsidian, claws of silver. I guarded the treasury of a boy king's tomb. Who am I?

Hint (costs the bonus): God of embalming and of the dead, with a dog's head.

Answer: **Anubis**. Also accept: anubis, inpu, anpu, أنوبيس, انوبيس.

About the piece: The Anubis Shrine from KV62, wood with gold leaf, the jackal about 60 cm high, carried on poles like a sledge. It was in the Tahrir museum (JE 61444) before the Tutankhamun move, so confirm it is on show at the GEM.

Sources: [Wikipedia, Anubis Shrine](https://en.wikipedia.org/wiki/Anubis_Shrine); [Wikipedia, Grand Egyptian Museum](https://en.wikipedia.org/wiki/Grand_Egyptian_Museum)

## Pieces I left out

Some lists online mention a colossal Khufu statue, the famous diorite Khafre and the Green Head at the GEM. I couldn't confirm any of them there, and the only known statue of Khufu is a tiny ivory figure, so they're not in the trails. The Senusret I Osiride statue, the Ramesses II naos from Tanis and the Merneptah and Ramesses II sphinx are on the staircase too, but their answers would repeat kings already used. They work well as extra stops if you want longer trails.
