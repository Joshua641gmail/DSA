from django.test import TestCase, Client
import json

class ApiTests(TestCase):
    def setUp(self):
        self.client = Client()

    def test_health(self):
        response = self.client.get("/api/health/")
        self.assertEqual(response.status_code, 200)

    def test_analyze_requires_text(self):
        response = self.client.post("/api/analyze/", data=json.dumps({"text": ""}), content_type="application/json")
        self.assertEqual(response.status_code, 400)

    def test_analyze_returns_result(self):
        response = self.client.post("/api/analyze/", data=json.dumps({"text": "good water access"}), content_type="application/json")
        self.assertEqual(response.status_code, 200)
        self.assertIn("analysis", response.json())
