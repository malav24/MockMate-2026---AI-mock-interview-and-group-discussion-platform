import styles from './MeshGradientFallback.module.css';

/**
 * MeshGradientFallback — the same soft blue / turquoise layers in pure CSS.
 * Used on phones, without WebGL, and while the interactive version loads.
 * The layers drift very slowly (CSS only); still with reduced motion.
 */
export default function MeshGradientFallback() {
  return <div className={styles.fallback} aria-hidden="true" />;
}
