import { ArrowRight, Check } from 'lucide-react';
import Button from '@/components/common/Button';
import ProgressBar from '@/components/common/ProgressBar';
import styles from './NextStepPanel.module.css';

/**
 * Works out the student's preparation checklist and the single most useful
 * next action. Kept as a pure function so it is easy to explain and test.
 */
export function getPreparationPlan({ user, resume, history }) {
  const hasInterview = history.some((item) => item.mode === 'interview' && item.status === 'completed');
  const hasDiscussion = history.some((item) => item.mode === 'group-discussion');

  const checklist = [
    {
      id: 'face',
      label: 'Register Face ID',
      done: Boolean(user?.faceRegistered),
      action: { title: 'Register your Face ID', text: 'A quick liveness check is needed before proctored sessions.', to: '/profile', cta: 'Register face' },
    },
    {
      id: 'resume',
      label: 'Upload your resume',
      done: Boolean(resume),
      action: { title: 'Upload your resume', text: 'MockMate will read your skills and projects so interview questions are about you.', to: '/resume', cta: 'Upload resume' },
    },
    {
      id: 'interview',
      label: 'Complete a mock interview',
      done: hasInterview,
      action: { title: 'Take a resume-based mock interview', text: 'Answer 6–8 questions out loud and get a 100-point scorecard.', to: '/practice/interview-setup', cta: 'Set up interview' },
    },
    {
      id: 'discussion',
      label: 'Join a group discussion',
      done: hasDiscussion,
      action: { title: 'Join an AI group discussion', text: 'Practise taking the floor with three AI participants.', to: '/session/group-discussion', cta: 'Enter discussion room' },
    },
  ];

  const nextItem = checklist.find((item) => !item.done);
  const completedCount = checklist.filter((item) => item.done).length;

  const nextAction = nextItem?.action ?? {
    title: 'Keep your streak going',
    text: 'Your checklist is complete. Another interview will sharpen your weakest area.',
    to: '/practice/interview-setup',
    cta: 'Practise again',
  };

  return { checklist, nextAction, completedCount };
}

/** The prominent "Continue your preparation" section of the dashboard. */
export default function NextStepPanel({ plan }) {
  const { checklist, nextAction, completedCount } = plan;

  return (
    <section className={styles.panel} aria-labelledby="next-step-title">
      <div className={styles.action}>
        <p className="eyebrow">Continue your preparation</p>
        <h2 id="next-step-title" className={styles.title}>
          {nextAction.title}
        </h2>
        <p className={styles.text}>{nextAction.text}</p>
        <Button to={nextAction.to} size="lg" iconRight={ArrowRight}>
          {nextAction.cta}
        </Button>
      </div>

      <div className={styles.checklist}>
        <div className={styles.checklistHeader}>
          <span>Preparation progress</span>
          <strong>
            {completedCount}/{checklist.length}
          </strong>
        </div>
        <ProgressBar value={completedCount} max={checklist.length} label="Preparation progress" tone="secondary" />
        <ul className={styles.items}>
          {checklist.map((item) => (
            <li key={item.id} className={item.done ? styles.done : ''}>
              <span className={styles.check} aria-hidden="true">
                {item.done && <Check size={13} />}
              </span>
              {item.label}
              <span className="sr-only">{item.done ? '(done)' : '(to do)'}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
