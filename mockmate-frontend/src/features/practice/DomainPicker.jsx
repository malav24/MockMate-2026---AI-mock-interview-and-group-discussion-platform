import { DOMAINS } from '@/data/domains';
import styles from './DomainPicker.module.css';

/**
 * Radio-style picker for the interview domain.
 * The university-assigned domain is pre-selected and labelled "Assigned".
 */
export default function DomainPicker({ value, assignedDomainId, onChange }) {
  return (
    <div className={styles.grid} role="radiogroup" aria-label="Interview domain">
      {DOMAINS.map((domain) => {
        const isSelected = domain.id === value;
        const isAssigned = domain.id === assignedDomainId;
        return (
          <button
            key={domain.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            className={`${styles.option} ${isSelected ? styles.selected : ''}`}
            onClick={() => onChange(domain.id)}
          >
            <span className={styles.radio} aria-hidden="true" />
            <span className={styles.text}>
              <strong>{domain.name}</strong>
              {isAssigned && <span className={styles.assigned}>Assigned</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
