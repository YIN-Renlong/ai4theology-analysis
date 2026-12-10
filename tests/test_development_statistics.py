"""Numerical and evidential checks for descriptive development statistics."""
from copy import deepcopy
from hashlib import sha256
import math
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from development_statistics import analyze_statistics, symmetric_eigendecomposition


def message(number, codes=None, eligible=True):
    return {"id": "B" + str(number).zfill(3), "ordinal": number,
            "actor": "human" if number % 2 else "assistant", "eligible": eligible,
            "codes": codes or [], "display_text": "Public message " + str(number)}


def kernel(messages, vectors):
    vectors = [[value / math.sqrt(sum(entry * entry for entry in vector)) for value in vector] for vector in vectors]
    return {"available": True, "ids": [item["id"] for item in messages], "model": "known-test-vectors",
            "matrix": [[sum(a * b for a, b in zip(first, second)) for second in vectors] for first in vectors]}


class DevelopmentStatisticsTests(unittest.TestCase):
    def setUp(self):
        self.codes = [{"id": identity, "label": identity} for identity in ("question", "objection", "qualification", "unused")]
        self.messages = [message(1, ["question", "objection"]), message(2, ["question", "qualification"]),
                         message(3, ["objection"]), message(4, ["qualification"])]
        self.semantic = kernel(self.messages, [[1, 0], [0, 1], [-1, 0], [0, -1]])

    def analyze(self):
        return analyze_statistics(self.messages, self.codes, [], self.semantic)

    def test_jacobi_matches_known_eigenvalues_and_eigen_equations(self):
        matrix = [[2.0, 1.0, 0.0], [1.0, 2.0, 0.0], [0.0, 0.0, 4.0]]
        values, vectors = symmetric_eigendecomposition(matrix)
        for actual, expected in zip(values, [4, 3, 1]):
            self.assertAlmostEqual(actual, expected, places=11)
        for value, vector in zip(values, vectors):
            self.assertAlmostEqual(sum(entry * entry for entry in vector), 1, places=11)
            for row, coordinate in zip(matrix, vector):
                self.assertAlmostEqual(sum(a * b for a, b in zip(row, vector)), value * coordinate, places=11)

    def test_pca_of_unit_square_preserves_geometry_and_total_variance(self):
        pca = self.analyze()["pca"]
        self.assertAlmostEqual(pca["axes"][0]["eigenvalue"], 2)
        self.assertAlmostEqual(pca["axes"][1]["eigenvalue"], 2)
        self.assertAlmostEqual(pca["axes"][0]["explained_variance_ratio"], 0.5)
        self.assertAlmostEqual(pca["explained_variance_ratio_2d"], 1)
        self.assertAlmostEqual(pca["total_variance"], 4 / 3, places=11)
        coordinates = pca["coordinates"]
        self.assertAlmostEqual(sum(point["x"] for point in coordinates), 0, places=11)
        self.assertAlmostEqual(sum(point["y"] for point in coordinates), 0, places=11)
        for i in range(4):
            for j in range(4):
                distance = sum((coordinates[i][axis] - coordinates[j][axis]) ** 2 for axis in ("x", "y"))
                self.assertAlmostEqual(distance, 2 - 2 * self.semantic["matrix"][i][j], places=10)
        self.assertEqual(pca["neighbour_preservation"]["mean_overlap"], 1)

    def test_pca_centers_subset_and_reports_known_three_dimensional_loss(self):
        self.messages = [message(i) for i in range(1, 7)]
        self.semantic = kernel(self.messages, [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]])
        result = self.analyze()
        self.assertAlmostEqual(result["pca"]["explained_variance_ratio_2d"], 2 / 3, places=11)
        self.assertAlmostEqual(result["pca"]["total_variance"], 6 / 5, places=11)
        self.messages[-1]["eligible"] = False
        masked = self.analyze()
        self.assertEqual(masked["pca"]["ids"], ["B001", "B002", "B003", "B004", "B005"])
        self.assertAlmostEqual(sum(point["x"] for point in masked["pca"]["coordinates"]), 0, places=10)
        self.assertAlmostEqual(sum(point["y"] for point in masked["pca"]["coordinates"]), 0, places=10)
        self.assertAlmostEqual(masked["pca"]["centered_gram_trace"], 4.8, places=11)
        self.assertAlmostEqual(masked["pca"]["explained_variance_ratio_2d"], 5 / 6, places=11)

    def test_union_and_mutual_knn_use_cosine_ranks_and_retain_evidence(self):
        angles = [0, 0.05, 0.10, 1.5, 3.0]
        self.messages = [message(i) for i in range(1, 6)]
        self.semantic = kernel(self.messages, [[math.cos(angle), math.sin(angle)] for angle in angles])
        relations = [{"id": "R1", "source": "B001", "target": "B002", "type": "develops"}]
        result = analyze_statistics(self.messages, self.codes, relations, self.semantic)["knn"]
        union = next(graph for graph in result["graphs"] if graph["k"] == 2 and graph["mode"] == "union")
        mutual = next(graph for graph in result["graphs"] if graph["k"] == 2 and graph["mode"] == "mutual")
        self.assertEqual(union["edge_count"], 7)
        self.assertEqual(mutual["edge_count"], 3)
        self.assertEqual(union["component_count"], 1)
        self.assertEqual(mutual["component_count"], 3)
        self.assertEqual(mutual["isolated_count"], 2)
        pair = next(edge for edge in union["edges"] if edge["source"] == "B001" and edge["target"] == "B002")
        self.assertEqual(pair["relation_ids"], ["R1"])
        self.assertAlmostEqual(pair["weight"], math.cos(0.05), places=11)
        for graph in result["graphs"]:
            self.assertEqual(sum(node["degree"] for node in graph["nodes"]), 2 * graph["edge_count"])
            self.assertTrue(all(edge["source"] != edge["target"] for edge in graph["edges"]))

    def test_multilabel_transitions_use_row_denominators_and_actual_source_pairs(self):
        groups = self.analyze()["transitions"]["groups"]
        self.assertEqual(groups["all"]["pair_count"], 3)
        self.assertEqual(groups["human_to_assistant"]["pair_count"], 2)
        self.assertEqual(groups["assistant_to_human"]["pair_count"], 1)
        self.assertEqual(groups["all"]["source_denominators"], [2, 2, 1, 0])
        self.assertEqual(groups["human_to_assistant"]["rates"][0], [1, 0, 1, 0])
        self.assertEqual(sum(groups["human_to_assistant"]["rates"][0]), 2)
        self.assertEqual(groups["human_to_assistant"]["evidence_pairs"][0][2],
                         [{"id": "B001--B002", "source": "B001", "target": "B002"}])
        self.assertEqual(groups["all"]["rates"][3], [None] * 4)

    def test_exclusions_and_missing_ordinals_never_bridge_transitions(self):
        self.messages[1]["eligible"] = False
        result = self.analyze()["transitions"]["groups"]["all"]
        self.assertEqual(result["pair_count"], 1)
        self.assertEqual(result["pairs"][0]["source"], "B003")
        self.messages = [self.messages[0], self.messages[2]]
        self.assertEqual(self.analyze()["transitions"]["groups"]["all"]["pair_count"], 0)

    def test_recurrence_keeps_eligibility_gaps_and_earlier_candidate_set(self):
        self.messages[1]["eligible"] = False
        rows = self.analyze()["recurrence"]["records"]
        self.assertIsNone(rows[0]["previous"])
        self.assertIsNone(rows[1]["earlier_nonadjacent"])
        self.assertEqual(rows[1]["previous"]["id"], "B001")
        self.assertEqual(rows[1]["previous"]["ordinal_gap"], 2)
        self.assertEqual(rows[1]["previous"]["excluded_between"], ["B002"])
        self.assertEqual(rows[2]["earlier_nonadjacent"]["id"], "B001")
        self.assertEqual(rows[2]["earlier_nonadjacent"]["ordinal_gap"], 3)
        self.assertEqual(rows[2]["earlier_candidate_count"], 1)
        self.assertEqual(rows[2]["earlier_nonadjacent"]["candidate_count"], 1)
        self.assertEqual(rows[2]["earlier_nonadjacent"]["source_ids"], ["B001", "B004"])

    def test_speaker_rates_include_uncoded_eligible_messages(self):
        self.messages[2]["codes"] = []
        self.messages[3]["eligible"] = False
        profiles = {row["actor"]: row for row in self.analyze()["speaker_profiles"]}
        self.assertEqual(profiles["human"]["denominator"], 2)
        self.assertEqual(profiles["human"]["functions"][0]["rate"], 0.5)
        self.assertEqual(profiles["assistant"]["denominator"], 1)
        self.assertEqual(profiles["assistant"]["functions"][2]["rate"], 1)

    def test_no_semantic_data_has_no_fabricated_coordinates_or_graph(self):
        result = analyze_statistics(self.messages, self.codes, [], {"available": False})
        self.assertFalse(result["pca"]["available"])
        self.assertEqual(result["knn"]["graphs"], [])
        self.assertFalse(result["recurrence"]["available"])
        self.assertEqual(result["transitions"]["groups"]["all"]["pair_count"], 3)

    def test_embedding_fallback_checks_public_text_hashes(self):
        embeddings = {"ids": [row["id"] for row in self.messages], "dimension": 2,
                      "vectors": [[1, 0], [0, 1], [-1, 0], [0, -1]],
                      "input_sha256s": {row["id"]: sha256(row["display_text"].encode()).hexdigest() for row in self.messages}}
        result = analyze_statistics(self.messages, self.codes, [], None, embeddings)
        self.assertAlmostEqual(result["pca"]["explained_variance_ratio_2d"], 1)
        self.messages[0]["display_text"] += " changed"
        with self.assertRaisesRegex(ValueError, "Stale"):
            analyze_statistics(self.messages, self.codes, [], None, embeddings)

    def test_semantic_matrix_hashes_prevent_reusing_scores_after_text_edits(self):
        self.semantic["input_sha256s"] = {row["id"]: sha256(row["display_text"].encode()).hexdigest() for row in self.messages}
        self.analyze()
        self.messages[0]["display_text"] += " newly masked"
        with self.assertRaisesRegex(ValueError, "Stale semantic matrix"):
            self.analyze()
        # Excluding a changed message is valid: only the remaining text is analysed.
        self.messages[0]["eligible"] = False
        self.assertEqual(self.analyze()["eligible_message_count"], 3)

    def test_invalid_kernels_and_unknown_codes_are_rejected(self):
        for bad in (float("nan"), 2.0):
            semantic = deepcopy(self.semantic); semantic["matrix"][0][0] = bad
            with self.subTest(value=bad), self.assertRaises(ValueError):
                analyze_statistics(self.messages, self.codes, [], semantic)
        asym = deepcopy(self.semantic); asym["matrix"][0][1] = 0.7
        with self.assertRaisesRegex(ValueError, "symmetric"):
            analyze_statistics(self.messages, self.codes, [], asym)
        bad_ids = deepcopy(self.semantic); bad_ids["ids"][0] = "missing"
        with self.assertRaisesRegex(ValueError, "missing"):
            analyze_statistics(self.messages, self.codes, [], bad_ids)
        self.messages[0]["codes"].append("unknown")
        with self.assertRaisesRegex(ValueError, "Unknown"):
            self.analyze()

    def test_single_message_and_empty_masks_have_explicit_undefined_neighbour_rates(self):
        self.messages = self.messages[:1]
        result = self.analyze()
        self.assertEqual(result["pca"]["coordinates"][0]["x"], 0)
        self.assertTrue(result["pca"]["degenerate"])
        self.assertIsNone(result["pca"]["neighbour_preservation"]["mean_overlap"])
        self.assertEqual(result["knn"]["graphs"][0]["isolated_count"], 1)
        self.messages[0]["eligible"] = False
        masked = self.analyze()
        self.assertFalse(masked["pca"]["available"])
        self.assertEqual(masked["knn"]["graphs"][0]["nodes"], [])


if __name__ == "__main__":
    unittest.main()
