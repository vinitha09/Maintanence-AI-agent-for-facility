import unittest
from datetime import date

from backend.app.services.demo_seed import (
    DEMO_LOGS,
    DEMO_MACHINES,
    DEMO_MANUAL_CHUNKS,
)


class DemoSeedDataTests(unittest.TestCase):
    def test_demo_machines_cover_the_demo_story(self):
        self.assertIn("P-101", DEMO_MACHINES)
        self.assertEqual(len(DEMO_MACHINES), 9)
        statuses = {machine[4] for machine in DEMO_MACHINES.values()}
        self.assertIn("ACTIVE", statuses)
        self.assertIn("MAINTENANCE", statuses)

    def test_every_log_belongs_to_a_demo_machine(self):
        for log in DEMO_LOGS:
            self.assertIn(log[0], DEMO_MACHINES)
            self.assertIsInstance(log[1], date)

    def test_pump_has_repeat_bearing_history(self):
        pump_logs = [log for log in DEMO_LOGS if log[0] == "P-101"]
        bearing_logs = [
            log
            for log in pump_logs
            if "bearing" in " ".join(str(value or "") for value in log).lower()
        ]
        self.assertGreaterEqual(len(bearing_logs), 2)

    def test_logs_use_current_record_types_and_include_open_problems(self):
        self.assertEqual(len(DEMO_LOGS), 32)
        self.assertLessEqual(
            {log[2] for log in DEMO_LOGS}, {"daily", "problem", "repair"}
        )
        open_problems = [
            log for log in DEMO_LOGS if log[2] == "problem" and log[7] == "OPEN"
        ]
        self.assertGreaterEqual(len(open_problems), 4)
        self.assertEqual(
            {log[2] for log in DEMO_LOGS}, {"daily", "problem", "repair"}
        )

    def test_problem_repair_and_daily_fields_are_not_mixed(self):
        problems = {
            (log[0], log[1], log[4]) for log in DEMO_LOGS if log[2] == "problem"
        }
        linked_repairs = []
        for log in DEMO_LOGS:
            _code, _date, record_type, symptoms, _desc, actions, outcome, _status, related = log
            if record_type == "daily":
                self.assertIsNone(symptoms)
                self.assertIsNone(actions)
                self.assertIsNone(outcome)
                self.assertIsNone(related)
            elif record_type == "problem":
                self.assertTrue(symptoms)
                self.assertIsNone(actions)
                self.assertIsNone(outcome)
                self.assertIsNone(related)
            else:
                self.assertIsNone(symptoms)
                self.assertTrue(actions)
                self.assertTrue(outcome)
                if related:
                    linked_repairs.append(log)
                    self.assertIn((log[0], log[1], related), problems)
        self.assertEqual(len(linked_repairs), 6)

    def test_tracking_numbers_are_machine_wise_by_type(self):
        from collections import Counter

        counts = Counter(
            (log[0], log[2]) for log in DEMO_LOGS
        )
        # Each machine starts again at #1 for each type. For example,
        # P-101 and C-201 both have their own Problem #1.
        self.assertEqual(counts[("P-101", "problem")], 2)
        self.assertEqual(counts[("C-201", "problem")], 2)
        self.assertEqual(counts[("P-101", "repair")], 3)
        self.assertEqual(counts[("C-201", "repair")], 2)
        self.assertEqual(counts[("P-101", "daily")], 1)
        self.assertEqual(counts[("C-201", "daily")], 1)

    def test_manual_chunks_have_pages_for_citations(self):
        self.assertEqual(len(DEMO_MANUAL_CHUNKS), 9)
        self.assertEqual(len({chunk[1] for chunk in DEMO_MANUAL_CHUNKS}), 8)
        for code, _document_id, _filename, page_number, text in DEMO_MANUAL_CHUNKS:
            self.assertIn(code, DEMO_MACHINES)
            self.assertGreater(page_number, 0)
            self.assertTrue(text.strip())


if __name__ == "__main__":
    unittest.main()
