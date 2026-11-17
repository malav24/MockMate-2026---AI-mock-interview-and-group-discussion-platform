import { ArrowRight, ShieldCheck } from 'lucide-react';
import Button from '@/components/common/Button';
import PageTransition from '@/components/common/PageTransition';
import JourneySection from '@/features/landing/JourneySection';
import { SCORING_RUBRIC } from '@/data/scoringRubric';
import { DOMAINS } from '@/data/domains';
import { useDocumentTitle } from '@/hooks/useEnvironment';
import styles from './HowItWorksPage.module.css';

/**
 * How It Works — explains the journey, the transparent 100-point scoring,
 * the university-allocated domains and the privacy approach.
 */
export default function HowItWorksPage() {
  useDocumentTitle('How it works');

  return (
    <PageTransition>
      <section className={styles.intro}>
        <div className="container">
          <p className="eyebrow">How it works</p>
          <h1 className={styles.title}>Practice that explains itself.</h1>
          <p className={styles.lead}>
            MockMate turns a mock interview or group discussion into a clear, 100-point scorecard —
            and shows you exactly how every point was earned.
          </p>
        </div>
      </section>

      <JourneySection id="journey" title="From sign-in to scorecard" />

      {/* Transparent scoring */}
      <section className={styles.section} aria-labelledby="scoring-title">
        <div className="container">
          <div className={styles.sectionHeader}>
            <p className="eyebrow">Transparent scoring</p>
            <h2 id="scoring-title">One score out of 100, in three parts</h2>
          </div>
          <div className={styles.rubric}>
            {Object.entries(SCORING_RUBRIC).map(([key, component]) => (
              <article key={key} className={styles.rubricColumn}>
                <p className={styles.points}>
                  {component.maxPoints}
                  <span> points</span>
                </p>
                <h3>{component.label}</h3>
                <p className="muted">{component.description}</p>
                <ul className={styles.criteria}>
                  {component.criteria.map((criterion) => (
                    <li key={criterion.key}>
                      <span>{criterion.label}</span>
                      <span>{criterion.maxPoints}</span>
                    </li>
                  ))}
                </ul>
                <p className={styles.source}>Measured with {component.measuredBy.toLowerCase()}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Domains */}
      <section className={`${styles.section} ${styles.tinted}`} aria-labelledby="domains-title">
        <div className={`container ${styles.split}`}>
          <div>
            <p className="eyebrow">Domains</p>
            <h2 id="domains-title">Allocated by your university</h2>
            <p className="muted">
              Your domain is assigned by the university based on your programme. You practise in any
              mode — interview, group discussion or quiz — within that domain.
            </p>
          </div>
          <ul className={styles.domains}>
            {DOMAINS.map((domain) => (
              <li key={domain.id}>
                <strong>{domain.name}</strong>
                <span>{domain.focusAreas.join(' · ')}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Privacy */}
      <section className={styles.section} aria-labelledby="privacy-title">
        <div className={`container ${styles.privacy}`}>
          <ShieldCheck size={32} className={styles.privacyIcon} aria-hidden="true" />
          <div>
            <h2 id="privacy-title">Privacy-first by design</h2>
            <p className="muted">
              Face checks confirm it is really you, but video is processed privately and no face data
              is stored — in line with the Digital Personal Data Protection Act, 2023.
            </p>
          </div>
          <Button to="/signup" iconRight={ArrowRight}>
            Create your account
          </Button>
        </div>
      </section>
    </PageTransition>
  );
}
