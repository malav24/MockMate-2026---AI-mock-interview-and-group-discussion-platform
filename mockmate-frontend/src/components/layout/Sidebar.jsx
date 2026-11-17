import { NavLink, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getDomainById } from '@/data/domains';
import { getInitials } from '@/utils/formatters';
import { SIDEBAR_SECTIONS } from './navigationItems';
import styles from './Sidebar.module.css';

/**
 * Sidebar — the student workspace navigation panel.
 *
 * Closed by default; the toggle button in StudentNavbar opens it.
 *  - Wide screens: a floating panel beside the content (content makes room)
 *  - Smaller screens: slides over the content with a soft backdrop
 * While closed it is `inert`, so keyboard and screen-reader users never
 * land on hidden links.
 *
 * @param {boolean}  props.isOpen
 * @param {Function} props.onClose
 */
export default function Sidebar({ isOpen, onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const domain = getDomainById(user?.assignedDomainId);

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  const linkClass = ({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`;

  return (
    <>
      <div
        className={`${styles.backdrop} ${isOpen ? styles.backdropVisible : ''}`}
        onClick={onClose}
        aria-hidden="true"
        data-print="hide"
      />
      <aside
        id="student-sidebar"
        className={`${styles.sidebar} ${isOpen ? styles.open : ''}`}
        aria-label="Sidebar"
        inert={!isOpen || undefined}
        data-print="hide"
      >
        <nav aria-label="Student workspace" className={styles.nav}>
          {SIDEBAR_SECTIONS.map((section) => (
            <div key={section.title} className={styles.section}>
              <p className={styles.sectionTitle}>{section.title}</p>
              <ul>
                {section.items.map(({ to, label, icon: Icon }) => (
                  <li key={to}>
                    <NavLink to={to} className={linkClass}>
                      <Icon size={19} aria-hidden="true" />
                      <span>{label}</span>
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className={styles.footer}>
          <div className={styles.profile}>
            <span className={styles.avatar} aria-hidden="true">
              {getInitials(user?.fullName)}
            </span>
            <div className={styles.profileText}>
              <strong>{user?.fullName}</strong>
              <span>{domain.name}</span>
            </div>
          </div>
          <button type="button" className={styles.logout} onClick={handleLogout}>
            <LogOut size={18} aria-hidden="true" />
            <span>Log out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
