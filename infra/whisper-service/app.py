import os
import secrets
import tempfile
import threading
from pathlib import Path

from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.responses import PlainTextResponse
from faster_whisper import WhisperModel
from starlette.concurrency import run_in_threadpool


MODEL_NAME = os.getenv("WHISPER_MODEL", "base")
MODEL_CACHE = os.getenv("MODEL_CACHE", "/models")
DEVICE = os.getenv("WHISPER_DEVICE", "cpu")
COMPUTE_TYPE = os.getenv(
    "WHISPER_COMPUTE_TYPE",
    "int8" if DEVICE == "cpu" else "float16",
)
CPU_THREADS = int(os.getenv("WHISPER_CPU_THREADS", "4"))
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(25 * 1024 * 1024)))
API_KEY = os.getenv("TRANSCRIPTION_API_KEY", "").strip()

if not API_KEY:
    raise RuntimeError("TRANSCRIPTION_API_KEY must be configured")

app = FastAPI(title="Self-hosted Whisper Transcription API", version="1.0.0")
model_lock = threading.Lock()
inference_lock = threading.BoundedSemaphore(1)
model: WhisperModel | None = None


def get_model() -> WhisperModel:
    global model
    if model is None:
        with model_lock:
            if model is None:
                model = WhisperModel(
                    MODEL_NAME,
                    device=DEVICE,
                    compute_type=COMPUTE_TYPE,
                    download_root=MODEL_CACHE,
                    cpu_threads=CPU_THREADS,
                )
    return model


def require_auth(authorization: str | None) -> None:
    expected = f"Bearer {API_KEY}"
    if not authorization or not secrets.compare_digest(authorization, expected):
        raise HTTPException(status_code=401, detail="Invalid transcription token")


async def persist_upload(upload: UploadFile) -> Path:
    suffix = Path(upload.filename or "video.mp4").suffix.lower()
    if suffix not in {".mp4", ".webm", ".mov", ".m4a", ".mp3", ".wav", ".ogg"}:
        suffix = ".mp4"
    temporary = tempfile.NamedTemporaryFile(delete=False, suffix=suffix)
    path = Path(temporary.name)
    total = 0
    try:
        with temporary:
            while chunk := await upload.read(1024 * 1024):
                total += len(chunk)
                if total > MAX_UPLOAD_BYTES:
                    raise HTTPException(status_code=413, detail="Uploaded file is too large")
                temporary.write(chunk)
        return path
    except Exception:
        path.unlink(missing_ok=True)
        raise
    finally:
        await upload.close()


def transcribe_file(path: Path, language: str | None) -> str:
    engine = get_model()
    with inference_lock:
        segments, _info = engine.transcribe(
            str(path),
            language=language or None,
            task="transcribe",
            beam_size=5,
            vad_filter=True,
            without_timestamps=True,
        )
        return " ".join(segment.text.strip() for segment in segments).strip()


@app.get("/healthz")
def healthz() -> dict[str, object]:
    return {"status": "ok", "model_loaded": model is not None}


@app.post("/v1/audio/transcriptions")
async def create_transcription(
    file: UploadFile = File(...),
    model: str | None = Form(default=None),
    language: str | None = Form(default=None),
    response_format: str = Form(default="json"),
    authorization: str | None = Header(default=None),
) -> dict[str, str] | PlainTextResponse:
    del model  # The server uses the model configured in WHISPER_MODEL.
    require_auth(authorization)
    temporary_path = await persist_upload(file)
    try:
        text = await run_in_threadpool(transcribe_file, temporary_path, language)
        if response_format == "text":
            return PlainTextResponse(text)
        return {"text": text}
    finally:
        temporary_path.unlink(missing_ok=True)
