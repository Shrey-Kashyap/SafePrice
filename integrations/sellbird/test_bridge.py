"""Run with uv run --script bridge.py --self-test in an isolated process."""
import asyncio
import json
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
import unittest


class InboundTest(unittest.TestCase):
    def test_local_import(self):
        from bridge import configure, ingest, read_enquiry
        with TemporaryDirectory() as folder:
            home = Path(folder)
            sample = home / "fixture.json"
            data = dict(schema="safeprice-enquiry-v1", id="d69815f3-8959-4d46-afbe-07c7b5745c17",
                        category="feature", email="fixture@example.test",
                        message="Please support additional supplier formats.")
            for change in ({"email": ""}, {"session": "unexpected"}, {"category": "invalid"},
                           {"message": ""}, {"id": "bad"}, {"schema": "unknown"}):
                sample.write_text(json.dumps(data | change), encoding="utf8")
                with self.assertRaises(ValueError):
                    read_enquiry(sample)
            sample.write_text(json.dumps(data), encoding="utf8")
            config = configure(home)
            self.assertEqual(config.product.name, "SafePrice")
            self.assertFalse(config.channels.email.enabled)
            self.assertFalse(config.texting.enabled)
            self.assertFalse(config.inbound.draft_answers)
            self.assertTrue(config.inbound.answers_wait_for_approval)
            enquiry = read_enquiry(sample)
            self.assertEqual(asyncio.run(ingest(config, enquiry)), "Recorded in Sellbird Inbound")
            self.assertEqual(asyncio.run(ingest(config, enquiry)), "Already imported")
            db = sqlite3.connect(home / "data" / "sellbird.db")
            try:
                self.assertEqual(db.execute("SELECT email,message,source FROM leads").fetchall(),
                                 [(data["email"], data["message"], "form")])
                self.assertEqual(db.execute("SELECT count(*) FROM outbox").fetchone()[0], 0)
            finally:
                db.close()
