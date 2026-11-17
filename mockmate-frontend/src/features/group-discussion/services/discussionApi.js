import { ApiError, request, requestBinary, USE_MOCK_API } from '@/services/apiClient';

/**
 * Group Discussion API (FastAPI: app/routers/group_discussions.py).
 *
 * The AI group discussion needs the MockMate server — the agents reason
 * with Gemini, speak with server TTS and listen with Whisper — so there is
 * no offline sample-data version of it.
 */
function requireServer() {
  if (USE_MOCK_API) {
    throw new ApiError(
      'The AI group discussion needs the MockMate server. Turn off offline mode (VITE_USE_MOCK_API) and start the backend.',
      0,
    );
  }
}

export async function getTopics() {
  requireServer();
  return request('/group-discussions/topics');
}

export async function startDiscussion({ topicId, customTopic, difficulty, durationMinutes }) {
  requireServer();
  return request('/group-discussions', { method: 'POST', body: { topicId, customTopic, difficulty, durationMinutes } });
}

export function getNextTurn(discussionId, remainingSeconds) {
  return request(`/group-discussions/${discussionId}/next`, { method: 'POST', body: { remainingSeconds } });
}

export function markTurnStarted(discussionId, turnId) {
  return request(`/group-discussions/${discussionId}/turns/${turnId}/started`, { method: 'POST' });
}

export function fetchTurnAudio(path) {
  return requestBinary(path);
}

export function submitUserTurn(discussionId, { blob, clientRef, liveCaption, startedAtSeconds }) {
  const form = new FormData();
  const extension = blob.type.includes('mp4') ? 'mp4' : blob.type.includes('ogg') ? 'ogg' : 'webm';
  form.append('audio', blob, `contribution.${extension}`);
  form.append('clientRef', clientRef);
  if (liveCaption) form.append('liveCaption', liveCaption);
  if (startedAtSeconds != null) form.append('startedAtSeconds', String(Math.round(startedAtSeconds)));
  return request(`/group-discussions/${discussionId}/user-turns`, { method: 'POST', body: form });
}

export function completeDiscussion(discussionId, { elapsedSeconds, endedBy }) {
  return request(`/group-discussions/${discussionId}/complete`, { method: 'POST', body: { elapsedSeconds, endedBy } });
}
