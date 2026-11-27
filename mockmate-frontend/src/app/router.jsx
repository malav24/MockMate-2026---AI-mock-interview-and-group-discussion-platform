import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';

import PublicLayout from '@/components/layout/PublicLayout';
import StudentLayout from '@/components/layout/StudentLayout';
import SessionLayout from '@/components/layout/SessionLayout';
import ProtectedRoute from '@/components/routing/ProtectedRoute';
import GuestRoute from '@/components/routing/GuestRoute';
import RouteErrorPage from '@/pages/errors/RouteErrorPage';
import Loader from '@/components/common/Loader';

/*
 * Every page is lazy-loaded so the browser only downloads the code for the
 * page being viewed. (The landing page is lazy too — its 3D scene is split
 * out into a separate chunk as well.)
 */
const LandingPage = lazy(() => import('@/pages/landing/LandingPage'));
const HowItWorksPage = lazy(() => import('@/pages/how-it-works/HowItWorksPage'));
const LoginPage = lazy(() => import('@/pages/auth/LoginPage'));
const SignupPage = lazy(() => import('@/pages/auth/SignupPage'));
const DashboardPage = lazy(() => import('@/pages/dashboard/DashboardPage'));
const ResumePage = lazy(() => import('@/pages/resume/ResumePage'));
const PracticeSelectionPage = lazy(() => import('@/pages/practice/PracticeSelectionPage'));
const InterviewSetupPage = lazy(() => import('@/pages/practice/InterviewSetupPage'));
const InterviewPage = lazy(() => import('@/pages/interview/InterviewPage'));
const GroupDiscussionPage = lazy(() => import('@/features/group-discussion/pages/GroupDiscussionPage'));
const QuizPage = lazy(() => import('@/pages/quiz/QuizPage'));
const QuizSetupPage = lazy(() => import('@/pages/quiz/QuizSetupPage'));
const QuizReviewPage = lazy(() => import('@/pages/quiz/QuizReviewPage'));
const ResultsPage = lazy(() => import('@/pages/results/ResultsPage'));
const HistoryPage = lazy(() => import('@/pages/history/HistoryPage'));
const ProfilePage = lazy(() => import('@/pages/profile/ProfilePage'));
const NotFoundPage = lazy(() => import('@/pages/errors/NotFoundPage'));

/**
 * Route map
 *
 *  Public (PublicLayout)      /  /how-it-works  /login  /signup
 *  Student (StudentLayout — navbar, toggle sidebar, mesh background)
 *                             /dashboard  /resume  /practice  /practice/interview-setup
 *                             /practice/quiz-setup  /quiz/:quizId/review
 *                             /history  /profile  /results/:resultId
 *  Live sessions (SessionLayout — focused, no sidebar)
 *                             /session/interview  /session/quiz
 *                             /session/quiz/:quizId
 *  Group discussion (own full-screen + normal layouts)  /session/group-discussion
 */
export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { path: '/', element: <LandingPage /> },
      { path: '/how-it-works', element: <HowItWorksPage /> },
      {
        element: <GuestRoute />,
        children: [
          { path: '/login', element: <LoginPage /> },
          { path: '/signup', element: <SignupPage /> },
        ],
      },
    ],
  },
  {
    element: <ProtectedRoute />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <StudentLayout />,
        children: [
          { path: '/dashboard', element: <DashboardPage /> },
          { path: '/resume', element: <ResumePage /> },
          { path: '/practice', element: <PracticeSelectionPage /> },
          { path: '/practice/interview-setup', element: <InterviewSetupPage /> },
          { path: '/practice/quiz-setup', element: <QuizSetupPage /> },
          { path: '/quiz/:quizId/review', element: <QuizReviewPage /> },
          { path: '/history', element: <HistoryPage /> },
          { path: '/profile', element: <ProfilePage /> },
          { path: '/results/:resultId', element: <ResultsPage /> },
          { path: '/app', element: <Navigate to="/dashboard" replace /> },
        ],
      },
      {
        element: <SessionLayout />,
        children: [
          { path: '/session/interview', element: <InterviewPage /> },
          { path: '/session/quiz', element: <QuizPage /> },
          { path: '/session/quiz/:quizId', element: <QuizPage /> },
        ],
      },
      // The group discussion has its own immersive / normal layouts.
      {
        path: '/session/group-discussion',
        element: (
          <Suspense fallback={<Loader fullPage label="Preparing the discussion room…" />}>
            <GroupDiscussionPage />
          </Suspense>
        ),
      },
    ],
  },
  {
    element: <PublicLayout />,
    children: [{ path: '*', element: <NotFoundPage /> }],
  },
]);
