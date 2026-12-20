/**
 * Every word on the cinematic landing.
 *
 * Copy lives here (not inside components) so wording can be changed in one place,
 * and so the research theme can be reviewed against the product in a single file.
 */

export type NavId = 'reference' | 'check' | 'improve'

export type NavItem = {
  id: NavId
  /** Label shown in the vertical nav, the menu panel and the closing buttons. */
  label: string
  /** 'top' scrolls to the start; 'section' scrolls to the top of a scroll block. */
  target: 'top' | { section: number; extraViewports?: number }
  /** Which workspace tab this feature opens, when wired in a later phase. */
  workspaceTab?: 'related' | 'plagiarism' | 'improve'
}

/** The three product features, in scroll order. */
export const NAV: NavItem[] = [
  { id: 'reference', label: 'Reference', target: 'top', workspaceTab: 'related' },
  { id: 'check', label: 'Check research paper', target: { section: 1 }, workspaceTab: 'plagiarism' },
  { id: 'improve', label: 'Improve research paper', target: { section: 2, extraViewports: 1 }, workspaceTab: 'improve' },
]

export const BRAND = {
  wordmark: 'RESEARCHRADAR',
  title: 'ResearchRadar — Academic Paper Intelligence',
  description: 'Let your research reach the next level.',
}

export const UI = {
  loaderHint: 'Click anywhere to enable audio',
  scrollPrompt: 'Scroll to explore',
  menuOpen: 'Open menu',
  menuClose: 'Close menu',
  soundOn: 'Turn sound off',
  soundOff: 'Turn sound on',
}

/** Headline blocks, keyed by section then marker id. Filled per scene phase. */
export const SECTION_LABELS = ['Reference', 'Check research paper', 'Improve research paper'] as const

/**
 * Section 1: the opening screen.
 *
 * The brief's opening line is about wings and distance; here the same rhythm is
 * used for reading, with "ten thousand miles" becoming "ten years of reading" and
 * the paper itself taking the place of the bird.
 */
export const SKY_COPY = {
  eyebrow: 'Reference',
  headline: ['Let your research', 'take flight'],
  body: 'Upload a paper and ResearchRadar reads beside you: it finds what it is built on, what it argues against, and who has already walked this path.',
  scrollHint: UI.scrollPrompt,
  /** Small line above the section's closing pair of statements. */
  aside: 'Made for the reading, not the writing.',
} as const

/**
 * Section 2: checking a paper.
 *
 * The moon in the brief stands where the marks are read; here it is the reference
 * set a paper is measured against.
 */
export const PAPERS_COPY = {
  eyebrow: 'Check research paper',
  headline: ['See every source', 'before you cite it'],
  body: 'ResearchRadar compares your writing against what it cites and what it quietly borrows: exact matches, close paraphrases, and the sentences a reader would want a citation for.',
  features: [
    'Exact and near-duplicate passages, side by side',
    'An indicative signal, labelled as a signal',
    'A citation gap list you can act on',
  ],
} as const

/**
 * Section 3: improving a paper.
 *
 * The brief's frozen lake stands for the state a draft is stuck in; the sun and the
 * flocks are what it is moving toward.
 */
export const CHECK_COPY = {
  // Named for the question this section answers, not for the nav item above it:
  // repeating the nav label verbatim printed the same words twice on screen.
  eyebrow: 'Questions and answers',
  headline: ['Ask what the paper', 'still needs to say'],
  body: 'Put a question to your draft and get an answer drawn from the paper and the work it builds on, with the passage it came from always attached.',
  features: [
    'Answers grounded in your document, never invented',
    'Every claim points back to a citation you can open',
    'Says plainly when the paper does not cover it',
  ],
} as const
