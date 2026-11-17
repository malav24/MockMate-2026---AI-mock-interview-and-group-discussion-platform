"""
Computer vision — YOLO + OpenCV.

  • OpenCV (Haar cascades) finds the face and eyes in each frame:
    is the student present, centred and looking at the camera?
  • YOLO detects people and phones in the frame: is someone else in the
    room, or is a phone being used? (integrity signals)

Used for the Face ID liveness check at sign-up and for the Presence part
of the scorecard during interviews. Frames are processed in memory and
discarded immediately — no images are ever stored (DPDP Act, 2023).
"""
import logging
import threading

import cv2
import numpy as np

from ..config import get_settings

logger = logging.getLogger("mockmate.vision")
settings = get_settings()

PERSON_CLASS = 0
PHONE_CLASS = 67  # "cell phone" in the COCO classes YOLO is trained on

_face_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
_eye_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_eye_tree_eyeglasses.xml")

_yolo = None
_yolo_status = "not loaded"
_yolo_lock = threading.Lock()


def yolo_status() -> str:
    return _yolo_status


def load_yolo():
    """Loads YOLO once (weights download automatically on first use)."""
    global _yolo, _yolo_status
    with _yolo_lock:
        if _yolo is not None or _yolo_status.startswith("unavailable"):
            return _yolo
        try:
            _yolo_status = "loading"
            from ultralytics import YOLO

            _yolo = YOLO(settings.yolo_weights)
            _yolo_status = "ready"
            logger.info("YOLO model ready")
        except Exception as error:
            _yolo_status = f"unavailable ({error.__class__.__name__})"
            logger.warning("YOLO could not be loaded, using OpenCV only: %s", error)
        return _yolo


def preload_in_background():
    threading.Thread(target=load_yolo, daemon=True).start()


def decode_image(data: bytes) -> np.ndarray | None:
    image = cv2.imdecode(np.frombuffer(data, dtype=np.uint8), cv2.IMREAD_COLOR)
    return image


def _detect_faces(gray: np.ndarray):
    min_size = max(40, gray.shape[1] // 10)
    return _face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=6, minSize=(min_size, min_size))


def _count_objects(image: np.ndarray) -> tuple[int | None, bool | None]:
    """(people, phone detected) from YOLO, or (None, None) if YOLO is unavailable."""
    model = load_yolo()
    if model is None:
        return None, None
    prediction = model.predict(image, conf=0.4, classes=[PERSON_CLASS, PHONE_CLASS], verbose=False)[0]
    classes = prediction.boxes.cls.tolist() if prediction.boxes is not None else []
    return sum(1 for c in classes if int(c) == PERSON_CLASS), any(int(c) == PHONE_CLASS for c in classes)


def analyse_frame(data: bytes) -> dict:
    """One camera frame → presence signals."""
    image = decode_image(data)
    if image is None:
        return {"valid": False}

    gray = cv2.equalizeHist(cv2.cvtColor(image, cv2.COLOR_BGR2GRAY))
    faces = _detect_faces(gray)
    height, width = gray.shape
    face_box = None
    eyes = 0
    centred = False
    if len(faces):
        x, y, w, h = max(faces, key=lambda f: f[2] * f[3])
        face_box = [int(x), int(y), int(w), int(h)]
        centre_x = (x + w / 2) / width
        centre_y = (y + h / 2) / height
        centred = 0.25 <= centre_x <= 0.75 and 0.15 <= centre_y <= 0.8
        upper_face = gray[y : y + h // 2, x : x + w]
        eyes = len(_eye_cascade.detectMultiScale(upper_face, scaleFactor=1.1, minNeighbors=5))

    people, phone = _count_objects(image)
    return {
        "valid": True,
        "facePresent": bool(len(faces)),
        "faceCount": int(len(faces)),
        "faceBox": face_box,
        "eyesVisible": eyes,
        # The frontal-face detector only fires when the face points at the camera.
        "lookingAtCamera": bool(len(faces) and centred),
        "peopleCount": people if people is not None else int(len(faces)),
        "phoneDetected": bool(phone),
        "engine": "yolo+opencv" if people is not None else "opencv",
    }


def liveness_check(frames: list[bytes]) -> tuple[bool, str]:
    """
    Face ID liveness: the student must be alone and clearly visible, and the
    face must move slightly between prompts (blink / turn) — a printed photo
    or a still image does not.
    """
    results = [r for r in (analyse_frame(frame) for frame in frames) if r.get("valid")]
    if len(results) < 2:
        return False, "We could not read the camera. Please try again."

    with_face = [r for r in results if r["facePresent"]]
    if len(with_face) < max(2, len(results) - 1):
        return False, "We couldn't see your face clearly. Face the camera in good light and try again."
    if any(r["peopleCount"] > 1 or r["faceCount"] > 1 for r in results):
        return False, "More than one person is in view. Please make sure you are alone."

    boxes = np.array([r["faceBox"] for r in with_face], dtype=float)
    centres = boxes[:, :2] + boxes[:, 2:] / 2
    size = boxes[:, 2].mean()
    movement = float(np.ptp(centres, axis=0).max() / size) + float(np.ptp(boxes[:, 2]) / size)
    eye_change = len({r["eyesVisible"] for r in with_face}) > 1
    if movement < 0.02 and not eye_change:
        return False, "We didn't detect any movement. Blink and turn your head slightly when prompted."
    return True, "Liveness confirmed."
