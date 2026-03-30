import asyncio
import json
import logging
from fractions import Fraction
from typing import Any
from service.tts_service import TTSService

import av
import httpx
import numpy as np
from aiortc import RTCPeerConnection, RTCSessionDescription

from models import OfferRequest
from service.ollama_service import ask_ollama
from service.speech_service import SpeechToTextService

logger = logging.getLogger("webrtc-ollama-server")


class WebRTCService:
    def __init__(self) -> None:
        self.pcs: set[RTCPeerConnection] = set()
        self.stt = SpeechToTextService(
            model_name="small",
            device="cpu",        # change to "cuda" if you have GPU support
            compute_type="int8", # e.g. "float16" on CUDA
        )
        self.tts = TTSService()

    async def handle_offer(self, offer: OfferRequest) -> dict[str, Any]:
        logger.info("Offer received: %s", offer)

        pc = RTCPeerConnection()
        self.pcs.add(pc)

        logger.info("Created new peer connection: %s", id(pc))

        self._register_connection_events(pc)
        self._register_datachannel_events(pc)
        self._register_track_events(pc)

        await pc.setRemoteDescription(
            RTCSessionDescription(sdp=offer.sdp, type=offer.type)
        )

        answer = await pc.createAnswer()
        await pc.setLocalDescription(answer)

        return {
            "answer": {
                "sdp": pc.localDescription.sdp,
                "type": pc.localDescription.type,
            }
        }

    def _register_connection_events(self, pc: RTCPeerConnection) -> None:
        @pc.on("connectionstatechange")
        async def on_connectionstatechange() -> None:
            logger.info("Connection state: %s", pc.connectionState)

            if pc.connectionState in {"failed", "closed", "disconnected"}:
                await pc.close()
                self.pcs.discard(pc)
                logger.info("Peer connection closed: %s", id(pc))

    def _register_datachannel_events(self, pc: RTCPeerConnection) -> None:
        @pc.on("datachannel")
        def on_datachannel(channel) -> None:
            print("\n=== DATA CHANNEL CREATED ===")
            print("label:", channel.label)
            logger.info("Data channel created: %s", channel.label)

            # Save channel on the peer connection object for easy access
            setattr(pc, "_chat_channel", channel)

            @channel.on("message")
            async def on_message(message) -> None:
                await self._handle_datachannel_message(channel, message)

    def _register_track_events(self, pc: RTCPeerConnection) -> None:
        @pc.on("track")
        def on_track(track) -> None:
            print("\n=== TRACK RECEIVED ===")
            print("kind:", track.kind)
            logger.info("Received track: kind=%s", track.kind)

            if track.kind == "audio":
                asyncio.create_task(self._process_audio_track(pc, track))

            @track.on("ended")
            async def on_ended() -> None:
                print("\n=== TRACK ENDED ===")
                print("kind:", track.kind)
                logger.info("Track ended: kind=%s", track.kind)

    async def _process_audio_track(self, pc: RTCPeerConnection, track) -> None:
        """
        Buffer ~3 seconds of audio, transcribe it, send transcript to Ollama,
        then send results back over DataChannel.
        """
        print("\n=== START AUDIO PROCESSING ===")
        pcm_buffer = bytearray()
        target_seconds = 3
        target_sample_rate = 16000
        target_samples = target_seconds * target_sample_rate

        try:
            while True:
                frame = await track.recv()

                mono_frame = self._to_mono_resampled_frame(frame, target_sample_rate)
                pcm_chunk = self._frame_to_pcm16_bytes(mono_frame)
                pcm_buffer.extend(pcm_chunk)
                current_samples = len(pcm_buffer) // 2  # int16 = 2 bytes
                if current_samples >= target_samples:
                    pcm_bytes = bytes(pcm_buffer)
                    pcm_buffer.clear()

                    transcript = await asyncio.to_thread(
                        self.stt.transcribe_pcm16_mono,
                        pcm_bytes,
                        target_sample_rate,
                    )

                    transcript = transcript.strip()
                    if not transcript:
                        continue

                    print("TRANSCRIPT:", transcript)

                    channel = getattr(pc, "_chat_channel", None)
                    if channel:
                        self._safe_send_json(channel, {
                            "type": "transcript",
                            "text": transcript,
                        })

                    answer = await ask_ollama(transcript)

                    if channel:
                        self._safe_send_json(channel, {
                            "type": "response",
                            "prompt": transcript,
                            "response": answer,
                        })

                    print("OLLAMA ANSWER:", answer)

                    if channel:
                        self._safe_send_json(channel, {
                            "type": "response",
                            "prompt": transcript,
                            "response": answer,
                        })

                    audio_base64 = await self.tts.text_to_base64_mp3(answer)

                    if channel and audio_base64:
                        self._safe_send_json(channel, {
                            "type": "audio",
                            "format": "mp3",
                            "data": audio_base64,
                        })

        except Exception as error:
            print("Audio processing stopped:", error)
            logger.exception("Audio processing stopped: %s", error)

    def _to_mono_resampled_frame(self, frame: av.AudioFrame, sample_rate: int) -> av.AudioFrame:
        """
        Convert any incoming frame to mono/s16 at the target sample rate.
        """
        resampler = av.audio.resampler.AudioResampler(
            format="s16",
            layout="mono",
            rate=sample_rate,
        )
        new_frame = resampler.resample(frame)

        # PyAV can return a list in some contexts; normalize it
        if isinstance(new_frame, list):
            new_frame = new_frame[0]

        return new_frame

    def _frame_to_pcm16_bytes(self, frame: av.AudioFrame) -> bytes:
        """
        Convert mono s16 audio frame to raw PCM16 bytes.
        """
        array = frame.to_ndarray()

        # shape may be (1, samples) for mono planar
        if array.ndim == 2:
            array = array[0]

        pcm16 = np.asarray(array, dtype=np.int16)
        return pcm16.tobytes()

    async def _handle_datachannel_message(self, channel, message) -> None:
        print("\n=== DATA CHANNEL MESSAGE RECEIVED ===")
        print("channel:", channel)
        print("python type:", type(message))
        print("raw message:", message)

        try:
            if isinstance(message, bytes):
                message = message.decode("utf-8")

            logger.info("Received DataChannel message: %s", message)
            payload = json.loads(message)
            msg_type = payload.get("type")

            if msg_type == "ping":
                self._safe_send_json(channel, {
                    "type": "pong",
                    "message": "Server is alive",
                })
                return

            self._safe_send_json(channel, {
                "type": "status",
                "message": f"Unknown message type: {msg_type}",
            })

        except json.JSONDecodeError:
            logger.exception("Invalid JSON received")
            self._safe_send_json(channel, {
                "type": "error",
                "message": "Invalid JSON format",
            })

        except httpx.HTTPError as error:
            logger.exception("Ollama HTTP error")
            self._safe_send_json(channel, {
                "type": "error",
                "message": f"Ollama request failed: {str(error)}",
            })

        except Exception as error:
            logger.exception("Unexpected DataChannel error")
            self._safe_send_json(channel, {
                "type": "error",
                "message": f"Server error: {str(error)}",
            })

    def _safe_send_json(self, channel, payload: dict[str, Any]) -> None:
        try:
            if getattr(channel, "readyState", None) == "open":
                channel.send(json.dumps(payload))
        except Exception as error:
            logger.exception("Failed to send channel message: %s", error)