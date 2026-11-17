import { UserRoundSearch, Radio, ClipboardCheck } from 'lucide-react';
import styles from './BenefitsSection.module.css';

const BENEFITS = [
  {
    icon: UserRoundSearch,
    title: 'Personalised preparation',
    text: 'Questions are shaped by your resume and the domain your university assigned you — Computer Science, Civil, Mechanical or HR.',
  },
  {
    icon: Radio,
    title: 'Real-time practice',
    text: 'Speak your answers out loud on camera. Live indicators show your pace, filler words and presence while you practise.',
  },
  {
    icon: ClipboardCheck,
    title: 'Structured feedback',
    text: 'A transparent 100-point scorecard across Content, Delivery and Presence, with clear next steps and a PDF report.',
  },
];

/** Key benefits — three short columns, no cards. */
export default function BenefitsSection() {
  return (
    <section className={styles.section} aria-labelledby="benefits-title">
      <div className="container">
        <h2 id="benefits-title" className="sr-only">
          Why students use MockMate
        </h2>
        <ul className={styles.benefits}>
          {BENEFITS.map(({ icon: Icon, title, text }) => (
            <li key={title} className={styles.benefit}>
              <Icon size={24} className={styles.icon} aria-hidden="true" />
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
