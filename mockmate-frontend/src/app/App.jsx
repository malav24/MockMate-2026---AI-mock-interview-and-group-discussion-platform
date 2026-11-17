import { RouterProvider } from 'react-router-dom';
import AppProviders from './providers';
import { router } from './router';

/**
 * Root component. It only wires together global providers and the router —
 * all pages live in /pages and all routes are declared in router.jsx.
 */
export default function App() {
  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  );
}
