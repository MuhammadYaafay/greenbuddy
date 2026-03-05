# Quick Start — Run the Trained Plant Model

This guide shows the minimal steps to run the Gradio inference UI (`app.py`) with the trained model (`best_plant_model.pth`) and how to make a lightweight inference-only virtual environment.

## Required files

- `app.py` — Gradio app (entrypoint)
- `best_plant_model.pth` — trained model weights
- `class_names.json` — class label mapping
- `requirements.txt` (optional) — full deps; see below for a slim list

Place the three required files in the project root (same folder as `app.py`).

## Run the app from this directory (`backend/app/model`)

If you want to start the Python app from the `backend/app/model` folder, follow these steps. The easiest approach is to keep `app.py`, `best_plant_model.pth` and `class_names.json` together in the same folder.

1. Open PowerShell and change into the model folder (from the repo root):

```powershell
cd Project\greenBuddy-Backend\backend\app\model
```

2. Create & activate a slim venv (recommended):

```powershell
python -m venv .venv-infer
.\.venv-infer\Scripts\Activate.ps1
python -m pip install --upgrade pip
```

3. Install minimal inference dependencies (CPU example):

```powershell
pip install --index-url https://download.pytorch.org/whl/cpu torch torchvision
pip install timm gradio Pillow --no-cache-dir
```

4. Ensure the model files are present in this folder. If they live elsewhere, either copy them here or edit `app.py` and set `MODEL_PATH` / `CLASS_MAP_FILE` to the correct relative paths.

5. Run the app:

```powershell
python app.py
```

Open the UI at `http://127.0.0.1:7860` in your browser.

Notes:
- If `app.py` references `best_plant_model.pth` and `class_names.json` with just their filenames, they must be in the same directory you run the app from (or the paths must be updated in `app.py`).
- To restrict access to localhost, ensure `demo.launch` uses `server_name="127.0.0.1"`.


## Recommended: create a slim inference venv (Windows PowerShell)

1. Create and activate a new venv:

```powershell
python -m venv .venv-infer
.\.venv-infer\Scripts\Activate.ps1
python -m pip install --upgrade pip
```

2. Install CPU-only PyTorch (smaller) and inference deps:

```powershell
# Install CPU PyTorch + torchvision from official PyTorch index
pip install --index-url https://download.pytorch.org/whl/cpu torch torchvision

# Inference libraries
pip install timm gradio Pillow --no-cache-dir
```

3. (Optional) clear pip cache to free space:

```powershell
python -m pip cache purge
```

Notes:
- Use the CUDA wheels only if you have a compatible NVIDIA GPU and want faster inference; CUDA wheels are much larger.
- If you prefer, keep the repository `requirements.txt` and install from it, but a slim venv with only inference packages is smaller.

## Run the Gradio app

```powershell
.\.venv-infer\Scripts\Activate.ps1
python app.py
```

Open your browser to:

```
http://127.0.0.1:7860
```

Security note: `app.py` launches Gradio with `server_name="127.0.0.1"` by default in this project. If it binds to `0.0.0.0`, other devices on your LAN can access the app — change to `127.0.0.1` to restrict to localhost.

## Files you can remove (if you only need inference)

- `train.py` — training pipeline (keep only if you plan to retrain)
- `.gradio/` — Gradio cache/session folder
- Large `data/` dataset folders under the repo (if present)

Recommendation: instead of deleting, move them to an `archive/` folder first.

## Optional: make runtime even smaller (advanced)

- Convert the trained model to TorchScript or ONNX and update `app.py` to load that artifact. This can allow dropping `timm` (and possibly `torchvision`) from the runtime. I can help with this conversion if you want.

## Troubleshooting

- App cannot load model: ensure `best_plant_model.pth` and `class_names.json` are in the same folder as `app.py`.
- Port 7860 in use: change `server_port` in `app.py` and restart.
- GPU not found: app falls back to CPU; use the appropriate PyTorch CUDA wheel if you have a GPU.

---

If you want, I can also:
- create `requirements-inference.txt` (slim deps), or
- convert the saved model to TorchScript/ONNX so you can remove `timm`.

Path: `README_START.md` (project root)
