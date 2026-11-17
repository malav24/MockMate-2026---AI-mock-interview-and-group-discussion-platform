import { useRef, useState } from 'react';
import { UploadCloud, FileText, RefreshCw, Trash2, AlertCircle } from 'lucide-react';
import Button from '@/components/common/Button';
import { formatFileSize } from '@/utils/formatters';
import { validateResumeFile, ACCEPTED_RESUME_EXTENSIONS } from '@/utils/validators';
import styles from './ResumeUploader.module.css';

/**
 * Drag-and-drop resume picker (PDF / DOCX, max 5 MB).
 * It only SELECTS the file — uploading/analysis is triggered by the page
 * through resumeService, keeping this component purely about the UI.
 *
 * @param {{ name: string, size: number } | null} file  currently selected file
 * @param {Function} onFileSelected  called with a valid File
 * @param {Function} onRemove        clears the selection / saved resume
 * @param {boolean}  disabled        locks the uploader during analysis
 */
export default function ResumeUploader({ file, onFileSelected, onRemove, disabled = false }) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState('');

  function handleFile(candidate) {
    const validationError = validateResumeFile(candidate);
    setError(validationError);
    if (!validationError) onFileSelected(candidate);
  }

  function openFilePicker() {
    inputRef.current?.click();
  }

  function handleDrop(event) {
    event.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    handleFile(event.dataTransfer.files?.[0]);
  }

  const hiddenInput = (
    <input
      ref={inputRef}
      type="file"
      accept={ACCEPTED_RESUME_EXTENSIONS.join(',')}
      className="sr-only"
      tabIndex={-1}
      onChange={(event) => {
        handleFile(event.target.files?.[0]);
        event.target.value = ''; // allow re-selecting the same file
      }}
    />
  );

  // A file is selected: show its name and size with Replace / Remove.
  if (file) {
    return (
      <div className={styles.selected}>
        {hiddenInput}
        <span className={styles.fileIcon} aria-hidden="true">
          <FileText size={22} />
        </span>
        <div className={styles.fileInfo}>
          <strong>{file.name}</strong>
          <span>{formatFileSize(file.size)}</span>
        </div>
        <div className={styles.fileActions}>
          <Button variant="secondary" size="sm" icon={RefreshCw} onClick={openFilePicker} disabled={disabled}>
            Replace
          </Button>
          <Button variant="ghost" size="sm" icon={Trash2} onClick={onRemove} disabled={disabled}>
            Remove
          </Button>
        </div>
        {error && (
          <p className={styles.error} role="alert">
            <AlertCircle size={14} aria-hidden="true" /> {error}
          </p>
        )}
      </div>
    );
  }

  // No file yet: the drop zone.
  return (
    <div>
      {hiddenInput}
      <div
        className={`${styles.dropzone} ${isDragging ? styles.dragging : ''} ${error ? styles.invalid : ''}`}
        role="button"
        tabIndex={0}
        aria-label="Upload resume: drop a PDF or DOCX file, or press Enter to browse"
        onClick={openFilePicker}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openFilePicker();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        <span className={styles.uploadIcon} aria-hidden="true">
          <UploadCloud size={28} />
        </span>
        <p className={styles.dropTitle}>
          {isDragging ? 'Drop your resume here' : 'Drag & drop your resume'}
        </p>
        <p className={styles.dropText}>
          or <span className={styles.browse}>browse files</span> · PDF or DOCX · up to 5 MB
        </p>
      </div>
      {error && (
        <p className={styles.error} role="alert">
          <AlertCircle size={14} aria-hidden="true" /> {error}
        </p>
      )}
    </div>
  );
}
