import { Check } from 'lucide-react';
import ModeIllustration from '@/features/practice/ModeIllustration';
import { PRACTICE_MODES } from '@/data/practiceModes';
import styles from './ModesSection.module.css';

/** Extra landing-page copy for each mode (kept here, not in the shared data). */
const MODE_HIGHLIGHTS = {
  interview: 'Questions come from your own resume and your university-assigned domain, so you rehearse the conversation you will actually have.',
  'group-discussion': 'Sit at a virtual table with an analytical, an evidence-focused and a critical AI participant — and practise getting your point heard.',
  quiz: 'An optional timed aptitude round, scored instantly, to round off your placement preparation.',
};

/** Introduces the Interview and Group Discussion modes (plus the optional quiz). */
export default function ModesSection() {
  const [interview, groupDiscussion, quiz] = PRACTICE_MODES;

  return (
    <section className={styles.section} aria-labelledby="modes-title">
      <div className="container">
        <div className={styles.header}>
          <p className="eyebrow">Two ways to practise speaking</p>
          <h2 id="modes-title" className={styles.title}>
            Rehearse the interview. <br />Hold your own in the discussion.
          </h2>
        </div>

        <div className={styles.modes}>
          {[interview, groupDiscussion].map((mode) => (
            <article key={mode.id} className={styles.mode}>
              <ModeIllustration mode={mode.id} className={styles.illustration} />
              <div>
                <h3 className={styles.modeTitle}>{mode.name}</h3>
                <p className={styles.modeText}>{MODE_HIGHLIGHTS[mode.id]}</p>
                <ul className={styles.practises}>
                  {mode.practises.map((skill) => (
                    <li key={skill}>
                      <Check size={16} aria-hidden="true" />
                      {skill}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>

        <p className={styles.quizNote}>
          <strong>Plus: {quiz.name}.</strong> {MODE_HIGHLIGHTS.quiz}
        </p>
      </div>
    </section>
  );
}
