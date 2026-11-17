import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Requests camera / microphone access (WebRTC getUserMedia).
 * The stream drives the live preview; useAnswerRecorder records the
 * microphone for speech analysis. No video is stored.
 *
 * status: 'idle' | 'requesting' | 'granted' | 'denied' | 'unavailable' | 'unsupported'
 */
export function useMediaStream() {
  const [status, setStatus] = useState('idle');
  const [stream, setStream] = useState(null);
  const streamRef = useRef(null);

  /** Stops all camera/mic tracks so the device light turns off. */
  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
  }, []);

  const requestAccess = useCallback(
    async ({ video = true, audio = true } = {}) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setStatus('unsupported');
        return null;
      }
      setStatus('requesting');
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({ video, audio });
        stopStream();
        streamRef.current = mediaStream;
        setStream(mediaStream);
        setStatus('granted');
        return mediaStream;
      } catch (error) {
        setStatus(error?.name === 'NotAllowedError' ? 'denied' : 'unavailable');
        return null;
      }
    },
    [stopStream],
  );

  /** Turns the microphone track on/off without stopping the camera. */
  const setMicrophoneEnabled = useCallback((enabled) => {
    streamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = enabled;
    });
  }, []);

  // Always release the camera when the component using this hook unmounts.
  useEffect(() => stopStream, [stopStream]);

  return { status, stream, requestAccess, stopStream, setMicrophoneEnabled };
}
