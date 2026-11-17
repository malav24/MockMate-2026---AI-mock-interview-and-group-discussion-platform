import { motion } from 'framer-motion';
import { JOURNEY_STEPS } from '@/data/journeySteps';
import styles from './JourneySection.module.css';

/**
 * "How MockMate works" — the student journey as a numbered timeline.
 * Steps come from data/journeySteps.js (taken from the PPT's flow slide).
 */
export default function JourneySection({ id = 'how-it-works', title = 'How MockMate works' }) {
  return (
    <section id={id} className={styles.section} aria-labelledby={`${id}-title`}>
      <div className="container">
        <div className={styles.header}>
          <p className="eyebrow">The student journey</p>
          <h2 id={`${id}-title`} className={styles.title}>
            {title}
          </h2>
          <p className="muted">From signing in to a scorecard you can act on.</p>
        </div>

        <ol className={styles.steps}>
          {JOURNEY_STEPS.map((step, index) => (
            <motion.li
              key={step.id}
              className={styles.step}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.4, delay: index * 0.06 }}
            >
              <span className={styles.number} aria-hidden="true">
                <step.icon size={18} />
              </span>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}
