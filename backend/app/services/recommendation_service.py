import re
from collections import Counter
from datetime import date
from bson import ObjectId
from fastapi import HTTPException, status
from ..schemas.enums import AlternativeSortBy


class RecommendationService:
    def __init__(self, db):
        self.equipment_col = db["equipment"]
        self.categories_col = db["categories"]
        self.bookings_col = db["bookings"]

    @staticmethod
    def _tokenize(text: str | None) -> set[str]:
        if not text:
            return set()
        tokens = re.findall(r"[a-zA-Zа-яА-ЯіІїЇєЄґҐ0-9]{2,}", text.lower())
        return set(tokens)

    @staticmethod
    def _build_text_blob(doc: dict) -> str:
        specs_text = " ".join(
            f"{s.get('label', '')} {s.get('value', '')}"
            for s in (doc.get("specs") or [])
            if isinstance(s, dict)
        )
        return f"{doc.get('name', '')} {doc.get('description', '')} {specs_text}"

    @staticmethod
    def _dates_overlap(start_a: str, end_a: str, start_b: str, end_b: str) -> bool:
        return start_a <= end_b and end_a >= start_b

    async def get_ranked_alternatives(
        self,
        equipment_id: str,
        start_date: str | None = None,
        end_date: str | None = None,
        limit: int = 3,
        sort_by: AlternativeSortBy = AlternativeSortBy.MATCH_DESC,
    ) -> list[dict]:
        if (start_date is None) ^ (end_date is None):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Потрібно передати обидві дати: start_date та end_date",
            )
        if start_date and end_date and end_date < start_date:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Кінцева дата не може бути раніше початкової",
            )

        if not ObjectId.is_valid(equipment_id):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Некоректний ID обладнання",
            )

        target = await self.equipment_col.find_one({"_id": ObjectId(equipment_id)})
        if not target:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Обладнання не знайдено",
            )

        categories = [doc async for doc in self.categories_col.find({})]
        cat_map = {str(c["_id"]): c.get("name", "Без категорії") for c in categories}

        all_equipment = [doc async for doc in self.equipment_col.find({})]
        all_bookings = [doc async for doc in self.bookings_col.find({})]

        today_iso = date.today().isoformat()
        has_dates = bool(start_date and end_date)
        includes_today = bool(has_dates and start_date <= today_iso <= end_date)

        rented_today_ids: set[str] = set()
        busy_ids: set[str] = set()
        popularity = Counter()

        for b in all_bookings:
            b_status = str(b.get("status", "")).upper()
            b_eq_id = str(b.get("equipment_id", ""))

            if b_status != "CANCELLED":
                popularity[b_eq_id] += 1

            if b_status == "ACTIVE":
                b_start = str(b.get("start_date", ""))[:10]
                b_end = str(b.get("end_date", ""))[:10]
                if b_start and b_end:
                    if self._dates_overlap(today_iso, today_iso, b_start, b_end):
                        rented_today_ids.add(b_eq_id)
                    if has_dates and self._dates_overlap(start_date, end_date, b_start, b_end):
                        busy_ids.add(b_eq_id)

        max_pop = max(popularity.values(), default=0)

        target_id = str(target["_id"])
        target_cat = str(target.get("category_id", ""))
        target_price = float(target.get("daily_price", 0) or 0)
        target_tokens = self._tokenize(self._build_text_blob(target))

        ranked = []
        for cand in all_equipment:
            cand_id = str(cand["_id"])
            if cand_id == target_id:
                continue

            raw_status = str(cand.get("status", "AVAILABLE")).upper()
            if raw_status == "MAINTENANCE":
                continue

            if has_dates:
                if cand_id in busy_ids:
                    continue
                if raw_status == "RENTED" and includes_today and cand_id not in rented_today_ids:
                    continue
                effective_status = "AVAILABLE"
            else:
                if raw_status != "AVAILABLE" or cand_id in rented_today_ids:
                    continue
                effective_status = "AVAILABLE"

            cand_cat = str(cand.get("category_id", ""))
            cand_price = float(cand.get("daily_price", 0) or 0)
            cand_pop = popularity[cand_id]
            cand_tokens = self._tokenize(self._build_text_blob(cand))

            reasons = []

            same_category = cand_cat == target_cat
            cat_score = 45.0 if same_category else 0.0
            if same_category:
                reasons.append("Та сама категорія")

            price_diff = round(cand_price - target_price, 2)
            rel_diff = abs(price_diff) / max(target_price, 1.0)
            price_score = 30.0 * max(0.0, 1.0 - rel_diff)

            if price_diff < 0:
                reasons.append(f"Дешевше на {int(abs(price_diff))} ₴/добу")
            elif rel_diff <= 0.15:
                reasons.append("Схожа цінова категорія")

            pop_score = (cand_pop / max_pop) * 15.0 if max_pop > 0 else 0.0
            if cand_pop >= 2 and max_pop > 0 and (cand_pop / max_pop) >= 0.6:
                reasons.append("Хіт оренди")

            union = target_tokens | cand_tokens
            jaccard = len(target_tokens & cand_tokens) / len(union) if union else 0.0
            text_score = jaccard * 10.0
            if jaccard >= 0.2:
                reasons.append("Схожі характеристики")

            if has_dates:
                reasons.append("Вільний на обрані дати")

            total_score = int(round(min(100.0, cat_score + price_score + pop_score + text_score)))

            ranked.append(
                {
                    "id": cand_id,
                    "name": cand.get("name", ""),
                    "category_id": cand_cat,
                    "category_name": cat_map.get(cand_cat, "Без категорії"),
                    "daily_price": cand_price,
                    "status": effective_status,
                    "description": cand.get("description"),
                    "image_url": cand.get("image_url"),
                    "specs": cand.get("specs") or [],
                    "match_score": total_score,
                    "price_diff": price_diff,
                    "bookings_count": cand_pop,
                    "reasons": reasons[:3],
                }
            )

        if sort_by == AlternativeSortBy.PRICE_ASC:
            ranked.sort(key=lambda item: (item["daily_price"], -item["match_score"]))
        elif sort_by == AlternativeSortBy.PRICE_DESC:
            ranked.sort(key=lambda item: (-item["daily_price"], -item["match_score"]))
        elif sort_by == AlternativeSortBy.POPULAR_DESC:
            ranked.sort(key=lambda item: (-item["bookings_count"], -item["match_score"]))
        elif sort_by == AlternativeSortBy.NAME_ASC:
            ranked.sort(key=lambda item: (item["name"].lower(), -item["match_score"]))
        else:
            ranked.sort(key=lambda item: (item["match_score"], -abs(item["price_diff"])), reverse=True)

        return ranked[:limit]