"""
app.py — Plant Disease Classifier — Gradio Web UI
===================================================
Loads the trained EfficientNet-B0 weights (best_plant_model.pth)
and serves a drag-and-drop image classifier via Gradio.
"""

import json
from pathlib import Path

import torch
import torch.nn.functional as F
from torchvision import transforms
from PIL import Image
import timm
import gradio as gr

# ──────────────────────────────────────────────
# 0.  CONFIGURATION
# ──────────────────────────────────────────────
MODEL_PATH           = "best_plant_model.pth"
CLASS_MAP_FILE       = "class_names.json"
IMAGE_SIZE           = 224
CONFIDENCE_THRESHOLD = 60.0   # Below this %, respond "Unknown / unsupported plant"
DEVICE               = torch.device("cuda" if torch.cuda.is_available() else "cpu")

# ──────────────────────────────────────────────
# 1.  LOAD MODEL & CLASS NAMES
# ──────────────────────────────────────────────
def load_class_names():
    """Load the class name list saved during training."""
    with open(CLASS_MAP_FILE, "r") as f:
        return json.load(f)


def load_model(num_classes: int):
    """Load EfficientNet-B0 with saved weights."""
    model = timm.create_model("efficientnet_b0", pretrained=False, num_classes=num_classes)
    state_dict = torch.load(MODEL_PATH, map_location=DEVICE, weights_only=True)
    model.load_state_dict(state_dict)
    model = model.to(DEVICE)
    model.eval()
    return model


class_names = load_class_names()
model = load_model(num_classes=len(class_names))
print(f"[INFO] Model loaded on {DEVICE}  |  {len(class_names)} classes")

# ──────────────────────────────────────────────
# 2.  INFERENCE TRANSFORMS  (must match validation)
# ──────────────────────────────────────────────
inference_transforms = transforms.Compose([
    transforms.Resize((IMAGE_SIZE, IMAGE_SIZE)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406],
                         std=[0.229, 0.224, 0.225]),
])

# ──────────────────────────────────────────────
# 3.  PREDICTION FUNCTION
# ──────────────────────────────────────────────
def parse_class_name(raw_name: str):
    """
    Parse a folder-style class name like 'Tomato___Early_blight'
    into a clean (plant, disease) tuple.
    """
    parts = raw_name.split("___")
    plant   = parts[0].replace("_", " ").strip()
    disease = parts[1].replace("_", " ").strip() if len(parts) > 1 else "Unknown"

    # Mark healthy plants explicitly
    if disease.lower() == "healthy":
        disease = "Healthy"

    return plant, disease


@torch.no_grad()
def predict(image: Image.Image):
    """
    Run inference on a single PIL Image.
    Returns formatted text with Plant, Disease, and Confidence.
    """
    if image is None:
        return "Please upload an image."

    # Pre-process
    image = image.convert("RGB")
    tensor = inference_transforms(image).unsqueeze(0).to(DEVICE)

    # Forward pass
    logits = model(tensor)
    probs  = F.softmax(logits, dim=1)

    confidence, pred_idx = probs.max(dim=1)
    confidence = confidence.item() * 100.0
    pred_idx   = pred_idx.item()

    # ── Confidence gate: reject unknown / unsupported plants ──
    if confidence < CONFIDENCE_THRESHOLD:
        return (
            f"⚠️  **Unknown or unsupported plant**\n\n"
            f"The model is only **{confidence:.1f}%** confident, which is below "
            f"the {CONFIDENCE_THRESHOLD:.0f}% threshold.\n\n"
            f"This likely means the uploaded image is **not one of the {len(class_names)} "
            f"plant/disease classes** this model was trained on.\n\n"
            f"**Supported plants:** Apple, Blueberry, Cherry, Corn, Grape, Orange, "
            f"Peach, Bell Pepper, Potato, Raspberry, Soybean, Squash, Strawberry, Tomato."
        )

    # Parse class label
    raw_label = class_names[pred_idx]
    plant, disease = parse_class_name(raw_label)

    # Build top-5 for extra context
    top5_probs, top5_idxs = probs.topk(5, dim=1)
    top5_lines = []
    for p, i in zip(top5_probs[0], top5_idxs[0]):
        lbl = class_names[i.item()]
        pl, dis = parse_class_name(lbl)
        top5_lines.append(f"  • {pl} — {dis}: {p.item() * 100:.1f}%")

    result = (
        f"🌿  **Plant:**       {plant}\n"
        f"🦠  **Disease:**     {disease}\n"
        f"📊  **Confidence:**  {confidence:.1f}%\n"
        f"\n"
        f"---\n"
        f"**Top-5 Predictions:**\n" + "\n".join(top5_lines)
    )
    return result


# ──────────────────────────────────────────────
# 4.  GRADIO INTERFACE
# ──────────────────────────────────────────────
title = "🌱 Plant Disease Classifier"
description = (
    "Upload a photo of a plant leaf and this AI model will identify the plant species "
    "and diagnose any disease it detects.  \n"
    "**Model:** EfficientNet-B0 fine-tuned on New Plant Diseases Dataset + PlantDoc "
    f"({len(class_names)} classes).  \n"
    "Images of unsupported plants will be flagged as **Unknown**.  \n"
    "**Supported plants:** Apple, Blueberry, Cherry, Corn, Grape, Orange, Peach, "
    "Pepper, Potato, Raspberry, Soybean, Squash, Strawberry, Tomato."
)

examples_dir = Path("examples")
example_images = sorted(examples_dir.glob("*")) if examples_dir.exists() else None

demo = gr.Interface(
    fn=predict,
    inputs=gr.Image(type="pil", label="Upload a leaf image"),
    outputs=gr.Markdown(label="Diagnosis"),
    title=title,
    description=description,
    examples=[str(p) for p in example_images] if example_images else None,
)

# ──────────────────────────────────────────────
# 5.  LAUNCH
# ──────────────────────────────────────────────
if __name__ == "__main__":
    demo.launch(server_name="127.0.0.1", server_port=7860, share=False, theme=gr.themes.Soft())