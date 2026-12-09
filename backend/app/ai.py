import os

def generate_draft(kind: str, brief: dict, topic: str, platform: str, language: str, objective: str, duration: str = ""):
    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        raise RuntimeError("AI is not configured. Add ANTHROPIC_API_KEY to the backend environment.")
    try:
        import anthropic
        client = anthropic.Anthropic(api_key=api_key)
        prompt = f"""
You are an experienced social media agency content strategist.

APPROVED CLIENT BRIEF
Brand: {brief['name']}
Industry: {brief.get('industry', '')}
Audience: {brief.get('audience', '')}
Brand tone: {brief.get('tone', '')}
Platforms: {brief.get('platforms', '')}
Products/services: {brief.get('products', '')}
Restrictions: {brief.get('restrictions', '')}

REQUEST
Content type: {kind}
Topic: {topic}
Platform: {platform}
Language: {language}
Objective: {objective}
Duration: {duration or 'Not applicable'}

Rules:
- Use only facts in the approved brief and request.
- Never invent prices, offers, addresses, product features, testimonials, statistics or results.
- Flag missing information instead of guessing.
- Create practical, editable drafts.
"""
        response = client.messages.create(
            model=os.getenv("ANTHROPIC_MODEL", "claude-haiku-4-5-20251001"),
            max_tokens=2200,
            messages=[{"role": "user", "content": prompt}],
        )
        return "\n".join(block.text for block in response.content if getattr(block, "type", "") == "text")
    except Exception as exc:
        raise RuntimeError(f"AI provider error: {exc}") from exc
