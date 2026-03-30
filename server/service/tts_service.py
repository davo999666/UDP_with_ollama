import asyncio
import base64
import os
import tempfile

import edge_tts


class TTSService:
    def __init__(self, voice: str = "en-US-JennyNeural") -> None:
        self.voice = voice

    async def text_to_base64_mp3(self, text: str) -> str:
        """
        Convert text to MP3 and return it as base64 string.
        """
        cleaned = text.strip()
        if not cleaned:
            return ""

        with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as tmp:
            output_path = tmp.name

        try:
            communicate = edge_tts.Communicate(cleaned, self.voice)
            await communicate.save(output_path)

            def read_file_bytes() -> bytes:
                with open(output_path, "rb") as f:
                    return f.read()

            audio_bytes = await asyncio.to_thread(read_file_bytes)
            return base64.b64encode(audio_bytes).decode("utf-8")

        finally:
            if os.path.exists(output_path):
                os.remove(output_path)