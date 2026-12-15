import heroCouchImg from './assets/images/hero_couch_study_1797262759011.jpg';
import archiveManuscriptsImg from './assets/images/archive_manuscripts_1797262759490.jpg';
import mirrorReflectionImg from './assets/images/mirror_reflection_1797262760703.jpg';
import dreamCollageImg from './assets/images/dream_collage_1797262759576.jpg';
import inkblotMonographImg from './assets/images/inkblot_monograph_1797262761446.jpg';
import libraryArmchairImg from './assets/images/library_armchair_1797262763356.jpg';

export type CategoryId =
  | 'freudian'
  | 'lacanian'
  | 'object-relations'
  | 'dream-work'
  | 'clinical'
  | 'culture';

export type PostStatus = 'Essay' | 'Case Note' | 'Symposium' | 'Monograph';

export interface CategoryDef {
  id: CategoryId;
  name: string;
  desc: string;
}

export interface ThinkerDef {
  id: string;
  name: string;
  category: CategoryId;
  focus: string;
  citations: number;
  monographs: number;
  score: number;
  summary: string;
}

export interface CommentItem {
  id?: string;
  by: string;
  at: string;
  text: string;
  authorId?: string;
}

export interface EssayPost {
  id: string;
  numId: number;
  source: 'seed' | 'cloud';
  category: CategoryId;
  status: PostStatus;
  authorName: string;
  authorRole: string;
  journalContext: string;
  publishedDate: string;
  time: string;
  readMin: number;
  words: number;
  published: boolean;
  featuredOnHome: boolean;
  heroImage: string;
  heroCaption: string;
  galleryImages: string[];
  headline: string;
  deck: string;
  brief: [string, string][];
  body: string[];
  quote: string;
  quoteBy: string;
  fieldNote: string;
  metrics: [string, string, string][];
  sec2Title: string;
  sec2Body: string[];
  sec3Title: string;
  sec3Body: string[];
  callout: string;
  facts: [string, string][];
  saves: number;
  recs: number;
  comments: CommentItem[];
}

export interface MediaPlate {
  id: string;
  source: 'seed' | 'cloud';
  title: string;
  caption: string;
  category: string;
  imageUrl: string;
  published: boolean;
  featuredOnHome: boolean;
  createdAtLabel?: string;
}

export interface DebatePoll {
  id: number;
  tag: string;
  title: string;
  agree: number;
  skeptical: number;
  voted: 'Agree' | 'Skeptical' | null;
  note: string;
}

export interface EditionItem {
  date: string;
  num: number;
  leadId: string;
  lead: string;
  live: boolean;
}

export interface TransparencyState {
  primaryText: 'Verified' | 'Partial' | 'Missing';
  caseNotes: 'Verified' | 'Partial' | 'Missing';
  bibliography: 'Verified' | 'Partial' | 'Missing';
  clinicalEthics: 'Verified' | 'Partial' | 'Missing';
}

export const GENERATED_PLATES: MediaPlate[] = [
  {
    id: 'plate-couch',
    source: 'seed',
    title: 'The Consulting Room & Frame',
    caption: 'Daylight across the wool daybed and walnut bookshelves of a quiet analytic studio.',
    category: 'clinical',
    imageUrl: heroCouchImg,
    published: true,
    featuredOnHome: true,
  },
  {
    id: 'plate-manuscripts',
    source: 'seed',
    title: 'Clinical Margin Notes',
    caption: 'Archival notebooks, fountain pen annotations, and case index cards on oak.',
    category: 'freudian',
    imageUrl: archiveManuscriptsImg,
    published: true,
    featuredOnHome: true,
  },
  {
    id: 'plate-mirror',
    source: 'seed',
    title: 'Mirror & Fragmentary Form',
    caption: 'Tarnished brass mirror beside unglazed plaster reliefs on travertine stone.',
    category: 'lacanian',
    imageUrl: mirrorReflectionImg,
    published: true,
    featuredOnHome: true,
  },
  {
    id: 'plate-collage',
    source: 'seed',
    title: 'Condensation & Contact Sheets',
    caption: 'Charcoal gesture studies and monochrome contact sheets laid across a drafting table.',
    category: 'dream-work',
    imageUrl: dreamCollageImg,
    published: true,
    featuredOnHome: true,
  },
  {
    id: 'plate-inkblot',
    source: 'seed',
    title: 'Projective Symmetry Plates',
    caption: 'Sumi-ink bilateral plates drying on heavy deckle-edge cotton rag paper.',
    category: 'object-relations',
    imageUrl: inkblotMonographImg,
    published: true,
    featuredOnHome: true,
  },
  {
    id: 'plate-library',
    source: 'seed',
    title: 'Afternoon in the Analytic Library',
    caption: 'Saddle-leather reading chair beside tall wooden shutters and stacked monographs.',
    category: 'culture',
    imageUrl: libraryArmchairImg,
    published: true,
    featuredOnHome: true,
  },
];

export const CATEGORIES: CategoryDef[] = [
  { id: 'freudian', name: 'Freudian', desc: 'Metapsychology, drive theory, repression & transference' },
  { id: 'lacanian', name: 'Lacanian', desc: 'Signifiers, the Symbolic order, mirror stage & lack' },
  { id: 'object-relations', name: 'Object Relations', desc: 'Klein, Winnicott, holding & transitional space' },
  { id: 'dream-work', name: 'Dream-Work', desc: 'Condensation, displacement, secondary revision & myth' },
  { id: 'clinical', name: 'Clinical', desc: 'Free association, countertransference & the analytic frame' },
  { id: 'culture', name: 'Culture', desc: 'Symptom, aesthetics, literature & collective memory' },
];

export function getCategory(id: string): CategoryDef {
  return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
}

export const THINKERS: ThinkerDef[] = [
  {
    id: '01',
    name: 'Sigmund Freud',
    category: 'freudian',
    focus: 'Metapsychology, dream-work & the unconscious',
    citations: 184,
    monographs: 24,
    score: 96,
    summary: 'Foundational topology of id, ego, and superego, the mechanisms of primary-process condensation and displacement, and the discovery of transference as an engine of working-through.',
  },
  {
    id: '02',
    name: 'Jacques Lacan',
    category: 'lacanian',
    focus: 'The Mirror Stage, signifier chains & the Real',
    citations: 142,
    monographs: 19,
    score: 93,
    summary: 'Linguistic reformulation of the unconscious structured like a language, separating Imaginary identification, Symbolic law, and the traumatic remainder of the Real.',
  },
  {
    id: '03',
    name: 'D. W. Winnicott',
    category: 'object-relations',
    focus: 'Transitional objects, play & the holding environment',
    citations: 129,
    monographs: 16,
    score: 94,
    summary: 'Pediatric and analytic studies illuminating potential space, the true and false self, and how the capacity to be alone emerges inside a reliable relational frame.',
  },
  {
    id: '04',
    name: 'Melanie Klein',
    category: 'object-relations',
    focus: 'Paranoid-schizoid & depressive positions',
    citations: 118,
    monographs: 14,
    score: 91,
    summary: 'Early phantasy life, splitting, projective identification, and the slow developmental passage toward reparation and whole-object ambivalence.',
  },
  {
    id: '05',
    name: 'Wilfred Bion',
    category: 'clinical',
    focus: 'Alpha-function, containment & reverie',
    citations: 104,
    monographs: 12,
    score: 92,
    summary: 'Clinical model of thinking in which raw beta-elements of unbearable affect are metabolized through maternal and analytic reverie into thinkable dream-thoughts.',
  },
  {
    id: '06',
    name: 'Jean Laplanche',
    category: 'freudian',
    focus: 'Enigmatic signifiers & après-coup (Nachträglichkeit)',
    citations: 88,
    monographs: 11,
    score: 89,
    summary: 'Rigorous return to the seduction theory and deferred action, showing how early unassimilated messages from the adult world provoke lifelong translation.',
  },
  {
    id: '07',
    name: 'Julia Kristeva',
    category: 'culture',
    focus: 'Abjection, the semiotic chora & melancholia',
    citations: 91,
    monographs: 13,
    score: 88,
    summary: 'Bridges clinical depression and poetic language, tracing how pre-verbal rhythm and bodily abjection rupture and renew symbolic speech.',
  },
  {
    id: '08',
    name: 'André Green',
    category: 'clinical',
    focus: 'The dead mother complex & negative narcissism',
    citations: 84,
    monographs: 10,
    score: 90,
    summary: 'Exploration of blank mourning, decathexis, and borderline states where psychic emptiness replaces classical neurotic conflict.',
  },
  {
    id: '09',
    name: 'Sándor Ferenczi',
    category: 'clinical',
    focus: 'Confusion of tongues & clinical mutuality',
    citations: 76,
    monographs: 9,
    score: 87,
    summary: 'Pioneering attention to relational trauma, disavowal, and the analyst’s honest emotional responsiveness inside difficult clinical impasses.',
  },
  {
    id: '10',
    name: 'Christopher Bollas',
    category: 'dream-work',
    focus: 'The unthought known & aesthetic experience',
    citations: 79,
    monographs: 11,
    score: 89,
    summary: 'Poetic clinical phenomenology of pre-verbal idioms, transformational objects, and how character expresses memories never translated into words.',
  },
];

export function getThinker(id: string): ThinkerDef {
  return THINKERS.find((t) => t.id === id) || THINKERS[0];
}

export function iso(d: Date): string {
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return `${d.getFullYear()}-${m < 10 ? '0' : ''}${m}-${day < 10 ? '0' : ''}${day}`;
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d.getTime());
  x.setDate(x.getDate() + n);
  return x;
}

export function createSeedState(today: Date) {
  const dt = (offset: number) => iso(addDays(today, offset));

  const posts: EssayPost[] = [
    {
      id: 'seed-12',
      numId: 12,
      source: 'seed',
      category: 'clinical',
      status: 'Essay',
      authorName: 'Dr. Clara Weiss',
      authorRole: 'Training Analyst · Vienna Institute',
      journalContext: 'Clinical Frame',
      publishedDate: dt(0),
      time: '08:15',
      readMin: 9,
      words: 1920,
      published: true,
      featuredOnHome: true,
      heroImage: heroCouchImg,
      heroCaption: 'Morning light across the daybed and walnut library of a Viennese consulting room.',
      galleryImages: [archiveManuscriptsImg, libraryArmchairImg],
      headline: 'Why the silence of the consulting room remains the hardest instrument in psychoanalysis',
      deck: 'In an era of rapid cognitive interventions and hyper-articulated self-narration, analytic silence restores the pause where unscripted speech can finally surface.',
      brief: [
        ['Silence is not neutrality', 'Rather than cold withdrawal, measured analytic silence creates an acoustic chamber free from social reassurance and premature advice.'],
        ['The exhaustion of ready-made scripts', 'Patients arrive fluent in therapeutic vocabulary; only when familiar clichés run out does genuine associative surprise appear.'],
        ['Holding without filling', 'Distinguishing between persecutory emptiness and Winnicottian quietude determines whether silence deepens or ruptures the frame.'],
      ],
      body: [
        'Contemporary clinical culture prizes immediacy. Within minutes of sitting down, both speaker and listener are tempted to organize distress into tidy diagnostic metaphors, behavioral checklists, or reassuring reframes. Yet psychoanalysis begins precisely where fluent self-explanation falters.',
        'Across a fifty-minute hour, the analyst’s deliberate restraint is often mistaken for austerity. In practice, silence functions less like a blank wall and more like an uncrowded room: it declines to rush in with social smoothing, leaving the speaker face-to-face with the cadence, slips, and hesitations of their own voice.',
        'When a patient pauses mid-sentence and expects a nod or prompt, the brief stretch of quiet interrupts the habit of performing coherence. What emerges on the other side of that small embarrassment—a stray image from childhood, an uncharacteristic flash of irritation, a half-forgotten dream fragment—rarely arrives while conversation stays brisk.',
      ],
      quote: 'We do not stay quiet to withhold care; we stay quiet so that the patient does not have to spend the entire hour reassuring us that they make sense.',
      quoteBy: 'Dr. Clara Weiss · Clinical Notes, Autumn Term',
      fieldNote: 'Drawn from twenty-four supervision seminars examining countertransference anxiety during prolonged silences in early analysis.',
      metrics: [
        ['50 min', 'Classical analytic hour', 'Bounded temporal container separating associative speech from the demands of ordinary social dialogue.'],
        ['3 modes', 'Clinical silence types', 'Reflective, defensive, and generative silences require sharply different timing before interpretation.'],
        ['4× / wk', 'High-frequency frame', 'Continuity across consecutive days lowers narrative armor and foregrounds day-to-day transference shifts.'],
      ],
      sec2Title: 'When silence turns persecutory versus generative',
      sec2Body: [
        'Clinical judgment hinges on listening for the affective temperature of a pause. For an analysand shaped by early emotional neglect or severe narcissistic fragility, prolonged unresponsiveness can feel like an icy repetition of an absent caregiver rather than an open space.',
        'Following Winnicott and Bion, the analyst monitors their own reverie inside the quiet: does the silence feel spacious and expectant, or taut with dread and deadness? A timely murmur, a brief clarifying question, or a verbal acknowledgement of the strain can restore safety without abandoning the analytic stance.',
      ],
      sec3Title: 'The fatigue of performing coherence',
      sec3Body: [
        'Modern speakers carry an unprecedented library of psychological labels into the room. Knowing how to describe one’s attachment style or cognitive distortions can paradoxically serve as a sophisticated defense against feeling anything messy in the present moment.',
        'By declining to debate the patient’s self-theory, analytic quiet lets contradiction breathe. Cognitive coherence, when earned rather than forced, grows out of tolerating fragments that do not yet fit together.',
      ],
      callout: '“Interpretation is not a race to explain the symptom; it is the patience to let an unscripted sentence finish itself.”',
      facts: [
        ['Clinical focus', 'Analytic silence & the holding environment'],
        ['Key thinkers', 'Freud, Winnicott, Bion, André Green'],
        ['Setting', 'Vienna & London Clinical Colloquium'],
      ],
      saves: 148,
      recs: 92,
      comments: [
        {
          id: 'c-seed-1',
          by: 'Dr. M. Adler · Clinical Psychologist',
          at: dt(0) + 'T09:14:00Z',
          text: 'The distinction between performing therapeutic coherence and tolerating messy associative fragments captures what I see every week in practice.',
        },
        {
          id: 'c-seed-2',
          by: 'S. Moreau · Candidate Analyst',
          at: dt(0) + 'T11:02:00Z',
          text: 'In supervision, learning not to rescue a three-second pause has been harder—and more transformative—than mastering any theoretical text.',
        },
      ],
    },
    {
      id: 'seed-11',
      numId: 11,
      source: 'seed',
      category: 'freudian',
      status: 'Monograph',
      authorName: 'Dr. Helena Kovacs',
      authorRole: 'Archival Historian · Zurich',
      journalContext: 'Metapsychology',
      publishedDate: dt(-1),
      time: '10:30',
      readMin: 8,
      words: 1740,
      published: true,
      featuredOnHome: true,
      heroImage: archiveManuscriptsImg,
      heroCaption: 'Handwritten session notebooks and index cards preserved on an oak archive desk.',
      galleryImages: [heroCouchImg, inkblotMonographImg],
      headline: 'Reading Freud’s case margins: how deferred action rewrites memory',
      deck: 'Why Nachträglichkeit—the backward re-transcription of an early impression—remains one of psychoanalysis’s most radical theories of time.',
      brief: [
        ['Memory is not a static tape', 'Freud argued that psychic traces are repeatedly re-arranged in light of later developmental thresholds and language.'],
        ['The two-moment structure of trauma', 'An unassimilated scene gains traumatic force only when a second, later event retroactively unlocks its meaning.'],
        ['Clinical hope inside revision', 'If the past is continually re-transcribed in the present, transference offers a live site for loosening rigid repetitions.'],
      ],
      body: [
        'Popular summaries often caricature psychoanalysis as psychic archaeology—digging downward through strata of dust to retrieve a pristine fossilized memory. Yet Freud’s earliest correspondence with Fliess already proposed something far stranger: that memory is constantly being rewritten from the perspective of the present.',
        'Under the concept of Nachträglichkeit—translated by Strachey as “deferred action” and by French analysts as après-coup—an experience registered before a child possesses the emotional or sexual grammar to digest it lies dormant like an untranslated letter.',
        'Years later, a seemingly ordinary encounter rhymes with that first trace, retroactively charging it with anxiety, shame, or longing. Causality in psychic life runs both forward and backward.',
      ],
      quote: 'What hurts in adulthood is rarely the raw fact of what happened at age five; it is the sudden, belated collision between that early trace and a mind now capable of grasping what it meant.',
      quoteBy: 'Dr. Helena Kovacs · Zurich Archive Lecture',
      fieldNote: 'Based on comparative readings of the 1896 Letters to Fliess, the Wolf Man case history, and Jean Laplanche’s Problématiques.',
      metrics: [
        ['1895', 'First formulation', 'Appears in Freud’s Project for a Scientific Psychology before expanding into clinical trauma theory.'],
        ['2 scenes', 'Temporal structure', 'Meaning forms across the gap between an enigmatic early impression and a later triggering event.'],
        ['Après-coup', 'French revival', 'Lacan and Laplanche rescued the concept from linear developmentalism during the 1950s–1980s.'],
      ],
      sec2Title: 'Laplanche and the enigmatic signifier',
      sec2Body: [
        'Jean Laplanche sharpened Freud’s insight by grounding it in ordinary human care. Adults speak to infants through gestures, tone, and prohibitions saturated with unconscious meanings the child cannot yet decode.',
        'Those leftover fragments form a lifelong invitation—and burden—to translate. Symptoms often mark the spots where translation stalled or hardened into a defensive compromise.',
      ],
      sec3Title: 'Working backward inside the transference',
      sec3Body: [
        'In the clinic, deferred action rescues analysis from fatalism. The goal is not to invent a pristine narrative of childhood, nor to blame the past mechanically, but to watch how old fragments come alive inside the current relationship with the analyst.',
        'When an unthought expectation is spoken aloud and met differently in the room, the old memory trace itself loses some of its compulsive inevitability.',
      ],
      callout: '“Psychic time is never merely chronological; every present insight subtly reorganizes the archive behind it.”',
      facts: [
        ['Key concept', 'Nachträglichkeit / Après-coup'],
        ['Primary texts', 'Wolf Man (1918), Letters to Fliess'],
        ['Archive', 'Zurich Metapsychology Collection'],
      ],
      saves: 124,
      recs: 79,
      comments: [],
    },
    {
      id: 'seed-10',
      numId: 10,
      source: 'seed',
      category: 'lacanian',
      status: 'Essay',
      authorName: 'Julian Mercer',
      authorRole: 'Psychoanalytic Theorist · Paris',
      journalContext: 'Symbolic Order',
      publishedDate: dt(-2),
      time: '14:10',
      readMin: 7,
      words: 1580,
      published: true,
      featuredOnHome: true,
      heroImage: mirrorReflectionImg,
      heroCaption: 'Brass hand mirror and unglazed plaster fragments in afternoon window shadow.',
      galleryImages: [dreamCollageImg, heroCouchImg],
      headline: 'The mirror stage revisited: image fatigue in an age of algorithmic reflection',
      deck: 'Lacan argued that the ego begins in jubilant misrecognition—what happens when digital surfaces multiply that specular trap infinitely?',
      brief: [
        ['Unity borrowed from outside', 'The infant discovers bodily wholeness in a mirror image long before motor coordination matches it—anchoring identity in alienation.'],
        ['Imaginary rivalry', 'Living purely at the level of the mirror image traps subjects in brittle comparison, idealization, and sudden collapse.'],
        ['The Symbolic third', 'Language and shared law interrupt the closed dual loop of self and reflection, making desire breathable again.'],
      ],
      body: [
        'When Jacques Lacan presented his paper on the mirror stage, his target was a comforting illusion: the belief that the ego is a natural, sovereign center growing organically from inside the body. Instead, Lacan proposed that our earliest sense of “I” is borrowed from a flat external reflection.',
        'Seeing a unified silhouette in the glass while still feeling internally uncoordinated produces a strange mix of triumph and alienation. From the beginning, the ego is built like a plaster cast around a divided subject.',
        'Today, personal screens function as tireless pocket mirrors—constantly feeding back curated likenesses, engagement metrics, and algorithmic doubles that amplify the Imaginary register at the expense of Symbolic speech.',
      ],
      quote: 'Whenever a culture offers endless mirrors and fewer places to speak without being ranked, subjects grow simultaneously more visible and more hollow.',
      quoteBy: 'Julian Mercer · Paris Seminar Series',
      fieldNote: 'Cross-references Lacan’s 1949 Zürich paper with contemporary clinical presentations of image exhaustion.',
      metrics: [
        ['1949', 'Canonical paper', 'Delivered at the 16th International Psychoanalytical Congress in Zurich.'],
        ['3 registers', 'RSI topology', 'Imaginary capture, Symbolic mediation, and the unassimilable Real.'],
        ['Méconnaissance', 'Core mechanism', 'Misrecognition as the foundational gesture of ego formation.'],
      ],
      sec2Title: 'Why curated visibility deepens alienation',
      sec2Body: [
        'An image promises stillness and completeness, yet living human desire is mobile and incomplete. The harder someone works to match their external portrait—whether in a family role or a public profile—the sharper the private gap feels.',
        'In sessions, patients often describe exhaustion not from hard labor, but from continuous self-surveillance: watching themselves from across the room while trying to live.',
      ],
      sec3Title: 'From mirror capture to spoken address',
      sec3Body: [
        'Psychoanalysis counters the tyranny of the image by shifting attention from how one looks to what one inadvertently says. A slip of the tongue or an absurd dream cuts across the polished portrait.',
        'Once speech addresses an actual listener rather than a mirror, rigidity softens into curiosity.',
      ],
      callout: '“The ego wants to be an immaculate statue; the unconscious insists on speaking out of turn.”',
      facts: [
        ['Register', 'The Imaginary & The Symbolic'],
        ['Primary thinker', 'Jacques Lacan'],
        ['Desk', 'Paris Theory Colloquium'],
      ],
      saves: 136,
      recs: 84,
      comments: [],
    },
    {
      id: 'seed-9',
      numId: 9,
      source: 'seed',
      category: 'dream-work',
      status: 'Case Note',
      authorName: 'Mateo Serrano',
      authorRole: 'Dream Archive Editor · Buenos Aires',
      journalContext: 'Oneiric Studies',
      publishedDate: dt(-3),
      time: '16:45',
      readMin: 6,
      words: 1410,
      published: true,
      featuredOnHome: true,
      heroImage: dreamCollageImg,
      heroCaption: 'Charcoal gesture sketches and monochrome contact sheets across a studio drafting table.',
      galleryImages: [inkblotMonographImg, mirrorReflectionImg],
      headline: 'Condensation, collage, and the logic of absurd dreams',
      deck: 'Why dreams refuse literal storytelling—and why treating a composite dream figure like a riddle misses its emotional architecture.',
      brief: [
        ['Day-residues as raw paint', 'Trivial details from yesterday’s commute supply neutral disguises for older, charged wishes and anxieties.'],
        ['Condensation packs meaning', 'A single house in a dream often fuses three childhood rooms, two workplaces, and an unspoken fear of departure.'],
        ['Interpretation stays plural', 'Tracing associations around each fragment matters far more than consulting fixed symbol dictionaries.'],
      ],
      body: [
        'Clients often apologize before recounting a dream because it feels embarrassingly incoherent: a childhood teacher wears a colleague’s coat inside a train station that turns into a flooded kitchen. Yet in psychoanalysis, absurdity is not noise—it is the signature of compression.',
        'Freud compared dream-work to a telegraph clerk packing a long telegram into as few words as possible, or an artist layering translucent negatives until multiple figures merge into one silhouette. Condensation and displacement allow forbidden or contradictory feelings to occupy the same frame.',
        'When we rush to translate a dream into one tidy moral lesson, we flatten the very multiplicity that made the dream necessary in the first place.',
      ],
      quote: 'A dream is not a badly written essay waiting to be edited; it is a tightly folded collage that unfolds only along the creases of free association.',
      quoteBy: 'Mateo Serrano · Buenos Aires Dream Archive',
      fieldNote: 'Compiled from 600+ annotated clinical dream logs collected in collaborative study groups.',
      metrics: [
        ['4 operations', 'Primary dream-work', 'Condensation, displacement, considerations of representability, and secondary revision.'],
        ['24 hrs', 'Day-residue window', 'Recent unremarkable sensory scraps frequently serve as staging material for deeper conflicts.'],
        ['0 fixed keys', 'No universal dictionary', 'Every symbol means what the dreamer’s own associative network links to it.'],
      ],
      sec2Title: 'The trick of secondary revision',
      sec2Body: [
        'The moment we wake up, the conscious ego tries to tidy the dream into a chronological story—smoothly gluing over jumps in space and time. Paradoxically, the oddest, least believable detail is usually the truest clue.',
        'Analysts listen closely for the seam where the narrator pauses and says, “I don’t know why that part was there.”',
      ],
      sec3Title: 'Dreaming as nocturnal emotional digestion',
      sec3Body: [
        'Contemporary object-relations writers, especially Bion and Meltzer, view dreaming not merely as disguised wish-fulfillment, but as continuous emotional processing—turning raw sensory impact into bearable imagery.',
        'Even frightening dreams signal that the mind is still attempting to represent what would otherwise remain mute bodily tension.',
      ],
      callout: '“Follow the weirdest detail in the dream—not the part that makes the neatest story.”',
      facts: [
        ['Framework', 'The Interpretation of Dreams (1900) & Bion'],
        ['Method', 'Free association around sensory fragments'],
        ['Archive', 'Buenos Aires Oneiric Desk'],
      ],
      saves: 112,
      recs: 68,
      comments: [],
    },
    {
      id: 'seed-8',
      numId: 8,
      source: 'seed',
      category: 'object-relations',
      status: 'Essay',
      authorName: 'Dr. Naomi Lindqvist',
      authorRole: 'Child & Adult Analyst · London',
      journalContext: 'Object Relations',
      publishedDate: dt(-4),
      time: '11:20',
      readMin: 7,
      words: 1620,
      published: true,
      featuredOnHome: true,
      heroImage: inkblotMonographImg,
      heroCaption: 'Symmetrical sumi-ink plates on cotton rag paper beside a ceramic inkwell.',
      galleryImages: [libraryArmchairImg, archiveManuscriptsImg],
      headline: 'Winnicott’s transitional space: why play is serious psychic work',
      deck: 'Between inner fantasy and hard external reality lies an intermediate zone of illusion—without it, intellectual life turns brittle and literal.',
      brief: [
        ['The third area of living', 'Transitional phenomena inhabit the overlap between what is created by desire and what is found in the outside world.'],
        ['Do not ask "did you make this?"', 'Adults protect play by refusing to force premature reality-testing onto the child’s cherished blanket or metaphor.'],
        ['Compliance kills vitality', 'When adaptation happens too early, a compliant False Self emerges—efficient, polite, and quietly deadened inside.'],
      ],
      body: [
        'Asked what health looks like, D. W. Winnicott rarely offered a symptom checklist. He looked instead for whether a person could play—whether they could inhabit ideas, art, humor, and intimacy without feeling either swallowed by fantasy or crushed by literalism.',
        'Between the purely internal world of private daydream and the unyielding facts of external reality, Winnicott mapped a vital third region: transitional space. A frayed blanket, a melody, a painting, or an analytic session belongs neither strictly inside the mind nor purely outside as inert matter.',
        'What destroys this intermediate zone is premature certainty—demanding too soon that every metaphor prove its literal utility.',
      ],
      quote: 'Psychotherapy takes place in the overlap of two areas of playing: that of the patient and that of the therapist.',
      quoteBy: 'D. W. Winnicott · Playing and Reality (1971)',
      fieldNote: 'Examines clinical parallels between rigid hyper-rationalism in adults and constricted childhood play.',
      metrics: [
        ['3rd area', 'Potential space', 'Neither wholly subjective hallucination nor cold objective fact.'],
        ['True / False', 'Self organization', 'Compliant adaptation protects a hidden core at the cost of spontaneity.'],
        ['Holding', 'Environmental provision', 'Reliability over time allows unintegration without panic.'],
      ],
      sec2Title: 'The cost of the overly sensible adult',
      sec2Body: [
        'Many high-functioning patients enter analysis complaining not of chaos, but of hollow competence. They meet deadlines, maintain manners, and speak persuasively, yet feel as though someone else is living their life.',
        'Winnicott recognized this as the signature of a False Self built to manage an unpredictable environment early on.',
      ],
      sec3Title: 'Restoring imaginative risk in the clinic',
      sec3Body: [
        'Analysis does not manufacture spontaneity by force; it offers a sturdy enough frame that defenses can slowly relax. Humor, tentative metaphor, and surprising associations mark the return of real vitality.',
      ],
      callout: '“Without an intermediate zone of play, reality feels like a prison and imagination feels like madness.”',
      facts: [
        ['School', 'British Independent Object Relations'],
        ['Core text', 'Playing and Reality (1971)'],
        ['Desk', 'London Clinical Archive'],
      ],
      saves: 119,
      recs: 73,
      comments: [],
    },
    {
      id: 'seed-7',
      numId: 7,
      source: 'seed',
      category: 'culture',
      status: 'Symposium',
      authorName: 'Arthur Pendelton',
      authorRole: 'Essayist & Cultural Critic · New York',
      journalContext: 'Culture & Symptom',
      publishedDate: dt(-5),
      time: '15:00',
      readMin: 8,
      words: 1790,
      published: true,
      featuredOnHome: true,
      heroImage: libraryArmchairImg,
      heroCaption: 'Leather reading chair and philosophy monographs in afternoon library sunlight.',
      galleryImages: [heroCouchImg, mirrorReflectionImg],
      headline: 'The compulsion to optimize: reading burnout through psychoanalytic drive theory',
      deck: 'Why exhaustion persists even after rest—and how a punitive superego disguises itself as neutral self-improvement.',
      brief: [
        ['Beyond simple tiredness', 'Modern burnout frequently reflects relentless internal surveillance rather than mere calendar overload.'],
        ['The ferocious superego', 'Freud observed that the more dutifully one obeys a harsh inner ideal, the hungrier and more critical that ideal becomes.'],
        ['Permission for useless hours', 'Recovering desire requires separating self-worth from continuous measurable output.'],
      ],
      body: [
        'Walk into any bookstore and shelves groan under manuals promising effortless clarity, frictionless focus, and perfected morning routines. Yet the very readers who adopt these systems most faithfully often report a strange, hollow exhaustion that weekends fail to cure.',
        'Psychoanalysis offers an uncomfortable clue: the voice urging us to optimize every waking hour is rarely an impartial efficiency engineer. More often, it is a contemporary mask worn by the Freud’s punitive superego.',
        'Unlike external deadlines, which end when a project ships, an internalized ideal has no natural stopping point. Every small triumph merely raises the baseline of what it demands next.',
      ],
      quote: 'The tragedy of perfectionism is not that we fail our standards—it is that meeting them only convinces the inner judge to raise the bar.',
      quoteBy: 'Arthur Pendelton · New York Symposium',
      fieldNote: 'Draws on Civilization and Its Discontents (1930) alongside contemporary clinical writings on perfectionism.',
      metrics: [
        ['1930', 'Civilization & Discontents', 'Freud’s late essay diagnosing structural guilt as an engine of cultural malaise.'],
        ['Ideal Ego', 'Narcissistic trap', 'Measuring every ordinary afternoon against an impossible fantasy of seamless mastery.'],
        ['Sublimation', 'Alternative path', 'Channeling restless drive energy into craft and relation rather than self-punishment.'],
      ],
      sec2Title: 'Why rest feels strangely guilty',
      sec2Body: [
        'For many driven individuals, an unscheduled Saturday afternoon triggers sudden restlessness or vague dread rather than relief. Without tasks to justify their existence, harsh self-criticism rushes into the vacuum.',
        'Listening to that restlessness reveals how tightly productivity has been fused with conditional love.',
      ],
      sec3Title: 'From self-policing to genuine appetite',
      sec3Body: [
        'Healing burnout is rarely solved by a better calendar app. It begins when a person notices the cruelty of their internal commentary and begins reclaiming slow, non-instrumental pleasures.',
      ],
      callout: '“What looks like ambition from the outside often feels like a hostage negotiation from within.”',
      facts: [
        ['Theme', 'Superego, guilt & contemporary work'],
        ['Key text', 'Civilization and Its Discontents'],
        ['Desk', 'New York Cultural Criticism'],
      ],
      saves: 105,
      recs: 64,
      comments: [],
    },
    {
      id: 'seed-6',
      numId: 6,
      source: 'seed',
      category: 'clinical',
      status: 'Case Note',
      authorName: 'Dr. Clara Weiss',
      authorRole: 'Training Analyst · Vienna Institute',
      journalContext: 'Transference',
      publishedDate: dt(-6),
      time: '09:40',
      readMin: 6,
      words: 1320,
      published: true,
      featuredOnHome: false,
      heroImage: heroCouchImg,
      heroCaption: 'Quiet morning light inside the clinical consulting room.',
      galleryImages: [archiveManuscriptsImg],
      headline: 'Countertransference as compass: when the analyst feels inexplicably bored or rushed',
      deck: 'Rather than an embarrassing clinical error, sudden shifts in the analyst’s own mood often register unspoken enactments in the room.',
      brief: [
        ['From obstacle to instrument', 'Paula Heimann and Racker reframed the analyst’s emotional reactions as vital clinical data when examined carefully.'],
        ['Somatic clues in the chair', 'Sudden drowsiness, irritation, or urgency to rescue often mirrors a split-off state the patient cannot yet put into words.'],
        ['Hold before disclosing', 'Translating countertransference privately guides timing far better than impulsive self-disclosure.'],
      ],
      body: [
        'Early psychoanalytic manuals treated the analyst’s personal feelings during a session as contaminants to be scrubbed away through further personal analysis. Yet mid-century clinicians noticed a recurring pattern: inexplicable waves of sleepiness, impatience, or protectiveness often carried exact information about the patient’s relational world.',
        'If a speaker recounts devastating loss in a bright, breezy tone while the listener quietly feels crushed by heaviness, the affect has not vanished—it has been evacuated across the room through projective identification.',
      ],
      quote: 'My sudden urge to check the clock or fix the problem immediately is usually a signal that I am being recruited into an old script.',
      quoteBy: 'Dr. Clara Weiss · Supervision Seminar',
      fieldNote: 'Reviews Paula Heimann (1950) “On Counter-Transference” and Thomas Ogden’s analytic third.',
      metrics: [
        ['1950', 'Heimann’s turning point', 'Landmark paper reframing countertransference as an instrument of perception.'],
        ['2 forms', 'Racker’s typology', 'Concordant (identifying with the patient) vs. complementary (identifying with an internal object).'],
      ],
      sec2Title: 'Disciplined reflection over raw confession',
      sec2Body: [
        'Recognizing countertransference does not mean blurting out every passing irritation. The work happens internally first: asking what role one is being nudged to play before speaking.',
      ],
      sec3Title: 'The analytic third',
      sec3Body: [
        'Thomas Ogden describes the consulting room as generating a shared intersubjective field neither participant could conjure alone.',
      ],
      callout: '“Every strong mood in the analyst’s chair is a question waiting to be thought, not acted out.”',
      facts: [
        ['Key thinkers', 'Paula Heimann, Heinrich Racker, Thomas Ogden'],
        ['Focus', 'Clinical listening & enactment'],
      ],
      saves: 88,
      recs: 51,
      comments: [],
    },
    {
      id: 'seed-5',
      numId: 5,
      source: 'seed',
      category: 'object-relations',
      status: 'Essay',
      authorName: 'Dr. Naomi Lindqvist',
      authorRole: 'Child & Adult Analyst · London',
      journalContext: 'Kleinian Studies',
      publishedDate: dt(-7),
      time: '13:15',
      readMin: 7,
      words: 1510,
      published: true,
      featuredOnHome: false,
      heroImage: inkblotMonographImg,
      heroCaption: 'Bilateral inkblot prints used as metaphors for splitting and integration.',
      galleryImages: [mirrorReflectionImg],
      headline: 'Splitting and reparation: why ambivalence is a developmental achievement',
      deck: 'Melanie Klein showed how hard it is to hold love and disappointment toward the same person without breaking the world into saints and monsters.',
      brief: [
        ['Paranoid-schizoid relief', 'Dividing people into all-good saviors and all-bad persecutors simplifies overwhelming anxiety, at the cost of reality.'],
        ['The depressive achievement', 'Accepting that the person who comforts us is the same person who frustrates us brings grief—and real gratitude.'],
        ['Reparation vs. manic denial', 'Genuine repair acknowledges harm without grandiosity or instant self-absolution.'],
      ],
      body: [
        'One of Melanie Klein’s most enduring contributions is that psychic positions are not stages we graduate from at age three; they are mental states we oscillate between throughout life, especially under stress or heartbreak.',
        'In the paranoid-schizoid position, anxiety is managed by splitting: allies are idealized as flawless, rivals or disappointments are demonized, and nuance feels dangerous. In the depressive position, one tolerates ambivalence—the painful realization that we sometimes resent those we love.',
      ],
      quote: 'Maturity is not the absence of anger; it is the capacity to remain fond of someone even while disappointed by them.',
      quoteBy: 'Dr. Naomi Lindqvist · London Seminar',
      fieldNote: 'Clinical overview of Klein’s 1935 and 1946 papers on positions and projective mechanisms.',
      metrics: [
        ['2 positions', 'Oscillating states', 'Paranoid-schizoid splitting vs. depressive-position integration.'],
        ['Ambivalence', 'Core threshold', 'Holding love and frustration inside a single whole relationship.'],
      ],
      sec2Title: 'Digital culture and instant splitting',
      sec2Body: [
        'Public discourse rewards rapid moral sorting—hero one afternoon, villain the next. Analytic thinking slows that reflex down long enough to restore complexity.',
      ],
      sec3Title: 'The quiet work of reparation',
      sec3Body: [
        'Where guilt turns constructive, it motivates repair rather than endless self-hatred.',
      ],
      callout: '“Holding mixed feelings toward a real person is harder than idolizing a fantasy—and far more liberating.”',
      facts: [
        ['Thinker', 'Melanie Klein'],
        ['Concepts', 'Splitting, depressive position, reparation'],
      ],
      saves: 94,
      recs: 59,
      comments: [],
    },
    {
      id: 'seed-4',
      numId: 4,
      source: 'seed',
      category: 'lacanian',
      status: 'Essay',
      authorName: 'Julian Mercer',
      authorRole: 'Psychoanalytic Theorist · Paris',
      journalContext: 'Language & Symptom',
      publishedDate: dt(-8),
      time: '12:00',
      readMin: 6,
      words: 1380,
      published: true,
      featuredOnHome: false,
      heroImage: mirrorReflectionImg,
      heroCaption: 'Fragmented plaster forms beside an archival mirror.',
      galleryImages: [],
      headline: 'The symptom as encrypted speech: listening beneath literal complaints',
      deck: 'Why symptoms persist even after we intellectually understand their causes—and what it means to read a symptom like a rebus.',
      brief: [
        ['Insight alone rarely cures', 'Knowing a pattern conceptually often leaves emotional repetition completely untouched.'],
        ['The body speaks sideways', 'When an impossible truth cannot be voiced directly, it surfaces through insomnia, paralysis, or compulsive doubt.'],
      ],
      body: [
        'Patients frequently arrive in consultation exasperated by their own intelligence: “I know exactly why I do this, and I still cannot stop.” Psychoanalysis never promised that textbook self-knowledge alone would dissolve a symptom.',
        'A symptom is not a broken gear; it is an encrypted compromise between a forbidden wish and an anxious prohibition—carrying both pain and a concealed satisfaction.',
      ],
      quote: 'A symptom repeats because it is still trying to say something to someone who has not yet heard it.',
      quoteBy: 'Julian Mercer · Clinical Notebooks',
      fieldNote: 'Examines Freud’s “Inhibitions, Symptoms and Anxiety” alongside Lacanian readings of metaphor.',
      metrics: [
        ['Rebus', 'Diagnostic metaphor', 'Freud compared symptoms and dreams to picture-puzzles requiring phonetic reading.'],
        ['Jouissance', 'Hidden tether', 'Explains why painful habits can feel strangely magnetic to abandon.'],
      ],
      sec2Title: 'Reading metaphors literally in speech',
      sec2Body: [
        'Listening for recurring idioms—“I feel suffocated,” “I always carry everyone else”—often reveals literal somatic echoes of family history.',
      ],
      sec3Title: 'Letting the symptom become ordinary words',
      sec3Body: [
        'When grief or anger finally finds an honest sentence, the body no longer has to dramatize it in silence.',
      ],
      callout: '“Intellectual insight explains the map; analytic speech walks the terrain.”',
      facts: [
        ['Primary reference', 'Freud (1926), Lacan Seminar V'],
        ['Focus', 'Symptom formation & signifiers'],
      ],
      saves: 82,
      recs: 47,
      comments: [],
    },
    {
      id: 'seed-3',
      numId: 3,
      source: 'seed',
      category: 'freudian',
      status: 'Monograph',
      authorName: 'Dr. Helena Kovacs',
      authorRole: 'Archival Historian · Zurich',
      journalContext: 'Mourning & Loss',
      publishedDate: dt(-9),
      time: '15:30',
      readMin: 8,
      words: 1690,
      published: true,
      featuredOnHome: false,
      heroImage: archiveManuscriptsImg,
      heroCaption: 'Archival clinical notebooks opened to annotated essays on grief.',
      galleryImages: [],
      headline: 'Mourning and melancholia: why unacknowledged anger turns grief into self-reproach',
      deck: 'Revisiting Freud’s 1917 distinction between sorrow that slowly releases the lost object and depression that turns accusation inward.',
      brief: [
        ['Mourning knows what was lost', 'Ordinary grief is painful and slow, yet the world feels empty rather than the ego feeling worthless.'],
        ['Melancholia attacks the self', 'When mixed feelings toward a lost person cannot be faced, reproach rebounds onto one’s own character.'],
      ],
      body: [
        'In 1917, surrounded by wartime loss, Freud drafted one of his shortest and most luminous essays. Comparing ordinary bereavement with melancholic depression, he noticed a striking difference: the mourner says the world has become poor and empty; the melancholic insists that they themselves are worthless.',
        'Freud traced that sudden self-hatred to an identification with an ambivalently loved object—turning unspoken disappointment with another person into a relentless trial held inside one’s own chest.',
      ],
      quote: '“Thus the shadow of the object fell upon the ego.”',
      quoteBy: 'Sigmund Freud · Mourning and Melancholia (1917)',
      fieldNote: 'Paired with André Green’s contemporary clinical writings on blank mourning.',
      metrics: [
        ['1917', 'Publication year', 'Key turning point toward Freud’s structural theory of the ego and superego.'],
        ['Shadow', 'Identification loop', 'Incorporating a lost relationship internally to avoid letting it go.'],
      ],
      sec2Title: 'Permission to resent what we miss',
      sec2Body: [
        'Grief loosens its grip when a person is allowed to feel both tenderness and fury toward what vanished or failed them.',
      ],
      sec3Title: 'Grief as slow psychic work',
      sec3Body: [
        'Memory by memory, each shared habit must be touched and loosened rather than rushed past.',
      ],
      callout: '“Self-accusation in depression is often loyalty to someone else disguised as self-hatred.”',
      facts: [
        ['Canonical text', 'Mourning and Melancholia (1917)'],
        ['Focus', 'Grief, ambivalence & identification'],
      ],
      saves: 117,
      recs: 75,
      comments: [],
    },
    {
      id: 'seed-2',
      numId: 2,
      source: 'seed',
      category: 'dream-work',
      status: 'Essay',
      authorName: 'Mateo Serrano',
      authorRole: 'Dream Archive Editor · Buenos Aires',
      journalContext: 'Aesthetic Experience',
      publishedDate: dt(-10),
      time: '10:05',
      readMin: 6,
      words: 1290,
      published: true,
      featuredOnHome: false,
      heroImage: dreamCollageImg,
      heroCaption: 'Contact sheets and cut-paper studies on the studio table.',
      galleryImages: [],
      headline: 'Christopher Bollas and the unthought known: moods that precede vocabulary',
      deck: 'How early relational rhythms linger as bodily atmospheres, aesthetic affinities, and uncanny recognition long before we can name them.',
      brief: [
        ['Remembered without pictures', 'Early infancy leaves procedural expectations of care and distance that never become visual anecdotes.'],
        ['Transformational objects', 'A piece of music, a landscape, or a mentor can suddenly promise to alter our inner weather.'],
      ],
      body: [
        'We carry vast tracts of personal history that were never encoded as sentences. Long before an infant learns nouns, it learns the cadence of footsteps in a hallway, the tension in a pair of hands, and the reliable or erratic rhythm of comfort.',
        'Christopher Bollas named this pre-verbal register “the unthought known”—knowledge lived as style, mood, and attraction rather than explicit memory.',
      ],
      quote: 'We express our earliest idiom not by reciting our biography, but in how we arrange a room, choose a sentence, or enter a silence.',
      quoteBy: 'Mateo Serrano · Aesthetic Studies',
      fieldNote: 'Explores Bollas’s “The Shadow of the Object” (1987).',
      metrics: [
        ['1987', 'The Shadow of the Object', 'Introduced transformational objects and the unthought known into clinical prose.'],
        ['Idiom', 'Personal signature', 'Each individual’s singular way of shaping experience and relation.'],
      ],
      sec2Title: 'Reading atmosphere in the consulting room',
      sec2Body: [
        'An analyst attends not only to logical arguments, but to the weather that settles over the room after a greeting.',
      ],
      sec3Title: 'Finding words for what was only felt',
      sec3Body: [
        'Putting an old atmosphere into shared language transforms silent compulsion into reflective choice.',
      ],
      callout: '“Much of what shapes a life was learned before we had words to witness it.”',
      facts: [
        ['Thinker', 'Christopher Bollas'],
        ['Concept', 'The Unthought Known'],
      ],
      saves: 79,
      recs: 46,
      comments: [],
    },
    {
      id: 'seed-1',
      numId: 1,
      source: 'seed',
      category: 'culture',
      status: 'Symposium',
      authorName: 'Arthur Pendelton',
      authorRole: 'Essayist & Cultural Critic · New York',
      journalContext: 'Literature & Analysis',
      publishedDate: dt(-11),
      time: '17:20',
      readMin: 7,
      words: 1540,
      published: true,
      featuredOnHome: false,
      heroImage: libraryArmchairImg,
      heroCaption: 'Analytic library chair beside tall wooden shutters.',
      galleryImages: [],
      headline: 'Why novelists understood the unconscious before clinicians named it',
      deck: 'From Dostoevsky to Virginia Woolf, literary modernism taught psychoanalysis how consciousness leaks through digression and contradiction.',
      brief: [
        ['Freud’s debt to poets', 'Everywhere Freud went in theory, he famously conceded, a poet or novelist had already been there before him.'],
        ['Stream and interruption', 'Literary interiority showed that human thought leaps by emotional rhyme rather than linear logic.'],
      ],
      body: [
        'Long before clinical journals standardized diagnostic terms, fiction writers were already tracing self-deception, involuntary memory, and the comedy of rationalization. Freud himself repeatedly pointed to Sophocles, Shakespeare, and Dostoevsky as primary teachers.',
        'Reading literature alongside case studies keeps clinical language honest—reminding analysts that every theoretical schema is only a rough sketch of an unruly human voice.',
      ],
      quote: '“The poets and philosophers before me discovered the unconscious; what I discovered was the scientific method by which the unconscious can be studied.”',
      quoteBy: 'Attributed to Sigmund Freud on his 70th birthday',
      fieldNote: 'Opening lecture for the Dialog•nosis winter reading colloquium.',
      metrics: [
        ['1907', 'Gradiva monograph', 'Freud’s first full-length psychoanalytic reading of a literary novella.'],
        ['Polyphony', 'Narrative lesson', 'Resisting single-cause explanations of complex character.'],
      ],
      sec2Title: 'Against reductive psychobiography',
      sec2Body: [
        'The finest psychoanalytic criticism does not diagnose artworks like patients; it lets literature expose blind spots inside theory.',
      ],
      sec3Title: 'Slow reading as clinical training',
      sec3Body: [
        'Attending closely to syntax, pauses, and metaphor on the page trains the same ear required in the consulting room.',
      ],
      callout: '“Good analysis, like good literature, refuses to flatten a paradox into a slogan.”',
      facts: [
        ['Theme', 'Literature & Psychoanalysis'],
        ['Desk', 'New York Winter Colloquium'],
      ],
      saves: 91,
      recs: 54,
      comments: [],
    },
  ];

  const editions: EditionItem[] = [
    { date: dt(0), num: 48, leadId: 'seed-12', lead: 'Why the silence of the consulting room remains our hardest instrument', live: true },
    { date: dt(-1), num: 47, leadId: 'seed-11', lead: 'Reading Freud’s case margins: how deferred action rewrites memory', live: false },
    { date: dt(-2), num: 46, leadId: 'seed-10', lead: 'The mirror stage revisited: image fatigue in algorithmic reflection', live: false },
    { date: dt(-3), num: 45, leadId: 'seed-9', lead: 'Condensation, collage, and the logic of absurd dreams', live: false },
    { date: dt(-4), num: 44, leadId: 'seed-8', lead: 'Winnicott’s transitional space: why play is serious psychic work', live: false },
    { date: dt(-5), num: 43, leadId: 'seed-7', lead: 'The compulsion to optimize: burnout through drive theory', live: false },
  ];

  const debates: DebatePoll[] = [
    {
      id: 1,
      tag: 'CLINICAL',
      title: 'Does tele-analysis preserve transference depth as reliably as sharing a physical consulting room?',
      agree: 54,
      skeptical: 46,
      voted: null,
      note: 'Presence, somatic atmosphere & acoustic silence across screens.',
    },
    {
      id: 2,
      tag: 'FREUDIAN',
      title: 'Should contemporary training institutes keep Freud’s metapsychological drive papers central to first-year seminars?',
      agree: 82,
      skeptical: 18,
      voted: null,
      note: 'Relational clarity vs. energetic & unconscious conflict.',
    },
    {
      id: 3,
      tag: 'LACANIAN',
      title: 'Do variable-length sessions sharpen associative work more effectively than a fixed fifty-minute hour?',
      agree: 38,
      skeptical: 62,
      voted: null,
      note: 'Scansion of speech vs. reliability of the holding frame.',
    },
    {
      id: 4,
      tag: 'OBJECT RELATIONS',
      title: 'Is Winnicott’s concept of the False Self still the clearest lens for modern high-functioning exhaustion?',
      agree: 87,
      skeptical: 13,
      voted: null,
      note: 'Compliant adaptation vs. spontaneous creative living.',
    },
    {
      id: 5,
      tag: 'DREAM-WORK',
      title: 'Are dreams better understood today as emotional digestion (Bion) rather than disguised wish-fulfillment?',
      agree: 66,
      skeptical: 34,
      voted: null,
      note: 'Metabolizing raw affect vs. decoding latent censorship.',
    },
    {
      id: 6,
      tag: 'CULTURE',
      title: 'Has popular therapy vocabulary made genuine free association harder for new patients?',
      agree: 79,
      skeptical: 21,
      voted: null,
      note: 'Diagnostic fluency acting as polished intellectual armor.',
    },
  ];

  const transparency: Record<string, TransparencyState> = {
    '01': { primaryText: 'Verified', caseNotes: 'Verified', bibliography: 'Verified', clinicalEthics: 'Verified' },
    '02': { primaryText: 'Verified', caseNotes: 'Partial', bibliography: 'Verified', clinicalEthics: 'Partial' },
    '03': { primaryText: 'Verified', caseNotes: 'Verified', bibliography: 'Verified', clinicalEthics: 'Verified' },
    '04': { primaryText: 'Verified', caseNotes: 'Verified', bibliography: 'Verified', clinicalEthics: 'Verified' },
    '05': { primaryText: 'Verified', caseNotes: 'Partial', bibliography: 'Verified', clinicalEthics: 'Verified' },
    '06': { primaryText: 'Verified', caseNotes: 'Missing', bibliography: 'Verified', clinicalEthics: 'Verified' },
    '07': { primaryText: 'Verified', caseNotes: 'Missing', bibliography: 'Verified', clinicalEthics: 'Partial' },
    '08': { primaryText: 'Verified', caseNotes: 'Verified', bibliography: 'Verified', clinicalEthics: 'Verified' },
    '09': { primaryText: 'Partial', caseNotes: 'Verified', bibliography: 'Partial', clinicalEthics: 'Verified' },
    '10': { primaryText: 'Verified', caseNotes: 'Verified', bibliography: 'Verified', clinicalEthics: 'Verified' },
  };

  const thinkerWatch: Record<string, { score: number; bookmarked: boolean }> = {};
  THINKERS.forEach((t) => {
    thinkerWatch[t.id] = { score: t.score, bookmarked: t.id === '01' || t.id === '03' };
  });

  return {
    v: 4,
    posts,
    editions,
    debates,
    savedIds: ['seed-12', 'seed-11', 'seed-10', 'seed-8'],
    readIds: ['seed-12', 'seed-10', 'seed-8'],
    recommendedIds: ['seed-12'],
    newsletter: null as null | { email: string; beat: string; freq: string },
    transparency,
    thinkerWatch,
    undo: [] as Array<{ type: string; id: number; prev: { agree: number; skeptical: number; voted: 'Agree' | 'Skeptical' | null }; label: string }>,
    ui: {
      wireBeat: 'all',
      wireSort: 'newest',
      wireQuery: '',
      savedTab: 'saved',
    },
  };
}
