import base64
from fastapi import HTTPException
from pydantic import BaseModel
from typing import Any, List, Dict, Optional
import os
from groq import Groq

class VisionRequest(BaseModel):
    model: str
    max_tokens: int
    messages: List[Dict[str, Any]]

@app.post("/api/claude-vision")
async def claude_vision(req: VisionRequest):
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="GROQ_API_KEY non definie")
    try:
        client = Groq(api_key=api_key)
        system_prompt = None
        user_message = None
        for msg in req.messages:
            if msg.get("role") == "user":
                user_message = msg
            if msg.get("role") == "system":
                system_prompt = msg.get("content", "")
        if not user_message:
            raise HTTPException(status_code=400, detail="Aucun message utilisateur")
        content = user_message.get("content", "")
        groq_content = []
        if isinstance(content, str):
            groq_content.append({"type": "text", "text": content})
        elif isinstance(content, list):
            for block in content:
                if block.get("type") == "text":
                    groq_content.append({"type": "text", "text": block.get("text", "")})
                elif block.get("type") == "image":
                    source = block.get("source", {})
                    if source.get("type") == "base64":
                        media_type = source.get("media_type", "image/jpeg")
                        data = source.get("data", "")
                        groq_content.append({"type": "image_url", "image_url": {"url": f"data:{media_type};base64,{data}"}})
        groq_messages = []
        if system_prompt:
            groq_messages.append({"role": "system", "content": system_prompt})
        groq_messages.append({"role": "user", "content": groq_content})
        response = client.chat.completions.create(
            model="llama-3.2-11b-vision-preview",
            max_tokens=req.max_tokens,
            messages=groq_messages
        )
        return {"content": [{"type": "text", "text": response.choices[0].message.content}], "model": "llama-3.2-11b-vision-preview", "role": "assistant"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur Groq: {str(e)}")
