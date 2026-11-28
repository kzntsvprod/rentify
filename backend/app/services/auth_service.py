from fastapi import HTTPException, status
from ..repositories.user_repo import UserRepository
from ..schemas.enums import UserRole
from ..schemas.user import UserRegister, UserLogin
from ..security import hash_password, verify_password, create_access_token


class AuthService:
    def __init__(self, user_repo: UserRepository):
        self.user_repo = user_repo

    @staticmethod
    def _public_user(user: dict) -> dict:
        return {
            "id": user["id"],
            "email": user["email"],
            "full_name": user["full_name"],
            "role": user["role"],
        }

    async def register(self, payload: UserRegister) -> dict:
        existing = await self.user_repo.find_by_email(payload.email)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Користувач із таким email уже існує",
            )

        is_first_user = await self.user_repo.count_all() == 0
        role = UserRole.ADMIN.value if is_first_user else UserRole.CLIENT.value

        user = await self.user_repo.create(
            {
                "email": payload.email.lower(),
                "full_name": payload.full_name.strip(),
                "password_hash": hash_password(payload.password),
                "role": role,
            }
        )

        token = create_access_token(user["id"], user["role"])
        return {"access_token": token, "token_type": "bearer", "user": self._public_user(user)}

    async def login(self, payload: UserLogin) -> dict:
        user = await self.user_repo.find_by_email(payload.email)
        if not user or not verify_password(payload.password, user["password_hash"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Невірний email або пароль",
            )

        token = create_access_token(user["id"], user["role"])
        return {"access_token": token, "token_type": "bearer", "user": self._public_user(user)}

    async def list_users(self) -> list[dict]:
        users = await self.user_repo.list_all()
        return [self._public_user(u) for u in users]

    async def change_role(self, user_id: str, new_role: UserRole) -> dict:
        updated = await self.user_repo.update_role(user_id, new_role.value)
        if not updated:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Користувача не знайдено",
            )
        return self._public_user(updated)