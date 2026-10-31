"""Travel chat service with an optional server-side Groq model and demo fallback."""
import os
from typing import TypedDict

import httpx

from fastapi import FastAPI, HTTPException
from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel, Field

app = FastAPI(title="Tripland AI service", version="0.1.0")


class ChatRequest(BaseModel):
    """Validate the destination and message accepted by the demo chat endpoint."""
    destination: str = Field(min_length=1, max_length=100)
    message: str = Field(min_length=1, max_length=2000)


class ChatState(TypedDict, total=False):
    """Carry input and intermediate output between the graph nodes."""
    destination: str
    message: str
    suggestion: str
    reply: str


# Seed data is illustrative, not verified travel information.
SUGGESTIONS = {
    "اصفهان": "میدان نقش جهان و کاخ چهلستون",
    "شیراز": "حافظیه و باغ ارم",
    "تهران": "کاخ گلستان و پل طبیعت",
}


def destination_agent(state: ChatState) -> dict:
    """Select an illustrative destination suggestion from static seed data."""
    return {"suggestion": SUGGESTIONS.get(state["destination"], "جاذبه‌های محلی مقصد")}


def response_agent(state: ChatState) -> dict:
    """Format the seed suggestion and disclose that it is not live AI output."""
    return {"reply": (
        f"برای سفر به {state['destination']}، می‌توانید {state['suggestion']} را بررسی کنید. "
        "پیش از حرکت، ساعت بازدید و شرایط مسیر را بررسی کنید. "
        "این پاسخ نمونه است؛ هنوز از مدل زبانی یا اطلاعات زنده استفاده نمی‌کند."
    )}


builder = StateGraph(ChatState)
builder.add_node("destination_agent", destination_agent)
builder.add_node("response_agent", response_agent)
builder.add_edge(START, "destination_agent")
builder.add_edge("destination_agent", "response_agent")
builder.add_edge("response_agent", END)
graph = builder.compile()


@app.get("/health")
def health():
    """Report that the demo AI service is available."""
    return {"status": "ok", "service": "ai", "mode": "llm" if os.environ.get("GROQ_API_KEY", "").strip() else "demo"}


@app.post("/chat")
def chat(request: ChatRequest):
    """Use Groq when configured; otherwise return the clearly labelled demo reply."""
    key = os.environ.get("GROQ_API_KEY", "").strip()
    if not key:
        result = graph.invoke(request.model_dump())
        return {"reply": result["reply"], "mode": "demo"}
    model = os.environ.get("GROQ_MODEL", "openai/gpt-oss-20b").strip() or "openai/gpt-oss-20b"
    # Only the fixed provider endpoint receives the secret; user input cannot change it.
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": "تو دستیار سفر فارسی تریپلند هستی. پاسخ کاربردی و مختصر بده. به اطلاعات زنده، مکان‌های تأییدنشده، زمان سفر، ساعات کاری و قیمت‌ها دسترسی نداری؛ هرگز آنها را قطعی وانمود نکن و توصیه کن پیش از سفر بررسی شوند. برای مسیر و ترافیک کاربر را به نشان ارجاع بده. از ارائه جزئیات شخصی غیرضروری خودداری کن."},
            {"role": "user", "content": f"مقصد انتخاب‌شده: {request.destination}\nپرسش کاربر: {request.message}"},
        ],
        "max_completion_tokens": 700,
        "temperature": 0.4,
    }
    try:
        response = httpx.post('https://api.groq.com/openai/v1/chat/completions', headers={'Authorization': f'Bearer {key}'}, json=payload, timeout=25.0)
        response.raise_for_status()
        reply = response.json()['choices'][0]['message']['content']
        if not isinstance(reply, str) or not reply.strip():
            raise ValueError('Empty model response')
        return {"reply": reply.strip(), "mode": "llm"}
    except httpx.HTTPStatusError as exc:
        # Return only controlled error codes; never forward provider bodies or secrets.
        status = exc.response.status_code
        code = "provider_rejected" if status in (401, 403) else "provider_rate_limited" if status == 429 else "provider_unavailable"
        raise HTTPException(status_code=503, detail=code) from None
    except (httpx.ConnectError, httpx.TimeoutException):
        raise HTTPException(status_code=503, detail="provider_unreachable") from None
    except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError):
        raise HTTPException(status_code=503, detail="provider_unavailable") from None
