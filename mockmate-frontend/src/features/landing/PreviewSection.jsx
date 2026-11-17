import { ArrowRight } from 'lucide-react';
import Button from '@/components/common/Button';
import StatusBadge from '@/components/common/StatusBadge';
import ScoreRing from '@/features/analytics/ScoreRing';
import ScoreBreakdown from '@/features/analytics/ScoreBreakdown';
import { MOCK_RESULTS } from '@/data/mockResults';
import { getScoreComponents, calculateTotalScore } from '@/utils/scoring';
import { getPerformanceBand } from '@/data/scoringRubric';
import styles from './PreviewSection.module.css';

/**
 * Product preview — a real (read-only) scorecard rendered with the same
 * components the Results page uses, framed like an app window.
 */
export default function PreviewSection() {
  const sampleResult = MOCK_RESULTS[0];
  const totalScore = calculateTotalScore(sampleResult);
  const band = getPerformanceBand(totalScore);

  return (
    <section className={styles.section} aria-labelledby="preview-title">
      <div className={`container ${styles.grid}`}>
        <div className={styles.copy}>
          <p className="eyebrow">The scorecard</p>
          <h2 id="preview-title" className={styles.title}>
            Know exactly what to improve before the real interview.
          </h2>
          <p className="muted">
            Every session ends with a transparent breakdown. Content is judged on what you said,
            Delivery on how you said it, and Presence on how you came across on camera.
          </p>
          <Button to="/signup" iconRight={ArrowRight}>
            Try a practice session
          </Button>
        </div>

        <figure className={styles.window} aria-label="Preview of a MockMate scorecard">
          <div className={styles.windowBar} aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div className={styles.windowBody}>
            <div className={styles.summary}>
              <ScoreRing score={totalScore} size={136} />
              <div>
                <StatusBadge tone={band.tone}>{band.label}</StatusBadge>
                <p className={styles.sessionTitle}>{sampleResult.title}</p>
                <p className={styles.sessionMeta}>8 questions · 18 min · Resume + domain</p>
              </div>
            </div>
            <ScoreBreakdown components={getScoreComponents(sampleResult)} compact />
          </div>
          <figcaption className="sr-only">Sample scorecard.</figcaption>
        </figure>
      </div>
    </section>
  );
}
