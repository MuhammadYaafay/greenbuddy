"""Debug script to test each component of the AI service individually."""
import asyncio
import json
import os
import sys
import traceback
from pathlib import Path

from dotenv import load_dotenv

repo_root = Path(__file__).resolve().parents[3]
load_dotenv(repo_root / ".env", override=False)

# A publicly accessible plant disease image URL for testing
TEST_IMAGE_URL = "https://cdn.britannica.com/89/126689-004-D622CD2F/Potato-leaf-blight.jpg"


def header(title: str) -> None:
    print(f"\n{'='*60}\n  {title}\n{'='*60}")


async def test_mongo():
    header("Step 1: MongoDB Connection")
    from motor.motor_asyncio import AsyncIOMotorClient

    url = os.environ.get("MONGODB_URL", "")
    db_name = os.getenv("MONGODB_DB_NAME", "greenbuddy")
    print(f"  URL: {url[:30]}...{url[-20:]}")
    print(f"  DB:  {db_name}")

    client = AsyncIOMotorClient(url, serverSelectionTimeoutMS=10000)
    info = await client.server_info()
    print(f"  [PASS] Connected — MongoDB version {info['version']}")
    client.close()
    return True


async def test_vision():
    header("Step 2: Vision (HuggingFace Space)")
    from ai_service.vision.client import VisionClient

    print(f"  Space: {os.getenv('HUGGINGFACE_API_URL')}")
    client = VisionClient()
    result = await client.predict(TEST_IMAGE_URL)
    print(f"  [PASS] Vision returned:")
    print(f"    plant     = {result.plant}")
    print(f"    disease   = {result.disease}")
    print(f"    severity  = {result.severity}")
    print(f"    confidence= {result.confidence}")
    return result


async def test_rag(plant_name: str, disease_name: str):
    header("Step 3: RAG Retrieval (Pinecone)")
    from ai_service.rag.retriever import RAGRetriever

    retriever = RAGRetriever()
    query = f"{plant_name} {disease_name}".strip()
    print(f"  Query: {query}")
    chunks = retriever.retrieve(query=query, plant_name=plant_name, disease_name=disease_name)
    print(f"  [PASS] Retrieved {len(chunks)} chunks")
    for i, c in enumerate(chunks[:3]):
        print(f"    [{i+1}] score={c['score']} source={c['source']} text={c['text'][:80]}...")
    context = retriever.format_for_prompt(chunks)
    return context


async def test_gemini():
    header("Step 4: Gemini API")
    from ai_service.gemini.client import GeminiClient

    client = GeminiClient()
    response = await client.generate_text("Say 'hello' in JSON format: {\"greeting\": \"hello\"}")
    print(f"  [PASS] Gemini responded ({len(response)} chars):")
    print(f"    {response[:200]}")
    return True


async def test_scan_prompt_and_parse(vision_result, rag_context: str):
    header("Step 5: Full Scan Prompt + Gemini JSON Parse")
    from ai_service.gemini.client import GeminiClient
    from ai_service.agents.scan_agent import ScanAgent
    from ai_service.prompts.scan_prompt import build_scan_prompt
    from ai_service.models.scan_models import ScanReport

    plant_profile = {"name": "Test Plant", "type": "Tomato"}
    comparison = {"is_first_scan": True}

    prompt = build_scan_prompt(
        plant_profile=plant_profile,
        vision_output=vision_result.model_dump(),
        comparison_data=comparison,
        rag_context=rag_context,
    )
    print(f"  Prompt length: {len(prompt)} chars")

    client = GeminiClient()
    raw = await client.generate_text(prompt)
    print(f"  Gemini raw response ({len(raw)} chars):")
    print(f"    {raw[:300]}...")

    report_dict = ScanAgent._force_json_parse(raw)
    report = ScanReport.model_validate(report_dict)
    print(f"  [PASS] Parsed and validated ScanReport successfully")
    print(f"    summary: {report.summary[:100]}...")
    print(f"    health_score: {report.health_score}")
    return True


async def main():
    results = {}

    # Step 1
    try:
        await test_mongo()
        results["mongo"] = "PASS"
    except Exception as exc:
        print(f"  [FAIL] {exc}")
        traceback.print_exc()
        results["mongo"] = "FAIL"

    # Step 2
    vision_result = None
    try:
        vision_result = await test_vision()
        results["vision"] = "PASS"
    except Exception as exc:
        print(f"  [FAIL] {exc}")
        traceback.print_exc()
        results["vision"] = "FAIL"

    # Step 3
    rag_context = "No relevant knowledge base entries were found."
    try:
        plant = vision_result.plant if vision_result else "Tomato"
        disease = vision_result.disease if vision_result else "blight"
        rag_context = await test_rag(plant, disease)
        results["rag"] = "PASS"
    except Exception as exc:
        print(f"  [FAIL] {exc}")
        traceback.print_exc()
        results["rag"] = "FAIL"

    # Step 4
    try:
        await test_gemini()
        results["gemini"] = "PASS"
    except Exception as exc:
        print(f"  [FAIL] {exc}")
        traceback.print_exc()
        results["gemini"] = "FAIL"

    # Step 5
    if vision_result and results.get("gemini") == "PASS":
        try:
            await test_scan_prompt_and_parse(vision_result, rag_context)
            results["scan_full"] = "PASS"
        except Exception as exc:
            print(f"  [FAIL] {exc}")
            traceback.print_exc()
            results["scan_full"] = "FAIL"
    else:
        results["scan_full"] = "SKIP"

    # Summary
    header("SUMMARY")
    for name, status in results.items():
        icon = {"PASS": "+", "FAIL": "X", "SKIP": "-"}.get(status, "?")
        print(f"  [{icon}] {name}: {status}")

    if all(v == "PASS" for v in results.values()):
        print("\n  All components working! Run test_full_llm_flow.py next.")
    else:
        failed = [k for k, v in results.items() if v == "FAIL"]
        print(f"\n  Fix these first: {', '.join(failed)}")


if __name__ == "__main__":
    asyncio.run(main())
