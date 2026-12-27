import tempfile,unittest
from pathlib import Path
from kenneth_ai.memory import LocalMemory

class LocalMemoryTests(unittest.TestCase):
 def test_add_and_retrieve_relevant_note(self):
  with tempfile.TemporaryDirectory() as folder:
   memory=LocalMemory(Path(folder)/"memory.sqlite3")
   memory.add("Projet KENNETH AI","Le moteur de langage utilise un Transformer avec attention causale.","IA langage")
   memory.add("Cuisine","La recette utilise du riz et des tomates.","repas")
   result=memory.search("Transformer attention langage")
   self.assertEqual(len(result),1); self.assertEqual(result[0]["title"],"Projet KENNETH AI")
 def test_rejects_empty_note(self):
  with tempfile.TemporaryDirectory() as folder:
   memory=LocalMemory(Path(folder)/"memory.sqlite3")
   with self.assertRaises(ValueError): memory.add(" ","contenu")
 def test_empty_query_returns_no_results(self):
  with tempfile.TemporaryDirectory() as folder:
   memory=LocalMemory(Path(folder)/"memory.sqlite3"); memory.add("Note","contenu utile")
   self.assertEqual(memory.search("!!!"),[])

 def test_french_synonyms_find_related_memory(self):
  with tempfile.TemporaryDirectory() as folder:
   memory=LocalMemory(Path(folder)/"memory.sqlite3")
   memory.add("Projet KENNETH AI","Je développe une plateforme logicielle pour créer des conversations et retenir les informations.")
   result=memory.search("application pour construire une discussion et garder des souvenirs")
   self.assertTrue(result)
   self.assertEqual(result[0]["title"],"Projet KENNETH AI")

 def test_accent_insensitive_retrieval(self):
  with tempfile.TemporaryDirectory() as folder:
   memory=LocalMemory(Path(folder)/"memory.sqlite3")
   memory.add("Préférences","L'utilisateur préfère les réponses détaillées.")
   self.assertTrue(memory.search("preferences utilisateur"))

if __name__=="__main__": unittest.main()
