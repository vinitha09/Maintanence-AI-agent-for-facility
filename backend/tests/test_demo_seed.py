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
            log for log in pump_logs if "bearing" in (log[3] + log[5]).lower()
        ]
        self.assertGreaterEqual(len(bearing_logs), 2)

    def test_logs_use_current_record_types_and_include_open_problems(self):
        self.assertEqual(len(DEMO_LOGS), 26)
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

    def test_manual_chunks_have_pages_for_citations(self):
        self.assertEqual(len(DEMO_MANUAL_CHUNKS), 9)
        self.assertEqual(len({chunk[1] for chunk in DEMO_MANUAL_CHUNKS}), 8)
        for code, _document_id, _filename, page_number, text in DEMO_MANUAL_CHUNKS:
            self.assertIn(code, DEMO_MACHINES)
            self.assertGreater(page_number, 0)
            self.assertTrue(text.strip())


if __name__ == "__main__":
    unittest.main()
