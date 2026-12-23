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
        self.assertGreaterEqual(len(DEMO_MACHINES), 3)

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

    def test_manual_chunks_have_pages_for_citations(self):
        for _code, _document_id, _filename, page_number, text in DEMO_MANUAL_CHUNKS:
            self.assertGreater(page_number, 0)
            self.assertTrue(text.strip())


if __name__ == "__main__":
    unittest.main()
