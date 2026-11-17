import { Link } from 'react-router-dom';
import styles from './Logo.module.css';

/**
 * MockMate logo: the two-speech-bubble mark (public/brand/mockmate-logo.png) plus wordmark.
 * Pass to={null} to render it without a link (e.g. inside live sessions,
 * where leaving must go through the "exit session" confirmation).
 */
export default function Logo({ to = '/', showWordmark = true, size = 'md' }) {
  const Wrapper = to ? Link : 'span';
  const wrapperProps = to ? { to, 'aria-label': 'MockMate home' } : { 'aria-label': 'MockMate' };

  return (
    <Wrapper className={`${styles.logo} ${styles[size]}`} {...wrapperProps}>
      <img className={styles.mark} src="/brand/mockmate-logo.png" alt="" width="34" height="34" />
      {showWordmark && (
        <span className={styles.wordmark}>
          Mock<span>Mate</span>
        </span>
      )}
    </Wrapper>
  );
}
