# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "sellbird @ git+https://github.com/ethanplusai/sellbird.git@b9787e43dd06f75fb000b42aab8cd611fd93abb4",
# ]
# ///
"""Local SafePrice feedback import into a dedicated Sellbird home."""
import argparse
import asyncio
import json
import os
from pathlib import Path
import re
import sqlite3
import sys
from uuid import UUID


def read_enquiry(path):
    with path.open("rb") as stream:
        raw = stream.read(16385)
    if len(raw) > 16384:
        raise ValueError("Unexpected export size")
    data = json.loads(raw)
    if not isinstance(data, dict) or set(data) != {"schema", "id", "email", "message", "category"}:
        raise ValueError("Unexpected fields")
    if not all(isinstance(value, str) for value in data.values()):
        raise ValueError("Invalid field type")
    if data["schema"] != "safeprice-enquiry-v1" or str(UUID(data["id"])) != data["id"]:
        raise ValueError("Invalid export identity")
    if data["category"] not in {"workflow", "general", "bug", "feature"}:
        raise ValueError("Invalid category")
    if len(data["email"]) > 200 or not re.fullmatch(r"[^@\s,;<>]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,63}", data["email"]):
        raise ValueError("Invalid reply email")
    if not data["message"].strip() or len(data["message"]) > 2000:
        raise ValueError("Invalid message")
    return data


def configure(home):
    home.mkdir(mode=0o700, parents=True, exist_ok=True)
    os.environ["SELLBIRD_HOME"] = str(home.resolve())
    config = home / "sellbird.local.yaml"
    if not config.exists():
        with config.open("x", encoding="utf8") as out:
            out.write(Path(__file__).with_name("safeprice.yaml").read_text(encoding="utf8"))
    from sellbird.config import load_config
    settings = load_config(str(config))
    if (settings.channels.email.enabled or settings.channels.linkedin.enabled
            or settings.texting.enabled or settings.webhooks or settings.inbound.draft_answers
            or not settings.inbound.answers_wait_for_approval):
        raise SystemExit("This integration requires the dedicated inbound-only profile.")
    return settings


async def ingest(settings, enquiry):
    from sellbird.state import StateManager
    from sellbird.leads import add_lead
    state = StateManager()
    await state.init_db()
    key = "safeprice:" + enquiry["id"]
    # Sellbird updates existing contacts before its insert-time duplicate check.
    with sqlite3.connect(state.db_path) as db:
        if db.execute("SELECT 1 FROM leads WHERE dedup_key=?", (key,)).fetchone():
            return "Already imported"
    result = await add_lead(state, settings, email=enquiry["email"],
                            message=enquiry["message"], form_name="SafePrice feedback",
                            fields={"Category": enquiry["category"]}, source="form",
                            via="cli", dedup_key=key)
    if not result["success"]:
        raise SystemExit("Sellbird rejected this enquiry. Check the reply address.")
    return "Already imported" if result.get("duplicate") else "Recorded in Sellbird Inbound"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--dashboard", action="store_true")
    mode.add_argument("--self-test", action="store_true")
    mode.add_argument("--check", type=Path, metavar="FILE")
    mode.add_argument("--import-file", type=Path, metavar="FILE")
    args = parser.parse_args()
    if args.self_test:
        import unittest
        import test_bridge
        unittest.main(module=test_bridge, argv=["test_bridge"])
        return
    enquiry = None
    if not args.dashboard:
        try:
            enquiry = read_enquiry(args.check or args.import_file)
        except (ValueError, OSError, RecursionError):
            parser.error("Invalid or unreadable SafePrice enquiry export.")
        if args.check:
            print("Valid SafePrice enquiry. No import performed.")
            return
    home = Path.home() / ".safeprice-sellbird"
    settings = configure(home)
    if args.dashboard:
        from sellbird.cli import main as sellbird
        sys.argv = ["sellbird", "dashboard", "--host", "127.0.0.1"]
        sellbird()
    else:
        print(asyncio.run(ingest(settings, enquiry)))


if __name__ == "__main__":
    main()
