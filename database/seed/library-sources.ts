// Official NCERT chapter links used by the original study library. Lessons are
// original summaries; students can open the linked textbook to check a source.
// NCERT prints Indian Economic Development for Class XI even though CBSE
// prescribes it in the Class XII Economics course, so keep that distinction.
const AT = '2026-12-23T00:00:00Z';
const source = (id: string, title: string, file: string, section: string, edition = 'NCERT online edition') => ({
  id, authority: 'NCERT', title, url: `https://ncert.nic.in/textbook/pdf/${file}.pdf`,
  edition, section, accessedAt: AT,
});
const series = (prefix: string, title: string, files: string[], sections: string[], edition?: string, start = 1) =>
  files.map((file, i) => source(`${prefix}${start + i}`, title, file, sections[i] ?? `Chapter ${start + i}`, edition));

export const LIBRARY_SOURCES = [
  ...series('ncert-eco-m', 'Introductory Macroeconomics (Class XII)', ['leec101', 'leec102', 'leec103', 'leec104', 'leec105', 'leec106'], [
    'Chapter 1, Introduction', 'Chapter 2, National Income Accounting', 'Chapter 3, Money and Banking',
    'Chapter 4, Determination of Income and Employment', 'Chapter 5, Government Budget and the Economy',
    'Chapter 6, Open Economy Macroeconomics',
  ], 'Reprint 2026-27'),
  ...series('ncert-eco-i', 'Indian Economic Development (Class XI textbook; prescribed in Class XII CBSE Economics)', ['keec101', 'keec102', 'keec103', 'keec104', 'keec105', 'keec106', 'keec107', 'keec108'], [
    'Chapter 1, Indian Economy on the Eve of Independence', 'Chapter 2, Indian Economy 1950–1990',
    'Chapter 3, Liberalisation, Privatisation and Globalisation', 'Chapter 4, Human Capital Formation in India',
    'Chapter 5, Rural Development', 'Chapter 6, Employment', 'Chapter 7, Environment and Sustainable Development',
    'Chapter 8, Comparative Development Experiences',
  ], 'Reprint 2026-27'),
  ...series('ncert-his-', 'Themes in Indian History, Part I', ['lehs101', 'lehs102', 'lehs103', 'lehs104'], [
    'Theme 1, Bricks, Beads and Bones', 'Theme 2, Kings, Farmers and Towns',
    'Theme 3, Kinship, Caste and Class', 'Theme 4, Thinkers, Beliefs and Buildings',
  ], 'Reprint 2026-27'),
  // The PDF number is the theme number, not the part number.
  ...series('ncert-his-', 'Themes in Indian History, Part II', ['lehs201', 'lehs202', 'lehs203', 'lehs204'], [
    'Theme 5, Through the Eyes of Travellers', 'Theme 6, Bhakti–Sufi Traditions',
    'Theme 7, An Imperial Capital: Vijayanagara', 'Theme 8, Peasants, Zamindars and the State',
  ], 'NCERT online edition', 5),
  ...series('ncert-his-', 'Themes in Indian History, Part III', ['lehs301', 'lehs302', 'lehs303', 'lehs304'], [
    'Theme 9, Colonialism and the Countryside', 'Theme 10, Rebels and the Raj',
    'Theme 11, Mahatma Gandhi and the Nationalist Movement', 'Theme 12, Framing the Constitution',
  ], 'NCERT online edition', 9),
  ...series('ncert-geo-w', 'Fundamentals of Human Geography (Class XII)', ['legy101', 'legy102', 'legy103', 'legy104', 'legy105', 'legy106', 'legy107', 'legy108'], [
    'Chapter 1, Human Geography: Nature and Scope', 'Chapter 2, The World Population',
    'Chapter 3, Human Development', 'Chapter 4, Primary Activities', 'Chapter 5, Secondary Activities',
    'Chapter 6, Tertiary and Quaternary Activities', 'Chapter 7, Transport and Communication', 'Chapter 8, International Trade',
  ], 'Reprint 2026-27'),
  ...series('ncert-geo-i', 'India: People and Economy (Class XII)', ['legy201', 'legy202', 'legy203', 'legy204', 'legy205', 'legy206', 'legy207', 'legy208', 'legy209'], [
    'Chapter 1, Population', 'Chapter 2, Human Settlements', 'Chapter 3, Land Resources and Agriculture',
    'Chapter 4, Water Resources', 'Chapter 5, Mineral and Energy Resources', 'Chapter 6, Planning and Sustainable Development',
    'Chapter 7, Transport and Communication', 'Chapter 8, International Trade', 'Chapter 9, Selected Issues and Problems',
  ], 'Reprint 2026-27'),
  ...series('ncert-eng-f', 'Flamingo (Class XII prose)', ['lefl101', 'lefl102', 'lefl103', 'lefl104', 'lefl105', 'lefl106', 'lefl107', 'lefl108'], [
    'Prose: The Last Lesson', 'Prose: Lost Spring', 'Prose: Deep Water', 'Prose: The Rattrap',
    'Prose: Indigo', 'Prose: Poets and Pancakes', 'Prose: The Interview', 'Prose: Going Places',
  ], 'Reprint 2026-27'),
  ...series('ncert-eng-p', 'Flamingo: Poetry (Class XII)', ['lefl111', 'lefl112', 'lefl113', 'lefl114', 'lefl115'], [
    'Poem 1, My Mother at Sixty-Six', 'Poem 2, Keeping Quiet', 'Poem 3, A Thing of Beauty',
    'Poem 4, A Roadside Stand', 'Poem 5, Aunt Jennifer’s Tigers',
  ], 'Reprint 2026-27'),
  ...series('ncert-eng-v', 'Vistas (Class XII supplementary reader)', ['levt101', 'levt102', 'levt103', 'levt104', 'levt105', 'levt106'], [
    'The Third Level', 'The Tiger King', 'Journey to the End of the Earth', 'The Enemy', 'On the Face of It', 'Memories of Childhood',
  ], 'Revised edition, November 2022'),
];
