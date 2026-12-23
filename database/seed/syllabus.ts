// The 2026-27 Class XII syllabus, transcribed from the CBSE documents listed in
// SOURCES. A topic written "id|Title" has an authored lesson in ./content.
const AT = '2026-12-23T00:00:00Z';
const CUR = 'https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/';
const SQP = 'https://cbseacademic.nic.in/web_material/SQP/ClassXII_2026_27/';
const src = (id: string, title: string, url: string, section: string) => ({ id, authority: 'CBSE', title, url, edition: '2026-27', section, accessedAt: AT });
export const SOURCES = [
  src('cbse-eco', 'Economics (030) curriculum', `${CUR}Economics_SecP2_2026-27.pdf`, 'Class XII, Parts A to C'),
  src('cbse-his', 'History (027) curriculum', `${CUR}History_SecP2_2026-27.pdf`, 'Class XII course structure'),
  src('cbse-geo', 'Geography (029) curriculum', `${CUR}Geography_SecP2_2026-27.pdf`, 'Class XII course structure, content and map work'),
  src('cbse-eng', 'English Core (301) curriculum', `${CUR}English_core_SecP2_2026-27.pdf`, 'Class XII, Sections A to C and prescribed books'),
  src('cbse-art', 'Fine Arts (049 to 052) curriculum', `${CUR}Fine_Arts_SecP2_2026-27.pdf`, 'Painting (049), Class XII theory and practical'),
  src('sqp-eco', 'Economics sample question paper', `${SQP}Economics-SQP.pdf`, 'General instructions'),
  src('sqp-his', 'History sample question paper', `${SQP}History-SQP.pdf`, 'General instructions'),
  src('sqp-geo', 'Geography sample question paper', `${SQP}Geography-SQP.pdf`, 'General instructions'),
  src('sqp-eng', 'English Core sample question paper', `${SQP}EnglishCore-SQP.pdf`, 'General instructions'),
  src('sqp-art', 'Painting sample question paper', `${SQP}Painting-SQP.pdf`, 'General instructions'),
  ...[['2', 'The Rajasthani Schools of Painting'], ['3', 'The Mughal School of Miniature Painting'], ['4', 'The Deccani Schools of Painting'], ['5', 'The Pahari Schools of Painting'], ['6', 'The Bengal School and Cultural Nationalism'], ['7', 'The Modern Indian Art']]
    .map(([n, t]) => ({ id: `ncert-art-${n}`, authority: 'NCERT', title: `An Introduction to Indian Art, Part II: Chapter ${n}`, url: `https://ncert.nic.in/textbook/pdf/lefa10${n}.pdf`, edition: 'Reprint 2026-27', section: t, accessedAt: AT })),
  src('ms-art', 'Painting marking scheme for the sample paper', `${SQP}Painting-MS.pdf`, 'Key points for each artwork'),
  { ...src('ms-art-2025', 'Painting marking scheme, board examination 2025', 'https://www.cbse.gov.in/cbsenew/Marking-Scheme/2025/XII/XII_049_MS_Painting.pdf', 'Set 4, key points for each artwork'), edition: '2025' },
  src('cbse-dates', 'Date sheet for Class X and XII examinations, 2027', 'https://www.cbse.gov.in/cbsenew/documents/Datesheet_ClassX%20_XII_2027_Main_06112026.pdf', 'Class XII, dated 6 November 2026'),
];

interface Ch { n: string; title: string; note?: string; topics: string[] }
interface Un { title: string; marks: number | null; chapters: Ch[] }
interface Item { title: string; detail: string; marks: number; target?: number }
interface Sec { id: string; title: string; note?: string; count: number; marks: number; kinds: string[] }
export interface Subj {
  id: string; name: string; code: string; theory: number; internal: number; minutes: number; exam: string; source: string; paper: string;
  internalLabel: string; identityNote?: string; books: { title: string; units: Un[] }[]; items: Item[];
  full: Sec[]; mini: { minutes: number; sections: Sec[] };
}
const MCQ = ['mcq', 'assertion_reason', 'source'], WR = ['short', 'long'];
const mcqs: Sec = { id: 'A', title: 'Section A', note: 'Choose one answer. 1 mark each.', count: 8, marks: 1, kinds: MCQ };
const sec = (id: string, title: string, count: number, marks: number, kinds: string[], note?: string): Sec => ({ id, title, count, marks, kinds, note });

export const SUBJECTS: Subj[] = [
  { id: 'economics', name: 'Economics', code: '030', theory: 80, internal: 20, minutes: 180, exam: '2027-03-16', source: 'cbse-eco', paper: 'sqp-eco',
    internalLabel: 'One project worth 20 marks, assessed at school.',
    books: [
      { title: 'Introductory Macroeconomics', units: [
        { title: 'National Income and Related Aggregates', marks: 10, chapters: [{ n: '1', title: 'National Income and Related Aggregates', topics: ['Final, intermediate, consumption and capital goods', 'Stocks, flows, investment and depreciation', 'Circular flow of income', 'Value added method', 'Expenditure method', 'Income method', 'GDP, GNP, NDP and NNP', 'Real and nominal GDP, and the GDP deflator', 'GDP and welfare'] }] },
        { title: 'Money and Banking', marks: 6, chapters: [{ n: '2', title: 'Money and Banking', topics: ['eco-money|Money and its functions', 'Supply of money', 'Money creation by commercial banks', 'The central bank and its functions', 'Tools of credit control'] }] },
        { title: 'Determination of Income and Employment', marks: 12, chapters: [{ n: '3', title: 'Determination of Income and Employment', topics: ['Aggregate demand and its components', 'Propensity to consume and to save', 'Short-run equilibrium output', 'eco-multiplier|The investment multiplier', 'Full employment and involuntary unemployment', 'Excess and deficient demand, and how to correct them'] }] },
        { title: 'Government Budget and the Economy', marks: 6, chapters: [{ n: '4', title: 'Government Budget and the Economy', topics: ['Meaning and objectives of a budget', 'Revenue and capital receipts', 'Revenue and capital expenditure', 'Measures of government deficit'] }] },
        { title: 'Balance of Payments', marks: 6, chapters: [{ n: '5', title: 'Balance of Payments', topics: ['The balance of payments account', 'Surplus and deficit', 'Fixed, flexible and managed exchange rates', 'How an exchange rate is set in a free market'] }] }] },
      { title: 'Indian Economic Development', units: [
        { title: 'Development Experience (1947–90) and Reforms since 1991', marks: 12, chapters: [{ n: '6A', title: 'Development experience, 1947–90', topics: ['The Indian economy on the eve of independence', 'Economic system and goals of Five Year Plans', 'Agriculture: reforms and the new strategy', 'Industry: IPR 1956 and small-scale industry', 'Foreign trade policy'] }, { n: '6B', title: 'Economic reforms since 1991', topics: ['Liberalisation, privatisation and globalisation', 'Demonetisation and GST'] }] },
        { title: 'Current Challenges facing the Indian Economy', marks: 20, chapters: [{ n: '7A', title: 'Human capital formation', topics: ['How people become a resource', 'Human capital and development', 'Growth of the education sector'] }, { n: '7B', title: 'Rural development', topics: ['Credit, marketing and cooperatives', 'Diversification and organic farming'] }, { n: '7C', title: 'Employment', topics: ['Work force participation', 'Formal and informal work', 'Employment problems and policies'] }, { n: '7D', title: 'Sustainable economic development', topics: ['Meaning of sustainable development', 'Effects of development on the environment'] }] },
        { title: 'India and its Neighbours', marks: 8, chapters: [{ n: '8', title: 'Development experience: a comparison', topics: ['India and Pakistan', 'India and China', 'Comparing human development indicators'] }] }] }],
    items: [{ title: 'Project topic agreed with your teacher', detail: 'One project this session, based on a real economic issue', marks: 0 }, { title: 'Project written', detail: '3,500 to 4,000 words, preferably by hand', marks: 20 }, { title: 'Viva practised', detail: 'Explain your project aloud without reading', marks: 0 }],
    full: [sec('A', 'Multiple choice', 20, 1, MCQ), sec('B', 'Short answer', 4, 3, WR), sec('C', 'Short answer', 6, 4, WR), sec('D', 'Long answer', 4, 6, WR)],
    mini: { minutes: 25, sections: [mcqs, sec('B', 'Section B', 1, 3, WR, 'Answer in 60 to 80 words.'), sec('C', 'Section C', 1, 4, WR, 'Answer in 80 to 100 words.')] } },

  { id: 'history', name: 'History', code: '027', theory: 80, internal: 20, minutes: 180, exam: '2027-03-27', source: 'cbse-his', paper: 'sqp-his',
    internalLabel: 'One project worth 20 marks, assessed at school.',
    books: [
      { title: 'Themes in Indian History, Part I', units: [{ title: 'Themes 1 to 4', marks: 25, chapters: [
        { n: '1', title: 'Bricks, Beads and Bones', topics: ['his-harappa|Harappan town planning', 'Subsistence, craft and trade', 'How archaeologists study the Harappans', 'The end of the civilisation', 'Map: mature Harappan sites'] },
        { n: '2', title: 'Kings, Farmers and Towns', topics: ['The sixteen mahajanapadas and Magadha', 'The Mauryan empire', 'Land grants and rural society', 'Inscriptions and their limits', 'Map: kingdoms, towns and Ashokan inscriptions'] },
        { n: '3', title: 'Kinship, Caste and Class', topics: ['Family, marriage and gotra', 'Caste and social difference', 'Using the Mahabharata as a source'] },
        { n: '4', title: 'Thinkers, Beliefs and Buildings', topics: ['Jainism and Buddhism', 'The Sanchi stupa', 'Reading Buddhist sculpture', 'Vaishnavism and Shaivism', 'Map: major Buddhist sites'] }] }] },
      { title: 'Themes in Indian History, Part II', units: [{ title: 'Themes 5 to 8', marks: 25, chapters: [
        { n: '5', title: 'Through the Eyes of Travellers', topics: ['Al-Biruni', 'Ibn Battuta', 'François Bernier'] },
        { n: '6', title: 'Bhakti–Sufi Traditions', topics: ['Alvars, Nayanars and Virashaivas', 'Sufi silsilas and Chishti practice', 'Kabir, Guru Nanak and Mirabai'] },
        { n: '7', title: 'An Imperial Capital: Vijayanagara', topics: ['Rulers and trade', 'Water, fortifications and roads', 'The royal and sacred centres'] },
        { n: '8', title: 'Peasants, Zamindars and the State', topics: ['Peasants and agricultural production', 'Village communities and women', 'Zamindars and land revenue', 'The Ain-i Akbari as a source'] }] }] },
      { title: 'Themes in Indian History, Part III', units: [{ title: 'Themes 9 to 12', marks: 25, chapters: [
        { n: '9', title: 'Colonialism and the Countryside', topics: ['The Permanent Settlement in Bengal', 'The Paharias and Santhals', 'Revolt in the Deccan'] },
        { n: '10', title: 'Rebels and the Raj', topics: ['How the revolt of 1857 spread', 'Awadh in revolt', 'Images of the revolt', 'Map: centres of the revolt'] },
        { n: '11', title: 'Mahatma Gandhi and the Nationalist Movement', topics: ['his-gandhi|Gandhi’s three mass movements', 'Partition and Gandhi’s last months', 'Sources for studying Gandhi'] },
        { n: '12', title: 'Framing the Constitution', topics: ['The Constituent Assembly', 'Rights, minorities and separate electorates', 'Powers of the centre and the states', 'The language question'] }] },
        { title: 'Map work', marks: 5, chapters: [{ n: 'M', title: 'Map question', note: 'Use the outline map of India from class.', topics: ['Locating and labelling historical sites'] }] }] }],
    items: [{ title: 'Project topic agreed with your teacher', detail: 'Choose something you can find real sources for', marks: 0 }, { title: 'Project file finished', detail: '20 marks. Ask your teacher for the exact requirements', marks: 20 }, { title: 'Viva practised', detail: 'Explain your sources and what they show', marks: 0 }],
    full: [sec('A', 'Multiple choice', 21, 1, MCQ), sec('B', 'Short answer', 6, 3, WR), sec('C', 'Long answer', 3, 8, WR), sec('D', 'Source-based', 3, 4, ['source']), sec('E', 'Map', 1, 5, ['map'])],
    mini: { minutes: 35, sections: [mcqs, sec('B', 'Section B', 1, 3, WR, 'Answer in 60 to 80 words.'), sec('C', 'Section C', 1, 8, WR, 'Answer in 300 to 350 words.')] } },

  { id: 'geography', name: 'Geography', code: '029', theory: 70, internal: 30, minutes: 180, exam: '2027-02-25', source: 'cbse-geo', paper: 'sqp-geo',
    internalLabel: 'A 30-mark practical: written exam 25, file 2 and viva 3.',
    books: [
      { title: 'Fundamentals of Human Geography', units: [
        { title: 'Unit I', marks: 3, chapters: [{ n: '1', title: 'Human Geography: Nature and Scope', topics: ['Approaches and nature of human geography', 'Naturalisation of humans, humanisation of nature'] }] },
        { title: 'Unit II', marks: 8, chapters: [{ n: '2', title: 'The World Population: Distribution, Density and Growth', topics: ['Distribution and density of population', 'geo-transition|Population change and the demographic transition', 'Population control measures'] }, { n: '3', title: 'Human Development', topics: ['Growth and development', 'The four pillars and approaches', 'Measuring human development'] }] },
        { title: 'Unit III', marks: 19, chapters: [{ n: '4', title: 'Primary Activities', topics: ['Gathering, herding and ranching', 'Types of agriculture', 'Mining'] }, { n: '5', title: 'Secondary Activities', topics: ['Modern large-scale manufacturing', 'Factors of industrial location', 'Classifying industries'] }, { n: '6', title: 'Tertiary and Quaternary Activities', topics: ['Trade, transport and services', 'Tourism', 'Quaternary and quinary activities', 'The digital divide'] }, { n: '7', title: 'Transport and Communication', topics: ['Roads and transcontinental railways', 'Sea routes, canals and inland waterways', 'Air transport and pipelines', 'Satellites and cyberspace'] }, { n: '8', title: 'International Trade', topics: ['Why international trade exists', 'Types of trade and the WTO', 'Ports as gateways'] }] },
        { title: 'World map work', marks: 5, chapters: [{ n: 'M1', title: 'Identify features on a world map', topics: ['Areas of farming and herding', 'Railway terminals, ports, airports and waterways'] }] }] },
      { title: 'India: People and Economy', units: [
        { title: 'Unit I', marks: 5, chapters: [{ n: '1', title: 'Population: Distribution, Density, Growth and Composition', topics: ['Distribution, density and growth', 'Four phases of growth', 'Composition and gender'] }] },
        { title: 'Unit II', marks: 3, chapters: [{ n: '2', title: 'Human Settlements', topics: ['Rural settlements', 'Urban settlements and functional towns'] }] },
        { title: 'Unit III', marks: 10, chapters: [{ n: '3', title: 'Land Resources and Agriculture', topics: ['Land use categories and change', 'Cropping seasons and types of farming', 'Major crops', 'Problems of Indian agriculture'] }, { n: '4', title: 'Water Resources', topics: ['Surface and groundwater resources', 'Water demand and quality', 'geo-water|Rainwater harvesting and watersheds'] }, { n: '5', title: 'Mineral and Energy Resources', topics: ['Mineral belts and major minerals', 'Conventional energy', 'Non-conventional energy'] }, { n: '6', title: 'Planning and Sustainable Development', topics: ['Target area planning', 'Bharmaur case study', 'Indira Gandhi Canal case study'] }] },
        { title: 'Unit IV', marks: 7, chapters: [{ n: '7', title: 'Transport and Communication', topics: ['Land transport and pipelines', 'Water and air transport', 'Communication networks'] }, { n: '8', title: 'International Trade', topics: ['India’s changing exports and imports', 'Seaports and hinterlands'] }] },
        { title: 'Unit V', marks: 5, chapters: [{ n: '9', title: 'Selected Issues and Problems', topics: ['Environmental pollution', 'Urban waste and slums', 'Migration and land degradation case studies'] }] },
        { title: 'India map work', marks: 5, chapters: [{ n: 'M2', title: 'Locate and label features on a map of India', topics: ['Leading crop states', 'Mines, coalfields and refineries', 'Seaports and airports'] }] }] }],
    items: [{ title: 'Practical file finished', detail: '2 marks. Handwritten, with cover page, index and acknowledgement', marks: 2 }, { title: 'Written practical revised', detail: '25 marks. Data, diagrams, maps and spatial information technology', marks: 25, target: 4 }, { title: 'Viva practised', detail: '3 marks. Questions come from the practical syllabus', marks: 3 }],
    full: [sec('A', 'Multiple choice', 17, 1, MCQ), sec('B', 'Source-based', 2, 3, ['source']), sec('C', 'Short answer', 4, 3, WR), sec('D', 'Long answer', 5, 5, WR), sec('E', 'Map', 2, 5, ['map'])],
    mini: { minutes: 30, sections: [mcqs, sec('C', 'Section C', 1, 3, WR, 'Answer in 80 to 100 words.'), sec('D', 'Section D', 1, 5, WR, 'Answer in 120 to 150 words.')] } },

  { id: 'english', name: 'English Core', code: '301', theory: 80, internal: 20, minutes: 180, exam: '2027-03-05', source: 'cbse-eng', paper: 'sqp-eng',
    internalLabel: 'Listening and speaking 10, project and viva 10.',
    books: [
      { title: 'Reading and Writing Skills', units: [
        { title: 'Reading Skills', marks: 22, chapters: [{ n: 'A', title: 'Unseen passages', topics: ['Factual, descriptive or literary passage', 'Case-based passage with data'] }] },
        { title: 'Creative Writing Skills', marks: 18, chapters: [{ n: 'B', title: 'Writing formats', topics: ['eng-notice|Notice writing', 'Invitations and replies', 'Job application with bio-data', 'Letter to the editor', 'Article writing', 'Report writing'] }] }] },
      { title: 'Literature', units: [
        { title: 'Flamingo and Vistas together', marks: 40, chapters: [
          { n: 'F1', title: 'Flamingo: Prose', topics: ['eng-last-lesson|The Last Lesson', 'Lost Spring', 'Deep Water', 'The Rattrap', 'Indigo', 'Poets and Pancakes', 'The Interview', 'Going Places'] },
          { n: 'F2', title: 'Flamingo: Poetry', topics: ['My Mother at Sixty-Six', 'Keeping Quiet', 'A Thing of Beauty', 'A Roadside Stand', 'Aunt Jennifer’s Tigers'] },
          { n: 'V', title: 'Vistas', topics: ['The Third Level', 'The Tiger King', 'Journey to the End of the Earth', 'The Enemy', 'On the Face of It', 'Memories of Childhood'] }] }] }],
    items: [{ title: 'Listening assessment ready', detail: '5 marks', marks: 5 }, { title: 'Speaking assessment ready', detail: '5 marks', marks: 5 }, { title: 'Project and viva finished', detail: '10 marks', marks: 10 }],
    full: [sec('A1', 'Reading: passage 1', 1, 12, []), sec('A2', 'Reading: passage 2', 1, 10, []), sec('B1', 'Notice and invitation', 2, 4, WR), sec('B2', 'Letter, and article or report', 2, 5, WR), sec('C1', 'Extracts', 16, 1, ['source']), sec('C2', 'Short answer', 7, 2, WR), sec('C3', 'Long answer', 2, 5, WR)],
    mini: { minutes: 30, sections: [mcqs, sec('B', 'Writing', 1, 4, WR, 'Up to 50 words.'), sec('C', 'Literature', 1, 5, WR, 'Answer in 120 to 150 words.')] } },

  { id: 'fine-arts', name: 'Fine Arts', code: '049', theory: 30, internal: 70, minutes: 120, exam: '2027-02-24', source: 'cbse-art', paper: 'sqp-art',
    identityNote: 'Set up for Painting (049). Check your admit card: Graphics, Sculpture and Applied Art have different practical work.',
    internalLabel: 'A 70-mark practical: nature and object study 25, composition 25 and portfolio 20.',
    books: [{ title: 'History of Indian Art', units: [
      { title: 'Unit 1: Miniature painting', marks: 15, chapters: [
        { n: '1', title: 'The Rajasthani School', topics: ['Origin, sub-schools and features', 'art-rajasthani|The five Rajasthani paintings'] },
        { n: '2', title: 'The Pahari School', topics: ['Origin, sub-schools and features', 'The Pahari paintings in your course'] },
        { n: '3', title: 'The Mughal School', topics: ['Origin, development and features', 'The Mughal paintings in your course'] },
        { n: '4', title: 'The Deccan School', topics: ['Origin, sub-schools and features', 'The Deccan paintings in your course'] }] },
      { title: 'Unit 2: Bengal School and modern trends', marks: 15, chapters: [
        { n: '5', title: 'The Indian National Flag', topics: ['art-flag|The National Flag: form and meaning', 'Indian artists in the freedom movement'] },
        { n: '6', title: 'The Bengal School of Painting', topics: ['Origin and features', 'The Bengal School paintings in your course'] },
        { n: '7', title: 'Modern Trends in Indian Art', topics: ['Modern paintings', 'Graphic prints', 'Sculptures'] }] }] }],
    items: [{ title: 'Portfolio', detail: '20 marks. 16 finished works from the session', marks: 20, target: 16 }, { title: 'Nature and object study, timed', detail: '25 marks in the exam', marks: 25, target: 3 }, { title: 'Painting composition, timed', detail: '25 marks in the exam', marks: 25, target: 3 }],
    full: [sec('A', 'Multiple choice', 8, 1, MCQ), sec('B', 'Short answer', 5, 2, WR), sec('C', 'Long answer', 2, 6, WR)],
    mini: { minutes: 30, sections: [mcqs, sec('B', 'Section B', 1, 2, WR, 'Answer in about 100 words.'), sec('C', 'Section C', 1, 6, WR, 'Answer in about 200 words.')] } },
];

export const ACHIEVEMENTS = [
  ['first-lesson', 'First Lesson', 'Finish your first lesson.'],
  ['five-day', 'Five-Day Consistency', 'Study on any five days in a week.'],
  ['perfect-quiz', 'Perfect Quiz', 'Get every question right in a quiz.'],
  ['chapter-completed', 'Chapter Completed', 'Pass a chapter test.'],
  ['comeback', 'Comeback Award', 'Pass a topic that once went wrong.'],
  ['revision-master', 'Revision Master', 'Pass five revision checks.'],
  ['mock-champion', 'Mock Exam Champion', 'Score 60% or more in a mock exam.'],
];
