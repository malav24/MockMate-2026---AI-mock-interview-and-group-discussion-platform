import { LayoutDashboard, Mic, History, UserRound, FileText } from 'lucide-react';

/**
 * Student workspace navigation — one source for the navbar and the sidebar.
 */

/** Main destinations (also shown as quick links in the navbar). */
export const PRIMARY_NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/practice', label: 'Practise', icon: Mic },
  { to: '/history', label: 'History', icon: History },
  { to: '/profile', label: 'Profile', icon: UserRound },
];

/** Sidebar sections. */
export const SIDEBAR_SECTIONS = [
  {
    title: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/practice', label: 'Practise', icon: Mic },
      { to: '/history', label: 'History', icon: History },
    ],
  },
  {
    title: 'Preparation',
    items: [{ to: '/resume', label: 'Resume', icon: FileText }],
  },
  {
    title: 'Account',
    items: [{ to: '/profile', label: 'Profile', icon: UserRound }],
  },
];
