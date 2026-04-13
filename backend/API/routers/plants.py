import base64
from json import JSONDecodeError

from fastapi import APIRouter, Depends, HTTPException, Request, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from starlette.datastructures import UploadFile

from core.database import get_db
from core.security import get_current_user
from schemas.plants import PlantCreateRequest, PlantUpdateRequest, PlantResponse, PlantsListResponse
from services.plant_service import PlantService

router = APIRouter(prefix="/plants", tags=["plants"])


def _pick_form_value(form: dict, *keys: str) -> str | None:
    for key in keys:
        value = form.get(key)
        if value is None:
            continue
        if isinstance(value, str):
            stripped = value.strip()
            if stripped:
                return stripped
            continue
        return str(value)
    return None


@router.post("", response_model=PlantResponse, status_code=status.HTTP_201_CREATED)
async def create_plant(
    request: Request,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Create a new plant from JSON or multipart form data."""
    content_type = (request.headers.get("content-type") or "").lower()

    payload: dict
    if "multipart/form-data" in content_type:
        form = await request.form()

        image_value = form.get("image")
        parsed_image = ""
        if isinstance(image_value, UploadFile):
            file_bytes = await image_value.read()
            if file_bytes:
                mime_type = image_value.content_type or "application/octet-stream"
                if not mime_type.startswith("image/"):
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Uploaded file must be an image",
                    )
                encoded = base64.b64encode(file_bytes).decode("ascii")
                parsed_image = f"data:{mime_type};base64,{encoded}"
        elif isinstance(image_value, str):
            parsed_image = image_value

        age_value = _pick_form_value(form, "age_months", "ageMonths", "age")
        parsed_age: int | None = None
        if age_value is not None:
            try:
                parsed_age = int(age_value)
            except ValueError:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="age_months must be an integer",
                )

        payload = {
            "name": _pick_form_value(form, "name"),
            "type": _pick_form_value(form, "type", "plantType") or "Flowering",
            "location": _pick_form_value(form, "location") or "Indoor",
            "age_months": parsed_age,
            "image": parsed_image,
            "sunlight": _pick_form_value(form, "sunlight", "sunlightExposure", "sun_light") or "Bright indirect light",
            "wateringFrequency": _pick_form_value(form, "wateringFrequency", "watering_frequency", "waterFrequency") or "Every 5-7 days",
            "fertilizeFrequency": _pick_form_value(form, "fertilizeFrequency", "fertilizerFrequency", "fertilize_frequency") or "Monthly",
            "notes": _pick_form_value(form, "notes"),
        }
    else:
        try:
            payload = await request.json()
        except (JSONDecodeError, ValueError):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Request body must be valid JSON or multipart form-data",
            )

    try:
        plant_request = PlantCreateRequest.model_validate(payload)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    service = PlantService(db)
    return await service.create_plant(current_user["user_id"], plant_request)


@router.get("", response_model=PlantsListResponse)
async def get_plants(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Get all plants for the current user."""
    service = PlantService(db)
    plants = await service.get_user_plants(current_user["user_id"])
    return {"plants": plants}


@router.get("/{plant_id}", response_model=PlantResponse)
async def get_plant(
    plant_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Get a specific plant by ID."""
    service = PlantService(db)
    return await service.get_plant_by_id(plant_id, current_user["user_id"])


@router.put("/{plant_id}", response_model=PlantResponse)
async def update_plant(
    plant_id: str,
    request: PlantUpdateRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Update a plant."""
    service = PlantService(db)
    return await service.update_plant(plant_id, current_user["user_id"], request)


@router.delete("/{plant_id}")
async def delete_plant(
    plant_id: str,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Delete a plant."""
    service = PlantService(db)
    return await service.delete_plant(plant_id, current_user["user_id"])
