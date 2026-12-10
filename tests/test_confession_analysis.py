"""Counting boundaries, text provenance and numerical reproducibility."""
from copy import deepcopy
from hashlib import sha256
import json
import math
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from analyze_confession import build_analysis


def message(position, functions=None, themes=None, thread="F1", eligible=True,
            text="Mercy conscience freedom", speaker=None):
    return {"id": f"{thread}-{position:03d}", "thread": thread, "position": position,
            "speaker": speaker or ("human" if position % 2 else "assistant"),
            "phase": "inquiry" if eligible else "editorial", "eligible": eligible,
            "title": "A public message", "text": text, "analysis_text": text if eligible else "",
            "representation": "selected_excerpt" if eligible else "editorial_summary",
            "functions": functions or [], "themes": themes or [], "rationale": "A provisional code.",
            "review_status": "provisional", "context_note": ""}


def cache(messages, vectors):
    rows = [row for row in messages if row["eligible"]]
    return {"ids": [row["id"] for row in rows], "vectors": vectors,
            "model": "fixed-test-vectors", "revision": "test-revision-1",
            "input_sha256s": {row["id"]: sha256(row["analysis_text"].encode()).hexdigest() for row in rows}}


class ConfessionAnalysisTests(unittest.TestCase):
    def setUp(self):
        self.codebook = {"functions": [{"id": code, "label": code} for code in ("question", "objection", "qualification", "unused")],
                         "themes": [{"id": code, "label": code} for code in ("confession", "design", "unused")]}
        self.messages = [message(1, ["question", "objection"], ["confession"]),
                         message(2, ["question", "qualification"], ["confession", "design"]),
                         message(3, ["objection"], ["design"]), message(4, ["qualification"], [])]
        self.articles = {"articles": [{"id": "A1", "title": "Article", "language": "English", "source_note": "Selected excerpts.",
                                      "sections": [{"id": "A1-S01", "position": 1, "title": "A section", "excerpt": "An excerpt.",
                                                    "representation": "selected_excerpt", "source_ids": ["F1-001"],
                                                    "alignment_rationale": "A provisional alignment.", "status": "provisional", "themes": ["confession"]}]}]}
        self.relations = [{"id": "R1-01", "source": "F1-001", "target": "F1-003", "type": "develops",
                           "rationale": "A provisional relation.", "evidence_ids": ["F1-001", "F1-003"], "status": "provisional"}]
        self.design = {"design_links": [], "featured": [], "cross_thread_links": []}

    def analyze(self, embeddings=None):
        return build_analysis(self.messages, self.articles, self.codebook, self.relations, self.design, embeddings)

    def test_multilabel_role_counts_and_theme_denominators(self):
        result = self.analyze()["stats"]
        self.assertEqual((result["total_messages"], result["total_pairs"], result["eligible_messages"]), (4, 2, 4))
        self.assertEqual((result["human_eligible"], result["assistant_eligible"]), (2, 2))
        question = result["functions"][0]
        self.assertEqual((question["human_count"], question["human_total"], question["human_rate"]), (1, 2, .5))
        self.assertEqual(question["message_ids"], ["F1-001", "F1-002"])
        grid = result["theme_function"]
        self.assertEqual(grid["denominators"], [2, 2, 0])
        self.assertEqual(grid["counts"][0], [2, 1, 1, 0])
        self.assertEqual(grid["rates"][0], [1, .5, .5, 0])
        self.assertEqual(grid["rates"][2], [None] * 4)
        self.assertEqual(result["cooccurrence"]["counts"][0][1], 1)
        self.assertAlmostEqual(result["cooccurrence"]["jaccard"][0][1], 1 / 3, places=11)
        self.assertIsNone(result["cooccurrence"]["jaccard"][3][3])

    def test_uncoded_eligible_messages_remain_in_role_denominators(self):
        self.messages[2]["functions"] = []
        self.messages[3] = message(4, eligible=False)
        row = self.analyze()["stats"]["functions"][1]
        self.assertEqual((row["human_count"], row["human_total"], row["human_rate"]), (1, 2, .5))
        self.assertEqual(row["assistant_total"], 1)

    def test_transitions_count_source_pairs_not_label_links(self):
        groups = self.analyze()["stats"]["transitions"]
        forward = groups["human_to_assistant"]
        self.assertEqual(forward["pair_count"], 2)
        self.assertEqual(forward["denominators"], [1, 2, 0, 0])
        self.assertEqual(forward["rates"][0], [1, 0, 1, 0])
        self.assertEqual(forward["rates"][1], [.5, 0, 1, 0])
        self.assertEqual(forward["evidence_pairs"][0][2], [{"source": "F1-001", "target": "F1-002"}])
        self.assertEqual(groups["assistant_to_human"]["pair_count"], 1)
        self.assertEqual(forward["rates"][3], [None] * 4)

    def test_excluded_missing_and_thread_boundaries_never_bridge(self):
        self.messages[1] = message(2, eligible=False)
        self.messages += [message(1, ["question"], thread="F2"), message(3, ["objection"], thread="F2")]
        result = self.analyze()
        groups = result["stats"]["transitions"]
        self.assertEqual(groups["human_to_assistant"]["pairs"], [{"source": "F1-003", "target": "F1-004"}])
        self.assertEqual(groups["assistant_to_human"]["pairs"], [])
        self.assertEqual(result["patterns"], [])

    def test_lexical_vectors_ignore_all_non_analysis_material(self):
        first = self.analyze()["lexical"]
        self.messages[0]["text"] += " borrowed quoted volcano microscope"
        self.messages[0]["title"] = "Different title taxonomy"
        self.messages[0]["context_note"] = "Editorial language about architecture"
        self.messages.append(message(5, eligible=False, text="volcano microscope editorial"))
        second = self.analyze()["lexical"]
        self.assertEqual(first, second)
        self.assertNotIn("F1-005", second["ids"])
        self.messages[0]["analysis_text"] = "volcano microscope"
        self.assertEqual(self.analyze()["lexical"]["matrix"][0][1], 0)

    def test_unavailable_semantics_and_zero_lexical_vectors_stay_explicit(self):
        self.messages[0]["analysis_text"] = "the and of"
        result = self.analyze()
        self.assertFalse(result["semantic"]["available"])
        self.assertFalse(result["projections"]["semantic"]["available"])
        self.assertEqual(result["projection"]["metric"], "lexical")
        self.assertIsNone(result["lexical"]["matrix"][0][0])
        self.assertNotIn("F1-001", result["projection"]["ids"])
        self.assertTrue(all(graph["metric"] == "lexical" for graph in result["neighbours"]["k2"]))

    def test_fixed_vectors_pca_and_graphs_are_reproducible(self):
        embedding = cache(self.messages, [[1, 0], [0, 1], [-1, 0], [0, -1]])
        result = self.analyze(embedding)
        self.assertEqual(result, self.analyze(embedding))
        pca = result["projections"]["semantic"]
        self.assertAlmostEqual(sum(pca["explained_variance"]), 1)
        self.assertAlmostEqual(pca["explained_variance"][0], .5)
        self.assertAlmostEqual(sum(point["x"] for point in pca["coordinates"]), 0)
        for i, first in enumerate(pca["coordinates"]):
            for j, second in enumerate(pca["coordinates"]):
                distance = (first["x"] - second["x"]) ** 2 + (first["y"] - second["y"]) ** 2
                self.assertAlmostEqual(distance, 2 - 2 * result["semantic"]["matrix"][i][j], places=9)
        self.assertEqual(result["projection"]["metric"], "semantic")
        for graphs in result["neighbours"].values():
            self.assertEqual({(row["metric"], row["mode"]) for row in graphs},
                             {(metric, mode) for metric in ("semantic", "lexical") for mode in ("union", "mutual")})
            for graph in graphs:
                self.assertEqual(sum(node["degree"] for node in graph["nodes"]), 2 * graph["edge_count"])
                self.assertTrue(all(row["source"] != row["target"] for row in graph["edges"]))
        json.dumps(result, allow_nan=False)

    def test_mutual_and_union_graphs_have_distinct_known_topology(self):
        self.messages = [message(i) for i in range(1, 6)]
        angles = [0, .05, .10, 1.5, 3]
        vectors = [[math.cos(angle), math.sin(angle)] for angle in angles]
        graphs = self.analyze(cache(self.messages, vectors))["neighbours"]["k2"]
        union = next(row for row in graphs if row["metric"] == "semantic" and row["mode"] == "union")
        mutual = next(row for row in graphs if row["metric"] == "semantic" and row["mode"] == "mutual")
        self.assertEqual((union["edge_count"], mutual["edge_count"]), (7, 3))
        self.assertEqual((union["component_count"], mutual["component_count"]), (1, 3))
        relation_edge = next(row for row in union["edges"] if row["source"] == "F1-001" and row["target"] == "F1-003")
        self.assertEqual(relation_edge["relation_ids"], ["R1-01"])

    def test_embedding_order_reindexed_and_stale_text_rejected(self):
        embedding = cache(self.messages, [[1, 0], [0, 1], [-1, 0], [0, -1]])
        first = self.analyze(embedding)["semantic"]
        embedding["ids"].reverse(); embedding["vectors"].reverse()
        self.assertEqual(first, self.analyze(embedding)["semantic"])
        self.messages[0]["analysis_text"] += " changed"
        with self.assertRaisesRegex(ValueError, "Stale"):
            self.analyze(embedding)

    def test_embedding_nonfinite_zero_and_missing_hashes_rejected(self):
        for vector in ([0, 0], [float("nan"), 1], [True, 1]):
            embedding = cache(self.messages, [vector, [0, 1], [-1, 0], [0, -1]])
            with self.subTest(vector=vector), self.assertRaises(ValueError):
                self.analyze(embedding)
        embedding = cache(self.messages, [[1, 0]] * 4)
        del embedding["input_sha256s"]["F1-001"]
        with self.assertRaisesRegex(ValueError, "hashes"):
            self.analyze(embedding)

    def test_recurrence_is_thread_local_and_gaps_have_evidence(self):
        self.messages[1] = message(2, eligible=False)
        self.messages += [message(1, thread="F2"), message(4, thread="F2")]
        rows = self.analyze()["recurrences"]
        by_id = {row["id"]: row for row in rows}
        third = by_id["F1-003"]
        self.assertEqual(third["previous"]["source"], "F1-001")
        self.assertEqual(third["previous"]["position_gap"], 2)
        self.assertEqual(third["previous"]["excluded_between"], ["F1-002"])
        self.assertIsNone(third["earlier_nonadjacent"])
        self.assertEqual(by_id["F1-004"]["earlier_nonadjacent"]["source"], "F1-001")
        self.assertEqual(by_id["F1-004"]["earlier_candidate_count"], 1)
        self.assertIsNone(by_id["F2-001"]["previous"])
        self.assertEqual(by_id["F2-004"]["earlier_nonadjacent"]["source"], "F2-001")

    def test_patterns_have_supporting_original_consecutive_windows(self):
        patterns = self.analyze()["patterns"]
        self.assertEqual(sum(row["count"] for row in patterns), 2)
        windows = [occurrence["message_ids"] for row in patterns for occurrence in row["occurrences"]]
        self.assertIn(["F1-001", "F1-002", "F1-003"], windows)
        self.assertIn(["F1-002", "F1-003", "F1-004"], windows)

    def test_reference_schema_and_privacy_fail_closed(self):
        for mutate in (lambda: self.messages[0].update(raw_text="private"),
                       lambda: self.messages[0]["functions"].append("unknown"),
                       lambda: self.messages[0]["functions"].append("question"),
                       lambda: self.messages[0].update(context_note="mail person@example.com"),
                       lambda: self.relations[0].update(target="F1-999"),
                       lambda: self.articles["articles"][0]["sections"][0].update(source_ids=["F1-999"])):
            self.setUp(); mutate()
            with self.assertRaises(ValueError):
                self.analyze()

    def test_empty_and_singleton_inputs_have_no_fabricated_edges(self):
        self.messages = []; self.articles = []; self.relations = []
        empty = self.analyze()
        self.assertEqual(empty["stats"]["total_messages"], 0)
        self.assertFalse(empty["projection"]["available"])
        self.assertEqual(empty["lexical"]["matrix"], [])
        self.messages = [message(1)]
        single = self.analyze(cache(self.messages, [[1, 0]]))
        self.assertEqual(single["projection"]["coordinates"][0]["x"], 0)
        self.assertEqual(single["projection"]["explained_variance"], [0, 0])
        self.assertTrue(all(graph["edges"] == [] for graph in single["neighbours"]["k2"]))


if __name__ == "__main__":
    unittest.main()
