import httpx

OLLAMA_URL = "http://127.0.0.1:11434/api/generate"
MODEL_NAME = "llama3:8b"


async def ask_ollama(prompt: str) -> str:
    short_prompt = f"{prompt}\n\nAnswer briefly and concisely."
    payload = {
        "model": MODEL_NAME,
        "prompt": short_prompt,
        "stream": False,
    }

    async with httpx.AsyncClient(timeout=120.0) as client:
        response = await client.post(OLLAMA_URL, json=payload)
        response.raise_for_status()
        data = response.json()
        return data.get("response", "").strip()