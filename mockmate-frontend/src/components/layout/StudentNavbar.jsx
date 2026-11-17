import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LogOut, PanelLeftOpen, PanelLeftClose } from 'lucide-react';
import Logo from '@/components/common/Logo';
import NavbarEmblem from './NavbarEmblem';
import { PRIMARY_NAV_ITEMS } from './navigationItems';
import { useAuth } from '@/context/AuthContext';
import { getFirstName, getInitials } from '@/utils/formatters';
import styles from './StudentNavbar.module.css';

/**
 * StudentNavbar — the floating glass top bar of the student workspace.
 *
 *  - Sidebar toggle (opens / closes the navigation sidebar)
 *  - MockMate logo + a small 3D microphone emblem (livelier on hover)
 *  - Quick links on wide screens (the sidebar has the full navigation)
 *  - The student's initials / first name and Log out
 *
 * @param {boolean}  props.isSidebarOpen
 * @param {Function} props.onToggleSidebar
 */
export default function StudentNavbar({ isSidebarOpen, onToggleSidebar }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isBrandHovered, setIsBrandHovered] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 16);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  const ToggleIcon = isSidebarOpen ? PanelLeftClose : PanelLeftOpen;

  return (
    <motion.header
      className={`${styles.navbar} ${isScrolled ? styles.scrolled : ''}`}
      data-print="hide"
      initial={{ opacity: 0, y: -14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className={styles.inner}>
        <div className={styles.start}>
          <button
            type="button"
            className={styles.toggle}
            onClick={onToggleSidebar}
            aria-expanded={isSidebarOpen}
            aria-controls="student-sidebar"
            aria-label={isSidebarOpen ? 'Close sidebar' : 'Open sidebar'}
            title={isSidebarOpen ? 'Close sidebar' : 'Open sidebar'}
          >
            <ToggleIcon size={20} aria-hidden="true" />
          </button>

          <div
            className={styles.brand}
            onMouseEnter={() => setIsBrandHovered(true)}
            onMouseLeave={() => setIsBrandHovered(false)}
            onFocus={() => setIsBrandHovered(true)}
            onBlur={() => setIsBrandHovered(false)}
          >
            <Logo to="/dashboard" />
            <NavbarEmblem isActive={isBrandHovered} />
          </div>
        </div>

        <nav className={styles.nav} aria-label="Quick links">
          <ul className={styles.links}>
            {PRIMARY_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <NavLink to={to} className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}>
                  <Icon size={17} aria-hidden="true" />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className={styles.account}>
          <span className={styles.user} title={user?.fullName}>
            <span className={styles.avatar} aria-hidden="true">
              {getInitials(user?.fullName)}
            </span>
            <span className={styles.userName}>{getFirstName(user?.fullName)}</span>
          </span>
          <button type="button" className={styles.logout} onClick={handleLogout} aria-label="Log out">
            <LogOut size={17} aria-hidden="true" />
            <span className={styles.logoutText}>Log out</span>
          </button>
        </div>
      </div>
    </motion.header>
  );
}
