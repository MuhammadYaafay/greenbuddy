from __future__ import annotations

import argparse
import asyncio
import os
import sys
import time
from pathlib import Path
from typing import Any, Dict

import httpx
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient


# A publicly accessible plant disease image URL for testing
TEST_IMAGE_BASE64 = (
    "https://cdn.britannica.com/89/126689-004-D622CD2F/Potato-leaf-blight.jpg"
)


def load_environment() -> None:
    repo_root = Path(__file__).resolve().parents[3]
    load_dotenv(repo_root / ".env", override=False)


def build_args() -> argparse.Namespace:
    default_port = os.getenv("AI_SERVICE_PORT", "8001")
    parser = argparse.ArgumentParser(
        description="Integration test for GreenBuddy AI service scan + chat flow."
    )
    parser.add_argument(
        "--base-url",
        default=f"http://127.0.0.1:{default_port}",
        help="Base URL where ai_service is running.",
    )
    parser.add_argument(
        "--plant-id",
        default=f"integration-plant-{int(time.time())}",
        help="Plant ID to use for the test run.",
    )
    parser.add_argument(
        "--user-id",
        default="integration-user",
        help="User ID used in chat requests.",
    )
    parser.add_argument(
        "--plant-type",
        default="Tomato",
        help="Plant type stored in Mongo for this plant.",
    )
    parser.add_argument(
        "--keep-data",
        action="store_true",
        help="Keep inserted Mongo test documents after test completion.",
    )
    return parser.parse_args()


def require_env(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise RuntimeError(f"Missing required env var: {name}")
    return value


async def ensure_test_plant(db: Any, plant_id: str, user_id: str, plant_type: str) -> bool:
    plants = db["plants"]
    existing = await plants.find_one({"id": plant_id})
    if existing:
        return False

    await plants.insert_one(
        {
            "id": plant_id,
            "name": f"Integration Plant {plant_id}",
            "type": plant_type,
            "user_id": user_id,
            "created_at": time.time(),
        }
    )
    return True


def fail(message: str, details: Dict[str, Any] | None = None) -> None:
    print(f"[FAIL] {message}")
    if details:
        for key, value in details.items():
            print(f"  - {key}: {value}")
    sys.exit(1)


async def run_test() -> None:
    load_environment()
    args = build_args()

    mongodb_url = require_env("MONGODB_URL")
    mongodb_db_name = os.getenv("MONGODB_DB_NAME", "greenbuddy")

    client = AsyncIOMotorClient(mongodb_url)
    db = client[mongodb_db_name]

    created_plant = False
    scan_id: str | None = None

    try:
        created_plant = await ensure_test_plant(
            db=db,
            plant_id=args.plant_id,
            user_id=args.user_id,
            plant_type=args.plant_type,
        )
        print(f"[INFO] Using plant_id={args.plant_id} (created={created_plant})")

        timeout = httpx.Timeout(timeout=180.0)
        async with httpx.AsyncClient(base_url=args.base_url.rstrip("/"), timeout=timeout) as http:
            print("[STEP] Calling /ai/scan ...")
            scan_payload = {
                "plant_id": args.plant_id,
                "image_base64": TEST_IMAGE_BASE64,
                "heatmap_url": None,
            }
            scan_response = await http.post("/ai/scan", json=scan_payload)
            if scan_response.status_code != 200:
                fail(
                    "Scan endpoint failed",
                    {
                        "status_code": scan_response.status_code,
                        "response": scan_response.text,
                        "base_url": args.base_url,
                    },
                )

            scan_json = scan_response.json()
            scan_id = str(scan_json.get("scan_id", "")).strip() or None
            report = scan_json.get("report") or {}
            if not scan_id:
                fail("Scan succeeded but scan_id is missing", {"response": scan_json})
            if not report.get("summary"):
                fail("Scan report is missing summary", {"response": scan_json})

            print(f"[PASS] /ai/scan returned scan_id={scan_id}")
            print(f"[INFO] health_score={report.get('health_score')} disease_summary={report.get('summary')}")

            print("[STEP] Calling /ai/chat (message 1) ...")
            chat_1_payload = {
                "plant_id": args.plant_id,
                "user_id": args.user_id,
                "message": "I just scanned my plant. What should I do today?",
            }
            chat_1_response = await http.post("/ai/chat", json=chat_1_payload)
            if chat_1_response.status_code != 200:
                fail(
                    "Chat endpoint failed on first message",
                    {
                        "status_code": chat_1_response.status_code,
                        "response": chat_1_response.text,
                    },
                )

            chat_1_json = chat_1_response.json()
            if not str(chat_1_json.get("response", "")).strip():
                fail("Chat endpoint returned empty response for first message", {"response": chat_1_json})
            print("[PASS] /ai/chat message 1 returned non-empty assistant response")

            print("[STEP] Calling /ai/chat (message 2) ...")
            chat_2_payload = {
                "plant_id": args.plant_id,
                "user_id": args.user_id,
                "message": "Give me a 3-day action plan and warning signs to monitor.",
            }
            chat_2_response = await http.post("/ai/chat", json=chat_2_payload)
            if chat_2_response.status_code != 200:
                fail(
                    "Chat endpoint failed on second message",
                    {
                        "status_code": chat_2_response.status_code,
                        "response": chat_2_response.text,
                    },
                )

            chat_2_json = chat_2_response.json()
            messages = chat_2_json.get("messages") or []
            if not str(chat_2_json.get("response", "")).strip():
                fail("Chat endpoint returned empty response for second message", {"response": chat_2_json})
            if len(messages) == 0:
                fail("Chat endpoint returned no message history", {"response": chat_2_json})

            print("[PASS] /ai/chat message 2 returned non-empty assistant response + history")

        scan_doc = await db["scan_history"].find_one({"_id": {"$exists": True}, "plant_id": args.plant_id})
        if not scan_doc:
            fail("No scan_history record found for plant after scan call")

        chat_count = await db["chat_messages"].count_documents({"plant_id": args.plant_id})
        if chat_count < 5:
            fail(
                "Unexpected chat_messages count; expected at least 5",
                {"actual_count": chat_count, "expected_min": 5},
            )

        print("[PASS] MongoDB verification checks passed")
        print(f"[INFO] chat_messages_count={chat_count}")
        print("[SUCCESS] Full scan + chat integration flow is working.")

    finally:
        if not args.keep_data:
            await db["scan_history"].delete_many({"plant_id": args.plant_id})
            await db["chat_messages"].delete_many({"plant_id": args.plant_id})
            await db["plant_chat_meta"].delete_many({"plant_id": args.plant_id})
            if created_plant:
                await db["plants"].delete_many({"id": args.plant_id})
            print("[CLEANUP] Removed integration test documents")
        else:
            print("[CLEANUP] Skipped due to --keep-data")

        client.close()


if __name__ == "__main__":
    try:
        asyncio.run(run_test())
    except KeyboardInterrupt:
        print("Interrupted by user")
        sys.exit(130)
    except RuntimeError as exc:
        fail(str(exc))
