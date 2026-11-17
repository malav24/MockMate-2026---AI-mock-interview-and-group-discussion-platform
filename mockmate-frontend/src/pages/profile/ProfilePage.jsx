import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import PageHeader from '@/components/common/PageHeader';
import PageTransition from '@/components/common/PageTransition';
import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal';
import { ToggleSwitch } from '@/components/common/FormField';
import FaceRegistration from '@/features/auth/FaceRegistration';
import ProfileDetailsForm from '@/features/profile/ProfileDetailsForm';
import ProfileStatusPanel from '@/features/profile/ProfileStatusPanel';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { getSavedResume } from '@/services/resumeService';
import { getInitials } from '@/utils/formatters';
import { getDomainById } from '@/data/domains';
import { useDocumentTitle } from '@/hooks/useEnvironment';
import styles from './ProfilePage.module.css';

const PREFERENCE_OPTIONS = [
  { key: 'emailReminders', label: 'Practice reminders by email', description: 'A gentle weekly nudge to keep practising.' },
  { key: 'showLiveMetrics', label: 'Show live metrics during interviews', description: 'Turn off if pace and filler counts distract you.' },
  { key: 'readQuestionsAloud', label: 'Read interview questions aloud', description: 'The interviewer speaks each question when it appears.', defaultValue: true },
  { key: 'reduceMotion', label: 'Reduce animations', description: 'Minimises motion across MockMate, including the 3D scene.' },
];

/**
 * Profile & settings: personal + education details, assigned domain,
 * resume and Face ID status, and account preferences.
 */
export default function ProfilePage() {
  useDocumentTitle('Profile');
  const { user, updateUser, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [resume] = useState(getSavedResume);
  const [isFaceModalOpen, setIsFaceModalOpen] = useState(false);

  async function handleSaveDetails(changes) {
    await updateUser(changes);
    showToast('Profile saved.', 'success');
  }

  async function handlePreferenceChange(key, value) {
    await updateUser({ preferences: { ...user.preferences, [key]: value } });
    showToast('Preference updated.', 'success');
  }

  async function handleFaceRegistered() {
    await updateUser({ faceRegistered: true });
    setIsFaceModalOpen(false);
    showToast('Face ID registered.', 'success');
  }

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <PageTransition>
      <PageHeader title="Profile & settings" />

      <section className={styles.identity} aria-label="Student">
        <span className={styles.avatar} aria-hidden="true">
          {getInitials(user.fullName)}
        </span>
        <div>
          <h2 className={styles.name}>{user.fullName}</h2>
          <p className={styles.sub}>
            {user.email} · {user.programme} · {getDomainById(user.assignedDomainId).name}
          </p>
        </div>
      </section>

      <div className={styles.layout}>
        <div className={styles.mainColumn}>
          <ProfileDetailsForm user={user} onSave={handleSaveDetails} />

          <section className="panel" aria-labelledby="preferences-title">
            <h2 id="preferences-title" className={styles.sectionTitle}>
              Preferences
            </h2>
            {PREFERENCE_OPTIONS.map((option) => (
              <ToggleSwitch
                key={option.key}
                label={option.label}
                description={option.description}
                checked={Boolean(user.preferences?.[option.key] ?? option.defaultValue)}
                onChange={(value) => handlePreferenceChange(option.key, value)}
              />
            ))}
          </section>
        </div>

        <div className={styles.sideColumn}>
          <ProfileStatusPanel user={user} resume={resume} onRegisterFace={() => setIsFaceModalOpen(true)} />
          <Button variant="secondary" icon={LogOut} fullWidth onClick={handleLogout}>
            Log out
          </Button>
        </div>
      </div>

      <Modal isOpen={isFaceModalOpen} onClose={() => setIsFaceModalOpen(false)} title="Face ID registration">
        <FaceRegistration onComplete={handleFaceRegistered} />
      </Modal>
    </PageTransition>
  );
}
