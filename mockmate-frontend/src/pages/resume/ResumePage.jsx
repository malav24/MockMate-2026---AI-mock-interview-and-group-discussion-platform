import { useState } from 'react';
import { ArrowRight, AlertCircle, ScanSearch } from 'lucide-react';
import PageHeader from '@/components/common/PageHeader';
import PageTransition from '@/components/common/PageTransition';
import Button from '@/components/common/Button';
import ResumeUploader from '@/features/resume/ResumeUploader';
import ResumeAnalysing from '@/features/resume/ResumeAnalysing';
import ResumeSummary from '@/features/resume/ResumeSummary';
import { useToast } from '@/context/ToastContext';
import { analyseResume, getSavedResume, removeResume } from '@/services/resumeService';
import { useDocumentTitle } from '@/hooks/useEnvironment';
import styles from './ResumePage.module.css';

/**
 * Resume workspace.
 * States: 'empty' → 'selected' → 'analysing' → 'analysed'  (or 'error')
 * A previously analysed resume is restored from resumeService on load.
 */
export default function ResumePage() {
  useDocumentTitle('Resume');
  const { showToast } = useToast();
  const [savedResume] = useState(getSavedResume);

  const [selectedFile, setSelectedFile] = useState(
    savedResume ? { name: savedResume.fileName, size: savedResume.fileSize } : null,
  );
  const [analysis, setAnalysis] = useState(savedResume?.analysis ?? null);
  const [status, setStatus] = useState(savedResume ? 'analysed' : 'empty');

  function handleFileSelected(file) {
    setSelectedFile(file);
    setAnalysis(null);
    setStatus('selected');
  }

  async function handleRemove() {
    await removeResume();
    setSelectedFile(null);
    setAnalysis(null);
    setStatus('empty');
    showToast('Resume removed.', 'info');
  }

  /** Sends the file to the (mock) resume parser. */
  async function handleAnalyse() {
    setStatus('analysing');
    try {
      const record = await analyseResume(selectedFile);
      setAnalysis(record.analysis);
      setStatus('analysed');
      showToast('Resume analysed successfully.', 'success');
    } catch {
      setStatus('error');
    }
  }

  return (
    <PageTransition>
      <PageHeader
        eyebrow="Preparation"
        title="Your resume"
        description="Upload your resume so MockMate can ask about your own skills, projects and experience."
      />

      <div className={styles.layout}>
        <div className={styles.uploadColumn}>
          <ResumeUploader
            file={selectedFile}
            onFileSelected={handleFileSelected}
            onRemove={handleRemove}
            disabled={status === 'analysing'}
          />

          {status === 'selected' && (
            <Button icon={ScanSearch} size="lg" onClick={handleAnalyse} className={styles.analyseButton}>
              Analyse resume
            </Button>
          )}

          {status === 'error' && (
            <div className={styles.errorBox} role="alert">
              <AlertCircle size={18} aria-hidden="true" />
              <span>We couldn’t analyse this file. Please try again.</span>
              <Button size="sm" variant="secondary" onClick={handleAnalyse}>
                Retry
              </Button>
            </div>
          )}

        </div>

        <aside className={styles.tips} aria-label="Resume tips">
          <h2 className={styles.tipsTitle}>Tips for better questions</h2>
          <ul>
            <li>Use your latest one-page resume.</li>
            <li>List projects with the tools you used.</li>
            <li>Include internships and their duration.</li>
          </ul>
        </aside>
      </div>

      {status === 'analysing' && (
        <div className={styles.result}>
          <ResumeAnalysing />
        </div>
      )}

      {status === 'analysed' && analysis && (
        <div className={styles.result}>
          <ResumeSummary analysis={analysis} />
          <div className={styles.continueRow}>
            <p className="muted">Next: choose how you want to practise.</p>
            <Button to="/practice" size="lg" iconRight={ArrowRight}>
              Continue to practice
            </Button>
          </div>
        </div>
      )}
    </PageTransition>
  );
}
