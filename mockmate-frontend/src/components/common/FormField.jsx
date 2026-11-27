import { useId, useState } from 'react';
import { Eye, EyeOff, AlertCircle } from 'lucide-react';
import styles from './FormField.module.css';

/**
 * Form controls with a label, helper text and an error message.
 * Errors are linked with aria-describedby so screen readers announce them.
 */

function FieldShell({ id, label, hint, error, children, optional }) {
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
        {optional && <span className={styles.optional}> (optional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className={styles.error} role="alert">
          <AlertCircle size={14} aria-hidden="true" />
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className={styles.hint}>
            {hint}
          </p>
        )
      )}
    </div>
  );
}

function describedBy(id, error, hint) {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

/** Standard text / email input. */
export function TextField({ label, hint, error, optional, icon: Icon, ...inputProps }) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional}>
      <div className={`${styles.control} ${error ? styles.invalid : ''}`}>
        {Icon && <Icon size={18} className={styles.leadingIcon} aria-hidden="true" />}
        <input
          id={id}
          className={styles.input}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy(id, error, hint)}
          {...inputProps}
        />
      </div>
    </FieldShell>
  );
}

/** Password input with a show / hide toggle. */
export function PasswordField({ label = 'Password', hint, error, icon: Icon, ...inputProps }) {
  const id = useId();
  const [isVisible, setIsVisible] = useState(false);

  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <div className={`${styles.control} ${error ? styles.invalid : ''}`}>
        {Icon && <Icon size={18} className={styles.leadingIcon} aria-hidden="true" />}
        <input
          id={id}
          type={isVisible ? 'text' : 'password'}
          className={styles.input}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy(id, error, hint)}
          {...inputProps}
        />
        <button
          type="button"
          className={styles.toggle}
          onClick={() => setIsVisible((visible) => !visible)}
          aria-label={isVisible ? 'Hide password' : 'Show password'}
          aria-pressed={isVisible}
        >
          {isVisible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </FieldShell>
  );
}

/** Native select with the same styling. */
export function SelectField({ label, hint, error, options, placeholder, ...selectProps }) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error}>
      <div className={`${styles.control} ${error ? styles.invalid : ''}`}>
        <select
          id={id}
          className={styles.input}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy(id, error, hint)}
          {...selectProps}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </FieldShell>
  );
}

/** Multi-line text input. */
export function TextAreaField({ label, hint, error, optional, ...textareaProps }) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} optional={optional}>
      <textarea
        id={id}
        className={`input ${error ? styles.invalid : ''}`}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy(id, error, hint)}
        {...textareaProps}
      />
    </FieldShell>
  );
}

/** Accessible on/off switch used in settings. */
export function ToggleSwitch({ label, description, checked, onChange, disabled = false }) {
  const id = useId();
  return (
    <div className={styles.toggleRow}>
      <div>
        <label htmlFor={id} className={styles.toggleLabel}>
          {label}
        </label>
        {description && <p className={styles.hint}>{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        className={`${styles.switch} ${checked ? styles.switchOn : ''}`}
        onClick={() => !disabled && onChange(!checked)}
      >
        <span className={styles.switchThumb} />
      </button>
    </div>
  );
}
