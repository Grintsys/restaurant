"""Unit tests for the public health endpoint."""

import json
import unittest
from unittest.mock import patch

from frappe.tests.utils import FrappeTestCase

from restaurant.api import health


class TestHealthEndpoint(FrappeTestCase):
    def test_health_returns_200_and_ok_true_when_db_responds(self):
        response = health()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.mimetype, "application/json")
        self.assertEqual(json.loads(response.get_data(as_text=True)), {"ok": True})

    def test_health_returns_503_without_leaking_details_on_db_error(self):
        with patch("restaurant.api.frappe.db.sql", side_effect=RuntimeError("secret db host")), patch(
            "restaurant.api.frappe.log_error"
        ) as mock_log:
            response = health()

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.mimetype, "application/json")
        body = response.get_data(as_text=True)
        self.assertEqual(json.loads(body), {"ok": False})
        self.assertNotIn("secret db host", body)
        self.assertNotIn("Traceback", body)
        mock_log.assert_called_once()


if __name__ == "__main__":
    unittest.main()
