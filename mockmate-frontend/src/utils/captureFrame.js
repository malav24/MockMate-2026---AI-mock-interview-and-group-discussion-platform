/**
 * Captures one still JPEG frame from a camera MediaStream.
 *
 * Used for the Face ID liveness check and for presence analysis during
 * interviews: the frame is sent to the backend (YOLO + OpenCV), analysed in
 * memory and discarded. Frames are small (480 px wide) to keep uploads light.
 */
const hiddenVideos = new WeakMap();

/** A muted, off-screen <video> playing the stream (one per stream). */
async function getVideoFor(stream) {
  let video = hiddenVideos.get(stream);
  if (!video) {
    video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.srcObject = stream;
    hiddenVideos.set(stream, video);
  }
  if (video.paused) await video.play().catch(() => {});
  if (!video.videoWidth) {
    await new Promise((resolve) => {
      video.addEventListener('loadeddata', resolve, { once: true });
      setTimeout(resolve, 1500);
    });
  }
  return video;
}

/**
 * @param {MediaStream|null} stream
 * @param {{ width?: number, quality?: number }} [options]
 * @returns {Promise<Blob|null>} JPEG image, or null if no video is available
 */
export async function captureFrame(stream, { width = 480, quality = 0.8 } = {}) {
  if (!stream?.getVideoTracks().length) return null;
  const video = await getVideoFor(stream);
  if (!video.videoWidth) return null;

  const scale = Math.min(1, width / video.videoWidth);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}
