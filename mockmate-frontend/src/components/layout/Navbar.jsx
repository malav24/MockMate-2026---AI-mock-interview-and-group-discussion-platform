import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import Logo from '@/components/common/Logo';
import Button from '@/components/common/Button';
import { useAuth } from '@/context/AuthContext';
import styles from './Navbar.module.css';

const PUBLIC_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/how-it-works', label: 'How It Works' },
];

/**
 * Top navigation for public pages.
 * Collapses into a menu button on small screens.
 * Shows "Go to dashboard" instead of Login/Sign Up when already logged in.
 */
export default function Navbar() {
  const { isAuthenticated } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const location = useLocation();

  // Close the mobile menu after navigating.
  useEffect(() => setIsMenuOpen(false), [location.pathname]);

  return (
    <header className={styles.navbar}>
      <div className={`container ${styles.inner}`}>
        <Logo />

        <button
          type="button"
          className={styles.menuButton}
          onClick={() => setIsMenuOpen((open) => !open)}
          aria-expanded={isMenuOpen}
          aria-controls="public-navigation"
          aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
        >
          {isMenuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>

        <nav
          id="public-navigation"
          className={`${styles.nav} ${isMenuOpen ? styles.navOpen : ''}`}
          aria-label="Main"
        >
          <ul className={styles.links}>
            {PUBLIC_LINKS.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end={link.end}
                  className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
          <div className={styles.actions}>
            {isAuthenticated ? (
              <Button to="/dashboard">Go to dashboard</Button>
            ) : (
              <>
                <Button to="/login" variant="ghost">
                  Log in
                </Button>
                <Button to="/signup">Sign up</Button>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
