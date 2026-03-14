from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from core.database import get_db
from core.security import get_current_user
from schemas.plants import PlantCreateRequest, PlantUpdateRequest, PlantResponse, PlantsListResponse
from services.plant_service import PlantService

router = APIRouter(prefix="/plants", tags=["plants"])


@router.post("", response_model=PlantResponse, status_code=status.HTTP_201_CREATED)
async def create_plant(
    request: PlantCreateRequest,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_db)
):
    """Create a new plant."""
    service = PlantService(db)
    return await service.create_plant(current_user["user_id"], request)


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
