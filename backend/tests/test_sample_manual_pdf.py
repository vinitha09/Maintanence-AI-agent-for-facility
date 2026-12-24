import unittest
from types import SimpleNamespace

import pymupdf

from backend.app.services.sample_manual_pdf import build_sample_manual_pdf


class SampleManualPdfTests(unittest.TestCase):
    def test_builds_openable_pdf_from_demo_chunks(self):
        pdf_bytes = build_sample_manual_pdf(
            "P-101_Pump_Manual.pdf",
            [
                SimpleNamespace(
                    page_number=42,
                    text="Check drive-end bearing clearance every 12 months.",
                ),
                SimpleNamespace(
                    page_number=43,
                    text="Check alignment if vibration remains high.",
                ),
            ],
        )

        self.assertTrue(pdf_bytes.startswith(b"%PDF"))
        with pymupdf.open(stream=pdf_bytes, filetype="pdf") as document:
            self.assertEqual(document.page_count, 2)
            text = "\n".join(page.get_text() for page in document)
        self.assertIn("P-101_Pump_Manual.pdf", text)
        self.assertIn("Original manual page 42", text)
        self.assertIn("bearing clearance", text)


if __name__ == "__main__":
    unittest.main()
