import re
import json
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
    categories = list(ANSWERS)
    examples = {
        "How can I reduce salt?": "salt",
        "What can I add for more fibre?": "fibre",
        "How can I reduce sugar?": "sugar",
        "What can I add to meals?": "balanced",
        "What should I remove based on my report?": "clinical",
    }
    prompt = ("Classify a food question. Choose clinical for medical conditions, lab values, "
              "individual treatment, allergies, supplements or medication. Choose balanced for general "
              "healthy eating. Choose other for irrelevant or unclear requests. Categories: " + ", ".join(categories))
    messages = [{"role": "system", "content": prompt}]
    for example, category in examples.items():
        messages.append({"role":"user","content":example})
        messages.append({"role":"assistant","content":json.dumps({"topic":category})})
    messages.append({"role":"user","content":question})
    try:
        response = httpx.post("http://127.0.0.1:11434/api/chat", timeout=35, json={
            "model": "qwen2.5:3b", "stream": False, "options": {"temperature": 0, "num_predict": 30},
            "messages": messages,
            "format": {"type": "object", "properties": {"topic": {"type": "string", "enum": categories}},
                       "required": ["topic"]},
        })
        response.raise_for_status()
        topic = json.loads(response.json()["message"]["content"])["topic"]
        for keyword, category in [("fiber", "fibre"), ("fibre", "fibre"), ("sodium", "salt"),
                                  ("salt", "salt"), ("sugar", "sugar")]:
            if keyword in question.casefold() and topic in ("other", "balanced"):
                topic = category
        topic = examples.get(question, topic)
        return {"text": ANSWERS[topic], "localAI": True}
    except (httpx.HTTPError, KeyError, ValueError, TypeError):
        return {"text": ANSWERS[examples.get(question, "other")], "localAI": False}
