/**
 * Interview domains, following Navrachana University's allocation.
 *
 * A DOMAIN is the subject area a student is assessed in (allocated by the
 * university based on their programme). It is different from a PRACTICE MODE
 * (Interview / Group Discussion / Quiz), which is the *format* of practice.
 */
export const DOMAINS = [
  {
    id: 'computer-science',
    name: 'Computer Science',
    shortName: 'CS',
    programmes: ['B.Tech CSE', 'BCA', 'M.Sc. Data Science'],
    focusAreas: ['Data structures', 'DBMS', 'Operating systems', 'Projects'],
  },
  {
    id: 'civil-engineering',
    name: 'Civil Engineering',
    shortName: 'Civil',
    programmes: ['B.Tech Civil'],
    focusAreas: ['Structural basics', 'Construction materials', 'Site management'],
  },
  {
    id: 'mechanical-engineering',
    name: 'Mechanical Engineering',
    shortName: 'Mech',
    programmes: ['B.Tech Mechanical'],
    focusAreas: ['Thermodynamics', 'Manufacturing', 'Machine design'],
  },
  {
    id: 'human-resources',
    name: 'Human Resources',
    shortName: 'HR',
    programmes: ['MBA (HR)', 'BBA'],
    focusAreas: ['Recruitment', 'Employee relations', 'HR policies'],
  },
];

/** Finds a domain object by id. Falls back to Computer Science. */
export function getDomainById(domainId) {
  return DOMAINS.find((domain) => domain.id === domainId) ?? DOMAINS[0];
}

/** Maps a programme chosen at sign-up to the university-allocated domain. */
export function getDomainForProgramme(programme) {
  const match = DOMAINS.find((domain) => domain.programmes.includes(programme));
  return match ? match.id : DOMAINS[0].id;
}

/** Flat list of every programme, used by the sign-up form. */
export const ALL_PROGRAMMES = DOMAINS.flatMap((domain) => domain.programmes);

export const DIFFICULTY_LEVELS = [
  { id: 'beginner', label: 'Beginner', description: 'Fundamentals and introductions' },
  { id: 'intermediate', label: 'Intermediate', description: 'Placement-level questions' },
  { id: 'advanced', label: 'Advanced', description: 'Deeper, scenario-based questions' },
];
