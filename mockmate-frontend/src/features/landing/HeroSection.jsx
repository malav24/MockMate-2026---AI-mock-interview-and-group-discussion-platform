import { ArrowRight, ArrowDown } from 'lucide-react';
import Button from '@/components/common/Button';
import HeroVisual from './HeroVisual';
import styles from './HeroSection.module.css';

/** Landing page hero: headline, supporting text, CTAs and the 3D interview scene. */
export default function HeroSection() {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <div className={`container ${styles.grid}`}>
        <div className={styles.copy}>
          <p className="eyebrow">AI interview &amp; group discussion studio</p>
          <h1 id="hero-title" className={styles.title}>
            Your next opportunity starts with <span>better practice.</span>
          </h1>
          <p className={styles.lead}>
            MockMate gives every student realistic mock interviews and AI-moderated group
            discussions — then scores what you say, how you say it and how you present
            yourself, out of 100.
          </p>
          <div className={styles.ctas}>
            {/* /practice is a protected page: visitors are asked to log in first. */}
            <Button to="/practice" size="lg" iconRight={ArrowRight}>
              Start Practising
            </Button>
            <Button to="/how-it-works" size="lg" variant="secondary" iconRight={ArrowDown}>
              Explore How It Works
            </Button>
          </div>
          <dl className={styles.facts}>
            <div>
              <dt>Domains</dt>
              <dd>CS · Civil · Mechanical · HR</dd>
            </div>
            <div>
              <dt>Scorecard</dt>
              <dd>Content · Delivery · Presence</dd>
            </div>
            <div>
              <dt>Privacy</dt>
              <dd>No stored face data</dd>
            </div>
          </dl>
        </div>
        <HeroVisual />
      </div>
    </section>
  );
}
