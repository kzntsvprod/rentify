from fastapi import APIRouter, Depends, status
from ..database import get_database
from ..repositories.user_repo import UserRepository
from ..services.auth_service import AuthService
from ..schemas.enums import UserRole
from ..schemas.user import UserRegister, UserLogin, UserOut, TokenResponse, RoleUpdate
from ..security import get_current_user, require_roles

router = APIRouter(prefix="/auth", tags=["Auth & Users"])


def get_auth_service() -> AuthService:
    return AuthService(UserRepository(get_database()))


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(payload: UserRegister, service: AuthService = Depends(get_auth_service)):
    return await service.register(payload)


@router.post("/login", response_model=TokenResponse)
async def login(payload: UserLogin, service: AuthService = Depends(get_auth_service)):
    return await service.login(payload)


@router.get("/me", response_model=UserOut)
async def get_me(current_user: dict = Depends(get_current_user)):
    return current_user


@router.get("/users", response_model=list[UserOut])
async def list_users(
    _: dict = Depends(require_roles(UserRole.ADMIN)),
    service: AuthService = Depends(get_auth_service),
):
    return await service.list_users()


@router.patch("/users/{user_id}/role", response_model=UserOut)
async def update_user_role(
    user_id: str,
    payload: RoleUpdate,
    _: dict = Depends(require_roles(UserRole.ADMIN)),
    service: AuthService = Depends(get_auth_service),
):
    return await service.change_role(user_id, payload.role)