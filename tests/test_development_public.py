import sys
from pathlib import Path
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from development_public import public_article


class PublicArticleTests(unittest.TestCase):
    def test_masking_preserves_published_source_and_scholarly_links(self):
        original = [{"id": "P005", "text": "My work at KU Leuven led to an MSt at Oxford.",
                     "links": [{"text": "Policy", "url": "https://www.ox.ac.uk/example"},
                               {"text": "Research", "url": "https://doi.org/10.1/example"}]}]
        result = public_article(original)
        self.assertIn("at KU Leuven", original[0]["text"])
        self.assertEqual(len(original[0]["links"]), 2)
        self.assertNotIn("Oxford", result[0]["text"])
        self.assertNotIn("KU Leuven", result[0]["text"])
        self.assertNotIn("MSt", result[0]["text"])
        self.assertEqual(result[0]["id"], "P005")
        self.assertEqual(result[0]["links"], [original[0]["links"][1]])
