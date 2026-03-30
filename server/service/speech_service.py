import os
import tempfile
import wave

import numpy as np
from faster_whisper import WhisperModel


class SpeechToTextService:
    def __init__(self, model_name: str = "small", device: str = "cpu", compute_type: str = "int8") -> None:
        self.model = WhisperModel(
            model_name,
            device=device,
            compute_type=compute_type,
        )

    def transcribe_pcm16_mono(self, pcm_bytes: bytes, sample_rate: int = 48000) -> str:
        """
        pcm_bytes: raw PCM16 mono audio bytes
        sample_rate: sample rate of the PCM stream
        """
        if not pcm_bytes:
            return ""

        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
            tmp_path = tmp.name

        try:
            with wave.open(tmp_path, "wb") as wav_file:
                wav_file.setnchannels(1)
                wav_file.setsampwidth(2)  # int16 = 2 bytes
                wav_file.setframerate(sample_rate)
                wav_file.writeframes(pcm_bytes)

            segments, info = self.model.transcribe(
                tmp_path,
                beam_size=1,
                vad_filter=True,
                language="en",
            )

            text_parts: list[str] = []
            for segment in segments:
                cleaned = segment.text.strip()
                if cleaned:
                    text_parts.append(cleaned)

            return " ".join(text_parts).strip()

        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)