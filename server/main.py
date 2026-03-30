
# uvicorn main:app --reload
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from service.webrtc_service import WebRTCService



app = FastAPI()

webrtc_service = WebRTCService()

# Allow your React frontend to connect during local development.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # for local MVP only
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


OLLAMA_URL = "http://127.0.0.1:11434/api/generate"
OLLAMA_MODEL = "qwen2.5:latest"


# -----------------------------
# Request models
# -----------------------------

class OfferRequest(BaseModel):
    sdp: str
    type: str



# -----------------------------
# Health endpoint
# -----------------------------

@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}


# -----------------------------
# WebRTC offer endpoint
# -----------------------------

@app.post("/webrtc/offer")
async def webrtc_offer(offer: OfferRequest):
    return await webrtc_service.handle_offer(offer)


