import os
import re
import secrets
import tempfile
import threading
from pathlib import Path

from fastapi import Body, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.responses import PlainTextResponse
from faster_whisper import WhisperModel
from yt_dlp import YoutubeDL
from starlette.concurrency import run_in_threadpool
from youtube_transcript_api import YouTubeTranscriptApi


MODEL_NAME = os.getenv("WHISPER_MODEL", "base")
MODEL_CACHE = os.getenv("MODEL_CACHE", "/models")
DEVICE = os.getenv("WHISPER_DEVICE", "cpu")
COMPUTE_TYPE = os.getenv(
    "WHISPER_COMPUTE_TYPE",
    "int8" if DEVICE == "cpu" else "float16",
)
CPU_THREADS = int(os.getenv("WHISPER_CPU_THREADS", "4"))
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(25 * 1024 * 1024)))
YOUTUBE_ASR_FALLBACK = os.getenv("YOUTUBE_ASR_FALLBACK", "true").lower() in {
    "1",
    "true",
    "yes",
    "on",
}
YOUTUBE_MAX_DURATION_SECONDS = int(
    os.getenv("YOUTUBE_MAX_DURATION_SECONDS", str(45 * 60))
)
YOUTUBE_MAX_AUDIO_BYTES = int(
    os.getenv("YOUTUBE_MAX_AUDIO_BYTES", str(100 * 1024 * 1024))
)
API_KEY = os.getenv("TRANSCRIPTION_API_KEY", "").strip()

if not API_KEY:
    raise RuntimeError("TRANSCRIPTION_API_KEY must be configured")

app = FastAPI(title="Self-hosted Whisper Transcription API", version="1.0.0")
model_lock = threading.Lock()
inference_lock = threading.BoundedSemaphore(1)
youtube_fallback_lock = threading.BoundedSemaphore(1)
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


def fetch_youtube_caption(video_id: str, languages: list[str]) -> dict[str, object] | None:
    try:
        api = YouTubeTranscriptApi()
        transcript_list = api.list(video_id)
        try:
            transcript = transcript_list.find_transcript(languages or ["en"])
        except Exception:
            transcript = next(iter(transcript_list), None)
        if transcript is None:
            return None
        fetched = transcript.fetch()
    except Exception as error:
        # The library exposes several version-specific exception classes. Treat
        # all lookup failures as a caption miss and let the configured ASR
        # fallback decide whether to continue.
        if error.__class__.__name__ in {
            "NoTranscriptFound",
            "TranscriptsDisabled",
            "VideoUnavailable",
            "CouldNotRetrieveTranscript",
            "RequestBlocked",
            "IpBlocked",
        }:
            return None
        return None

    text = " ".join(
        snippet.text.strip()
        for snippet in fetched
        if getattr(snippet, "text", "").strip()
    ).strip()
    if not text:
        return None
    return {
        "text": text,
        "language": getattr(fetched, "language", None),
        "language_code": getattr(fetched, "language_code", None),
        "is_generated": getattr(fetched, "is_generated", None),
        "source": "captions",
    }


def youtube_audio_path(video_id: str, directory: Path) -> Path:
    if not re.fullmatch(r"[A-Za-z0-9_-]{11}", video_id):
        raise ValueError("Invalid YouTube video ID")

    def duration_filter(info: dict[str, object], *, incomplete: bool) -> str | None:
        del incomplete
        duration = info.get("duration")
        if isinstance(duration, (int, float)) and duration > YOUTUBE_MAX_DURATION_SECONDS:
            return "YouTube video exceeds the configured duration limit"
        return None

    output_template = str(directory / "audio.%(ext)s")
    options = {
        "format": "bestaudio/best",
        "outtmpl": output_template,
        "noplaylist": True,
        "quiet": True,
        "no_warnings": True,
        "no_color": True,
        "cachedir": False,
        "max_filesize": YOUTUBE_MAX_AUDIO_BYTES,
        "match_filter": duration_filter,
    }
    with YoutubeDL(options) as downloader:
        downloader.download([f"https://www.youtube.com/watch?v={video_id}"])

    candidates = sorted(directory.glob("audio.*"))
    if len(candidates) != 1:
        raise RuntimeError("YouTube audio download did not produce one audio file")
    path = candidates[0]
    if path.stat().st_size > YOUTUBE_MAX_AUDIO_BYTES:
        raise RuntimeError("YouTube audio exceeds the configured size limit")
    return path


def transcribe_youtube_asr(video_id: str, language: str | None) -> str:
    with youtube_fallback_lock:
        with tempfile.TemporaryDirectory(prefix="youtube-audio-") as directory:
            path = youtube_audio_path(video_id, Path(directory))
            return transcribe_file(path, language)


@app.get("/healthz")
def healthz() -> dict[str, object]:
    return {"status": "ok", "model_loaded": model is not None}


@app.post("/v1/audio/transcriptions", response_model=None)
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


@app.post("/v1/youtube/transcriptions")
async def create_youtube_transcription(
    payload: dict[str, object] = Body(...),
    authorization: str | None = Header(default=None),
) -> dict[str, object]:
    require_auth(authorization)
    video_id = payload.get("video_id")
    if not isinstance(video_id, str) or not re.fullmatch(r"[A-Za-z0-9_-]{11}", video_id):
        raise HTTPException(status_code=400, detail="Invalid YouTube video ID")

    raw_languages = payload.get("languages", ["tr", "en"])
    languages = (
        [
            language.lower()
            for language in raw_languages
            if isinstance(language, str) and re.fullmatch(r"[A-Za-z]{2,3}", language)
        ][:5]
        if isinstance(raw_languages, list)
        else ["tr", "en"]
    )
    caption = await run_in_threadpool(fetch_youtube_caption, video_id, languages)
    if caption:
        return caption

    if payload.get("allow_asr", True) is False or not YOUTUBE_ASR_FALLBACK:
        raise HTTPException(status_code=404, detail="No YouTube captions available")

    try:
        text = await run_in_threadpool(
            transcribe_youtube_asr,
            video_id,
            languages[0] if languages else None,
        )
    except Exception as error:
        raise HTTPException(
            status_code=502,
            detail=f"YouTube audio transcription failed: {error}",
        ) from error
    if not text:
        raise HTTPException(status_code=502, detail="YouTube transcription returned no text")
    return {
        "text": text,
        "language_code": languages[0] if languages else None,
        "source": "whisper",
    }
