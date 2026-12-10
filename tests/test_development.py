"""Check public corpus boundaries, reproducible metrics and source links."""
from copy import deepcopy
from hashlib import sha256
import json
import math
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build_development import build, embedded_json, static_fallback
from development_analysis import (analyze_development, lexical_analysis,
                                  semantic_analysis, tokenize, validate_public_input)


def message(number, text, codes=None, eligible=True):
    return {"id": "B" + str(number).zfill(3), "ordinal": number,
            "actor": "human" if number % 2 else "assistant", "title": "A public move",
            "display_text": text, "representation": "edited_excerpt", "flags": [],
            "codes": codes or [], "topics": ["T1"], "eligible": eligible,
            "coding_note": "A provisional reading of expressed reasoning."}


class DevelopmentTests(unittest.TestCase):
    def setUp(self):
        self.corpus = {
            "schema_version": "1.0", "editing_note": "Public text is lightly edited.",
            "codebook": [{"id": identity, "label": identity.title(), "definition": "A supplied code."}
                         for identity in ("question", "qualification", "unused", "also_unused")],
            "topics": [{"id": "T1", "label": "Understanding"}],
            "messages": [message(1, "Apple apple banana.", ["question"]),
                         message(2, "Context omitted from quantitative analysis.", ["qualification"], False),
                         message(3, "Apple cherry.", ["question", "qualification"]),
                         message(4, "Orange fruit.", ["qualification"])],
            "relations": [{"id": "R1", "source": "B001", "target": "B003", "type": "develops",
                           "rationale": "An assigned relation, not a causal finding."}],
            "uptake": [{"id": "U1", "source": "B003", "response": "B004", "status": "qualified",
                        "rationale": "The reply adds a condition."}],
            "patterns": [{"id": "P1", "family": "repair", "label": "A selected sequence",
                          "message_ids": ["B001", "B003", "B004"], "basis": "Proposed interpretation."}],
            "episodes": [{"id": "E1", "label": "Selected episode",
                          "message_ids": ["B001", "B002", "B003", "B004"]}],
            "source_aliases": [{"message_id": "B003", "existing_message_id": "M3", "episode_id": "E02"}],
        }
        self.article = [{"id": "P001", "kind": "heading", "text": "A title"},
                        {"id": "P002", "kind": "paragraph", "text": "Alpha gamma beta."},
                        {"id": "P003", "kind": "paragraph", "text": "Reference.", "is_reference": True}]
        self.drafts = {"versions": [
            {"id": "V1", "source_message": "B064", "request_message": "B063", "request_text": "Write an article.",
             "blocks": [{"id": "V1-P001", "kind": "paragraph", "text": "Alpha beta."}]},
            {"id": "V2", "source_message": "B066", "request_message": "B065", "request_text": "Restore the history.",
             "blocks": [{"id": "V2-P001", "kind": "paragraph", "text": "Alpha gamma beta."}]},
        ], "repair_cases": [{"id": "repair", "source_ids": ["B003", "B065"],
                              "final_article_block_ids": ["P002"],
                              "steps": [{"version_id": "V1", "block_ids": ["V1-P001"],
                                         "source_ids": ["B064"], "quote": "Alpha beta."}]}],
            "article_links": [{"article_block_id": "P002", "source_ids": ["B003"], "relation": "develops"}]}

    def analyze(self, embeddings=None):
        return analyze_development(self.corpus, self.drafts, self.article, embeddings)

    def embeddings(self):
        eligible = [item for item in self.corpus["messages"] if item["eligible"]]
        return {"model": "test/known-vectors", "revision": "immutable-test-revision", "dimension": 2,
                "normalization": "l2", "ids": [item["id"] for item in eligible],
                "vectors": [[1.0, 0.0], [0.0, 1.0], [-1.0, 0.0]],
                "input_sha256s": {item["id"]: sha256(item["display_text"].encode()).hexdigest() for item in eligible}}

    def test_counts_keep_coverage_and_speaker_denominators_separate(self):
        result = self.analyze()["metrics"]
        self.assertEqual(result["counts"], {"all_messages": 4, "eligible_messages": 3, "excluded_messages": 1,
                                          "by_actor": {"human": {"all": 2, "eligible": 2, "excluded": 0},
                                                       "assistant": {"all": 2, "eligible": 1, "excluded": 1}}})
        counts = {row["code_id"]: row for row in result["function_counts"]}
        self.assertEqual(counts["qualification"]["count"], 2)
        self.assertEqual(counts["qualification"]["denominator"], 3)
        self.assertAlmostEqual(counts["qualification"]["proportion"], 2 / 3)
        self.assertEqual(counts["question"]["by_actor"]["human"]["proportion"], 1)
        self.assertEqual(counts["qualification"]["by_actor"]["assistant"]["denominator"], 1)
        self.assertEqual(result["function_matrix"]["ids"], ["B001", "B003", "B004"])
        self.assertEqual(result["function_matrix"]["values"], [[1, 0, 0, 0], [1, 1, 0, 0], [0, 1, 0, 0]])

    def test_cooccurrence_uses_intersection_and_union(self):
        pairs = {tuple(row["code_ids"]): row for row in self.analyze()["metrics"]["cooccurrence"]}
        pair = pairs[("question", "qualification")]
        self.assertEqual(pair["message_ids"], ["B003"])
        self.assertEqual(pair["marginal_counts"], [2, 2])
        self.assertEqual(pair["union_count"], 3)
        self.assertAlmostEqual(pair["jaccard"], 1 / 3)
        self.assertIsNone(pairs[("unused", "also_unused")]["jaccard"])

    def test_tfidf_matches_hand_calculation_and_is_symmetric(self):
        result = lexical_analysis([message(1, "apple apple banana"), message(2, "apple cherry")])
        rare = math.log(3 / 2) + 1
        expected = 2 / math.sqrt((4 + rare * rare) * (1 + rare * rare))
        self.assertAlmostEqual(result["matrix"][0][1], expected, places=11)
        self.assertEqual(result["matrix"][0][1], result["matrix"][1][0])
        self.assertEqual(result["matrix"][0][0], 1)
        self.assertEqual(result["vocabulary_size"], 3)
        disjoint = lexical_analysis([message(1, "apple"), message(2, "orange")])
        self.assertEqual(disjoint["matrix"], [[1, 0], [0, 1]])

    def test_token_policy_and_zero_vectors_are_explicit(self):
        self.assertEqual(tokenize("The AI’s argument, and x; 42 beta."), ["ai's", "argument", "beta"])
        result = lexical_analysis([message(1, "the and it"), message(2, "apple")])
        self.assertEqual(result["zero_vector_ids"], ["B001"])
        self.assertEqual(result["matrix"], [[None, None], [None, 1]])

    def test_verified_semantic_vectors_keep_negative_cosines(self):
        result = self.analyze(self.embeddings())["metrics"]["semantic"]
        self.assertEqual(result["matrix"], [[1, 0, -1], [0, 1, 0], [-1, 0, 1]])
        self.assertEqual(result["revision"], "immutable-test-revision")
        self.assertNotIn("vectors", result)
        self.assertFalse(self.analyze()["metrics"]["semantic"]["available"])

    def test_semantic_cache_rejects_stale_text_wrong_order_and_bad_vectors(self):
        cases = []
        stale = self.embeddings(); stale["input_sha256s"]["B001"] = "0" * 64; cases.append((stale, "Stale"))
        reordered = self.embeddings(); reordered["ids"].reverse(); cases.append((reordered, "order"))
        wrong = self.embeddings(); wrong["vectors"][0] = [1.0]; cases.append((wrong, "vector"))
        zero = self.embeddings(); zero["vectors"][0] = [0.0, 0.0]; cases.append((zero, "Zero"))
        unnormalized = self.embeddings(); unnormalized["vectors"][0] = [2.0, 0.0]; cases.append((unnormalized, "normalization"))
        nan = self.embeddings(); nan["vectors"][0][0] = float("nan"); cases.append((nan, "Nonfinite"))
        for value, expected in cases:
            with self.subTest(expected=expected), self.assertRaisesRegex(ValueError, expected):
                self.analyze(value)

    def test_graph_gap_distinguishes_intervening_text_from_missing_ordinals(self):
        relation = self.analyze()["relations"][0]
        self.assertEqual(relation["ordinal_distance"], 2)
        self.assertEqual(relation["intervening_ids"], ["B002"])
        self.assertEqual(relation["omitted_ordinals"], [])
        self.assertEqual(relation["excluded_intervening_ids"], ["B002"])
        self.assertTrue(relation["gapped"])

    def test_sequence_windows_do_not_invent_adjacency_or_split_code_sets(self):
        result = self.analyze()["metrics"]["sequence_patterns"]
        self.assertEqual(sum(row["count"] for row in result if row["length"] == 2), 2)
        self.assertEqual(sum(row["count"] for row in result if row["length"] == 3), 1)
        triple = next(row for row in result if row["length"] == 3)
        self.assertEqual(triple["code_sets"], [["question"], ["question", "qualification"], ["qualification"]])
        self.assertEqual(triple["occurrences"][0]["message_ids"], ["B001", "B003", "B004"])
        self.assertTrue(triple["occurrences"][0]["gapped"])
        self.assertEqual(triple["occurrences"][0]["excluded_between"], ["B002"])
        self.corpus["episodes"].append({"id": "overlap", "message_ids": ["B003", "B004"]})
        with self.assertRaisesRegex(ValueError, "overlap"):
            self.analyze()

    def test_draft_diff_and_final_text_alignment_have_resolvable_anchors(self):
        result = self.analyze()["metrics"]
        diff = result["draft_diffs"][0]
        self.assertEqual(diff["token_counts"], {"before": 3, "after": 4})
        self.assertEqual(diff["inserted_tokens"], 1)
        self.assertEqual(diff["unchanged_tokens"], 3)
        self.assertAlmostEqual(diff["ratio"], 6 / 7, places=11)
        self.assertEqual(len(result["final_alignments"]), 1)
        row = result["final_alignments"][0]
        self.assertEqual(row["paragraph_id"], "P002")
        exact = next(item for item in row["candidates"] if item["draft_id"] == "V2")
        self.assertEqual(exact["kind"], "normalized_text_match")
        self.assertEqual(exact["block_id"], "V2-P001")
        self.assertEqual(exact["score"], 1)

    def test_typography_matching_is_explicit_and_edited_quotes_use_public_wording(self):
        self.article[1]["text"] = "ALPHA–gamma   beta."
        self.drafts["versions"][1]["blocks"][0]["text"] = "Alpha-gamma beta."
        result = self.analyze()["metrics"]["final_alignments"][0]
        self.assertEqual(next(item for item in result["candidates"] if item["draft_id"] == "V2")["kind"], "normalized_text_match")
        self.assertIn("dashes", result["normalization"])
        self.drafts["repair_cases"][0]["evidence"] = [{"source_id": "B003", "quote": "Apple cherry.",
                                                     "quote_representation": "lightly_edited"}]
        self.analyze()
        self.drafts["repair_cases"][0]["evidence"][0]["quote"] = "Original unedited wording."
        with self.assertRaisesRegex(ValueError, "public message exactly"):
            self.analyze()

    def test_missing_sources_bad_aliases_and_broken_repair_anchors_fail(self):
        original_corpus, original_drafts = deepcopy(self.corpus), deepcopy(self.drafts)
        for field in ("relation", "uptake", "pattern", "alias", "article", "repair", "quote", "evidence"):
            self.corpus, self.drafts = deepcopy(original_corpus), deepcopy(original_drafts)
            if field == "relation": self.corpus["relations"][0]["target"] = "B999"
            if field == "uptake": self.corpus["uptake"][0]["response"] = "B999"
            if field == "pattern": self.corpus["patterns"][0]["message_ids"].append("B999")
            if field == "alias": self.corpus["source_aliases"][0]["existing_message_id"] = "M9"
            if field == "article": self.drafts["article_links"][0]["article_block_id"] = "P999"
            if field == "repair": self.drafts["repair_cases"][0]["steps"][0]["block_ids"] = ["V1-P999"]
            if field == "quote": self.drafts["repair_cases"][0]["steps"][0]["quote"] = "absent quote"
            if field == "evidence": self.drafts["repair_cases"][0]["evidence"] = [{"source_id": "B999"}]
            with self.subTest(field=field), self.assertRaises(ValueError):
                self.analyze()

    def test_privacy_rejects_raw_fields_emails_and_local_paths_recursively(self):
        examples = [{"nested": [{"raw_text": "Private material"}]},
                    {"text": "Contact person@example.org"}, {"text": "/workspace/private/export.md"},
                    {"text": "file:///private/archive"}, {"text": r"C:\Users\Reader\private.md"}]
        for value in examples:
            with self.subTest(value=value), self.assertRaises(ValueError):
                validate_public_input(value)
        validate_public_input({"text": "https://example.org/public-paper", "source_message": "B064"})
        # Legacy article content is deliberately not subjected to new-corpus privacy filtering.
        self.article[1]["text"] = "Legacy contact person@example.org"
        self.analyze()

    def test_embedding_json_cannot_close_script_and_static_text_is_escaped(self):
        encoded = embedded_json({"text": "</script><script>alert('x')</script> & \u2028"})
        self.assertNotIn("<", encoded)
        self.assertNotIn("&", encoded)
        self.assertEqual(json.loads(encoded)["text"], "</script><script>alert('x')</script> & \u2028")
        data = self.analyze()
        data["messages"][0]["display_text"] = "<script>unsafe markup</script>"
        fallback = static_fallback(data)
        self.assertNotIn("<script>", fallback)
        self.assertIn("&lt;script&gt;", fallback)

    def test_builder_requires_all_63_records_and_writes_identical_public_data(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "data").mkdir(); (root / "site/data").mkdir(parents=True)
            corpus = deepcopy(self.corpus)
            corpus["messages"] = [message(index, "Public argument.") for index in range(1, 64)]
            corpus.update({"relations": [], "uptake": [], "patterns": [], "episodes": [], "source_aliases": []})
            (root / "data/development-messages.json").write_text(json.dumps(corpus))
            (root / "data/development-drafts.json").write_text(json.dumps({"versions": [], "repair_cases": [], "article_links": []}))
            (root / "site/data/research-record.json").write_text(json.dumps({"original_analysis": {"article": {"blocks": self.article}}}))
            (root / "site/development-template.html").write_text("<!doctype html><!--DEVELOPMENT_DATA--><noscript><!--DEVELOPMENT_STATIC--></noscript>")
            result = build(root)
            self.assertEqual(result["metrics"]["counts"]["all_messages"], 63)
            on_disk = json.loads((root / "site/data/development-analysis.json").read_text())
            self.assertEqual(on_disk, result)
            page = (root / "site/development.html").read_text()
            self.assertEqual(page.count('id="development-data"'), 1)
            self.assertNotIn("<!--DEVELOPMENT_", page)
            self.assertNotIn(directory, page)
            corpus["messages"].pop()
            (root / "data/development-messages.json").write_text(json.dumps(corpus))
            with self.assertRaisesRegex(ValueError, "every expected message"):
                build(root)


if __name__ == "__main__":
    unittest.main()
