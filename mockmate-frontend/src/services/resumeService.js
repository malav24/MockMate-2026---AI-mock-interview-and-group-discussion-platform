import { USE_MOCK_API, mockDelay, request } from './apiClient';
import { MOCK_RESUME_ANALYSIS } from '@/data/mockResume';
import { readStorage, writeStorage, removeStorage, STORAGE_KEYS } from '@/utils/storage';

/**
 * Resume service — FastAPI "Resume parser" endpoints.
 * The backend extracts the text (PDF / DOCX) and Gemini turns it into a
 * structured profile: skills, projects, experience and education.
 *   POST   /resumes        FormData(file) → { fileName, fileSize, uploadedAt, analysis }
 *   GET    /resumes/me                    → saved resume or null
 *   DELETE /resumes/me                    → 204
 *
 * Offline mode: the file stays on the device; a sample analysis is returned
 * and its metadata is saved in localStorage.
 */

/** Returns the saved resume record, or null if none has been analysed. */
export function getSavedResume() {
  return readStorage(STORAGE_KEYS.resume, null);
}

/**
 * Uploads and analyses a resume.
 * @param {File} file  PDF or DOCX selected by the student
 * @returns {Promise<{ fileName, fileSize, uploadedAt, analysis }>}
 */
export async function analyseResume(file) {
  if (!USE_MOCK_API) {
    const formData = new FormData();
    formData.append('file', file);
    const resumeRecord = await request('/resumes', { method: 'POST', body: formData });
    writeStorage(STORAGE_KEYS.resume, resumeRecord); // local copy for the dashboard status
    return resumeRecord;
  }

  await mockDelay(3200); // long enough to show the analysis animation
  const resumeRecord = {
    fileName: file.name,
    fileSize: file.size,
    uploadedAt: new Date().toISOString(),
    analysis: MOCK_RESUME_ANALYSIS,
  };
  writeStorage(STORAGE_KEYS.resume, resumeRecord);
  return resumeRecord;
}

/** Deletes the saved resume. */
export async function removeResume() {
  if (!USE_MOCK_API) {
    await request('/resumes/me', { method: 'DELETE' });
  }
  removeStorage(STORAGE_KEYS.resume);
}
