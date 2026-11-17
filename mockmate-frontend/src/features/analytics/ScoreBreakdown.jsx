import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import ProgressBar from '@/components/common/ProgressBar';
import styles from './ScoreBreakdown.module.css';

const COMPONENT_TONES = ['primary', 'secondary', 'sky'];

/**
 * ScoreBreakdown — shows how the 100-point total is made up.
 *
 * Each row is one component (Content / Delivery / Presence, or quiz sections)
 * with its points out of its maximum. Rows can be expanded to show the
 * individual criteria, so the score is always explainable.
 *
 * @param {Array} components  from utils/scoring.getScoreComponents(result)
 * @param {boolean} compact   hide descriptions and expand buttons (previews)
 */
export default function ScoreBreakdown({ components, compact = false }) {
  const [expandedKey, setExpandedKey] = useState(null);

  return (
    <ul className={styles.list}>
      {components.map((component, index) => {
        const isExpanded = expandedKey === component.key;
        const canExpand = !compact && component.criteria.length > 0;
        const detailsId = `criteria-${component.key}`;

        return (
          <li key={component.key} className={styles.item}>
            <div className={styles.row}>
              <div className={styles.labelBlock}>
                <span className={styles.label}>{component.label}</span>
                {!compact && <span className={styles.description}>{component.description}</span>}
              </div>
              <span className={styles.points}>
                <strong>{component.score}</strong>/{component.maxPoints}
              </span>
            </div>
            <ProgressBar
              value={component.score}
              max={component.maxPoints}
              label={`${component.label} score`}
              tone={COMPONENT_TONES[index % COMPONENT_TONES.length]}
            />

            {canExpand && (
              <>
                <button
                  type="button"
                  className={styles.expand}
                  onClick={() => setExpandedKey(isExpanded ? null : component.key)}
                  aria-expanded={isExpanded}
                  aria-controls={detailsId}
                >
                  {isExpanded ? 'Hide' : 'Show'} criteria
                  <ChevronDown size={14} className={isExpanded ? styles.rotated : ''} aria-hidden="true" />
                </button>
                {isExpanded && (
                  <dl id={detailsId} className={styles.criteria}>
                    {component.criteria.map((criterion) => (
                      <div key={criterion.key}>
                        <dt>{criterion.label}</dt>
                        <dd>
                          {criterion.score}/{criterion.maxPoints}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
