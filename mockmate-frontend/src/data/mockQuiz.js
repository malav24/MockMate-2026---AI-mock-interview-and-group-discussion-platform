/**
 * Quiz & Aptitude question bank (mock).
 * `answerIndex` is the index of the correct option and is only used by the
 * mock scoring in quizService — it is never shown during the assessment.
 */
export const QUIZ_DURATION_SECONDS = 15 * 60;

export const QUIZ_SECTIONS = {
  quantitative: 'Quantitative',
  logical: 'Logical',
  verbal: 'Verbal',
};

export const QUIZ_QUESTIONS = [
  {
    id: 'q1',
    section: 'quantitative',
    text: 'A train 150 m long passes a pole in 10 seconds. What is its speed in km/h?',
    options: ['45 km/h', '54 km/h', '60 km/h', '72 km/h'],
    answerIndex: 1,
  },
  {
    id: 'q2',
    section: 'quantitative',
    text: 'If 20% of a number is 45, what is 35% of the same number?',
    options: ['67.5', '72.5', '78.75', '81'],
    answerIndex: 2,
  },
  {
    id: 'q3',
    section: 'quantitative',
    text: 'A shopkeeper sells an item for ₹840 at a 20% profit. What was the cost price?',
    options: ['₹672', '₹700', '₹720', '₹750'],
    answerIndex: 1,
  },
  {
    id: 'q4',
    section: 'logical',
    text: 'Find the next number in the series: 3, 7, 15, 31, 63, …',
    options: ['95', '117', '127', '131'],
    answerIndex: 2,
  },
  {
    id: 'q5',
    section: 'logical',
    text: 'All engineers are graduates. Some graduates are designers. Which conclusion definitely follows?',
    options: [
      'All designers are engineers',
      'Some engineers are designers',
      'No definite conclusion about engineers and designers',
      'No graduate is a designer',
    ],
    answerIndex: 2,
  },
  {
    id: 'q6',
    section: 'logical',
    text: 'If CODE is written as DPEF, how is MATE written?',
    options: ['NBUF', 'NBTF', 'MBUF', 'NAUF'],
    answerIndex: 0,
  },
  {
    id: 'q7',
    section: 'logical',
    text: 'Pointing to a photo, Ravi says, “She is the daughter of my grandfather’s only son.” How is the girl related to Ravi?',
    options: ['Cousin', 'Sister', 'Niece', 'Aunt'],
    answerIndex: 1,
  },
  {
    id: 'q8',
    section: 'verbal',
    text: 'Choose the word closest in meaning to “CONCISE”.',
    options: ['Lengthy', 'Brief', 'Vague', 'Complex'],
    answerIndex: 1,
  },
  {
    id: 'q9',
    section: 'verbal',
    text: 'Choose the correctly spelt word.',
    options: ['Accomodate', 'Acommodate', 'Accommodate', 'Acomodate'],
    answerIndex: 2,
  },
  {
    id: 'q10',
    section: 'verbal',
    text: 'Fill in the blank: “Neither the manager nor the employees ___ aware of the change.”',
    options: ['was', 'were', 'is', 'has been'],
    answerIndex: 1,
  },
];
