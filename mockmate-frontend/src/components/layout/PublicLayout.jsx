import { Suspense } from 'react';
import { Outlet, ScrollRestoration } from 'react-router-dom';
import Navbar from './Navbar';
import Footer from './Footer';
import Loader from '@/components/common/Loader';
import styles from './PublicLayout.module.css';

/**
 * Layout for public pages (Home, How It Works, Login, Sign Up):
 * top navigation bar, page content and a minimal footer.
 */
export default function PublicLayout() {
  return (
    <div className={styles.layout}>
      <a href="#main-content" className={styles.skipLink}>
        Skip to content
      </a>
      <Navbar />
      <main id="main-content" className={styles.main}>
        <Suspense fallback={<Loader fullPage />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <ScrollRestoration />
    </div>
  );
}
