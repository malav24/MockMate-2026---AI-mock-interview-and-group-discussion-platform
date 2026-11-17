import { Sparkles, FolderGit2, Briefcase, Target } from 'lucide-react';
import styles from './ResumeSummary.module.css';

const SKILL_GROUPS = [
  { key: 'technical', label: 'Technical skills' },
  { key: 'tools', label: 'Tools' },
  { key: 'soft', label: 'Soft skills' },
];

/**
 * Displays the extracted resume profile: summary, skills, projects,
 * experience and the focus areas MockMate will use for questions.
 *
 * @param {object} analysis  shape of data/mockResume.js (future API response)
 */
export default function ResumeSummary({ analysis }) {
  return (
    <div className={styles.summary}>
      <section className={styles.block} aria-labelledby="profile-summary">
        <div className={styles.blockHeader}>
          <Sparkles size={18} aria-hidden="true" />
          <h3 id="profile-summary">Extracted profile</h3>
        </div>
        <p className={styles.headline}>{analysis.headline}</p>
        <p className={styles.text}>{analysis.summary}</p>
        <p className={styles.education}>{analysis.education}</p>
      </section>

      <section className={styles.block} aria-labelledby="skills-heading">
        <h3 id="skills-heading" className={styles.blockHeading}>
          Skills
        </h3>
        <div className={styles.skillGroups}>
          {SKILL_GROUPS.map((group) => (
            <div key={group.key}>
              <p className={styles.groupLabel}>{group.label}</p>
              <ul className="chip-list">
                {analysis.skills[group.key].map((skill) => (
                  <li key={skill} className="chip">
                    {skill}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <div className={styles.twoColumn}>
        <section className={styles.block} aria-labelledby="projects-heading">
          <div className={styles.blockHeader}>
            <FolderGit2 size={18} aria-hidden="true" />
            <h3 id="projects-heading">Projects</h3>
          </div>
          <ul className={styles.entries}>
            {analysis.projects.map((project) => (
              <li key={project.name}>
                <strong>{project.name}</strong>
                <span>{project.description}</span>
                <span className={styles.stack}>{project.stack.join(' · ')}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.block} aria-labelledby="experience-heading">
          <div className={styles.blockHeader}>
            <Briefcase size={18} aria-hidden="true" />
            <h3 id="experience-heading">Experience</h3>
          </div>
          <ul className={styles.entries}>
            {analysis.experience.map((item) => (
              <li key={item.role}>
                <strong>{item.role}</strong>
                <span>{item.organisation}</span>
                <span className={styles.stack}>{item.period}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className={`${styles.block} ${styles.focus}`} aria-labelledby="focus-heading">
        <div className={styles.blockHeader}>
          <Target size={18} aria-hidden="true" />
          <h3 id="focus-heading">What your interview will focus on</h3>
        </div>
        <ul className={styles.focusList}>
          {analysis.suggestedFocus.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
