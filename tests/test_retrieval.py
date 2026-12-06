import json
import math
import unittest
from pathlib import Path
from types import SimpleNamespace

import httpx

from backend.main import ChatRequest, reply

ROOT = Path(__file__).resolve().parents[1]
VECTORS = {
    "docs/demo-faq.md": [0.8, -0.6, 0],
    "docs/demo-handbook.md": [0.7, -0.7, 0],
    "docs/kaggle-guide.md": [0.4, 0.9, 0],
}
QUERIES = {
    "What are the support hours?": [1, 0, 0],
    "How do I download a Kaggle dataset?": [0, 1, 0],
    "Does the company cover gym memberships?": [0, 0, 1],
}
ANSWERS = {
    "What are the support hours?": "09:00–17:00 UTC [1], Monday through Friday [2].",
    "How do I download a Kaggle dataset?": "Use the Kaggle CLI [1].",
}


class RetrievalTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.generation_prompts = []
        client = httpx.AsyncClient(base_url="https://example.invalid", transport=httpx.MockTransport(self.provider))
        self.addAsyncCleanup(client.aclose)
        chunks = [(source, (ROOT / source).read_text(), vector, math.hypot(*vector))
                  for source, vector in VECTORS.items()]
        self.state = SimpleNamespace(gemini=client, index=("mock", 3, chunks), model="mock", min_similarity=0.55)

    def provider(self, request):
        payload = json.loads(request.content)
        if request.url.path.endswith(":embedContent"):
            question = payload["content"]["parts"][0]["text"]
            return httpx.Response(200, json={"embedding": {"values": QUERIES[question]}})
        self.assertTrue(request.url.path.endswith(":streamGenerateContent"))
        prompt = payload["contents"][-1]["parts"][0]["text"]
        self.generation_prompts.append(prompt)
        question = prompt.rsplit("QUESTION: ", 1)[1]
        event = {"candidates": [{"content": {"parts": [{"text": ANSWERS[question]}]}}]}
        return httpx.Response(200, text=f"data: {json.dumps(event)}\n\n")

    async def run_query(self, question):
        events = [json.loads(line) async for line in reply(self.state, ChatRequest(question=question))]
        self.assertTrue(events[-1]["done"])
        return events

    async def test_support_hours_keep_both_sources(self):
        events = await self.run_query("What are the support hours?")
        passages = events[-1]["passages"]
        self.assertEqual([p["source"] for p in passages], ["docs/demo-faq.md", "docs/demo-handbook.md"])
        self.assertEqual([p["id"] for p in passages], [1, 2])
        self.assertIn("Passage [2]", self.generation_prompts[0])
        self.assertNotIn("Source: docs/kaggle-guide.md", self.generation_prompts[0])
        self.assertIn("[2]", events[0]["text"])

    async def test_kaggle_returns_only_the_guide(self):
        events = await self.run_query("How do I download a Kaggle dataset?")
        self.assertEqual([p["source"] for p in events[-1]["passages"]], ["docs/kaggle-guide.md"])
        self.assertIn("[1]", events[0]["text"])

    async def test_unanswered_question_skips_generation(self):
        events = await self.run_query("Does the company cover gym memberships?")
        self.assertEqual(self.generation_prompts, [])
        self.assertEqual(events[-1]["passages"], [])
        self.assertIn("enough relevant evidence", events[0]["text"])
