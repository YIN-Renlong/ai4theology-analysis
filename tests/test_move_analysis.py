"""Protect evidence units, source ordering and denominators in move summaries."""
from copy import deepcopy
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from move_analysis import analyze_moves


STATUS = "proposed_by_assistant"


def excerpt(identity, order, start, text, message_length):
    return {"id": identity, "message_id": "M" + str(order), "order": order,
            "actor": "human" if order in (1, 3) else "assistant", "text": text,
            "display_text": text, "start": start, "end": start + len(text),
            "source_message_start": order * 100,
            "source_message_end": order * 100 + message_length}


class MoveAnalysisTests(unittest.TestCase):
    def setUp(self):
        self.analysis = {"article": {"blocks": [
            {"id": "H1", "kind": "heading", "text": "Opening", "section": "Opening"},
            {"id": "P1", "kind": "paragraph", "text": "Why accept this claim?", "section": "Opening"},
            {"id": "P2", "kind": "quotation", "text": "The question is still open.", "section": "Opening"},
            {"id": "P3", "kind": "paragraph", "text": "This is an introductory sentence.", "section": "Return"},
            {"id": "R1", "kind": "paragraph", "text": "Reference text.", "section": "References", "is_reference": True}
        ]}}
        self.codebook = {"version": 1, "status": STATUS, "method": "Source-linked descriptive coding.",
                         "codes": [{"id": identity, "label": identity.title(),
                                    "definition": "Definition of " + identity,
                                    "inclusion": "An explicit " + identity,
                                    "exclusion": "A mention alone is insufficient."}
                                   for identity in ("question", "qualification", "application")]}
        self.article = {"version": 1, "status": STATUS, "scope_note": "Every body passage is considered.",
                        "records": [
                            {"id": "A1", "block_id": "P1", "code_ids": ["qualification", "question"],
                             "quote": "Why accept", "rationale": "A question about grounds.", "review_status": STATUS},
                            {"id": "A2", "block_id": "P2", "code_ids": ["question"],
                             "quote": "question is still open", "rationale": "The question remains.", "review_status": STATUS},
                            {"id": "A3", "block_id": "P3", "code_ids": [],
                             "quote": "introductory sentence", "rationale": "No move code assigned.", "review_status": STATUS}
                        ]}
        a, b, c, d, e, f = "Question.", "Acknowledge.", "What if?", "Qualify.", "Objection.", "Answer."
        length = len(b + c + d)
        self.inquiry = {"excerpts": [
            excerpt("M1-E1", 1, 0, a, len(a)),
            excerpt("M2-E1", 2, 0, b, length),
            excerpt("M2-E2", 2, len(b), c, length),
            excerpt("M2-E3", 2, len(b + c), d, length),
            excerpt("M3-E1", 3, 0, e, len(e)),
            excerpt("M4-E1", 4, 0, f, len(f))
        ]}
        self.dialogue = {"version": 1, "status": STATUS, "scope_note": "Selected excerpts, not the full dialogue.",
                         "episodes": [{"id": identity, "title": identity, "coverage": "selected_excerpts", "complete": False}
                                      for identity in ("E1", "E2")], "moves": []}
        assignments = [("question",), ("qualification", "question"), ("application",),
                       ("qualification",), ("question",), ("application",)]
        for index, (source, codes) in enumerate(zip(self.inquiry["excerpts"], assignments)):
            self.dialogue["moves"].append({
                "id": "D" + str(index + 1), "episode_id": "E2" if index == 5 else "E1",
                "excerpt_id": source["id"], "code_ids": list(codes),
                "basis": "hypothetical_content" if index == 2 else "recorded_move",
                "rationale": "A supplied interpretation.", "review_status": STATUS})

    def run_analysis(self):
        return analyze_moves(self.analysis, self.codebook, self.article, self.dialogue, self.inquiry)

    def test_article_multilabel_counts_and_complete_coverage(self):
        result = self.run_analysis()["article"]
        self.assertEqual(result["coverage"], {"body_passages": 3, "reviewed_passages": 3, "coded_passages": 2})
        counts = {row["code_id"]: row for row in result["code_counts"]}
        self.assertEqual(counts["question"]["count"], 2)
        self.assertEqual(counts["question"]["denominator"], 3)
        self.assertAlmostEqual(counts["question"]["proportion"], 2 / 3)
        self.assertEqual(counts["application"]["count"], 0)
        pairs = {tuple(row["code_ids"]): row for row in result["cooccurrences"]}
        self.assertEqual(len(pairs), 3)
        self.assertEqual(pairs[("question", "qualification")]["count"], 1)
        self.assertEqual(pairs[("question", "qualification")]["block_ids"], ["P1"])
        self.assertEqual(result["sections"][0]["counts"]["question"], 2)
        self.assertEqual(result["sections"][1]["block_ids"], ["P3"])
        for record in result["records"]:
            evidence = record["evidence"]
            self.assertEqual(record["text"][evidence["start"]:evidence["end"]], record["quote"])

    def test_incomplete_duplicate_or_excluded_article_records_rejected(self):
        bad = deepcopy(self.article)
        bad["records"].pop()
        with self.assertRaisesRegex(ValueError, "cover every body passage"):
            analyze_moves(self.analysis, self.codebook, bad, self.dialogue, self.inquiry)
        for field, value, expected in [("id", "A1", "Duplicate article move record ID"),
                                       ("block_id", "P1", "Duplicate article passage coding"),
                                       ("block_id", "R1", "excluded article passage"),
                                       ("block_id", "H1", "excluded article passage")]:
            with self.subTest(field=field, value=value):
                bad = deepcopy(self.article)
                bad["records"][1][field] = value
                with self.assertRaisesRegex(ValueError, expected):
                    analyze_moves(self.analysis, self.codebook, bad, self.dialogue, self.inquiry)

    def test_binary_matrix_preserves_passage_order_and_multilabel_assignments(self):
        result = self.run_analysis()["article"]
        self.assertEqual(result["code_order"], ["question", "qualification", "application"])
        self.assertEqual(result["binary_matrix"], {"block_ids": ["P1", "P2", "P3"],
                                                    "values": [[1, 1, 0], [1, 0, 0], [0, 0, 0]]})
        values = result["binary_matrix"]["values"]
        self.assertEqual(len(values), result["coverage"]["body_passages"])
        self.assertTrue(all(len(row) == len(result["code_order"]) for row in values))
        self.assertTrue(all(type(value) is int and value in (0, 1) for row in values for value in row))
        counts = {row["code_id"]: row["count"] for row in result["code_counts"]}
        for column, code in enumerate(result["code_order"]):
            self.assertEqual(sum(row[column] for row in values), counts[code])
        for pair in result["cooccurrences"]:
            first, second = [result["code_order"].index(code) for code in pair["code_ids"]]
            self.assertEqual(sum(row[first] * row[second] for row in values), pair["count"])

    def test_jaccard_uses_union_with_explicit_marginal_counts(self):
        result = self.run_analysis()["article"]
        pairs = {tuple(row["code_ids"]): row for row in result["cooccurrences"]}
        overlap = pairs[("question", "qualification")]
        self.assertEqual(overlap["marginal_counts"], [2, 1])
        self.assertEqual(overlap["union_count"], 2)
        self.assertEqual(overlap["count"], 1)
        self.assertEqual(overlap["jaccard"], 0.5)
        disjoint = pairs[("question", "application")]
        self.assertEqual(disjoint["marginal_counts"], [2, 0])
        self.assertEqual(disjoint["union_count"], 2)
        self.assertEqual(disjoint["jaccard"], 0.0)
        self.codebook["codes"].append({**deepcopy(self.codebook["codes"][2]), "id": "unobserved"})
        empty = next(row for row in self.run_analysis()["article"]["cooccurrences"]
                     if row["code_ids"] == ["application", "unobserved"])
        self.assertEqual(empty["marginal_counts"], [0, 0])
        self.assertEqual(empty["union_count"], 0)
        self.assertIsNone(empty["jaccard"])

    def test_section_proportions_include_uncoded_passages_in_denominator(self):
        self.analysis["article"]["blocks"][3]["section"] = "Opening"
        result = self.run_analysis()["article"]["sections"]
        self.assertEqual(len(result), 1)
        section = result[0]
        self.assertEqual(section["denominator"], 3)
        self.assertEqual(section["block_ids"], ["P1", "P2", "P3"])
        self.assertAlmostEqual(section["proportions"]["question"], 2 / 3)
        self.assertAlmostEqual(section["proportions"]["qualification"], 1 / 3)
        self.assertEqual(section["proportions"]["application"], 0)
        self.article["records"][1]["code_ids"].append("qualification")
        section = self.run_analysis()["article"]["sections"][0]
        self.assertGreater(sum(section["proportions"].values()), 1)

    def test_ambiguous_or_missing_quote_rejected(self):
        for quote in ("not in the source", "i"):
            with self.subTest(quote=quote):
                self.article["records"][2]["quote"] = quote
                with self.assertRaisesRegex(ValueError, "Missing or ambiguous article quote"):
                    self.run_analysis()
        self.analysis["article"]["blocks"][3]["text"] = "aaaa"
        self.article["records"][2]["quote"] = "aaa"
        with self.assertRaisesRegex(ValueError, "Missing or ambiguous article quote"):
            self.run_analysis()

    def test_unknown_duplicate_and_unsafe_values_rejected(self):
        for field, value, expected in [("code_ids", ["invented"], "Unknown code"),
                                       ("code_ids", ["question", "question"], "Duplicate code"),
                                       ("code_ids", [["question"]], "Unknown code"),
                                       ("review_status", "approved_by_model", "Unknown review status"),
                                       ("rationale", "text\x00", "Control character"),
                                       ("quote", "", "Missing or invalid")]:
            with self.subTest(field=field):
                bad = deepcopy(self.article)
                bad["records"][0][field] = value
                with self.assertRaisesRegex(ValueError, expected):
                    analyze_moves(self.analysis, self.codebook, bad, self.dialogue, self.inquiry)
        self.codebook["codes"].append(deepcopy(self.codebook["codes"][0]))
        with self.assertRaisesRegex(ValueError, "Duplicate move code ID"):
            self.run_analysis()

    def test_dialogue_counts_exclude_hypothetical_content(self):
        result = self.run_analysis()["dialogue"]
        self.assertEqual(result["coverage"], {"excerpts": 6, "messages": 4, "recorded_moves": 5,
                                              "hypothetical_moves": 1, "complete": False})
        counts = {row["code_id"]: row for row in result["code_counts"]}
        self.assertEqual(counts["application"]["move_ids"], ["D6"])
        self.assertEqual(counts["question"]["move_ids"], ["D1", "D2", "D5"])
        self.assertEqual(counts["qualification"]["denominator"], 5)
        self.assertEqual(result["moves"][2]["basis"], "hypothetical_content")

    def test_patterns_preserve_multilabel_sets_and_skip_hypotheses_with_gap(self):
        result = self.run_analysis()["dialogue"]
        occurrences = [occurrence for pattern in result["patterns"] for occurrence in pattern["occurrences"]]
        self.assertEqual(len(occurrences), 5)  # Four recorded moves in E1: three pairs and two triples.
        by_ids = {tuple(item["move_ids"]): item for item in occurrences}
        self.assertFalse(by_ids[("D1", "D2")]["gapped"])
        self.assertTrue(by_ids[("D2", "D4")]["gapped"])
        self.assertFalse(by_ids[("D4", "D5")]["gapped"])
        self.assertTrue(by_ids[("D1", "D2", "D4")]["gapped"])
        self.assertFalse(any("D3" in item["move_ids"] or "D6" in item["move_ids"] for item in occurrences))
        self.assertTrue(any(pattern["code_sets"] == [["question"], ["question", "qualification"]]
                            for pattern in result["patterns"]))
        for pattern in result["patterns"]:
            self.assertEqual(pattern["count"], len(pattern["occurrences"]))
            self.assertEqual(pattern["episode_ids"], ["E1"])
            self.assertEqual(pattern["episode_count"], 1)

    def test_no_invented_adjacency_across_unclassified_moves(self):
        self.dialogue["moves"][3]["code_ids"] = []
        result = self.run_analysis()["dialogue"]
        self.assertTrue(any(pattern["code_sets"] == [[], ["question"]] for pattern in result["patterns"]))
        self.assertFalse(any(occurrence["move_ids"] == ["D2", "D5"]
                             for pattern in result["patterns"] for occurrence in pattern["occurrences"]))

    def test_pattern_occurrences_and_episode_counts_have_distinct_units(self):
        self.dialogue["moves"][-1]["code_ids"] = ["question"]
        self.inquiry["excerpts"].append(excerpt("M5-E1", 5, 0, "A reply.", 8))
        self.dialogue["moves"].append({"id": "D7", "episode_id": "E2", "excerpt_id": "M5-E1",
                                        "code_ids": ["qualification", "question"], "basis": "recorded_move",
                                        "rationale": "Another selected occurrence.", "review_status": STATUS})
        result = self.run_analysis()["dialogue"]
        pattern = next(item for item in result["patterns"]
                       if item["code_sets"] == [["question"], ["question", "qualification"]])
        self.assertEqual(pattern["count"], 2)
        self.assertEqual(pattern["episode_count"], 2)
        self.assertEqual(pattern["episode_ids"], ["E1", "E2"])
        self.assertEqual([row["move_ids"] for row in pattern["occurrences"]], [["D1", "D2"], ["D6", "D7"]])

    def test_excerpt_gaps_are_distinct_from_selected_adjacency(self):
        source = self.inquiry["excerpts"][4]
        source["start"] += 1
        source["end"] += 1
        source["source_message_end"] += 1
        result = self.run_analysis()["dialogue"]
        self.assertTrue(result["moves"][4]["gap_before"])
        occurrence = next(item for pattern in result["patterns"] for item in pattern["occurrences"]
                          if item["move_ids"] == ["D4", "D5"])
        self.assertTrue(occurrence["gapped"])
        for source in self.inquiry["excerpts"]:
            source.pop("source_message_start")
            source.pop("source_message_end")
        result = self.run_analysis()["dialogue"]
        self.assertTrue(result["moves"][1]["gap_before"])

    def test_source_order_overrides_annotation_order_without_mutation(self):
        expected = self.run_analysis()
        self.article["records"].reverse()
        self.dialogue["moves"].reverse()
        for record in self.article["records"] + self.dialogue["moves"]:
            record["code_ids"].reverse()
        before = deepcopy((self.analysis, self.codebook, self.article, self.dialogue, self.inquiry))
        self.assertEqual(self.run_analysis(), expected)
        self.assertEqual(before, (self.analysis, self.codebook, self.article, self.dialogue, self.inquiry))
        self.assertEqual(json.dumps(self.run_analysis(), allow_nan=False), json.dumps(self.run_analysis(), allow_nan=False))

    def test_bad_sources_and_duplicate_excerpt_references_rejected(self):
        for field, value, expected in [("excerpt_id", "missing", "Unknown dialogue excerpt"),
                                       ("excerpt_id", "M1-E1", "Duplicate dialogue excerpt coding"),
                                       ("episode_id", "missing", "Unknown dialogue episode"),
                                       ("basis", "measured_learning", "Unknown dialogue move basis")]:
            with self.subTest(field=field, value=value):
                bad = deepcopy(self.dialogue)
                bad["moves"][1][field] = value
                with self.assertRaisesRegex(ValueError, expected):
                    analyze_moves(self.analysis, self.codebook, self.article, bad, self.inquiry)
        self.inquiry["excerpts"].reverse()
        with self.assertRaisesRegex(ValueError, "not in recorded order"):
            self.run_analysis()

    def test_partial_source_cannot_claim_complete_conversation(self):
        self.dialogue["episodes"][0]["complete"] = True
        with self.assertRaisesRegex(ValueError, "incomplete selected-excerpt coverage"):
            self.run_analysis()

    def test_versioned_citation_metadata_is_preserved(self):
        for source in (self.codebook, self.article, self.dialogue):
            source["version"] = "0.1.0"
        self.codebook["method"] = {"citation": "Chen et al. 2025.", "title": "StuGPTViz",
                                   "doi": "10.1109/TVCG.2024.3456363", "sections": ["4.2"],
                                   "adaptation": "An independently coded adaptation."}
        result = self.run_analysis()
        self.assertEqual(result["method"]["basis"], "An independently coded adaptation.")
        self.assertEqual(result["method"]["reference"], self.codebook["method"])
        self.assertIsNot(result["method"]["reference"], self.codebook["method"])

    def test_zero_denominators_remain_finite(self):
        self.analysis["article"]["blocks"] = []
        self.article["records"] = []
        self.inquiry["excerpts"] = []
        self.dialogue["moves"] = []
        self.dialogue["episodes"] = []
        result = self.run_analysis()
        for corpus in ("article", "dialogue"):
            self.assertTrue(all(row["count"] == 0 and row["denominator"] == 0 and row["proportion"] == 0.0
                                for row in result[corpus]["code_counts"]))
        self.assertEqual(result["dialogue"]["patterns"], [])
        self.assertEqual(result["article"]["binary_matrix"], {"block_ids": [], "values": []})
        self.assertEqual(result["article"]["code_order"], ["question", "qualification", "application"])
        self.assertEqual(result["article"]["sections"], [])
        self.assertTrue(all(row["union_count"] == 0 and row["jaccard"] is None
                            for row in result["article"]["cooccurrences"]))
        json.dumps(result, allow_nan=False)


if __name__ == "__main__":
    unittest.main()
