"""
Detailed integration test for GreenBuddy AI Service.

Tests every step individually with verbose output and keeps all data in MongoDB.
Run with: python test_detailed.py

Requires:
  - uvicorn server running: uvicorn ai_service.main:app --host 0.0.0.0 --port 8001 --reload
  - .env configured with all keys
"""
from __future__ import annotations

import asyncio
import json
import os
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient


# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------
PLANT_ID = "test-tomato-001"
USER_ID = "test-user-001"
PLANT_TYPE = "Tomato"
PLANT_NAME = "My Test Tomato"

# Real plant disease images for testing
TEST_IMAGES = [
    "https://cdn.britannica.com/89/126689-004-D622CD2F/Potato-leaf-blight.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/thumb/3/32/Bacterial_leaf_scorch_on_oak.jpg/640px-Bacterial_leaf_scorch_on_oak.jpg",
]

CHAT_MESSAGES = [
    "I just scanned my plant. What disease was detected and how serious is it?",
    "What should I do immediately to treat this?",
    "Give me a 3-day action plan with specific steps.",
    "What warning signs should I watch for over the next week?",
    "Can you recommend any organic treatment options?",
]


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def load_env() -> None:
    repo_root = Path(__file__).resolve().parents[3]
    load_dotenv(repo_root / ".env", override=False)


def header(step_num: int, title: str) -> None:
    print(f"\n{'='*70}")
    print(f"  STEP {step_num}: {title}")
    print(f"{'='*70}")


def sub(label: str, value: Any, indent: int = 4) -> None:
    pad = " " * indent
    print(f"{pad}{label}: {value}")


def passed(msg: str) -> None:
    print(f"  [PASS] {msg}")


def failed(msg: str, details: Optional[Dict[str, Any]] = None) -> None:
    print(f"  [FAIL] {msg}")
    if details:
        for k, v in details.items():
            print(f"    - {k}: {v}")


def divider() -> None:
    print(f"  {'─'*60}")


# ---------------------------------------------------------------------------
# Test steps
# ---------------------------------------------------------------------------
async def step_1_mongodb_connection(mongodb_url: str, db_name: str) -> AsyncIOMotorClient:
    header(1, "MongoDB Connection")
    masked = mongodb_url[:30] + "..." + mongodb_url[-20:]
    sub("URL", masked)
    sub("Database", db_name)

    client = AsyncIOMotorClient(mongodb_url, serverSelectionTimeoutMS=10000)
    info = await client.server_info()
    sub("MongoDB Version", info["version"])

    db = client[db_name]
    collections = await db.list_collection_names()
    sub("Existing Collections", collections or "(none)")

    passed("MongoDB connection established")
    return client


async def step_2_seed_plant(db: Any) -> Dict[str, Any]:
    header(2, "Seed Test Plant in MongoDB")

    plants = db["plants"]
    existing = await plants.find_one({"id": PLANT_ID})

    if existing:
        sub("Status", "Plant already exists, reusing")
        sub("Plant ID", PLANT_ID)
        sub("Plant Type", existing.get("type"))
        sub("Plant Name", existing.get("name"))
        passed("Test plant ready (already existed)")
        return existing

    plant_doc = {
        "id": PLANT_ID,
        "name": PLANT_NAME,
        "type": PLANT_TYPE,
        "user_id": USER_ID,
        "age_months": 3,
        "location": "Indoor greenhouse",
        "created_at": datetime.utcnow(),
    }
    result = await plants.insert_one(plant_doc)
    sub("Inserted _id", str(result.inserted_id))
    sub("Plant ID", PLANT_ID)
    sub("Plant Name", PLANT_NAME)
    sub("Plant Type", PLANT_TYPE)
    sub("User ID", USER_ID)

    # Verify it was inserted
    verify = await plants.find_one({"id": PLANT_ID})
    if not verify:
        failed("Plant insert verification failed")
        sys.exit(1)

    passed("Test plant created and verified in MongoDB")

    # Show total plants count
    total = await plants.count_documents({})
    sub("Total plants in DB", total)

    return plant_doc


async def step_3_first_scan(http: httpx.AsyncClient, db: Any) -> Dict[str, Any]:
    header(3, "First Scan — /ai/scan")
    image_url = TEST_IMAGES[0]
    sub("Image URL", image_url)
    sub("Plant ID", PLANT_ID)

    scan_payload = {
        "plant_id": PLANT_ID,
        "image_base64": image_url,
        "heatmap_url": None,
    }

    print("  Sending request (this may take 30-60 seconds)...")
    start = time.time()
    response = await http.post("/ai/scan", json=scan_payload)
    elapsed = round(time.time() - start, 1)

    sub("Status Code", response.status_code)
    sub("Time Taken", f"{elapsed}s")

    if response.status_code != 200:
        failed("Scan endpoint returned error", {
            "status_code": response.status_code,
            "response": response.text[:500],
        })
        return {}

    scan_json = response.json()
    scan_id = scan_json.get("scan_id")
    report = scan_json.get("report", {})

    divider()
    print("  SCAN RESPONSE DETAILS:")
    sub("scan_id", scan_id)
    sub("summary", report.get("summary", "")[:200])
    sub("health_score", report.get("health_score"))
    sub("next_scan_days", report.get("next_scan_days"))

    divider()
    print("  CONFIDENCE BREAKDOWN:")
    cb = report.get("confidence_breakdown", {})
    for key in ["leaf_color", "texture_pattern", "shape_deformation", "overall_health"]:
        item = cb.get(key, {})
        sub(f"{key}", f"score={item.get('score')} — {item.get('observation', '')[:80]}", indent=6)

    divider()
    print("  AFFECTED AREAS:")
    for area in report.get("affected_areas", []):
        print(f"      - {area}")

    divider()
    print("  TREATMENT PLAN:")
    for step in report.get("treatment_plan", []):
        print(f"      Step {step.get('step')}: {step.get('action', '')[:80]}")
        print(f"        Timing: {step.get('timing')} | Source: {step.get('source')}")

    divider()
    print("  RECOMMENDED ACTIONS:")
    actions = report.get("recommended_actions", {})
    sub("Immediate", actions.get("immediate", "")[:120], indent=6)
    sub("Short-term", actions.get("short_term", "")[:120], indent=6)
    sub("Long-term", actions.get("long_term", "")[:120], indent=6)

    divider()
    print("  VERIFIED SOURCES:")
    for src in report.get("verified_sources", []):
        print(f"      - {src}")

    divider()
    print("  CHAT NARRATIVE:")
    narrative = report.get("chat_narrative", "")
    print(f"      {narrative[:300]}")

    # Verify in MongoDB
    divider()
    print("  MONGODB VERIFICATION:")
    scan_doc = await db["scan_history"].find_one({"plant_id": PLANT_ID}, sort=[("created_at", -1)])
    if scan_doc:
        sub("scan_history._id", str(scan_doc.get("_id")))
        sub("disease", scan_doc.get("disease"))
        sub("confidence", scan_doc.get("confidence"))
        sub("severity", scan_doc.get("severity"))
        sub("health_score", scan_doc.get("health_score"))
        passed("Scan record saved to MongoDB")
    else:
        failed("No scan record found in MongoDB after scan call")

    # Check scan_event chat message
    scan_msg = await db["chat_messages"].find_one({"plant_id": PLANT_ID, "role": "scan_event"})
    if scan_msg:
        sub("scan_event message", scan_msg.get("content", "")[:120])
        passed("Scan event chat message saved")
    else:
        failed("No scan_event message found in chat_messages")

    return scan_json


async def step_4_chat_conversation(http: httpx.AsyncClient, db: Any) -> None:
    header(4, "Chat Conversation — /ai/chat")

    for i, message in enumerate(CHAT_MESSAGES, start=1):
        if i > 1:
            pause = 15
            print(f"  ... waiting {pause}s to avoid Gemini rate limits ...")
            await asyncio.sleep(pause)

        divider()
        print(f"  MESSAGE {i}/{len(CHAT_MESSAGES)}")
        sub("User says", message)

        chat_payload = {
            "plant_id": PLANT_ID,
            "user_id": USER_ID,
            "message": message,
        }

        start = time.time()
        response = await http.post("/ai/chat", json=chat_payload)
        elapsed = round(time.time() - start, 1)

        sub("Status", response.status_code)
        sub("Time", f"{elapsed}s")

        if response.status_code != 200:
            failed(f"Chat message {i} failed", {
                "status_code": response.status_code,
                "response": response.text[:300],
            })
            continue

        chat_json = response.json()
        assistant_response = chat_json.get("response", "")
        messages_returned = chat_json.get("messages", [])

        print(f"  Assistant response:")
        # Word-wrap the response for readability
        words = assistant_response.split()
        line = "      "
        for word in words:
            if len(line) + len(word) > 100:
                print(line)
                line = "      "
            line += word + " "
        if line.strip():
            print(line)

        sub("Messages in history", len(messages_returned))
        passed(f"Chat message {i} OK")

    # Verify chat messages in MongoDB
    divider()
    print("  MONGODB CHAT VERIFICATION:")
    total = await db["chat_messages"].count_documents({"plant_id": PLANT_ID})
    user_count = await db["chat_messages"].count_documents({"plant_id": PLANT_ID, "role": "user"})
    assistant_count = await db["chat_messages"].count_documents({"plant_id": PLANT_ID, "role": "assistant"})
    scan_event_count = await db["chat_messages"].count_documents({"plant_id": PLANT_ID, "role": "scan_event"})

    sub("Total messages", total)
    sub("User messages", user_count)
    sub("Assistant messages", assistant_count)
    sub("Scan event messages", scan_event_count)

    expected_user = len(CHAT_MESSAGES)
    if user_count >= expected_user and assistant_count >= expected_user:
        passed(f"All {expected_user} user + assistant message pairs saved")
    else:
        failed(f"Expected at least {expected_user} user and {expected_user} assistant messages")


async def step_5_second_scan(http: httpx.AsyncClient, db: Any) -> None:
    header(5, "Second Scan — Progression Tracking")
    image_url = TEST_IMAGES[1] if len(TEST_IMAGES) > 1 else TEST_IMAGES[0]
    sub("Image URL", image_url)
    sub("Purpose", "Test scan comparison / progression tracking")

    scan_payload = {
        "plant_id": PLANT_ID,
        "image_base64": image_url,
        "heatmap_url": None,
    }

    print("  Sending request (this may take 30-60 seconds)...")
    start = time.time()
    response = await http.post("/ai/scan", json=scan_payload)
    elapsed = round(time.time() - start, 1)

    sub("Status Code", response.status_code)
    sub("Time Taken", f"{elapsed}s")

    if response.status_code != 200:
        failed("Second scan failed", {
            "status_code": response.status_code,
            "response": response.text[:500],
        })
        return

    scan_json = response.json()
    report = scan_json.get("report", {})

    sub("scan_id", scan_json.get("scan_id"))
    sub("summary", report.get("summary", "")[:200])
    sub("health_score", report.get("health_score"))

    # Check scan count
    scan_count = await db["scan_history"].count_documents({"plant_id": PLANT_ID})
    sub("Total scans in DB", scan_count)

    if scan_count >= 2:
        passed("Second scan saved — progression data available")
    else:
        failed("Expected at least 2 scans in DB")


async def step_6_follow_up_chat(http: httpx.AsyncClient, db: Any) -> None:
    header(6, "Follow-up Chat After Second Scan")

    message = "I just did another scan. How has my plant's condition changed since the last scan?"
    sub("User says", message)

    chat_payload = {
        "plant_id": PLANT_ID,
        "user_id": USER_ID,
        "message": message,
    }

    start = time.time()
    response = await http.post("/ai/chat", json=chat_payload)
    elapsed = round(time.time() - start, 1)

    sub("Status", response.status_code)
    sub("Time", f"{elapsed}s")

    if response.status_code != 200:
        failed("Follow-up chat failed", {
            "status_code": response.status_code,
            "response": response.text[:300],
        })
        return

    chat_json = response.json()
    print(f"  Assistant response:")
    resp_text = chat_json.get("response", "")
    words = resp_text.split()
    line = "      "
    for word in words:
        if len(line) + len(word) > 100:
            print(line)
            line = "      "
        line += word + " "
    if line.strip():
        print(line)

    passed("Follow-up chat after second scan OK")


async def step_7_final_db_summary(db: Any) -> None:
    header(7, "Final MongoDB Data Summary")

    print("  PLANTS:")
    plant = await db["plants"].find_one({"id": PLANT_ID})
    if plant:
        sub("id", plant.get("id"))
        sub("name", plant.get("name"))
        sub("type", plant.get("type"))
        passed("Plant record present")
    else:
        failed("Plant record missing")

    divider()
    print("  SCAN HISTORY:")
    scan_count = await db["scan_history"].count_documents({"plant_id": PLANT_ID})
    sub("Total scans", scan_count)
    cursor = db["scan_history"].find({"plant_id": PLANT_ID}).sort("created_at", 1)
    async for i, doc in aenumerate(cursor):
        sub(f"Scan {i+1}", f"disease={doc.get('disease')} severity={doc.get('severity')} "
            f"health={doc.get('health_score')} date={doc.get('created_at')}", indent=6)

    divider()
    print("  CHAT MESSAGES:")
    chat_count = await db["chat_messages"].count_documents({"plant_id": PLANT_ID})
    sub("Total messages", chat_count)
    cursor = db["chat_messages"].find({"plant_id": PLANT_ID}).sort("created_at", 1)
    async for i, doc in aenumerate(cursor):
        role = doc.get("role", "?")
        content = doc.get("content", "")[:80]
        sub(f"[{role}]", content, indent=6)

    divider()
    print("  CHAT SUMMARY META:")
    meta = await db["plant_chat_meta"].find_one({"plant_id": PLANT_ID})
    if meta:
        sub("Summary", str(meta.get("chat_summary", ""))[:150])
        sub("Last summarized", meta.get("last_summarized_at"))
        passed("Chat summary meta present")
    else:
        sub("Status", "No summary yet (created after 20+ messages)")

    divider()
    print("  COLLECTION COUNTS:")
    for coll in ["plants", "scan_history", "chat_messages", "plant_chat_meta"]:
        count = await db[coll].count_documents({})
        sub(coll, count)

    passed("Database summary complete — all data persisted")


async def aenumerate(cursor):
    """Async enumerate helper."""
    i = 0
    async for item in cursor:
        yield i, item
        i += 1


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
async def main() -> None:
    load_env()

    base_url = f"http://127.0.0.1:{os.getenv('AI_SERVICE_PORT', '8001')}"
    mongodb_url = os.environ["MONGODB_URL"]
    db_name = os.getenv("MONGODB_DB_NAME", "greenbuddy")

    print(f"\n{'#'*70}")
    print(f"  GREENBUDDY AI SERVICE — DETAILED INTEGRATION TEST")
    print(f"  Server: {base_url}")
    print(f"  Plant:  {PLANT_ID} ({PLANT_TYPE})")
    print(f"  User:   {USER_ID}")
    print(f"  Data:   ALL DATA WILL BE KEPT IN MONGODB")
    print(f"{'#'*70}")

    # Step 1: MongoDB
    mongo_client = await step_1_mongodb_connection(mongodb_url, db_name)
    db = mongo_client[db_name]

    # Step 2: Seed plant
    await step_2_seed_plant(db)

    timeout = httpx.Timeout(timeout=180.0)
    async with httpx.AsyncClient(base_url=base_url, timeout=timeout) as http:
        # Step 3: First scan
        await step_3_first_scan(http, db)

        # Step 4: Chat conversation (5 messages)
        await step_4_chat_conversation(http, db)

        # Step 5: Second scan
        print("\n  ... waiting 15s before second scan to avoid rate limits ...")
        await asyncio.sleep(15)
        await step_5_second_scan(http, db)

        # Step 6: Follow-up chat
        print("\n  ... waiting 15s before follow-up chat ...")
        await asyncio.sleep(15)
        await step_6_follow_up_chat(http, db)

    # Step 7: Final DB summary
    await step_7_final_db_summary(db)

    mongo_client.close()

    print(f"\n{'#'*70}")
    print(f"  ALL TESTS COMPLETE")
    print(f"  Data is persisted in MongoDB database: {db_name}")
    print(f"  Plant ID: {PLANT_ID}")
    print(f"{'#'*70}\n")


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print("\nInterrupted by user")
        sys.exit(130)
