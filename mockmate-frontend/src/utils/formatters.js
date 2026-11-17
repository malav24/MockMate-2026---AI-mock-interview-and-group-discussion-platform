/**
 * Small formatting helpers used throughout the UI.
 */

/** 75 → "01:15", 3725 → "1:02:05" */
export function formatTimer(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  const pad = (value) => String(value).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

/** 1084 → "18 min", 45 → "45 sec" */
export function formatDuration(totalSeconds) {
  if (totalSeconds < 60) return `${Math.round(totalSeconds)} sec`;
  return `${Math.round(totalSeconds / 60)} min`;
}

/** 2048000 → "1.95 MB" */
export function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** ISO date → "11 Nov 2026" */
export function formatDate(isoString) {
  return new Date(isoString).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** ISO date → "11 Nov 2026, 9:50 pm" */
export function formatDateTime(isoString) {
  return new Date(isoString).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** Greeting based on the current hour. */
export function getGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** "Aanya Mehta" → "Aanya" */
export function getFirstName(fullName = '') {
  return fullName.trim().split(/\s+/)[0] || 'there';
}

/** "Aanya Mehta" → "AM" */
export function getInitials(fullName = '') {
  return fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}
