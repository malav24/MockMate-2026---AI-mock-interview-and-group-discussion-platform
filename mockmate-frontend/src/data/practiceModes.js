/**
 * The three practice modes offered by MockMate.
 * Used by the dashboard, the practice selection page and the landing page.
 */
export const PRACTICE_MODES = [
  {
    id: 'interview',
    name: 'AI Mock Interview',
    shortName: 'Interview',
    description:
      'A one-to-one interview with questions drawn from your resume and assigned domain, answered out loud on camera.',
    duration: '15–20 min',
    practises: ['Answer structure', 'Technical clarity', 'Confident delivery'],
    startPath: '/practice/interview-setup',
    startLabel: 'Set up interview',
  },
  {
    id: 'group-discussion',
    name: 'AI Group Discussion',
    shortName: 'Group Discussion',
    description:
      'Join a moderated discussion with three AI participants, each with a different thinking style.',
    duration: '8–10 min',
    practises: ['Taking the floor', 'Building on others', 'Summarising'],
    startPath: '/session/group-discussion',
    startLabel: 'Enter discussion room',
  },
  {
    id: 'quiz',
    name: 'Quiz & Aptitude',
    shortName: 'Quiz',
    description:
      'A timed multiple-choice round covering quantitative, logical and verbal reasoning.',
    duration: '15 min',
    practises: ['Quantitative aptitude', 'Logical reasoning', 'Verbal ability'],
    startPath: '/session/quiz',
    startLabel: 'Start assessment',
  },
];

export function getModeById(modeId) {
  return PRACTICE_MODES.find((mode) => mode.id === modeId) ?? PRACTICE_MODES[0];
}
