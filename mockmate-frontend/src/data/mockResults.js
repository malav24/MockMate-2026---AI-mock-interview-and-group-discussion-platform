/**
 * Sample completed sessions with full scorecard data.
 *
 * Interview and Group Discussion results store `criteriaScores` that map to
 * the 100-point rubric in scoringRubric.js. Quiz results store
 * `sectionScores` (10 points per correct answer).
 * Totals are always CALCULATED from these values (see utils/scoring.js),
 * never typed by hand, so the breakdown always adds up.
 */
export const MOCK_RESULTS = [
  {
    id: 'r-1006',
    mode: 'interview',
    title: 'Mock Interview — Civil Engineering',
    domainId: 'civil-engineering',
    date: '2026-11-11T16:20:00.000Z',
    durationSeconds: 1084,
    status: 'completed',
    details: { difficulty: 'Intermediate', questionCount: 8, basis: 'Resume + domain' },
    criteriaScores: {
      relevance: 17, depth: 15, structure: 7,
      pace: 8, fluency: 6, clarity: 8,
      eyeContact: 8, composure: 7,
    },
    questionScores: [
      { label: 'Q1', score: 8.5 }, { label: 'Q2', score: 8.0 }, { label: 'Q3', score: 7.0 },
      { label: 'Q4', score: 6.5 }, { label: 'Q5', score: 8.0 }, { label: 'Q6', score: 7.5 },
      { label: 'Q7', score: 7.0 }, { label: 'Q8', score: 8.5 },
    ],
    strengths: [
      'Explained your fly-ash brick results with clear numbers.',
      'Steady speaking pace — around 135 words per minute on average.',
      'Maintained good camera presence for most of the session.',
    ],
    improvements: [
      'The slab design answer lacked a worked example.',
      'Filler words (“um”, “basically”) increased under pressure.',
      'Behavioural answer skipped the Result part of STAR.',
    ],
    suggestions: [
      'For each technical concept, prepare one real example from your own projects.',
      'Pause for a second instead of using a filler word when you need time to think.',
      'Close every behavioural answer with a measurable result.',
    ],
  },
  {
    id: 'r-1005',
    mode: 'group-discussion',
    title: 'Group Discussion — AI in examinations',
    domainId: 'civil-engineering',
    date: '2026-11-08T11:05:00.000Z',
    durationSeconds: 612,
    status: 'completed',
    details: { topic: 'Should AI tools be allowed in university examinations?', turnsTaken: 3 },
    criteriaScores: {
      relevance: 16, depth: 14, structure: 7,
      pace: 7, fluency: 7, clarity: 7,
      eyeContact: 7, composure: 6,
    },
    strengths: [
      'Built on another participant’s point instead of repeating it.',
      'Your summary captured the group’s position accurately.',
    ],
    improvements: [
      'Entered the discussion late — first contribution after 4 minutes.',
      'One point was made without supporting evidence.',
    ],
    suggestions: [
      'Aim to make your first contribution within the first two minutes.',
      'Use the “point → reason → example” pattern for each contribution.',
    ],
  },
  {
    id: 'r-1004',
    mode: 'quiz',
    title: 'Quiz & Aptitude — Mixed set',
    domainId: 'civil-engineering',
    date: '2026-11-05T09:40:00.000Z',
    durationSeconds: 742,
    status: 'completed',
    details: { questionCount: 10, attempted: 10 },
    sectionScores: [
      { key: 'quantitative', label: 'Quantitative', correct: 2, total: 3 },
      { key: 'logical', label: 'Logical', correct: 4, total: 4 },
      { key: 'verbal', label: 'Verbal', correct: 2, total: 3 },
    ],
    strengths: ['All logical reasoning questions answered correctly.'],
    improvements: ['Profit and loss question answered incorrectly.'],
    suggestions: ['Revise cost price / selling price formulas and practise 10 timed questions.'],
  },
  {
    id: 'r-1003',
    mode: 'interview',
    title: 'Mock Interview — Civil Engineering',
    domainId: 'civil-engineering',
    date: '2026-10-30T15:10:00.000Z',
    durationSeconds: 960,
    status: 'completed',
    details: { difficulty: 'Beginner', questionCount: 6, basis: 'Domain only' },
    criteriaScores: {
      relevance: 15, depth: 13, structure: 6,
      pace: 7, fluency: 5, clarity: 7,
      eyeContact: 8, composure: 7,
    },
    questionScores: [
      { label: 'Q1', score: 7.5 }, { label: 'Q2', score: 6.0 }, { label: 'Q3', score: 6.5 },
      { label: 'Q4', score: 7.0 }, { label: 'Q5', score: 7.0 }, { label: 'Q6', score: 7.0 },
    ],
    strengths: ['Good introduction that linked your internship to your goals.'],
    improvements: ['Answers on foundations were too brief.', 'Frequent filler words.'],
    suggestions: ['Practise explaining core design concepts aloud for 60 seconds each.'],
  },
  {
    id: 'r-1002',
    mode: 'interview',
    title: 'Mock Interview — Human Resources',
    domainId: 'human-resources',
    date: '2026-10-24T17:45:00.000Z',
    durationSeconds: 402,
    status: 'incomplete',
    details: { difficulty: 'Beginner', questionCount: 5, basis: 'Domain only', answered: 2 },
    criteriaScores: {
      relevance: 14, depth: 12, structure: 6,
      pace: 7, fluency: 6, clarity: 6,
      eyeContact: 6, composure: 5,
    },
    strengths: ['Good awareness of onboarding practices.'],
    improvements: ['Session ended after 2 of 5 questions — partial report.'],
    suggestions: ['Complete a full session to get a reliable score.'],
  },
  {
    id: 'r-1001',
    mode: 'group-discussion',
    title: 'Group Discussion — Remote work',
    domainId: 'civil-engineering',
    date: '2026-10-18T10:00:00.000Z',
    durationSeconds: 588,
    status: 'completed',
    details: { topic: 'Is remote work better for early-career professionals?', turnsTaken: 2 },
    criteriaScores: {
      relevance: 13, depth: 11, structure: 6,
      pace: 6, fluency: 6, clarity: 6,
      eyeContact: 6, composure: 4,
    },
    strengths: ['Clear opening statement.'],
    improvements: ['Spoke only twice in a ten-minute discussion.'],
    suggestions: ['Practise “building on” phrases to join conversations more naturally.'],
  },
];
