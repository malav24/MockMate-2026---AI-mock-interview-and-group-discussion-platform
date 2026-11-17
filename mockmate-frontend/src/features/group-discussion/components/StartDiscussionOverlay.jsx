import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import styles from './StartDiscussionOverlay.module.css';

/**
 * The entrance: a clean white veil lifts away to reveal the room while the
 * table rises and the participants take their seats behind it. When it
 * has finished, `onDone` starts the discussion (MOD opens, timer starts).
 */
export default function StartDiscussionOverlay({ visible, topic, ready, onDone }) {
  useEffect(() => {
    if (!visible || !ready) return undefined;
    const id = setTimeout(onDone, 3400);
    return () => clearTimeout(id);
  }, [visible, ready, onDone]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className={styles.overlay}
          initial={{ opacity: 1 }}
          animate={{ opacity: ready ? 0 : 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.4, delay: ready ? 1.1 : 0, ease: [0.4, 0, 0.2, 1] }}
        >
          <motion.div
            className={styles.content}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
          >
            <p className={styles.eyebrow}>Entering the discussion room</p>
            {topic && <h2 className={styles.topic}>{topic}</h2>}
            <span className={styles.line} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
