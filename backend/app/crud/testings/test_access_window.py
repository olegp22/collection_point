import unittest
from datetime import date
from types import SimpleNamespace

from fastapi import HTTPException

from app.crud.testings.validators import (
    ensure_access_window_open,
    validate_access_window,
)


class AccessWindowTests(unittest.TestCase):
    def test_access_is_allowed_on_both_boundary_dates(self):
        testing = SimpleNamespace(
            start_date=date(2027, 1, 2),
            end_date=date(2027, 1, 4),
        )

        ensure_access_window_open(testing, date(2027, 1, 2))
        ensure_access_window_open(testing, date(2027, 1, 4))

    def test_access_is_rejected_outside_window(self):
        testing = SimpleNamespace(
            start_date=date(2027, 1, 2),
            end_date=date(2027, 1, 4),
        )

        for current_date in (date(2027, 1, 1), date(2027, 1, 5)):
            with self.subTest(current_date=current_date):
                with self.assertRaises(HTTPException) as raised:
                    ensure_access_window_open(testing, current_date)
                self.assertEqual(raised.exception.status_code, 409)

    def test_end_date_cannot_precede_start_date(self):
        with self.assertRaises(HTTPException) as raised:
            validate_access_window(date(2027, 1, 5), date(2027, 1, 4))

        self.assertEqual(raised.exception.status_code, 422)


if __name__ == '__main__':
    unittest.main()
