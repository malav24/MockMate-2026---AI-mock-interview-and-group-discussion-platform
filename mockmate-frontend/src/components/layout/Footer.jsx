import { Link } from 'react-router-dom';
import Logo from '@/components/common/Logo';
import styles from './Footer.module.css';

/** Minimal footer for public pages. */
export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.brand}>
          <Logo size="sm" />
          <p className={styles.tagline}>
            AI-powered mock interviews and group discussions for every student.
          </p>
        </div>
        <nav className={styles.links} aria-label="Footer">
          <Link to="/how-it-works">How it works</Link>
          <Link to="/login">Log in</Link>
          <Link to="/signup">Sign up</Link>
        </nav>
        <p className={styles.meta}>
          Major Project · B.Tech CSE · Navrachana University, Vadodara · 2026–27
        </p>
      </div>
    </footer>
  );
}
