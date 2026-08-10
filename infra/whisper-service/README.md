# Self-hosted Whisper service for Coolify

This service exposes the OpenAI-compatible endpoint:

```text
POST /v1/audio/transcriptions
Authorization: Bearer <TRANSCRIPTION_API_KEY>
Content-Type: multipart/form-data
```

It accepts the same `file`, `model`, `language`, and `response_format` fields used by the plugin. The configured `WHISPER_MODEL` is used server-side; the request's `model` field is accepted for client compatibility and is not allowed to trigger arbitrary model downloads.

## Coolify deployment

1. Create a new **Service → Docker Compose Empty** resource.
2. Paste the contents of `docker-compose.yml`, or deploy this directory as a Docker Compose application.
3. Assign an HTTPS domain to the `whisper` service on port `8000`.
4. Set `TRANSCRIPTION_API_KEY` to a long random value in Coolify's runtime environment variables. Do not commit it.
5. Keep the `whisper-models` volume attached to `/models` so redeploys do not download the model again.
6. Use the resulting full endpoint in Obsidian:

   ```text
   https://whisper.example.com/v1/audio/transcriptions
   ```

Recommended starting values for a CPU-only VPS:

```text
WHISPER_MODEL=base
WHISPER_DEVICE=cpu
WHISPER_COMPUTE_TYPE=int8
WHISPER_CPU_THREADS=4
```

Use `WHISPER_MODEL=small` for higher accuracy if the server has enough memory, or move the service to a GPU-enabled server and configure the matching CUDA image/runtime before switching to GPU settings.

The service keeps uploads only in a temporary file during inference and deletes them after the request. It does not persist transcripts or request bodies. Put it behind HTTPS and keep the bearer token private.
