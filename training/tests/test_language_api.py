import unittest
try:
 from fastapi.testclient import TestClient
 from kenneth_ai import api
except ImportError:
 TestClient=None; api=None

@unittest.skipIf(TestClient is None,"FastAPI optional dependency is not installed")
class LanguageApiTests(unittest.TestCase):
 def setUp(self): self.client=TestClient(api.app)
 def test_health_reports_unloaded_model(self):
  old_model,old_tokenizer=api.model,api.tokenizer
  try:
   api.model=None; api.tokenizer=None
   response=self.client.get("/health")
   self.assertEqual(response.status_code,200); self.assertFalse(response.json()["model_loaded"])
  finally: api.model,api.tokenizer=old_model,old_tokenizer
 def test_generate_requires_loaded_model(self):
  old_model,old_tokenizer=api.model,api.tokenizer
  try:
   api.model=None; api.tokenizer=None
   response=self.client.post("/generate",json={"prompt":"Bonjour"})
   self.assertEqual(response.status_code,503)
  finally: api.model,api.tokenizer=old_model,old_tokenizer
if __name__=="__main__": unittest.main()
