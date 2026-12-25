import unittest

from pydantic import ValidationError

from backend.app.schemas.facility import MaintenanceLogCreate, MaintenanceLogRead


class MaintenanceLogWorkflowTests(unittest.TestCase):
    def test_repair_can_link_to_reported_problem(self):
        record = MaintenanceLogCreate(
            machine_id=1,
            record_type="repair",
            description="Cooler fins were blocked with dust.",
            repair_actions="Cleaned cooler fins.",
            outcome="Temperature returned to normal.",
            related_problem_id=10,
        )
        self.assertEqual(record.related_problem_id, 10)

    def test_old_facility_index_drops_before_machine_renumber(self):
        from pathlib import Path

        source = Path("backend/app/db/connection.py").read_text()
        drop_at = source.index("DROP INDEX uq_maintenance_log_facility_type_number")
        renumber_at = source.index("PARTITION BY machine_id, record_type")
        self.assertLess(drop_at, renumber_at)

    def test_read_model_exposes_tracking_number(self):
        record = MaintenanceLogRead(
            id=99,
            facility_id=3,
            record_number=2,
            machine_id=1,
            record_type="daily",
            description="Routine check completed.",
            status="CLOSED",
            created_at="2026-12-24T10:00:00Z",
        )
        self.assertEqual(record.record_number, 2)
        self.assertEqual(record.facility_id, 3)

    def test_ai_suggestion_belongs_only_to_tracked_problem(self):
        problem = MaintenanceLogCreate(
            machine_id=1,
            record_type="problem",
            description="Compressor temperature rising.",
            symptoms="Discharge temperature 96 C",
            ai_suggestion="Clean cooler fins and check the air filter.",
        )
        self.assertIn("cooler fins", problem.ai_suggestion)
        with self.assertRaises(ValidationError):
            MaintenanceLogCreate(
                machine_id=1,
                record_type="daily",
                description="Routine check completed.",
                ai_suggestion="AI advice should not be stored here.",
            )

    def test_problem_and_daily_cannot_link_to_problem(self):
        for record_type, extra in (
            ("problem", {"symptoms": "High temperature"}),
            ("daily", {}),
        ):
            with self.subTest(record_type=record_type):
                with self.assertRaises(ValidationError):
                    MaintenanceLogCreate(
                        machine_id=1,
                        record_type=record_type,
                        description="Record description",
                        related_problem_id=10,
                        **extra,
                    )


if __name__ == "__main__":
    unittest.main()
