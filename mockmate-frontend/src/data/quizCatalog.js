/**
 * Quiz option catalogue — mirrors mockmate-backend/app/data/quiz_catalog.json.
 *
 * The live setup screen loads the authoritative catalogue from
 * GET /quizzes/catalog. This copy is used in offline mode and as the initial
 * render while that request is in flight, so the form never flashes empty.
 */
export const QUIZ_CATALOG = {
  categories: [
    {
      id: 'aptitude',
      label: 'Aptitude',
      description: 'Quantitative, logical, verbal, data-interpretation and analytical reasoning.',
      topics: [
        { id: 'quantitative', label: 'Quantitative Aptitude' },
        { id: 'logical', label: 'Logical Reasoning' },
        { id: 'verbal', label: 'Verbal Ability' },
        { id: 'data-interpretation', label: 'Data Interpretation' },
        { id: 'analytical', label: 'Analytical Reasoning' },
      ],
      formats: ['mcq', 'numerical', 'short_answer'],
      defaultFormats: ['mcq'],
    },
    {
      id: 'programming',
      label: 'Programming',
      description:
        'Programming fundamentals, data structures and algorithms, code output, debugging and coding problems.',
      topics: [
        { id: 'fundamentals', label: 'Programming Fundamentals' },
        { id: 'dsa', label: 'Data Structures & Algorithms' },
        { id: 'code-output', label: 'Code Output Prediction' },
        { id: 'debugging', label: 'Debugging' },
        { id: 'coding-problems', label: 'Coding Problems' },
      ],
      formats: ['mcq', 'coding', 'short_answer'],
      defaultFormats: ['mcq', 'coding'],
    },
    {
      id: 'technical',
      label: 'Technical',
      description:
        'OOP, DBMS, operating systems, networks, software engineering and language-specific topics.',
      topics: [
        { id: 'oop', label: 'Object-Oriented Programming' },
        { id: 'dbms', label: 'DBMS & SQL' },
        { id: 'os', label: 'Operating Systems' },
        { id: 'networks', label: 'Computer Networks' },
        { id: 'software-engineering', label: 'Software Engineering' },
        { id: 'python', label: 'Python' },
        { id: 'java', label: 'Java' },
        { id: 'c-cpp', label: 'C / C++' },
        { id: 'javascript', label: 'JavaScript' },
        { id: 'react', label: 'React' },
      ],
      formats: ['mcq', 'coding', 'numerical', 'short_answer'],
      defaultFormats: ['mcq', 'short_answer'],
    },
  ],
  formats: {
    mcq: {
      id: 'mcq',
      label: 'Multiple choice',
      shortLabel: 'MCQ',
      description: 'One or more correct options; graded exactly on the server.',
      supportsMultiSelect: true,
    },
    numerical: {
      id: 'numerical',
      label: 'Numerical answer',
      shortLabel: 'Numerical',
      description: 'A number typed by the student; graded with normalisation and tolerance.',
      supportsMultiSelect: false,
    },
    short_answer: {
      id: 'short_answer',
      label: 'Short answer',
      shortLabel: 'Written',
      description: 'A written answer graded against a rubric with criterion-level feedback.',
      supportsMultiSelect: false,
    },
    coding: {
      id: 'coding',
      label: 'Coding problem',
      shortLabel: 'Coding',
      description:
        'A complete stdin/stdout program run against visible and hidden tests in an isolated sandbox.',
      supportsMultiSelect: false,
    },
  },
  difficulties: {
    easy: 'Easy — fundamentals and direct recall.',
    medium: 'Medium — typical placement-level application and reasoning.',
    hard: 'Hard — multi-step problems, edge cases and deeper analysis.',
    mixed: 'Mixed — a balanced spread across easy, medium and hard.',
  },
  languages: [
    { id: 'python', label: 'Python' },
    { id: 'java', label: 'Java' },
    { id: 'c', label: 'C' },
    { id: 'cpp', label: 'C++' },
    { id: 'javascript', label: 'JavaScript' },
  ],
  limits: {
    minQuestions: 5,
    maxQuestions: 50,
    minDurationSeconds: 120,
    maxDurationSeconds: 7200,
  },
};

export const FORMAT_ORDER = ['mcq', 'numerical', 'short_answer', 'coding'];

export function getCategory(categoryId) {
  return QUIZ_CATALOG.categories.find((category) => category.id === categoryId) ?? null;
}

export function getCategoryLabel(categoryId) {
  return getCategory(categoryId)?.label ?? categoryId;
}

export function getFormatMeta(formatId) {
  return QUIZ_CATALOG.formats[formatId] ?? null;
}

export function getFormatLabel(formatId) {
  const meta = getFormatMeta(formatId);
  return meta?.shortLabel ?? meta?.label ?? formatId;
}

/** Formats that every selected category supports (the safe intersection). */
export function formatsSupportedBy(categories) {
  if (!categories.length) return [];
  return FORMAT_ORDER.filter((format) =>
    categories.every((categoryId) => getCategory(categoryId)?.formats.includes(format)),
  );
}

/** Formats that at least one selected category supports. */
export function formatsSupportedByAny(categories) {
  return FORMAT_ORDER.filter((format) =>
    categories.some((categoryId) => getCategory(categoryId)?.formats.includes(format)),
  );
}

export function topicBelongsTo(topicId, categoryId) {
  return Boolean(getCategory(categoryId)?.topics.some((topic) => topic.id === topicId));
}
