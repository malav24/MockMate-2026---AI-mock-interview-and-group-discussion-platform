import { motion } from 'framer-motion';

/**
 * Wraps a page so it fades in gently when the route changes.
 * Framer Motion automatically skips the movement when the user
 * prefers reduced motion (configured in app/providers.jsx).
 */
export default function PageTransition({ children, className }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
