from enum import Enum


class UserRole(str, Enum):
    CLIENT = "CLIENT"
    MANAGER = "MANAGER"
    ADMIN = "ADMIN"


class EquipmentStatus(str, Enum):
    AVAILABLE = "AVAILABLE"
    RENTED = "RENTED"
    MAINTENANCE = "MAINTENANCE"


class BookingStatus(str, Enum):
    ACTIVE = "ACTIVE"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


class EquipmentSortBy(str, Enum):
    NEWEST = "newest"
    PRICE_ASC = "price_asc"
    PRICE_DESC = "price_desc"
    NAME_ASC = "name_asc"
    NAME_DESC = "name_desc"
    STATUS = "status"


class BookingSortBy(str, Enum):
    CREATED_DESC = "created_desc"
    CREATED_ASC = "created_asc"
    START_ASC = "start_asc"
    START_DESC = "start_desc"
    PRICE_DESC = "price_desc"
    PRICE_ASC = "price_asc"
    STATUS = "status"


class AlternativeSortBy(str, Enum):
    MATCH_DESC = "match_desc"
    PRICE_ASC = "price_asc"
    PRICE_DESC = "price_desc"
    POPULAR_DESC = "popular_desc"
    NAME_ASC = "name_asc"


class CategorySortBy(str, Enum):
    NAME_ASC = "name_asc"
    NAME_DESC = "name_desc"


class UserSortBy(str, Enum):
    CREATED_DESC = "created_desc"
    CREATED_ASC = "created_asc"
    NAME_ASC = "name_asc"
    NAME_DESC = "name_desc"
    EMAIL_ASC = "email_asc"
    ROLE = "role"