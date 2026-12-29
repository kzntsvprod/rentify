from datetime import date, datetime


def parse_date(value: date | datetime | str) -> date:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    return date.fromisoformat(str(value)[:10])


def validate_date_range(start_date: date, end_date: date) -> None:
    if end_date < start_date:
        raise ValueError("Дата завершення (endDate) не може бути раніше дати початку (startDate)")


def has_date_overlap(
    start_a: date,
    end_a: date,
    start_b: date,
    end_b: date,
) -> bool:
    validate_date_range(start_a, end_a)
    validate_date_range(start_b, end_b)
    return start_a <= end_b and end_a >= start_b


def calculate_total_price(daily_price: float, start_date: date, end_date: date) -> float:
    validate_date_range(start_date, end_date)
    if daily_price <= 0:
        raise ValueError("Добова ціна має бути більшою за 0")

    days = (end_date - start_date).days + 1
    return round(daily_price * days, 2)