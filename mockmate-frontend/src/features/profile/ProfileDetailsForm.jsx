import { useState } from 'react';
import { Save } from 'lucide-react';
import Button from '@/components/common/Button';
import { TextField, SelectField } from '@/components/common/FormField';
import { validateFullName, validatePhone, hasNoErrors } from '@/utils/validators';
import styles from './ProfileDetailsForm.module.css';

const SEMESTER_OPTIONS = ['1', '2', '3', '4', '5', '6', '7', '8'].map((value) => ({ value, label: `Semester ${value}` }));
const YEAR_OPTIONS = ['2025', '2026', '2027', '2028', '2029'].map((value) => ({ value, label: value }));

/**
 * Editable personal and education details.
 * University-managed fields (email, enrolment, university, programme)
 * are read-only — they come from the university's records.
 */
export default function ProfileDetailsForm({ user, onSave }) {
  const [values, setValues] = useState({
    fullName: user.fullName,
    phone: user.phone ?? '',
    semester: user.semester ?? '7',
    graduationYear: user.graduationYear ?? '2027',
  });
  const [errors, setErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);

  const isDirty =
    values.fullName !== user.fullName ||
    values.phone !== (user.phone ?? '') ||
    values.semester !== user.semester ||
    values.graduationYear !== user.graduationYear;

  function updateField(field) {
    return (event) => {
      setValues((current) => ({ ...current, [field]: event.target.value }));
      setErrors((current) => ({ ...current, [field]: '' }));
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const nextErrors = { fullName: validateFullName(values.fullName), phone: validatePhone(values.phone) };
    setErrors(nextErrors);
    if (!hasNoErrors(nextErrors)) return;

    setIsSaving(true);
    await onSave({ ...values, fullName: values.fullName.trim(), phone: values.phone.trim() });
    setIsSaving(false);
  }

  return (
    <form className="panel" onSubmit={handleSubmit} noValidate aria-labelledby="details-title">
      <h2 id="details-title" className={styles.title}>
        Personal details
      </h2>
      <div className={styles.grid}>
        <TextField label="Full name" value={values.fullName} onChange={updateField('fullName')} error={errors.fullName} />
        <TextField label="Phone" optional type="tel" value={values.phone} onChange={updateField('phone')} error={errors.phone} />
        <TextField label="Email" value={user.email} readOnly disabled hint="Your login email cannot be changed here." />
      </div>

      <h2 className={`${styles.title} ${styles.secondTitle}`}>Education</h2>
      <div className={styles.grid}>
        <TextField label="University" value={user.university} readOnly disabled />
        <TextField label="Programme" value={user.programme} readOnly disabled hint="Managed by the university." />
        <TextField label="Enrolment number" value={user.enrollmentNumber} readOnly disabled />
        <SelectField label="Semester" value={values.semester} onChange={updateField('semester')} options={SEMESTER_OPTIONS} />
        <SelectField
          label="Graduation year"
          value={values.graduationYear}
          onChange={updateField('graduationYear')}
          options={YEAR_OPTIONS}
        />
      </div>

      <div className={styles.actions}>
        <Button type="submit" icon={Save} isLoading={isSaving} disabled={!isDirty}>
          Save changes
        </Button>
      </div>
    </form>
  );
}
