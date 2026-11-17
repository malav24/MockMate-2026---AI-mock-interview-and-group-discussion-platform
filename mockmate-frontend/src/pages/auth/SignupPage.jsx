import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Lock, User, Hash, AlertCircle, GraduationCap, UserRound, ScanFace } from 'lucide-react';
import AuthShell from '@/features/auth/AuthShell';
import FaceRegistration from '@/features/auth/FaceRegistration';
import Button from '@/components/common/Button';
import { TextField, PasswordField, SelectField } from '@/components/common/FormField';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { ALL_PROGRAMMES, getDomainById, getDomainForProgramme } from '@/data/domains';
import {
  validateEmail,
  validatePassword,
  validateFullName,
  validateRequired,
  validatePasswordMatch,
  hasNoErrors,
} from '@/utils/validators';
import { useDocumentTitle } from '@/hooks/useEnvironment';
import styles from './AuthPages.module.css';

const INITIAL_VALUES = {
  fullName: '',
  email: '',
  enrollmentNumber: '',
  programme: '',
  password: '',
  confirmPassword: '',
};

/**
 * Sign-up page in two steps:
 *   1. Account details (validated) → creates the mock account
 *   2. Face registration (optional, can be skipped and done later)
 */
export default function SignupPage() {
  useDocumentTitle('Sign up');
  const { register, startSession } = useAuth();
  const { showToast } = useToast();

  const [step, setStep] = useState('details'); // 'details' | 'face'
  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdAccount, setCreatedAccount] = useState(null);

  const assignedDomain = values.programme ? getDomainById(getDomainForProgramme(values.programme)) : null;

  function updateField(field) {
    return (event) => {
      setValues((current) => ({ ...current, [field]: event.target.value }));
      setErrors((current) => ({ ...current, [field]: '' }));
      setFormError('');
    };
  }

  function validate() {
    const nextErrors = {
      fullName: validateFullName(values.fullName),
      email: validateEmail(values.email),
      enrollmentNumber: validateRequired(values.enrollmentNumber, 'Enrolment number'),
      programme: validateRequired(values.programme, 'Programme'),
      password: validatePassword(values.password),
      confirmPassword: validatePasswordMatch(values.password, values.confirmPassword),
    };
    setErrors(nextErrors);
    return hasNoErrors(nextErrors);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!validate()) return;
    setIsSubmitting(true);
    try {
      const account = await register(values);
      setCreatedAccount(account);
      setStep('face');
    } catch (error) {
      setFormError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleFaceRegistered() {
    // Next step of the journey: upload a resume.
    showToast('Account created and face registered.', 'success');
    await startSession(createdAccount, { faceRegistered: true }, '/resume');
  }

  async function handleSkipFace() {
    showToast('Account created. You can register your face from your profile.', 'info');
    await startSession(createdAccount, {}, '/dashboard');
  }

  return (
    <AuthShell
      title={step === 'details' ? 'Create your account' : 'One last step'}
      subtitle={
        step === 'details'
          ? 'Start practising interviews and group discussions in minutes.'
          : 'Set up Face ID for proctored sessions.'
      }
    >
      <ol className={styles.steps} aria-label="Sign-up progress">
        <li className={step === 'details' ? styles.stepActive : ''}>
          <span className={styles.stepNumber} aria-hidden="true">
            <UserRound size={14} />
          </span>
          Account
        </li>
        <li className={step === 'face' ? styles.stepActive : ''} aria-current={step === 'face' ? 'step' : undefined}>
          <span className={styles.stepNumber} aria-hidden="true">
            <ScanFace size={14} />
          </span>
          Face ID
        </li>
      </ol>

      {step === 'face' ? (
        <FaceRegistration onComplete={handleFaceRegistered} onSkip={handleSkipFace} />
      ) : (
        <>
          {formError && (
            <p className={styles.formError} role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              {formError}
            </p>
          )}
          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            <TextField
              label="Full name"
              icon={User}
              autoComplete="name"
              placeholder="Your full name"
              value={values.fullName}
              onChange={updateField('fullName')}
              error={errors.fullName}
            />
            <TextField
              label="University email"
              type="email"
              icon={Mail}
              autoComplete="email"
              placeholder="you@university.edu"
              value={values.email}
              onChange={updateField('email')}
              error={errors.email}
            />
            <div className={styles.formRow}>
              <TextField
                label="Enrolment number"
                icon={Hash}
                placeholder="e.g. 23000417"
                value={values.enrollmentNumber}
                onChange={updateField('enrollmentNumber')}
                error={errors.enrollmentNumber}
              />
              <SelectField
                label="Programme"
                placeholder="Select programme"
                value={values.programme}
                onChange={updateField('programme')}
                error={errors.programme}
                options={ALL_PROGRAMMES.map((programme) => ({ value: programme, label: programme }))}
              />
            </div>

            {assignedDomain && (
              <div className={styles.domainNote} role="status">
                <GraduationCap size={18} aria-hidden="true" />
                <p>
                  Your interview domain will be <strong>{assignedDomain.name}</strong>, as allocated by the
                  university for {values.programme}.
                </p>
              </div>
            )}

            <PasswordField
              icon={Lock}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              hint="Use 8+ characters with a letter and a number."
              value={values.password}
              onChange={updateField('password')}
              error={errors.password}
            />
            <PasswordField
              label="Confirm password"
              icon={Lock}
              autoComplete="new-password"
              placeholder="Repeat your password"
              value={values.confirmPassword}
              onChange={updateField('confirmPassword')}
              error={errors.confirmPassword}
            />
            <p className={styles.terms}>
              By creating an account you agree to our terms and privacy policy. Your face data is never stored.
            </p>
            <Button type="submit" size="lg" fullWidth isLoading={isSubmitting}>
              Create account
            </Button>
          </form>
          <p className={styles.switchText}>
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
