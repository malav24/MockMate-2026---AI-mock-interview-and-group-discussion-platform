import { ScanFace, FileText, LayoutGrid, Video, BarChart3 } from 'lucide-react';

/**
 * The student journey from the PPT's "System Architecture & Flow" slide.
 * Shown on the landing page; each item has its own icon.
 */
export const JOURNEY_STEPS = [
  {
    id: 'login',
    icon: ScanFace,
    title: 'Sign in with Face ID',
    description:
      'Create your account and complete a quick liveness check. Your face is verified, never stored.',
  },
  {
    id: 'resume',
    icon: FileText,
    title: 'Upload your resume',
    description:
      'MockMate reads your skills and projects so interview questions are about you, not a generic list.',
  },
  {
    id: 'mode',
    icon: LayoutGrid,
    title: 'Pick a practice mode',
    description:
      'Choose a mock interview, an AI group discussion or a quiz in your university-assigned domain.',
  },
  {
    id: 'session',
    icon: Video,
    title: 'Practise live',
    description:
      'Answer out loud on camera in a proctored session while live indicators track your pace and presence.',
  },
  {
    id: 'scorecard',
    icon: BarChart3,
    title: 'Get your scorecard',
    description:
      'See a 100-point score across Content, Delivery and Presence, with a downloadable PDF report.',
  },
];
