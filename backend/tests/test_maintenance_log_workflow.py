import unittest

from pydantic import ValidationError

from backend.app.schemas.facility import MaintenanceLogCreate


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
