from fastapi import APIRouter, Depends, Response, status, Query
from ..database import get_database
from ..repositories.category_repo import CategoryRepository
from ..repositories.equipment_repo import EquipmentRepository
from ..services.equipment_service import CategoryService
from ..schemas.enums import UserRole, CategorySortBy
from ..schemas.equipment import CategoryCreate, CategoryOut
from ..security import require_roles

router = APIRouter(prefix="/categories", tags=["Categories"])


def get_category_service() -> CategoryService:
    db = get_database()
    return CategoryService(CategoryRepository(db), EquipmentRepository(db))


@router.get("", response_model=list[CategoryOut])
async def list_categories(
    sort_by: CategorySortBy = Query(default=CategorySortBy.NAME_ASC),
    service: CategoryService = Depends(get_category_service),
):
    return await service.list_categories(sort_by=sort_by)


@router.post("", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
async def create_category(
    payload: CategoryCreate,
    _: dict = Depends(require_roles(UserRole.MANAGER, UserRole.ADMIN)),
    service: CategoryService = Depends(get_category_service),
):
    return await service.create_category(payload)


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_category(
    category_id: str,
    _: dict = Depends(require_roles(UserRole.MANAGER, UserRole.ADMIN)),
    service: CategoryService = Depends(get_category_service),
):
    await service.delete_category(category_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)