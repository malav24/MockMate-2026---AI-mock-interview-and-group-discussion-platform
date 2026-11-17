import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import styles from './Button.module.css';

/**
 * The one button used across MockMate.
 *
 * @param {'primary'|'secondary'|'ghost'|'soft'|'danger'} variant  visual style
 * @param {'sm'|'md'|'lg'} size
 * @param {string}    to         if set, renders a router <Link> instead of <button>
 * @param {Component} icon       Lucide icon shown before the label
 * @param {Component} iconRight  Lucide icon shown after the label
 * @param {boolean}   isLoading  shows a spinner and disables the button
 * @param {boolean}   fullWidth  stretches to the container width
 */
export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  to,
  icon: Icon,
  iconRight: IconRight,
  isLoading = false,
  fullWidth = false,
  className = '',
  type = 'button',
  disabled,
  ...rest
}) {
  const classNames = [
    styles.button,
    styles[variant],
    styles[size],
    fullWidth ? styles.fullWidth : '',
    !children ? styles.iconOnly : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const iconSize = size === 'sm' ? 16 : 18;
  const content = (
    <>
      {isLoading ? (
        <Loader2 size={iconSize} className={styles.spinner} aria-hidden="true" />
      ) : (
        Icon && <Icon size={iconSize} aria-hidden="true" />
      )}
      {children && <span>{children}</span>}
      {IconRight && !isLoading && <IconRight size={iconSize} aria-hidden="true" />}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={classNames} {...rest}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type={type}
      className={classNames}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      {...rest}
    >
      {content}
    </button>
  );
}
