"""Inspect the Gradio Space to see what endpoints it has."""
import os
from pathlib import Path

from dotenv import load_dotenv
from gradio_client import Client

repo_root = Path(__file__).resolve().parents[3]
load_dotenv(repo_root / ".env", override=False)

space_src = os.getenv("HUGGINGFACE_API_URL", "adiljava/GreenBuddy")
print(f"[INFO] Connecting to Space: {space_src}")

client = Client(space_src)
print(f"\n[INFO] Space info:")
print(client.view_api())
