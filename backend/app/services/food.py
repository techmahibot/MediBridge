import re
import json
import os
import httpx

ANSWERS = {
    "vegetables": "Try adding a vegetable to a familiar meal, such as carrots or peas in poha. Whole fruit is another option for a snack.",
    "salt": "To cut back on salt, compare sodium on packaged foods. Try lemon, coriander or cumin for flavour in place of extra salt.",
    "sugar": "Try water or unsweetened tea in place of a sugary drink. Choose whole fruit more often than juice.",
    "fibre": "For more fibre, try adding dal or chana to a meal and choosing whole grains such as oats or whole-wheat roti.",
    "fat": "Consider baking or steaming some foods you usually deep-fry. Unsaturated oils can replace some butter or ghee in cooking.",
    "balanced": "Try a mix of vegetables, whole grains and pulses, such as a vegetable sabzi with roti and dal. Cut back on sugary drinks and heavily salted snacks.",
    "clinical": "A clinician or dietitian can review your specific results, restrictions and medicines. Ask which foods to adjust and why before cutting out food groups or adding supplements.",
    "other": "Ask about general food choices, such as adding fibre, reducing salt or choosing a drink with less sugar.",
}


def answer(question):
    if re.search(r"\b(diabet\w*|kidney|pregnan\w*|allerg\w*|diagnos\w*|medicine|medication|dose|supplement\w*|disease|prescri\w*|anaemia|anemia|lab|blood|report|treatment|cure|hypertension)\b|[0-9]", question, re.I):
        return {"text": ANSWERS["clinical"], "localAI": False, "clinical": True}
    gateway_url = os.getenv("NEON_AI_GATEWAY_BASE_URL", "").rstrip("/")
    gateway_token = os.getenv("NEON_AI_GATEWAY_TOKEN")
    model = os.getenv("AI_MODEL", "gpt-oss-20b")
    prompt = (
        "You are MediBridge's food and wellness assistant. Answer in 2 or 3 short sentences "
        "with practical, general food ideas. Do not diagnose or give individualized medical advice, "
        "recommend supplements, or advise stopping prescribed food or medicine. If the question asks "
        "about medical conditions, lab results, allergies, pregnancy, treatment, medicines, or supplements, "
        "tell the user to consult a clinician or dietitian. You do not have access to the user's reports."
    )
    try:
        if not gateway_url or not gateway_token:
            raise httpx.HTTPError("Hosted AI gateway is not configured")
        response = httpx.post(
            f"{gateway_url}/v1/chat/completions",
            timeout=20,
            headers={"Authorization": f"Bearer {gateway_token}"},
            json={"model": model, "temperature": 0.4, "max_tokens": 120,
                  "messages": [{"role": "system", "content": prompt},
                               {"role": "user", "content": question}]},
        )
        response.raise_for_status()
        text = response.json()["choices"][0]["message"]["content"].strip()
        if not text:
            raise ValueError("OpenAI returned an empty answer")
        return {"text": text, "localAI": True}
    except (httpx.HTTPError, KeyError, ValueError, TypeError):
        return {"text": ANSWERS["other"], "localAI": False}
