import json
import os
import unittest
import urllib.error
from unittest.mock import MagicMock, patch

from backend.app.services.email import EmailDeliveryError, send_email


class BrevoEmailTests(unittest.TestCase):
    def test_sends_through_brevo_https_api_when_key_is_set(self):
        response = MagicMock()
        response.read.return_value = b'{"messageId":"test"}'
        response.__enter__.return_value = response

        with patch.dict(
            os.environ,
            {
                "BREVO_API_KEY": "test-key",
                "BREVO_SENDER_EMAIL": "sender@example.com",
            },
            clear=True,
        ), patch(
            "backend.app.services.email.urllib.request.urlopen",
            return_value=response,
        ) as urlopen:
            send_email("new@example.com", "Verify", "Click the link")

        request = urlopen.call_args.args[0]
        self.assertEqual(request.full_url, "https://api.brevo.com/v3/smtp/email")
        self.assertEqual(request.headers["Api-key"], "test-key")
        payload = json.loads(request.data.decode("utf-8"))
        self.assertEqual(payload["sender"]["email"], "sender@example.com")
        self.assertEqual(payload["to"], [{"email": "new@example.com"}])
        self.assertEqual(payload["subject"], "Verify")
        self.assertEqual(payload["textContent"], "Click the link")

    def test_brevo_failure_raises_delivery_error(self):
        with patch.dict(
            os.environ,
            {
                "BREVO_API_KEY": "test-key",
                "BREVO_SENDER_EMAIL": "sender@example.com",
            },
            clear=True,
        ), patch(
            "backend.app.services.email.urllib.request.urlopen",
            side_effect=urllib.error.URLError("blocked"),
        ):
            with self.assertRaises(EmailDeliveryError):
                send_email("new@example.com", "Verify", "Click the link")


if __name__ == "__main__":
    unittest.main()
