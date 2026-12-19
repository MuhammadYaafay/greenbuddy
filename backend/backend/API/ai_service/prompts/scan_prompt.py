from __future__ import annotations

from typing import Any, Dict


def build_scan_prompt(
    plant_profile: Dict[str, Any],
    vision_output: Dict[str, Any],
    comparison_data: Dict[str, Any],
    rag_context: str,
) -> str:
    section_1 = (
        "Section 1 - System instruction:\n"
        "You are an expert plant pathologist generating a structured diagnostic report. "
        "Respond ONLY in valid JSON matching the exact schema provided at the end of this prompt. "
        "Base all treatment recommendations strictly on the provided RAG knowledge and cite sources for every recommendation. "
        "Never add markdown formatting, code fences, or text outside the JSON object."
    )

    section_2 = (
        "Section 2 - Plant profile:\n"
        f"Name: {plant_profile.get('name', 'Unknown')}\n"
        f"Type: {plant_profile.get('type', 'Unknown')}\n"
        f"Age (months): {plant_profile.get('age_months', 'Unknown')}\n"
        f"Location: {plant_profile.get('location', 'Unknown')}"
    )

    section_3 = (
        "Section 3 - Vision model output:\n"
        f"Detected plant: {vision_output.get('plant', 'Unknown')}\n"
        f"Detected disease: {vision_output.get('disease', 'Unknown')}\n"
        f"Confidence score: {vision_output.get('confidence', 0.0)}\n"
        f"Severity level: {vision_output.get('severity', 'Unknown')}\n"
        f"Raw class probability scores: {vision_output.get('raw_scores', {})}\n"
        f"Low confidence flag: {vision_output.get('low_confidence', False)}"
    )

    if comparison_data.get("is_first_scan"):
        section_4 = (
            "Section 4 - Scan comparison:\n"
            "No previous scan exists. This is the baseline scan for progression tracking."
        )
    else:
        section_4 = (
            "Section 4 - Scan comparison:\n"
            f"Trend label: {comparison_data.get('trend_label')}\n"
            f"Health delta (%): {comparison_data.get('health_delta', 0.0)}\n"
            f"Previous severity: {comparison_data.get('previous_severity')}\n"
            f"Current severity: {comparison_data.get('current_severity')}\n"
            f"Days since last scan: {comparison_data.get('days_between_scans')}\n"
            f"Previous treatment applied: {comparison_data.get('previous_treatment')}"
        )

    section_5 = (
        "Section 5 - RAG knowledge context:\n"
        f"{rag_context}"
    )

    section_6 = (
        "Section 6 - Output JSON schema:\n"
        "Return a JSON object with exactly these fields:\n"
        "- summary: string (2 to 3 sentences overview that references progression if a previous scan exists)\n"
        "- confidence_breakdown: object with four keys (leaf_color, texture_pattern, shape_deformation, overall_health), each with {score: float, observation: string}\n"
        "- affected_areas: array of strings\n"
        "- treatment_plan: array of objects each with {step: number, action: string, timing: string, source: string}\n"
        "- recommended_actions: object with {immediate: string, short_term: string, long_term: string}\n"
        "- verified_sources: array of strings\n"
        "- health_score: float between 0 and 1\n"
        "- next_scan_days: integer\n"
        "- chat_narrative: string that uses relevant emojis, references specific numbers and dates, shows before/after when previous scan exists, stays under 150 words, feels like a friendly app notification, and ends with an invitation to ask questions"
    )

    return "\n\n".join([section_1, section_2, section_3, section_4, section_5, section_6])
