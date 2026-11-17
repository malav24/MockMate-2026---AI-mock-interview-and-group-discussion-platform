import { USE_MOCK_API, mockDelay, request, ApiError, setAuthToken, clearAuthToken, getAuthToken } from './apiClient';
import { MOCK_USER, DEMO_CREDENTIALS } from '@/data/mockUser';
import { getDomainForProgramme } from '@/data/domains';
import { readStorage, writeStorage, removeStorage, STORAGE_KEYS } from '@/utils/storage';

/**
 * Authentication service — FastAPI "Auth & face liveness" endpoints:
 *   POST /auth/login            { email, password }        → { user, token }
 *   POST /auth/register         { fullName, email, ... }   → { user, token }
 *   POST /auth/face/register    FormData(frames)           → { faceRegistered: true, user }
 *   PUT  /users/me              { ...profileFields }       → { user }
 *
 * Live mode: the signed-in user is ALWAYS the one the server returns for
 * the session token — nothing about the user (name, domain, Face ID status)
 * is read back from browser storage, so it cannot be tampered with there.
 * Face ID can only be marked as registered by the server's liveness check.
 *
 * Offline mode (VITE_USE_MOCK_API=true, for demos without a backend): the
 * sample account always works, and new registrations are kept in
 * localStorage so you can sign out and back in.
 */

function getRegisteredUsers() {
  return readStorage(STORAGE_KEYS.registeredUsers, []);
}

/** Removes the password before a user object is handed to the UI. */
function withoutPassword({ password, ...user }) {
  return user;
}

/** Offline mode only: the user saved from a previous login, or null. */
export function getStoredSession() {
  return USE_MOCK_API ? readStorage(STORAGE_KEYS.authUser, null) : null;
}

/** True when there is a session token to verify with the server. */
export function hasSessionToken() {
  return !USE_MOCK_API && Boolean(getAuthToken());
}

/**
 * Live mode: verifies the session token with the server and returns the
 * user it belongs to, or null (the token is cleared) if it is not valid.
 */
export async function restoreSession() {
  if (USE_MOCK_API || !getAuthToken()) return null;
  try {
    const { user } = await request('/users/me');
    await syncSavedResume();
    return user;
  } catch {
    clearAuthToken();
    return null;
  }
}

/**
 * Logs a student in.
 * @param {{ email: string, password: string }} credentials
 * @returns {Promise<object>} the logged-in user
 */
export async function login({ email, password }) {
  if (!USE_MOCK_API) {
    const { user, token } = await request('/auth/login', { method: 'POST', body: { email, password } });
    setAuthToken(token);
    await syncSavedResume();
    return user;
  }

  await mockDelay(700);
  const normalisedEmail = email.trim().toLowerCase();

  if (normalisedEmail === DEMO_CREDENTIALS.email && password === DEMO_CREDENTIALS.password) {
    writeStorage(STORAGE_KEYS.authUser, MOCK_USER);
    return MOCK_USER;
  }

  const savedUser = getRegisteredUsers().find((user) => user.email === normalisedEmail);
  if (savedUser && savedUser.password === password) {
    const user = withoutPassword(savedUser);
    writeStorage(STORAGE_KEYS.authUser, user);
    return user;
  }

  throw new ApiError('Email or password is incorrect.', 401);
}

/**
 * Registers a new student. The assigned domain is derived from the programme,
 * mirroring the university's domain allocation.
 */
export async function register({ fullName, email, password, programme, enrollmentNumber }) {
  if (!USE_MOCK_API) {
    const { user, token } = await request('/auth/register', {
      method: 'POST',
      body: { fullName, email, password, programme, enrollmentNumber },
    });
    setAuthToken(token); // needed for the Face ID step; the session starts after it
    removeStorage(STORAGE_KEYS.resume);
    return user;
  }

  await mockDelay(800);
  const normalisedEmail = email.trim().toLowerCase();
  const existingUsers = getRegisteredUsers();

  if (normalisedEmail === DEMO_CREDENTIALS.email || existingUsers.some((u) => u.email === normalisedEmail)) {
    throw new ApiError('An account with this email already exists.', 409);
  }

  const newUser = {
    ...MOCK_USER,
    id: `stu-${Date.now()}`,
    fullName: fullName.trim(),
    email: normalisedEmail,
    phone: '',
    enrollmentNumber: enrollmentNumber.trim(),
    programme,
    assignedDomainId: getDomainForProgramme(programme),
    faceRegistered: false,
    joinedAt: new Date().toISOString(),
    password, // stored only in the browser for this mock — never do this with a real backend
  };

  writeStorage(STORAGE_KEYS.registeredUsers, [...existingUsers, newUser]);
  // The account is created but NOT signed in yet — sign-up still has the
  // Face ID step. AuthContext.startSession() signs the student in afterwards.
  return withoutPassword(newUser);
}

/** Signs a user in at the end of sign-up. Live mode: reloads the user from the server. */
export async function startSession(user) {
  if (!USE_MOCK_API) {
    const { user: serverUser } = await request('/users/me');
    return serverUser;
  }
  writeStorage(STORAGE_KEYS.authUser, user);
  return user;
}

/**
 * Marks the face as registered after the liveness check.
 * Live mode: a few camera frames go to the FastAPI liveness service, which
 * checks them with YOLO + OpenCV. Per the DPDP Act design, frames are
 * processed in memory and discarded — never stored.
 */
export async function registerFace(frames = []) {
  if (!USE_MOCK_API) {
    const formData = new FormData();
    frames.forEach((frame, index) => formData.append('frames', frame, `frame-${index + 1}.jpg`));
    return request('/auth/face/register', { method: 'POST', body: formData });
  }
  await mockDelay(1200);
  return { faceRegistered: true };
}

/** Saves profile changes and returns the updated user. */
export async function updateProfile(currentUser, changes) {
  if (!USE_MOCK_API) {
    const { user } = await request('/users/me', { method: 'PUT', body: changes });
    return user;
  }
  await mockDelay(500);
  const updatedUser = { ...currentUser, ...changes };
  writeStorage(STORAGE_KEYS.authUser, updatedUser);

  // Keep the "registered users" list in sync so changes survive logout.
  const users = getRegisteredUsers().map((user) =>
    user.email === updatedUser.email ? { ...user, ...changes } : user,
  );
  writeStorage(STORAGE_KEYS.registeredUsers, users);
  return updatedUser;
}

export async function logout() {
  removeStorage(STORAGE_KEYS.authUser);
  if (!USE_MOCK_API) {
    await request('/auth/logout', { method: 'POST' }).catch(() => {});
    clearAuthToken();
    removeStorage(STORAGE_KEYS.resume);
  }
}

/** Live mode: keeps the local copy of the student's resume status in sync. */
async function syncSavedResume() {
  try {
    const resume = await request('/resumes/me');
    if (resume) writeStorage(STORAGE_KEYS.resume, resume);
    else removeStorage(STORAGE_KEYS.resume);
  } catch {
    removeStorage(STORAGE_KEYS.resume);
  }
}
