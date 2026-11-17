/**
 * Demo student account used by the mock authentication service.
 * A generic sample candidate: a final-year Civil Engineering student
 * preparing for a first campus interview.
 * Faculty can log in with DEMO_CREDENTIALS during the demonstration.
 */
export const DEMO_CREDENTIALS = {
  email: 'candidate@mockmate.app',
  password: 'Demo@1234',
};

export const MOCK_USER = {
  id: 'stu-1042',
  fullName: 'Demo Candidate',
  email: DEMO_CREDENTIALS.email,
  phone: '+91 98250 41234',
  enrollmentNumber: '23000417',
  university: 'Navrachana University, Vadodara',
  programme: 'B.Tech Civil',
  semester: '7',
  graduationYear: '2027',
  assignedDomainId: 'civil-engineering',
  faceRegistered: true,
  joinedAt: '2026-07-21T10:30:00.000Z',
  preferences: {
    emailReminders: true,
    showLiveMetrics: true,
    readQuestionsAloud: true,
    reduceMotion: false,
  },
};
