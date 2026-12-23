"""Standalone FastAPI wrapper for the same assistant used on Vercel."""
import os
import sys
from pathlib import Path

# The independent local/Render service shares the backend's assistant core.
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
import httpx  # Re-exported for existing service tests and instrumentation.
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from backend.app import assistant

app = FastAPI(title='Tripland AI service', version='0.1.0')


class ChatRequest(BaseModel):
    destination: str = Field(min_length=1, max_length=100)
    message: str = Field(min_length=1, max_length=2000)


@app.get('/health')
def health():
    return {'status': 'ok', 'service': 'ai', 'mode': 'llm' if os.environ.get('GROQ_API_KEY', '').strip() else 'demo'}


@app.post('/chat')
def chat(request: ChatRequest):
    try:
        return assistant.reply(request.destination, request.message)
    except assistant.ProviderError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from None
