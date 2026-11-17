import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Mail, Lock, AlertCircle } from 'lucide-react';
import AuthShell from '@/features/auth/AuthShell';
import Button from '@/components/common/Button';
import { TextField, PasswordField } from '@/components/common/FormField';
import { useAuth } from '@/context/AuthContext';
import { validateEmail, validateRequired, hasNoErrors } from '@/utils/validators';
import { useDocumentTitle } from '@/hooks/useEnvironment';
import styles from './AuthPages.module.css';

/**
 * Login page (mock authentication).
 * Demo account: candidate@mockmate.app / Demo@1234 — or any account created on
 * the sign-up page in this browser.
 */
export default function LoginPage() {
  useDocumentTitle('Log in');
  const { login } = useAuth();
  const location = useLocation();

  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  function updateField(field) {
    return (event) => {
      setValues((current) => ({ ...current, [field]: event.target.value }));
      setErrors((current) => ({ ...current, [field]: '' }));
      setFormError('');
    };
  }

  function validate() {
    const nextErrors = {
      email: validateEmail(values.email),
      password: validateRequired(values.password, 'Password'),
    };
    setErrors(nextErrors);
    return hasNoErrors(nextErrors);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      // GuestRoute redirects once the user is set (back to the page they wanted, if any).
      await login(values, location.state?.from ?? '/dashboard');
    } catch (error) {
      setFormError(error.message);
      setIsSubmitting(false);
    }
  }


  return (
    <AuthShell title="Welcome back" subtitle="Log in to continue your preparation.">
      {formError && (
        <p className={styles.formError} role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          {formError}
        </p>
      )}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <TextField
          label="Email"
          type="email"
          icon={Mail}
          autoComplete="email"
          placeholder="you@university.edu"
          value={values.email}
          onChange={updateField('email')}
          error={errors.email}
        />
        <PasswordField
          icon={Lock}
          autoComplete="current-password"
          placeholder="Your password"
          value={values.password}
          onChange={updateField('password')}
          error={errors.password}
        />
        <Button type="submit" size="lg" fullWidth isLoading={isSubmitting}>
          Log in
        </Button>
      </form>

      <p className={styles.switchText}>
        New to MockMate? <Link to="/signup">Create an account</Link>
      </p>
    </AuthShell>
  );
}
