import styles from './SegmentedControl.module.css';

/**
 * A row of mutually exclusive options (like radio buttons styled as tabs).
 * Used for difficulty, question count, history filters, etc.
 *
 * @param {Array<{ value, label, description? }>} options
 * @param {string}   value      currently selected value
 * @param {Function} onChange   called with the new value
 * @param {string}   label      accessible group label
 */
export default function SegmentedControl({ options, value, onChange, label, fullWidth = false }) {
  return (
    <div
      className={`${styles.group} ${fullWidth ? styles.fullWidth : ''}`}
      role="radiogroup"
      aria-label={label}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            className={`${styles.option} ${isSelected ? styles.selected : ''} ${option.disabled ? styles.disabled : ''}`}
            onClick={() => onChange(option.value)}
            disabled={option.disabled}
            title={option.description ?? (option.disabled ? 'Not available' : undefined)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
