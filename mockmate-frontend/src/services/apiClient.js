/**
 * apiClient — the single place where the web app talks to the MockMate API.
 *
 * Architecture (see README → "Tech stack"):
 *   React web app ──HTTPS / WebSocket──▶ FastAPI backend ──▶ AI services
 *                                                  │        • Whisper / Google STT (speech-to-text)
 *                                                  │        • YOLO + OpenCV (face, gaze, posture)
 *                                                  │        • Gemini (resume, questions, scoring, GD)
 *                                                  └──▶ MySQL (users, resumes, sessions, scores)
 *
 * By default every service calls the FastAPI backend at VITE_API_BASE_URL.
 * VITE_USE_MOCK_API=true switches to offline mode: services answer from
 * local sample data and `request()` is never called (no backend needed).
 *
 * All AI API keys live ONLY on the FastAPI server — never in this app.
 */

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api';
export const USE_MOCK_API = import.meta.env.VITE_USE_MOCK_API === 'true';

/** Error type thrown for failed requests, carrying the HTTP status. */
export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

/** Adds a short, realistic delay to offline-mode responses. */
export function mockDelay(milliseconds = 600) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

const TOKEN_KEY = 'mockmate:token';

/*
 * The token is kept in sessionStorage: it lasts only for this browser tab
 * and ends when the tab or browser is closed, so a new visit always needs a
 * fresh login. The server also expires tokens (ACCESS_TOKEN_MINUTES). The
 * signed-in user's details are never trusted from the browser — they are
 * always loaded from the server (GET /users/me).
 */
try {
  window.localStorage.removeItem(TOKEN_KEY); // tokens saved by older versions
  if (!USE_MOCK_API) window.localStorage.removeItem('mockmate:auth-user');
} catch {
  /* storage unavailable */
}

/** Reads the auth token (JWT issued by the FastAPI auth service). */
export function getAuthToken() {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

/** Saves the token returned by login / sign-up. */
export function setAuthToken(token) {
  try {
    window.sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* storage unavailable — the session lasts until the page reloads */
  }
}

export function clearAuthToken() {
  try {
    window.sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

/** Downloads a file (e.g. a PDF report) from the backend and saves it. */
export async function downloadFile(path, fileName) {
  const token = getAuthToken();
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  } catch {
    throw new ApiError('Can’t reach the MockMate server. Please check that it is running and try again.', 0);
  }
  if (!response.ok) throw new ApiError(`Download failed (${response.status})`, response.status);
  const url = URL.createObjectURL(await response.blob());
  const link = Object.assign(document.createElement('a'), { href: url, download: fileName });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Fetches binary data (e.g. generated voice audio) with the user's token. */
export async function requestBinary(path) {
  const token = getAuthToken();
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  } catch {
    throw new ApiError('Can’t reach the MockMate server. Please check that it is running and try again.', 0);
  }
  if (!response.ok) throw new ApiError(`Request failed (${response.status})`, response.status);
  return response.arrayBuffer();
}

/**
 * Sends a JSON (or FormData) request to the FastAPI backend.
 * @param {string} path      e.g. '/interviews/questions'
 * @param {object} options   { method, body, headers }
 * @returns {Promise<any>}   parsed JSON response
 */
export async function request(path, { method = 'GET', body, headers = {} } = {}) {
  const isFormData = body instanceof FormData;
  const token = getAuthToken();

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body: isFormData ? body : body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Can’t reach the MockMate server. Please check that it is running and try again.', 0);
  }

  // Expired or invalid session: sign out and go back to the login page.
  if (response.status === 401 && token && !path.startsWith('/auth/')) {
    clearAuthToken();
    window.location.assign('/login');
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    let code;
    let details;
    try {
      const errorBody = await response.json();
      const detail = errorBody.detail ?? errorBody; // FastAPI puts errors in "detail"
      if (typeof detail === 'string') {
        message = detail;
      } else if (detail && typeof detail === 'object') {
        // The quiz engine returns { code, message, details } for actionable errors.
        message = detail.message ?? message;
        code = detail.code;
        details = detail.details;
      }
    } catch {
      // Response was not JSON — keep the default message.
    }
    const error = new ApiError(message, response.status);
    error.code = code;
    error.details = details;
    throw error;
  }

  return response.status === 204 ? null : response.json();
}
