from datetime import date, timedelta
from django.test import SimpleTestCase
from .views import streak

class StreakTests(SimpleTestCase):
    def test_one_missed_day_is_forgiven(self):
        t = date(2026, 1, 20)
        self.assertEqual(streak({t, t - timedelta(2)}, t), 2)

    def test_two_missed_days_break_it(self):
        t = date(2026, 1, 20)
        self.assertEqual(streak({t, t - timedelta(3)}, t), 1)
