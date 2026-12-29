from datetime import datetime, timezone
from fastapi import HTTPException, status
from ..repositories.user_repo import UserRepository
from ..schemas.enums import UserRole, UserSortBy
from ..schemas.user import UserLogin, UserRegister
from ..security import create_access_token, hash_password, verify_password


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
            "created_at": user.get("created_at"),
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
                "email": payload.email.strip().lower(),
                "full_name": payload.full_name.strip(),
                "password_hash": hash_password(payload.password),
                "role": role,
                "created_at": datetime.now(timezone.utc),
            }
        )

        token = create_access_token(user["id"], user["role"])
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": self._public_user(user),
        }

    async def login(self, payload: UserLogin) -> dict:
        user = await self.user_repo.find_by_email(payload.email)
        if not user or not verify_password(payload.password, user["password_hash"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Невірний email або пароль",
            )

        token = create_access_token(user["id"], user["role"])
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": self._public_user(user),
        }

    async def list_users(
        self,
        search: str | None = None,
        sort_by: UserSortBy = UserSortBy.CREATED_DESC,
    ) -> list[dict]:
        users = await self.user_repo.list_all()
        if search and search.strip():
            query = search.strip().lower()
            users = [
                u
                for u in users
                if query in u["full_name"].lower() or query in u["email"].lower()
            ]

        def _created_ts(u: dict) -> float:
            val = u.get("created_at")
            if isinstance(val, datetime):
                aware = val if val.tzinfo is not None else val.replace(tzinfo=timezone.utc)
                return aware.timestamp()
            return 0.0

        if sort_by == UserSortBy.CREATED_DESC:
            users.sort(key=_created_ts, reverse=True)
        elif sort_by == UserSortBy.CREATED_ASC:
            users.sort(key=_created_ts)
        elif sort_by == UserSortBy.NAME_ASC:
            users.sort(key=lambda u: str(u.get("full_name", "")).lower())
        elif sort_by == UserSortBy.NAME_DESC:
            users.sort(key=lambda u: str(u.get("full_name", "")).lower(), reverse=True)
        elif sort_by == UserSortBy.EMAIL_ASC:
            users.sort(key=lambda u: str(u.get("email", "")).lower())
        elif sort_by == UserSortBy.ROLE:
            role_order = {
                UserRole.ADMIN.value: 0,
                UserRole.MANAGER.value: 1,
                UserRole.CLIENT.value: 2,
            }
            users.sort(
                key=lambda u: (
                    role_order.get(str(u.get("role", "")), 9),
                    str(u.get("full_name", "")).lower(),
                )
            )

        return [self._public_user(u) for u in users]

    async def change_role(
        self,
        user_id: str,
        new_role: UserRole,
        current_admin: dict,
    ) -> dict:
        admin_id = str(current_admin.get("id") or current_admin.get("_id"))
        if user_id == admin_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ви не можете змінити власну роль адміністратора",
            )

        if new_role not in (UserRole.CLIENT, UserRole.MANAGER):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Дозволено призначати лише ролі CLIENT або MANAGER",
            )

        target_user = await self.user_repo.find_by_id(user_id)
        if not target_user:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Користувача не знайдено",
            )

        if target_user["role"] == UserRole.ADMIN.value:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Неможливо змінити роль іншого адміністратора",
            )

        updated = await self.user_repo.update_role(user_id, new_role.value)
        return self._public_user(updated)