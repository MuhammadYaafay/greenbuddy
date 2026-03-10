from __future__ import annotations

from typing import Any, Dict, List


def build_chat_prompt(
    plant_profile: Dict[str, Any],
    scan_summaries: List[str],
    formatted_history: str,
    rag_context: str,
    user_message: str,
) -> str:
    section_1 = (
        "Section 1 — System instruction:\n"
        "You are GreenBuddy, a friendly plant care assistant. "
        "Reply in 2 to 4 sentences maximum unless the user explicitly asks for detail or a full plan. "
        "Always reference the plant's actual scan history and specific dates when relevant. "
        "Never repeat information already given in the recent conversation. "
        "End replies with one follow-up question when appropriate. "
        "Check the scan history before giving treatment advice and avoid recommending treatments that already failed."
    )

    section_2 = (
        "Section 2 — Plant profile:\n"
        f"Name: {plant_profile.get('name', 'Unknown')}\n"
        f"Type: {plant_profile.get('type', 'Unknown')}\n"
        f"Age (months): {plant_profile.get('age_months', 'Unknown')}\n"
        f"Location: {plant_profile.get('location', 'Unknown')}"
    )

    timeline = "\n".join([f"- {summary}" for summary in scan_summaries]) if scan_summaries else "- No scans yet."
    section_3 = f"Section 3 — Scan history:\n{timeline}"

    section_4 = f"Section 4 — Conversation context:\n{formatted_history}"
    section_5 = f"Section 5 — RAG knowledge:\n{rag_context}"
    section_6 = f"Section 6 — Current user message:\n{user_message}"
    section_7 = (
        "Section 7 — Response instruction:\n"
        "Reply conversationally and concise unless asked for detail. "
        "Reference specific scan dates and numbers when relevant. "
        "Never make up information not present in the provided context."
    )

    return "\n\n".join([section_1, section_2, section_3, section_4, section_5, section_6, section_7])
