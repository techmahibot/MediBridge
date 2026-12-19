import re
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


def food_topic(question):
    topics = {
        "fibre": r"fibre|fiber|whole grains?",
        "salt": r"salt|sodium",
        "sugar": r"sugar|sugary|sweetened",
        "vegetables": r"vegetables?|veggies|fruits?",
        "fat": r"fat|fried|frying|oil",
        "balanced": r"balanced|meals?|breakfast|dinner|lunch",
    }
    for topic, keywords in topics.items():
        if re.search(rf"\b({keywords})\b", question, re.I):
            return topic
    return "other"


def answer(question):
    if re.search(r"\b(diabet\w*|kidney|pregnan\w*|allerg\w*|diagnos\w*|medicine|medication|dose|supplement\w*|disease|prescri\w*|anaemia|anemia|lab|blood|report|treatment|cure|hypertension)\b|[0-9]", question, re.I):
        return {"text": ANSWERS["clinical"], "localAI": False, "clinical": True}
    topic = food_topic(question)
    fallback = {"text": ANSWERS[topic], "localAI": False}
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key or topic == "other":
        return fallback
    model = os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite")
    prompt = (
        "You are MediBridge's food and wellness assistant. Answer in 2 or 3 short sentences "
        "with practical, general food ideas. Do not diagnose or give individualized medical advice, "
        "recommend supplements, or advise stopping prescribed food or medicine. If the question asks "
        "about medical conditions, lab results, allergies, pregnancy, treatment, medicines, or supplements, "
        "tell the user to consult a clinician or dietitian. You do not have access to the user's reports."
    )
    try:
        response = httpx.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            timeout=20,
            headers={"x-goog-api-key": api_key},
            json={"systemInstruction": {"parts": [{"text": prompt}]},
                  "contents": [{"role": "user", "parts": [{"text": "Give a concrete meal example for this idea: " + ANSWERS[topic]}]}],
                  "generationConfig": {"temperature": 0.4, "maxOutputTokens": 512}},
        )
        response.raise_for_status()
        candidate = response.json()["candidates"][0]
        if candidate.get("finishReason") != "STOP":
            return fallback
        text = "".join(part.get("text", "") for part in candidate["content"]["parts"]
                       if not part.get("thought")).strip()
        if not text:
            raise ValueError("Gemini returned an empty answer")
        return {"text": text, "localAI": True, "provider": "gemini"}
    except (httpx.HTTPError, KeyError, IndexError, AttributeError, ValueError, TypeError):
        return fallback
