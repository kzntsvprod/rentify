from __future__ import annotations

import argparse
import asyncio
import calendar
import importlib
import os
import random
import re
import sys
import time as time_mod
import urllib.error
import urllib.request
from collections import defaultdict
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path
from typing import Any, Callable

try:
    from motor.motor_asyncio import AsyncIOMotorClient
except ImportError as exc:
    raise SystemExit(
        "[ERROR] Бібліотека 'motor' не знайдена. Активуйте venv вашого бекенду перед запуском."
    ) from exc

for candidate_path in (Path.cwd(), Path(__file__).resolve().parent):
    if str(candidate_path) not in sys.path:
        sys.path.insert(0, str(candidate_path))

try:
    from dotenv import load_dotenv

    load_dotenv(Path.cwd() / ".env")
    load_dotenv(Path(__file__).resolve().parent / ".env")
except ImportError:
    pass

DEFAULT_PASSWORD = "Rentify123!"
RANDOM_SEED = 42
SUPPORTED_IMAGE_EXTS = (".jpg", ".webp", ".png")
MIN_IMAGE_BYTES = 6 * 1024
MAX_IMAGE_BYTES = 8 * 1024 * 1024
IMAGE_REQUEST_TIMEOUT = 12
SEARCH_DELAY_SEC = 1.0

CLIENTS: list[dict[str, str]] = [
    {"email": "andrii.koval@example.com", "full_name": "Андрій Коваль", "role": "CLIENT"},
    {"email": "olena.melnyk@example.com", "full_name": "Олена Мельник", "role": "CLIENT"},
    {"email": "dmytro.shevchenko@example.com", "full_name": "Дмитро Шевченко", "role": "CLIENT"},
    {"email": "sofia.bondar@example.com", "full_name": "Софія Бондар", "role": "CLIENT"},
    {"email": "bohdan.tkachenko@example.com", "full_name": "Богдан Ткаченко", "role": "CLIENT"},
    {"email": "kateryna.kravets@example.com", "full_name": "Катерина Кравець", "role": "CLIENT"},
]

CLIENT_EMAILS: list[str] = [u["email"] for u in CLIENTS]

CATEGORIES: list[dict[str, str]] = [
    {
        "name": "Ігрові консолі",
        "description": "Стаціонарні та портативні консолі поточного покоління з комплектом геймпадів та ігор.",
    },
    {
        "name": "VR та AR-гарнітури",
        "description": "Автономні й дротові шоломи віртуальної та змішаної реальності з контролерами.",
    },
    {
        "name": "Сімрейсинг та кокпіти",
        "description": "Direct Drive бази, рульові колеса, тензометричні педалі та складні кокпіти.",
    },
    {
        "name": "Дрони та FPV",
        "description": "Квадрокоптери для аерозйомки, компактні дрони до 249 г та FPV-комплекти.",
    },
    {
        "name": "Фото, відео та 360° камери",
        "description": "Повнокадрові кінокамери, бездзеркальні фотоапарати, екшн-камери та камери 360°.",
    },
    {
        "name": "Стабілізатори та оптика",
        "description": "Карбонові трьохосьові гімбали, кишенькові стабілізатори та світлосильні об'єктиви.",
    },
    {
        "name": "Енергетика та автономність",
        "description": "Зарядні станції LiFePO4, портативні сонячні панелі та потужні павербанки PD 100W.",
    },
    {
        "name": "Ігрові ПК та NVIDIA RTX",
        "description": "Потужні робочі та ігрові станції на відеокартах NVIDIA RTX 40-ї серії й eGPU-доки.",
    },
    {
        "name": "Ноутбуки та монітори",
        "description": "Професійні ноутбуки для монтажу, 3D та ігор, а також OLED-монітори високої частоти.",
    },
    {
        "name": "Стрімінг, світло та аудіо",
        "description": "Студійне LED-світло, RGB-трубки, мікрофони для подкастів і бездротові петлички.",
    },
]

EQUIPMENT: list[dict[str, Any]] = [
    {
        "slug": "ps5-pro",
        "image_query": "Sony PlayStation 5 Pro console DualSense product photo",
        "category": "Ігрові консолі",
        "name": "PlayStation 5 Pro 2TB + 2 геймпади DualSense",
        "daily_price": 780.0,
        "description": "Флагманська консоль із 2 TB SSD, 2 бездротовими геймпадами DualSense, кабелем HDMI 2.1, зарядною станцією та захисним кейсом.",
        "status": "AVAILABLE",
        "popularity_weight": 5,
    },
    {
        "slug": "ps5-slim-digital",
        "image_query": "PlayStation 5 Slim Digital Edition console controller",
        "category": "Ігрові консолі",
        "name": "PlayStation 5 Slim Digital + набір хітів",
        "daily_price": 620.0,
        "description": "Компактна версія PS5 Slim 1TB із 2 геймпадами DualSense та встановленими EA FC, Mortal Kombat 1 і It Takes Two.",
        "status": "RENTED",
        "popularity_weight": 4,
    },
    {
        "slug": "xbox-series-x",
        "image_query": "Xbox Series X console controller product",
        "category": "Ігрові консолі",
        "name": "Xbox Series X 1TB + Game Pass Ultimate",
        "daily_price": 650.0,
        "description": "Консоль 4K/120fps, 1 TB NVMe SSD, 2 контролери Xbox Wireless з акумуляторами й активна підписка Game Pass Ultimate.",
        "status": "RENTED",
        "popularity_weight": 3,
    },
    {
        "slug": "nintendo-switch-oled",
        "image_query": "Nintendo Switch OLED white console dock",
        "category": "Ігрові консолі",
        "name": "Nintendo Switch OLED (повний комплект)",
        "daily_price": 450.0,
        "description": "7-дюймовий OLED-екран, док-станція для телевізора, пара Joy-Con, Pro Controller, жорсткий чохол і 4 картриджі для компанії.",
        "status": "AVAILABLE",
        "popularity_weight": 4,
    },
    {
        "slug": "steam-machine-oled",
        "image_query": "Steam Deck OLED 1TB dock gaming console",
        "category": "Ігрові консолі",
        "name": "Steam Machine OLED 1TB + док-станція 4K",
        "daily_price": 600.0,
        "description": "Портативна ігрова платформа з OLED-дисплеєм 90 Гц, швидким NVMe SSD 1TB, док-станцією HDMI та швидкою зарядкою USB-C.",
        "status": "AVAILABLE",
        "popularity_weight": 3,
    },
    {
        "slug": "meta-quest-3",
        "image_query": "Meta Quest 3 VR headset controllers product",
        "category": "VR та AR-гарнітури",
        "name": "Meta Quest 3 512GB + BoboVR S3 Pro",
        "daily_price": 720.0,
        "description": "Шолом змішаної реальності з кольоровим passthrough, ергономічним ремінцем BoboVR із додатковою батареєю та 2 контролерами Touch Plus.",
        "status": "RENTED",
        "popularity_weight": 5,
    },
    {
        "slug": "meta-quest-3s",
        "image_query": "Meta Quest 3S VR headset product photo",
        "category": "VR та AR-гарнітури",
        "name": "Meta Quest 3S 128GB + захисний кейс",
        "daily_price": 490.0,
        "description": "Легкий автономний VR-шолом для знайомства з віртуальною реальністю, активних ігор, тренувань і виїзних демо-зон.",
        "status": "AVAILABLE",
        "popularity_weight": 4,
    },
    {
        "slug": "playstation-vr2",
        "image_query": "Sony PlayStation VR2 headset Sense controllers",
        "category": "VR та AR-гарнітури",
        "name": "PlayStation VR2 (Horizon Edition)",
        "daily_price": 640.0,
        "description": "Два OLED 4K HDR дисплеї, відстеження погляду, вібрація шолома й контролери Sense. Підключається одним кабелем USB-C до PS5.",
        "status": "MAINTENANCE",
        "popularity_weight": 2,
    },
    {
        "slug": "meta-quest-pro",
        "image_query": "Meta Quest Pro VR headset black controllers",
        "category": "VR та AR-гарнітури",
        "name": "Meta Quest Pro 256GB для бізнес-презентацій",
        "daily_price": 890.0,
        "description": "Професійна гарнітура змішаної реальності з відстеженням міміки й очей, зарядною базою та контролерами Touch Pro.",
        "status": "AVAILABLE",
        "popularity_weight": 2,
    },
    {
        "slug": "valve-index-vr",
        "image_query": "Valve Index VR Full Kit headset controllers",
        "category": "VR та AR-гарнітури",
        "name": "Valve Index VR Full Kit (2 базові станції)",
        "daily_price": 950.0,
        "description": "ПК-система віртуальної реальності 144 Гц із точним трекінгом Base Station 2.0 та контролерами Knuckles із трекінгом пальців.",
        "status": "AVAILABLE",
        "popularity_weight": 2,
    },
    {
        "slug": "moza-r5-bundle",
        "image_query": "Moza R5 Racing Bundle direct drive wheel pedals",
        "category": "Сімрейсинг та кокпіти",
        "name": "Moza R5 Direct Drive Racing Bundle 5.5Nm",
        "daily_price": 900.0,
        "description": "Direct Drive база 5.5 Nm, спортивне кермо ES, металеві педалі SR-P Lite з регулюванням жорсткості та посилена струбцина на стіл.",
        "status": "AVAILABLE",
        "popularity_weight": 5,
    },
    {
        "slug": "moza-r12-ks",
        "image_query": "Moza R12 wheelbase KS steering wheel sim racing",
        "category": "Сімрейсинг та кокпіти",
        "name": "Moza R12 Direct Drive + кермо KS Formula",
        "daily_price": 1450.0,
        "description": "Потужна Direct Drive база 12 Nm, штурвал GT/Formula KS з RGB-телеметрією та педалі SR-P із Load Cell датчиком 75 кг.",
        "status": "AVAILABLE",
        "popularity_weight": 3,
    },
    {
        "slug": "fanatec-csl-dd",
        "image_query": "Fanatec CSL DD Ready2Race bundle wheel pedals",
        "category": "Сімрейсинг та кокпіти",
        "name": "Fanatec CSL DD Ready2Race 8Nm Boost Kit",
        "daily_price": 1280.0,
        "description": "База Direct Drive 8 Nm із блоком живлення Boost Kit 180, швидкознімним кермом CSL P1 V2 та педальним блоком. Сумісна з ПК і Xbox.",
        "status": "RENTED",
        "popularity_weight": 4,
    },
    {
        "slug": "logitech-g-pro-wheel",
        "image_query": "Logitech G Pro Racing Wheel direct drive pedals",
        "category": "Сімрейсинг та кокпіти",
        "name": "Logitech G Pro Racing Wheel 11Nm + педалі",
        "daily_price": 1150.0,
        "description": "Direct Drive 11 Nm із тактильною віддачею TRUEFORCE, магнітними пелюстками та тензометричною педаллю гальма. Підтримка ПК і PS5.",
        "status": "AVAILABLE",
        "popularity_weight": 4,
    },
    {
        "slug": "hator-race-cockpit",
        "image_query": "foldable sim racing cockpit seat wheel stand",
        "category": "Сімрейсинг та кокпіти",
        "name": "Кокпіт Hator Race Pro + стійка для керма",
        "daily_price": 520.0,
        "description": "Складна сталева рама з кріслом-ковшем, регулюванням кута педалей і кріпленням під бази Moza, Fanatec та Logitech.",
        "status": "AVAILABLE",
        "popularity_weight": 3,
    },
    {
        "slug": "dji-mavic-3-pro",
        "image_query": "DJI Mavic 3 Pro Cine Combo drone",
        "category": "Дрони та FPV",
        "name": "DJI Mavic 3 Pro Cine Premium Combo",
        "daily_price": 2400.0,
        "description": "Потрійна оптична система Hasselblad 4/3 CMOS, Apple ProRes, пульт DJI RC Pro, 3 акумулятори, зарядний хаб, ND-фільтри та кейс.",
        "status": "AVAILABLE",
        "popularity_weight": 5,
    },
    {
        "slug": "dji-mini-4-pro",
        "image_query": "DJI Mini 4 Pro Fly More Combo drone RC 2",
        "category": "Дрони та FPV",
        "name": "DJI Mini 4 Pro Fly More Combo Plus",
        "daily_price": 1150.0,
        "description": "Ультракомпактний дрон вагою до 249 г, вертикальна зйомка 4K/60 HDR, всенаправлені датчики перешкод, пульт RC 2 і 3 батареї.",
        "status": "AVAILABLE",
        "popularity_weight": 4,
    },
    {
        "slug": "dji-air-3",
        "image_query": "DJI Air 3 Fly More Combo drone",
        "category": "Дрони та FPV",
        "name": "DJI Air 3 Fly More Combo (RC 2 з екраном)",
        "daily_price": 1550.0,
        "description": "Подвійна камера (ширококутна + 3x телеоб'єктив), до 46 хв польоту на батареї, 3 акумулятори, хаб і сумка для перенесення.",
        "status": "RENTED",
        "popularity_weight": 4,
    },
    {
        "slug": "dji-avata-2",
        "image_query": "DJI Avata 2 Fly More Combo Goggles 3 FPV drone",
        "category": "Дрони та FPV",
        "name": "DJI Avata 2 FPV Fly More Combo + Goggles 3",
        "daily_price": 1400.0,
        "description": "Динамічний FPV-дрон із захистом пропелерів, окулярами DJI Goggles 3, контролером RC Motion 3, 3 батареями та картою 256 ГБ.",
        "status": "AVAILABLE",
        "popularity_weight": 3,
    },
    {
        "slug": "fpv-cinewhoop-o3",
        "image_query": "Cinewhoop 3.5 inch FPV drone DJI O3 Air Unit",
        "category": "Дрони та FPV",
        "name": "FPV-дрон Cinewhoop 3.5\" 4K O3 + пульт ELRS",
        "daily_price": 1100.0,
        "description": "Захищений FPV-комплект для плавних прольотів у приміщеннях: відеосистема DJI O3 Air Unit 4K/120, пульт ELRS і 4 LiPo-акумулятори.",
        "status": "MAINTENANCE",
        "popularity_weight": 1,
    },
    {
        "slug": "sony-fx3",
        "image_query": "Sony FX3 Full-Frame Cinema Camera XLR handle",
        "category": "Фото, відео та 360° камери",
        "name": "Sony FX3 Full-Frame Cinema Camera Body",
        "daily_price": 2100.0,
        "description": "Повнокадрова кінокамера 4K/120p 10-bit 4:2:2, XLR-ручка, клітка SmallRig, 3 батареї NP-FZ100 та 2 карти CFexpress Type A.",
        "status": "AVAILABLE",
        "popularity_weight": 5,
    },
    {
        "slug": "sony-a7-iv",
        "image_query": "Sony A7 IV camera 24-70mm f2.8 GM II lens",
        "category": "Фото, відео та 360° камери",
        "name": "Sony A7 IV + об'єктив 24-70mm f/2.8 GM II",
        "daily_price": 1950.0,
        "description": "Універсальний повнокадровий комплект 33 МП для фото та 4K/60 відео: флагманський зум GM II, 2 карти V90, 3 акумулятори та сумка.",
        "status": "RENTED",
        "popularity_weight": 4,
    },
    {
        "slug": "insta360-x4",
        "image_query": "Insta360 X4 8K 360 action camera product",
        "category": "Фото, відео та 360° камери",
        "name": "Insta360 X4 8K + невидима селфі-палка",
        "daily_price": 680.0,
        "description": "Екшн-камера 360° зі зйомкою 8K/30 і 5.7K/60, змінні захисні лінзи, 2 акумулятори, карта microSD 256 ГБ та монопод 114 см.",
        "status": "AVAILABLE",
        "popularity_weight": 5,
    },
    {
        "slug": "insta360-ace-pro-2",
        "image_query": "Insta360 Ace Pro 2 Leica action camera",
        "category": "Фото, відео та 360° камери",
        "name": "Insta360 Ace Pro 2 + набір екшн-кріплень",
        "daily_price": 560.0,
        "description": "Екшн-камера з оптикою Leica, відкидним екраном, нічним режимом PureVideo, магнітними кріпленнями на шолом, груди й кермо.",
        "status": "AVAILABLE",
        "popularity_weight": 3,
    },
    {
        "slug": "gopro-hero13-black",
        "image_query": "GoPro HERO13 Black Creator Edition camera",
        "category": "Фото, відео та 360° камери",
        "name": "GoPro HERO13 Black Creator Edition",
        "daily_price": 540.0,
        "description": "Екшн-камера 5.3K/60 зі стабілізацією HyperSmooth 6.0, ручкою-батареєю Volta, направленим мікрофоном Media Mod і LED-спалахом.",
        "status": "AVAILABLE",
        "popularity_weight": 3,
    },
    {
        "slug": "dji-rs-4-pro",
        "image_query": "DJI RS 4 Pro Combo gimbal stabilizer",
        "category": "Стабілізатори та оптика",
        "name": "Стабілізатор DJI RS 4 Pro Combo (карбон)",
        "daily_price": 760.0,
        "description": "Трьохосьовий карбоновий гімбал із навантаженням до 4.5 кг, мотором Focus Pro, трансмітером відео RavenEye та транспортувальним кейсом.",
        "status": "MAINTENANCE",
        "popularity_weight": 2,
    },
    {
        "slug": "dji-rs-4-mini",
        "image_query": "DJI RS 4 Mini camera gimbal stabilizer",
        "category": "Стабілізатори та оптика",
        "name": "Стабілізатор DJI RS 4 Mini для камер",
        "daily_price": 440.0,
        "description": "Легкий електронний стабілізатор до 2 кг із нативною вертикальною зйомкою для Reels/Shorts, швидким балансуванням і штативом.",
        "status": "AVAILABLE",
        "popularity_weight": 3,
    },
    {
        "slug": "dji-osmo-pocket-3",
        "image_query": "DJI Osmo Pocket 3 Creator Combo camera",
        "category": "Стабілізатори та оптика",
        "name": "Стабілізатор DJI Osmo Pocket 3 Creator Combo",
        "daily_price": 650.0,
        "description": "Кишенькова 1-дюймова 4K/120 камера на механічному гімбалі з мікрофоном DJI Mic 2, ширококутною насадкою та ручкою-акумулятором.",
        "status": "AVAILABLE",
        "popularity_weight": 4,
    },
    {
        "slug": "sony-fe-70-200-gm2",
        "image_query": "Sony FE 70-200mm f2.8 GM OSS II white lens",
        "category": "Стабілізатори та оптика",
        "name": "Об'єктив Sony FE 70-200mm f/2.8 GM OSS II",
        "daily_price": 1200.0,
        "description": "Легкий світлосильний телеоб'єктив G Master для спорту, репортажів і портретів. У комплекті бленда, лапка та захисний фільтр.",
        "status": "AVAILABLE",
        "popularity_weight": 2,
    },
    {
        "slug": "sigma-35mm-f14-art",
        "image_query": "Sigma 35mm f1.4 DG DN Art Sony E lens",
        "category": "Стабілізатори та оптика",
        "name": "Об'єктив Sigma 35mm f/1.4 DG DN Art (Sony E)",
        "daily_price": 580.0,
        "description": "Класичний світлосильний фікс-об'єктив із кінематографічним боке та тихим автофокусом для фото- й відеозйомки в сутінках.",
        "status": "AVAILABLE",
        "popularity_weight": 3,
    },
    {
        "slug": "ecoflow-delta-pro",
        "image_query": "EcoFlow DELTA Pro portable power station",
        "category": "Енергетика та автономність",
        "name": "EcoFlow DELTA Pro 3600Wh (3600 Вт)",
        "daily_price": 2300.0,
        "description": "Високопотужна зарядна станція LiFePO4 на колесах для виїзних зйомок, івентів і резервного живлення офісу. Чиста синусоїда 3600 Вт.",
        "status": "AVAILABLE",
        "popularity_weight": 4,
    },
    {
        "slug": "ecoflow-delta-2-max",
        "image_query": "EcoFlow DELTA 2 Max portable power station",
        "category": "Енергетика та автономність",
        "name": "EcoFlow DELTA 2 Max 2048Wh LiFePO4",
        "daily_price": 1350.0,
        "description": "Зарядна станція 2048 Вт·год із номінальною потужністю 2400 Вт, 4 розетками 220В, 2x USB-C 100W і зарядкою 0–80% за 43 хвилини.",
        "status": "RENTED",
        "popularity_weight": 5,
    },
    {
        "slug": "ecoflow-river-2-pro",
        "image_query": "EcoFlow RIVER 2 Pro portable power station",
        "category": "Енергетика та автономність",
        "name": "EcoFlow RIVER 2 Pro 768Wh (800 Вт)",
        "daily_price": 560.0,
        "description": "Легка портативна станція 7.8 кг на LiFePO4 для ноутбуків, камер, Starlink і роутера. Повна зарядка від мережі за 70 хвилин.",
        "status": "AVAILABLE",
        "popularity_weight": 4,
    },
    {
        "slug": "ecoflow-solar-220w",
        "image_query": "EcoFlow 220W Bifacial portable solar panel",
        "category": "Енергетика та автономність",
        "name": "Сонячна панель EcoFlow 220W Bifacial",
        "daily_price": 380.0,
        "description": "Двостороння складна сонячна панель IP68 із підставкою-чохлом і кабелем XT60 для підзарядки станцій EcoFlow на природі.",
        "status": "AVAILABLE",
        "popularity_weight": 2,
    },
    {
        "slug": "proove-giant-60000",
        "image_query": "Proove Giant 60000mAh 100W power bank",
        "category": "Енергетика та автономність",
        "name": "Павербанк Proove Giant 60000mAh PD 100W",
        "daily_price": 220.0,
        "description": "Надпотужний павербанк на 60 000 мА·год із виходом USB-C PD 100W для живлення ноутбука, LED-ліхтариком і кабелем 100W у комплекті.",
        "status": "AVAILABLE",
        "popularity_weight": 3,
    },
    {
        "slug": "pc-rtx-4090",
        "image_query": "custom workstation gaming PC NVIDIA RTX 4090 liquid cooled",
        "category": "Ігрові ПК та NVIDIA RTX",
        "name": "ПК для 3D та AI: NVIDIA RTX 4090 24GB",
        "daily_price": 2750.0,
        "description": "Робоча станція для Blender, Unreal Engine та локальних LLM: Ryzen 9 7950X, NVIDIA RTX 4090 24GB, 64GB DDR5, 4TB NVMe, рідинне охолодження.",
        "status": "AVAILABLE",
        "popularity_weight": 4,
    },
    {
        "slug": "pc-rtx-4080-super",
        "image_query": "high end gaming PC tower NVIDIA RTX 4080 Super",
        "category": "Ігрові ПК та NVIDIA RTX",
        "name": "ПК для рендеру: NVIDIA RTX 4080 Super",
        "daily_price": 1850.0,
        "description": "Тиха продуктивна система для монтажу 4K/8K і сучасних ігор: Intel Core i7-14700K, NVIDIA RTX 4080 Super 16GB, 64GB DDR5, 2TB SSD.",
        "status": "RENTED",
        "popularity_weight": 4,
    },
    {
        "slug": "pc-sff-rtx-4070-ti",
        "image_query": "compact SFF mini ITX gaming PC RTX 4070",
        "category": "Ігрові ПК та NVIDIA RTX",
        "name": "Ігровий ПК Cyber Compact: NVIDIA RTX 4070 Ti Super",
        "daily_price": 1350.0,
        "description": "Компактний SFF-корпус із ручкою для перевезення на буткемпи: Ryzen 7 7800X3D, RTX 4070 Ti Super 16GB, 32GB DDR5, 2TB NVMe.",
        "status": "AVAILABLE",
        "popularity_weight": 3,
    },
    {
        "slug": "egpu-rtx-4070-super",
        "image_query": "external GPU eGPU enclosure Thunderbolt NVIDIA RTX",
        "category": "Ігрові ПК та NVIDIA RTX",
        "name": "Зовнішня відеокарта eGPU NVIDIA RTX 4070 Super",
        "daily_price": 950.0,
        "description": "Зовнішній графічний док із підключенням Thunderbolt 4 / USB4, вбудованим БЖ 650W та жорстким кейсом для прискорення ноутбука.",
        "status": "MAINTENANCE",
        "popularity_weight": 1,
    },
    {
        "slug": "hator-streaming-pc",
        "image_query": "streaming gaming PC RGB case desktop setup",
        "category": "Ігрові ПК та NVIDIA RTX",
        "name": "Стрімінг-ПК Hator Studio RTX 4070 + 4K Capture",
        "daily_price": 1250.0,
        "description": "Готова станція для трансляцій із картою захоплення 4K/60, відеокартою NVIDIA RTX 4070, 32GB RAM і периферією Hator у комплекті.",
        "status": "AVAILABLE",
        "popularity_weight": 3,
    },
    {
        "slug": "laptop-creator-rtx-4090",
        "image_query": "ASUS ProArt StudioBook 16 RTX 4090 creator laptop",
        "category": "Ноутбуки та монітори",
        "name": "Ноутбук Creator Studio 16\" Mini-LED RTX 4090",
        "daily_price": 2200.0,
        "description": "Мобільна робоча станція: 16\" Mini-LED 100% DCI-P3, Intel Core i9, NVIDIA RTX 4090 Laptop 16GB, 64GB RAM, 2TB SSD та зарядка GaN.",
        "status": "AVAILABLE",
        "popularity_weight": 5,
    },
    {
        "slug": "asus-rog-zephyrus-g16",
        "image_query": "ASUS ROG Zephyrus G16 2024 OLED gaming laptop",
        "category": "Ноутбуки та монітори",
        "name": "Ноутбук ASUS ROG Zephyrus G16 OLED RTX 4080",
        "daily_price": 1750.0,
        "description": "Тонкий алюмінієвий ноутбук із OLED-екраном 240 Гц, RTX 4080 12GB, 32GB LPDDR5X і 2TB SSD для ігор, 3D та виїзних презентацій.",
        "status": "RENTED",
        "popularity_weight": 4,
    },
    {
        "slug": "macbook-pro-16-m3-max",
        "image_query": "Apple MacBook Pro 16 M3 Max Space Black laptop",
        "category": "Ноутбуки та монітори",
        "name": "Ноутбук MacBook Pro 16\" M3 Max 48GB / 1TB",
        "daily_price": 1950.0,
        "description": "Еталонна автономність і монтаж ProRes на майданчику: 16-ядерний CPU, 40-ядерний GPU, 48GB Unified Memory, дисплей Liquid Retina XDR.",
        "status": "AVAILABLE",
        "popularity_weight": 4,
    },
    {
        "slug": "lg-ultragear-32-oled",
        "image_query": "LG UltraGear 32GS95UE 32 inch 4K OLED monitor",
        "category": "Ноутбуки та монітори",
        "name": "Монітор LG UltraGear 32\" 4K OLED 240Hz",
        "daily_price": 820.0,
        "description": "Професійний ігровий та кольорокорекційний 32-дюймовий OLED-монітор 4K 240 Гц (0.03 мс), HDMI 2.1, DisplayPort і транспортувальна коробка.",
        "status": "AVAILABLE",
        "popularity_weight": 3,
    },
    {
        "slug": "asus-zenscreen-16-oled",
        "image_query": "ASUS ZenScreen MQ16AH 16 inch OLED portable monitor",
        "category": "Ноутбуки та монітори",
        "name": "Портативний монітор ASUS ZenScreen 16\" OLED",
        "daily_price": 390.0,
        "description": "Ультратонкий зовнішній OLED-дисплей із підключенням по одному кабелю USB-C або mini-HDMI, чохлом-підставкою й точним охопленням DCI-P3.",
        "status": "AVAILABLE",
        "popularity_weight": 3,
    },
    {
        "slug": "aputure-amaran-200d-s",
        "image_query": "Aputure Amaran 200d S LED studio video light",
        "category": "Стрімінг, світло та аудіо",
        "name": "LED-світло Aputure Amaran 200d S + софтбокс",
        "daily_price": 520.0,
        "description": "Потужний студійний моноблок 200 Вт (5600K, CRI 96+) з байонетом Bowens, октабоксом 90 см, стійкою 2.6 м та керуванням через Sidus Link.",
        "status": "AVAILABLE",
        "popularity_weight": 4,
    },
    {
        "slug": "aputure-amaran-pt4c",
        "image_query": "Aputure Amaran PT4c RGB LED pixel tube light",
        "category": "Стрімінг, світло та аудіо",
        "name": "LED-трубки Aputure Amaran PT4c RGB (2 шт.)",
        "daily_price": 640.0,
        "description": "Дві акумуляторні піксельні RGBWW LED-трубки 120 см для кліпів, інтерв'ю та кіберпанк-сцен. У комплекті магнітні тримачі, стійки й кейс.",
        "status": "AVAILABLE",
        "popularity_weight": 3,
    },
    {
        "slug": "shure-mv7-plus",
        "image_query": "Shure MV7+ podcast microphone USB XLR",
        "category": "Стрімінг, світло та аудіо",
        "name": "Мікрофон Shure MV7+ USB-C/XLR для подкастів",
        "daily_price": 340.0,
        "description": "Динамічний мікрофон із вбудованим DSP-шумозаглушенням, сенсорною панеллю LED, пантографом на стіл, кабелями USB-C і XLR.",
        "status": "AVAILABLE",
        "popularity_weight": 4,
    },
    {
        "slug": "dji-mic-2",
        "image_query": "DJI Mic 2 wireless lavalier microphone charging case",
        "category": "Стрімінг, світло та аудіо",
        "name": "Радіосистема DJI Mic 2 (2 петлички + кейс)",
        "daily_price": 480.0,
        "description": "Бездротова аудіосистема 32-bit float із внутрішнім записом, інтелектуальним шумодавом, 2 передавачами, приймачем і адаптерами Type-C/Lightning.",
        "status": "AVAILABLE",
        "popularity_weight": 5,
    },
    {
        "slug": "key-light-air-mixer",
        "image_query": "Elgato Key Light Air streaming LED panel desk",
        "category": "Стрімінг, світло та аудіо",
        "name": "Світлова панель Key Light Air + аудіомікшер",
        "daily_price": 320.0,
        "description": "Настільний комплект стрімера: регульоване м'яке світло 2900–7000K на телескопічній стійці та 4-канальний USB-аудіоінтерфейс.",
        "status": "MAINTENANCE",
        "popularity_weight": 1,
    },
]

def resolve_images_dir(explicit_dir: str | None) -> Path:
    if explicit_dir:
        return Path(explicit_dir).expanduser().resolve()

    env_dir = os.getenv("SEED_IMAGES_DIR")
    if env_dir:
        return Path(env_dir).expanduser().resolve()

    search_roots = [
        Path.cwd().parent / "frontend" / "public",
        Path.cwd() / "frontend" / "public",
        Path(__file__).resolve().parent.parent / "frontend" / "public",
        Path.cwd() / "public",
    ]
    for public_dir in search_roots:
        if public_dir.exists() and public_dir.is_dir():
            return (public_dir / "equipment").resolve()

    return (Path.cwd().parent / "frontend" / "public" / "equipment").resolve()


def find_existing_local_image(images_dir: Path, slug: str) -> Path | None:
    for ext in SUPPORTED_IMAGE_EXTS:
        candidate = images_dir / f"{slug}{ext}"
        if candidate.is_file() and candidate.stat().st_size >= MIN_IMAGE_BYTES:
            return candidate
    return None


def detect_image_extension(data: bytes) -> str | None:
    if len(data) < MIN_IMAGE_BYTES or len(data) > MAX_IMAGE_BYTES:
        return None
    if data[:3] == b"\xff\xd8\xff":
        return ".jpg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return ".png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    return None


def download_valid_image(url: str) -> tuple[bytes, str] | None:
    if not url or not url.startswith(("http://", "https://")):
        return None

    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/131.0.0.0 Safari/537.36"
        ),
        "Accept": "image/webp,image/png,image/jpeg,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
    }
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=IMAGE_REQUEST_TIMEOUT) as resp:
            if getattr(resp, "status", 200) >= 400:
                return None
            data = resp.read(MAX_IMAGE_BYTES + 1)
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        return None

    ext = detect_image_extension(data)
    if not ext:
        return None
    return data, ext


def load_ddgs_class():
    for module_name in ("ddgs", "duckduckgo_search"):
        try:
            mod = importlib.import_module(module_name)
            cls = getattr(mod, "DDGS", None)
            if cls is not None:
                return cls
        except ImportError:
            continue
    return None


def rank_image_candidates(results: list[dict[str, Any]]) -> list[str]:
    scored: list[tuple[int, str]] = []
    seen: set[str] = set()

    for res in results:
        url = str(res.get("image") or "").strip()
        if not url or url in seen:
            continue
        seen.add(url)

        score = 0
        width = int(res.get("width") or 0)
        height = int(res.get("height") or 0)
        if width >= 600 and height >= 400:
            score += 30
        elif width >= 400 and height >= 300:
            score += 15
        elif 0 < width < 250 or 0 < height < 250:
            score -= 30

        if width > 0 and height > 0:
            ratio = width / height
            if 0.75 <= ratio <= 2.0:
                score += 20
            else:
                score -= 15

        lower_url = url.lower()
        if any(bad in lower_url for bad in ("svg", "gif", "favicon", "logo", "banner")):
            score -= 25
        if any(ext in lower_url for ext in (".jpg", ".jpeg", ".webp", ".png")):
            score += 10

        scored.append((score, url))

    scored.sort(key=lambda pair: pair[0], reverse=True)
    return [url for _, url in scored]


def fetch_equipment_images(
        images_dir: Path,
        force_redownload: bool = False,
        skip_download: bool = False,
) -> dict[str, str | None]:
    image_urls: dict[str, str | None] = {}

    if skip_download:
        reused = 0
        for item in EQUIPMENT:
            existing = find_existing_local_image(images_dir, item["slug"])
            if existing:
                image_urls[item["name"]] = f"/equipment/{existing.name}"
                reused += 1
            else:
                image_urls[item["name"]] = None
        print(f"[INFO] Скачування фото пропущено (--skip-images). Локально знайдено: {reused}/{len(EQUIPMENT)}")
        return image_urls

    ddgs_cls = load_ddgs_class()
    if ddgs_cls is None:
        print(
            "[WARN] Пакет 'ddgs' не встановлено — автоскачування фото пропущено.\n"
            "       Встановіть його командою: pip install ddgs\n"
            "       і запустіть: python seed_db.py --only-images"
        )
        for item in EQUIPMENT:
            existing = find_existing_local_image(images_dir, item["slug"])
            image_urls[item["name"]] = f"/equipment/{existing.name}" if existing else None
        return image_urls

    images_dir.mkdir(parents=True, exist_ok=True)
    print(f"[INFO] Папка для фото: {images_dir}")

    total = len(EQUIPMENT)
    downloaded_count = 0
    reused_count = 0
    failed_count = 0

    for idx, item in enumerate(EQUIPMENT, start=1):
        slug = item["slug"]
        name = item["name"]

        if not force_redownload:
            existing = find_existing_local_image(images_dir, slug)
            if existing:
                image_urls[name] = f"/equipment/{existing.name}"
                reused_count += 1
                continue

        if force_redownload:
            for ext in SUPPORTED_IMAGE_EXTS:
                old_file = images_dir / f"{slug}{ext}"
                if old_file.exists():
                    old_file.unlink()

        query = item["image_query"]
        saved_path: Path | None = None

        try:
            with ddgs_cls() as ddgs:
                raw_results = list(ddgs.images(query, max_results=10))
        except Exception as exc:
            print(f"[{idx:02d}/{total}] WARN  Пошук не вдався для '{slug}': {exc}")
            raw_results = []

        for url in rank_image_candidates(raw_results)[:8]:
            result = download_valid_image(url)
            if result is None:
                continue
            data, ext = result
            target_path = images_dir / f"{slug}{ext}"
            target_path.write_bytes(data)
            saved_path = target_path
            break

        if saved_path is not None:
            image_urls[name] = f"/equipment/{saved_path.name}"
            downloaded_count += 1
            size_kb = saved_path.stat().st_size // 1024
            print(f"[{idx:02d}/{total}] OK    {saved_path.name} ({size_kb} KB)")
        else:
            image_urls[name] = None
            failed_count += 1
            print(f"[{idx:02d}/{total}] MISS  {slug} (залишено None -> спрацює EquipmentFallbackArt)")

        time_mod.sleep(SEARCH_DELAY_SEC)

    print(
        f"[INFO] Фото готові: завантажено={downloaded_count}, "
        f"вже були локально={reused_count}, без фото={failed_count}"
    )
    return image_urls

def resolve_password_hasher() -> Callable[[str], str]:
    for mod_name in ("app.security", "src.security", "backend.app.security", "security"):
        try:
            mod = importlib.import_module(mod_name)
            fn = getattr(mod, "hash_password", None)
            if callable(fn):
                print(f"[INFO] Хешування паролів: {mod_name}.hash_password")
                return fn
        except Exception:
            continue

    try:
        from passlib.context import CryptContext

        ctx = CryptContext(schemes=["bcrypt"], deprecated="auto")
        print("[INFO] Хешування паролів: passlib (bcrypt)")
        return ctx.hash
    except Exception:
        pass

    try:
        import bcrypt

        print("[INFO] Хешування паролів: bcrypt")
        return lambda pw: bcrypt.hashpw(pw.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
    except Exception as exc:
        raise RuntimeError(
            "Не вдалося знайти hash_password, passlib або bcrypt. "
            "Запустіть скрипт із кореня бекенду в активованому venv."
        ) from exc


def shift_month(base: date, months_ago: int) -> tuple[int, int, int]:
    total_months = base.year * 12 + (base.month - 1) - months_ago
    year, month_idx = divmod(total_months, 12)
    month = month_idx + 1
    days_in_month = calendar.monthrange(year, month)[1]
    return year, month, days_in_month


def dates_overlap(start_a: date, end_a: date, start_b: date, end_b: date) -> bool:
    return start_a <= end_b and end_a >= start_b


def calc_total_price(daily_price: float, start_date: date, end_date: date) -> float:
    days = (end_date - start_date).days + 1
    return round(daily_price * days, 2)


def client_at(index: int) -> str:
    return CLIENT_EMAILS[index % len(CLIENT_EMAILS)]


def build_demo_bookings(today: date) -> list[dict[str, Any]]:
    rng = random.Random(RANDOM_SEED)
    specs: list[dict[str, Any]] = []
    occupied: dict[str, list[tuple[date, date]]] = defaultdict(list)

    def is_free(eq_name: str, start: date, end: date) -> bool:
        return not any(dates_overlap(start, end, a, b) for a, b in occupied[eq_name])

    def reserve(spec: dict[str, Any]) -> None:
        if spec["status"] != "CANCELLED":
            occupied[spec["equipment"]].append((spec["start_date"], spec["end_date"]))
        specs.append(spec)

    rented_items = [item for item in EQUIPMENT if item["status"] == "RENTED"]
    issued_offsets = [
        (-2, 2),
        (-1, 3),
        (0, 4),
        (-3, 1),
        (-1, 5),
        (-2, 3),
        (0, 3),
        (-1, 2),
        (-2, 4),
    ]
    for idx, item in enumerate(rented_items):
        s_off, e_off = issued_offsets[idx % len(issued_offsets)]
        reserve(
            {
                "equipment": item["name"],
                "client": client_at(idx),
                "start_date": today + timedelta(days=s_off),
                "end_date": today + timedelta(days=e_off),
                "status": "ACTIVE",
                "issued": True,
                "actual_return_date": None,
            }
        )

    upcoming_targets = [
        ("PlayStation 5 Pro 2TB + 2 геймпади DualSense", 2, 5, 0),
        ("DJI Mavic 3 Pro Cine Premium Combo", 3, 6, 1),
        ("Moza R5 Direct Drive Racing Bundle 5.5Nm", 2, 4, 2),
        ("Ноутбук Creator Studio 16\" Mini-LED RTX 4090", 4, 8, 3),
        ("Insta360 X4 8K + невидима селфі-палка", 5, 7, 4),
        ("EcoFlow RIVER 2 Pro 768Wh (800 Вт)", 6, 10, 5),
    ]
    for eq_name, s_off, e_off, client_idx in upcoming_targets:
        start = today + timedelta(days=s_off)
        end = today + timedelta(days=e_off)
        if is_free(eq_name, start, end):
            reserve(
                {
                    "equipment": eq_name,
                    "client": client_at(client_idx),
                    "start_date": start,
                    "end_date": end,
                    "status": "ACTIVE",
                    "issued": False,
                    "actual_return_date": None,
                }
            )

    monthly_plan = [
        (6, 7, 1, False),
        (5, 9, 1, False),
        (4, 12, 1, False),
        (3, 10, 1, False),
        (2, 18, 1, True),
        (1, 13, 1, False),
    ]

    weighted_pool = [
        item for item in EQUIPMENT for _ in range(int(item.get("popularity_weight", 2)))
    ]
    high_ticket_pool = [
        item
        for item in EQUIPMENT
        if item["daily_price"] >= 1100.0
        for _ in range(int(item.get("popularity_weight", 2)))
    ]

    for months_ago, completed_target, cancelled_target, is_peak_month in monthly_plan:
        year, month, days_in_month = shift_month(today, months_ago)

        added = 0
        attempts = 0
        while added < completed_target and attempts < completed_target * 12:
            attempts += 1
            pool = high_ticket_pool if (is_peak_month and added < 10) else weighted_pool
            item = rng.choice(pool)
            eq_name = item["name"]

            duration = rng.randint(3, 6) if is_peak_month else rng.randint(2, 5)
            max_start_day = max(1, days_in_month - duration)
            start_day = rng.randint(1, max_start_day)
            start = date(year, month, start_day)
            end = start + timedelta(days=duration - 1)

            if end >= today:
                end = today - timedelta(days=1)
                start = min(start, end)
            if not is_free(eq_name, start, end):
                continue

            actual_ret = (
                end - timedelta(days=1) if (duration >= 4 and rng.random() < 0.15) else end
            )
            reserve(
                {
                    "equipment": eq_name,
                    "client": rng.choice(CLIENT_EMAILS),
                    "start_date": start,
                    "end_date": end,
                    "status": "COMPLETED",
                    "issued": True,
                    "actual_return_date": actual_ret.isoformat(),
                }
            )
            added += 1

        for _ in range(cancelled_target):
            item = rng.choice(EQUIPMENT)
            duration = rng.randint(2, 4)
            start_day = rng.randint(1, max(1, days_in_month - duration))
            start = date(year, month, start_day)
            end = start + timedelta(days=duration - 1)
            if end >= today:
                end = today - timedelta(days=1)
                start = min(start, end)
            reserve(
                {
                    "equipment": item["name"],
                    "client": rng.choice(CLIENT_EMAILS),
                    "start_date": start,
                    "end_date": end,
                    "status": "CANCELLED",
                    "issued": False,
                    "actual_return_date": None,
                }
            )

    if today.day >= 5:
        curr_completed_pool = [
            "PlayStation 5 Pro 2TB + 2 геймпади DualSense",
            "DJI Mini 4 Pro Fly More Combo Plus",
            "Sony FX3 Full-Frame Cinema Camera Body",
            "Радіосистема DJI Mic 2 (2 петлички + кейс)",
        ]
        for idx, eq_name in enumerate(curr_completed_pool):
            start_day = max(1, min(today.day - 3, 1 + idx * 2))
            start = date(today.year, today.month, start_day)
            end = min(today - timedelta(days=1), start + timedelta(days=2))
            if start <= end and is_free(eq_name, start, end):
                reserve(
                    {
                        "equipment": eq_name,
                        "client": client_at(idx + 2),
                        "start_date": start,
                        "end_date": end,
                        "status": "COMPLETED",
                        "issued": True,
                        "actual_return_date": end.isoformat(),
                    }
                )

    reserve(
        {
            "equipment": "Nintendo Switch OLED (повний комплект)",
            "client": client_at(5),
            "start_date": today + timedelta(days=4),
            "end_date": today + timedelta(days=6),
            "status": "CANCELLED",
            "issued": False,
            "actual_return_date": None,
        }
    )

    specs.sort(key=lambda b: (b["start_date"], b["equipment"]))
    return specs

async def seed_database(
        mongo_uri: str,
        db_name: str,
        password: str,
        images_dir: Path,
        wipe: bool,
        skip_clients: bool,
        skip_bookings: bool,
        skip_images: bool,
        update_images: bool,
        force_images: bool,
        only_images: bool,
        dry_run: bool,
) -> None:
    today = date.today()
    booking_specs = [] if (skip_bookings or only_images) else build_demo_bookings(today)

    if dry_run:
        eq_by_status = defaultdict(int)
        existing_local_imgs = 0
        for item in EQUIPMENT:
            eq_by_status[item["status"]] += 1
            if find_existing_local_image(images_dir, item["slug"]):
                existing_local_imgs += 1

        eq_price = {item["name"]: item["daily_price"] for item in EQUIPMENT}
        monthly_preview: dict[str, dict[str, Any]] = defaultdict(
            lambda: {"revenue": 0.0, "count": 0}
        )
        bk_by_status = defaultdict(int)
        for spec in booking_specs:
            bk_by_status[spec["status"]] += 1
            if spec["status"] != "CANCELLED":
                m_key = spec["start_date"].isoformat()[:7]
                monthly_preview[m_key]["revenue"] += calc_total_price(
                    eq_price[spec["equipment"]], spec["start_date"], spec["end_date"]
                )
                monthly_preview[m_key]["count"] += 1

        print("=== DRY-RUN (жодних змін у MongoDB та файлах не внесено) ===")
        print(f"Цільова БД:     {db_name} ({mongo_uri})")
        print(f"Папка фото:     {images_dir} (вже локально: {existing_local_imgs}/{len(EQUIPMENT)})")
        print(f"Пакет ddgs:     {'встановлено' if load_ddgs_class() else 'НЕ встановлено (pip install ddgs)'}")
        if only_images:
            print("Режим:          лише скачування та оновлення image_url у БД (--only-images)")
            return

        print(f"Клієнтів:       {0 if skip_clients else len(CLIENTS)} (ADMIN/MANAGER не створюються)")
        print(f"Категорій:      {len(CATEGORIES)}")
        print(
            f"Девайсів:       {len(EQUIPMENT)} "
            f"(AVAILABLE={eq_by_status['AVAILABLE']}, "
            f"RENTED={eq_by_status['RENTED']}, "
            f"MAINTENANCE={eq_by_status['MAINTENANCE']})"
        )
        print(
            f"Бронювань:      {len(booking_specs)} "
            f"(COMPLETED={bk_by_status['COMPLETED']}, "
            f"ACTIVE={bk_by_status['ACTIVE']}, "
            f"CANCELLED={bk_by_status['CANCELLED']})"
        )
        if monthly_preview:
            print("\nПопередня динаміка виручки по місяцях:")
            peak_rev = max(v["revenue"] for v in monthly_preview.values())
            for m_key, vals in sorted(monthly_preview.items()):
                tag = "  <-- ПІК" if vals["revenue"] == peak_rev else ""
                print(
                    f"  {m_key}: {vals['revenue']:>10,.0f} ₴  ({vals['count']:>2} ор.){tag}"
                )
        return

    image_map = await asyncio.to_thread(
        fetch_equipment_images,
        images_dir,
        force_images,
        skip_images,
    )

    client = AsyncIOMotorClient(mongo_uri, serverSelectionTimeoutMS=10_000)
    db = client[db_name]

    users_col = db["users"]
    categories_col = db["categories"]
    equipment_col = db["equipment"]
    bookings_col = db["bookings"]

    try:
        await client.admin.command("ping")
        print(f"[OK]   Підключено до MongoDB (БД: '{db_name}')")

        if only_images:
            updated_eq = 0
            not_found_eq = 0
            for item in EQUIPMENT:
                pattern = f"^{re.escape(item['name'].strip())}$"
                existing = await equipment_col.find_one(
                    {"name": {"$regex": pattern, "$options": "i"}}
                )
                if not existing:
                    not_found_eq += 1
                    continue

                new_url = image_map.get(item["name"])
                if new_url and existing.get("image_url") != new_url:
                    await equipment_col.update_one(
                        {"_id": existing["_id"]},
                        {"$set": {"image_url": new_url}},
                    )
                    updated_eq += 1

            print(
                f"\n=== ОНОВЛЕННЯ ФОТО ЗАВЕРШЕНО ===\n"
                f"Оновлено image_url у БД: {updated_eq} "
                f"(не знайдено в БД: {not_found_eq})"
            )
            return

        password_hash = None
        if not skip_clients:
            hash_password = resolve_password_hasher()
            password_hash = hash_password(password)

        if wipe:
            tasks = [
                bookings_col.delete_many({}),
                equipment_col.delete_many({}),
                categories_col.delete_many({}),
            ]
            if not skip_clients:
                tasks.append(users_col.delete_many({"role": "CLIENT"}))
            await asyncio.gather(*tasks)
            print(
                "[WIPE] Очищено bookings, equipment, categories та CLIENT-акаунти "
                "(ADMIN/MANAGER збережено)"
            )

        client_map: dict[str, dict[str, Any]] = {}
        created_clients = 0
        if not skip_clients:
            for u in CLIENTS:
                email = u["email"].strip().lower()
                existing = await users_col.find_one({"email": email})
                if existing:
                    client_map[email] = existing
                    continue

                doc = {
                    "email": email,
                    "full_name": u["full_name"].strip(),
                    "password_hash": password_hash,
                    "role": "CLIENT",
                    "created_at": datetime.now(timezone.utc)
                                  - timedelta(days=random.Random(email).randint(30, 210)),
                }
                res = await users_col.insert_one(doc)
                doc["_id"] = res.inserted_id
                client_map[email] = doc
                created_clients += 1
        else:
            async for doc in users_col.find({"role": "CLIENT"}):
                client_map[str(doc.get("email", "")).lower()] = doc

        cat_map: dict[str, str] = {}
        created_cats = 0
        for cat in CATEGORIES:
            pattern = f"^{re.escape(cat['name'].strip())}$"
            existing = await categories_col.find_one(
                {"name": {"$regex": pattern, "$options": "i"}}
            )
            if existing:
                cat_map[cat["name"]] = str(existing["_id"])
                continue

            doc = {
                "name": cat["name"].strip(),
                "description": cat["description"].strip(),
            }
            res = await categories_col.insert_one(doc)
            cat_map[cat["name"]] = str(res.inserted_id)
            created_cats += 1

        eq_map: dict[str, dict[str, Any]] = {}
        created_eq = 0
        updated_img_count = 0
        for item in EQUIPMENT:
            img_url = image_map.get(item["name"])
            pattern = f"^{re.escape(item['name'].strip())}$"
            existing = await equipment_col.find_one(
                {"name": {"$regex": pattern, "$options": "i"}}
            )
            if existing:
                if img_url and (update_images or not existing.get("image_url")):
                    if existing.get("image_url") != img_url:
                        await equipment_col.update_one(
                            {"_id": existing["_id"]},
                            {"$set": {"image_url": img_url}},
                        )
                        existing["image_url"] = img_url
                        updated_img_count += 1
                eq_map[item["name"]] = existing
                continue

            doc = {
                "name": item["name"].strip(),
                "category_id": cat_map[item["category"]],
                "daily_price": round(float(item["daily_price"]), 2),
                "description": item["description"].strip(),
                "image_url": img_url,
                "status": item["status"],
            }
            res = await equipment_col.insert_one(doc)
            doc["_id"] = res.inserted_id
            eq_map[item["name"]] = doc
            created_eq += 1

        created_bookings = 0
        skipped_bookings = 0
        fallback_clients = list(client_map.values())

        if not skip_bookings and not fallback_clients:
            print("[WARN] Немає жодного CLIENT у БД — бронювання пропущено.")

        if not skip_bookings and fallback_clients:
            for idx, spec in enumerate(booking_specs):
                eq = eq_map.get(spec["equipment"])
                user = client_map.get(spec["client"]) or fallback_clients[idx % len(fallback_clients)]
                if not eq or not user:
                    skipped_bookings += 1
                    continue

                eq_id = str(eq["_id"])
                user_id = str(user["_id"])
                start_iso = spec["start_date"].isoformat()
                end_iso = spec["end_date"].isoformat()

                duplicate = await bookings_col.find_one(
                    {
                        "equipment_id": eq_id,
                        "user_id": user_id,
                        "start_date": start_iso,
                        "end_date": end_iso,
                    }
                )
                if duplicate:
                    skipped_bookings += 1
                    continue

                if spec["status"] == "ACTIVE":
                    overlap = await bookings_col.find_one(
                        {
                            "equipment_id": eq_id,
                            "status": "ACTIVE",
                            "start_date": {"$lte": end_iso},
                            "end_date": {"$gte": start_iso},
                        }
                    )
                    if overlap:
                        skipped_bookings += 1
                        continue

                created_dt = datetime.combine(
                    spec["start_date"] - timedelta(days=2),
                    time(10, 15),
                    tzinfo=timezone.utc,
                )
                issued_dt = (
                    datetime.combine(spec["start_date"], time(11, 30), tzinfo=timezone.utc)
                    if spec["issued"]
                    else None
                )

                booking_doc = {
                    "user_id": user_id,
                    "user_full_name": user.get("full_name", "Клієнт"),
                    "user_email": user.get("email", ""),
                    "equipment_id": eq_id,
                    "equipment_name": eq["name"],
                    "start_date": start_iso,
                    "end_date": end_iso,
                    "total_price": calc_total_price(
                        float(eq["daily_price"]), spec["start_date"], spec["end_date"]
                    ),
                    "status": spec["status"],
                    "issued_at": issued_dt,
                    "actual_return_date": spec["actual_return_date"],
                    "created_at": created_dt,
                }
                await bookings_col.insert_one(booking_doc)
                created_bookings += 1

        total_users, total_clients, total_cats, total_eq, total_eq_img, total_bk = (
            await asyncio.gather(
                users_col.count_documents({}),
                users_col.count_documents({"role": "CLIENT"}),
                categories_col.count_documents({}),
                equipment_col.count_documents({}),
                equipment_col.count_documents({"image_url": {"$ne": None}}),
                bookings_col.count_documents({}),
            )
        )

        print("\n=== НАПОВНЕННЯ ЗАВЕРШЕНО ===")
        print(
            f"Клієнти:     +{created_clients:<3} "
            f"(клієнтів у БД: {total_clients}, усього юзерів: {total_users})"
        )
        print(f"Категорії:   +{created_cats:<3} (усього в БД: {total_cats})")
        print(
            f"Девайси:     +{created_eq:<3} "
            f"(усього в БД: {total_eq}, із фото: {total_eq_img}, оновлено фото: {updated_img_count})"
        )
        print(
            f"Бронювання:  +{created_bookings:<3} "
            f"(пропущено: {skipped_bookings}, усього в БД: {total_bk})"
        )

        if not skip_clients:
            print(f"\nПароль для створених клієнтів: {password}")
            for c in CLIENTS:
                print(f"  CLIENT: {c['email']} ({c['full_name']})")
    finally:
        client.close()


def main() -> None:
    default_uri = (
            os.getenv("MONGO_URI")
            or os.getenv("MONGODB_URI")
            or os.getenv("MONGODB_URL")
            or os.getenv("MONGO_URL")
            or "mongodb://localhost:27017"
    )
    default_db = (
            os.getenv("MONGO_DB")
            or os.getenv("MONGO_DB_NAME")
            or os.getenv("MONGODB_DB")
            or os.getenv("DB_NAME")
            or os.getenv("DATABASE_NAME")
            or "rentify"
    )

    parser = argparse.ArgumentParser(
        description="Seed MongoDB + автоскачування фото для проєкту Rentify"
    )
    parser.add_argument("--mongo-uri", default=default_uri, help="URI підключення до MongoDB")
    parser.add_argument("--db-name", default=default_db, help="Назва бази даних MongoDB")
    parser.add_argument(
        "--password",
        default=DEFAULT_PASSWORD,
        help=f"Пароль для тестових клієнтів (за замовчуванням: {DEFAULT_PASSWORD})",
    )
    parser.add_argument(
        "--images-dir",
        default=None,
        help="Шлях до папки збереження фото (за замовчуванням автопошук frontend/public/equipment)",
    )
    parser.add_argument(
        "--wipe",
        action="store_true",
        help="Очистити bookings, equipment, categories та CLIENT-акаунти (ADMIN і MANAGER не видаляються)",
    )
    parser.add_argument(
        "--skip-clients",
        action="store_true",
        help="Не створювати тестових клієнтів (використати наявних CLIENT у БД)",
    )
    parser.add_argument(
        "--skip-bookings",
        action="store_true",
        help="Наповнити лише каталог без історії бронювань",
    )
    parser.add_argument(
        "--skip-images",
        action="store_true",
        help="Не скачувати нові фото (підхопить уже збережені в папці, якщо є)",
    )
    parser.add_argument(
        "--update-images",
        action="store_true",
        help="Оновити image_url у БД навіть для вже наявних девайсів",
    )
    parser.add_argument(
        "--force-images",
        action="store_true",
        help="Примусово перекачати всі фото заново, навіть якщо файли вже є локально",
    )
    parser.add_argument(
        "--only-images",
        action="store_true",
        help="Тільки докачати відсутні фото та оновити image_url у БД (не чіпає інші дані)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Показати шлях до папки фото, статистику та виручку без запису в БД",
    )
    args = parser.parse_args()

    images_dir = resolve_images_dir(args.images_dir)

    asyncio.run(
        seed_database(
            mongo_uri=args.mongo_uri,
            db_name=args.db_name,
            password=args.password,
            images_dir=images_dir,
            wipe=args.wipe,
            skip_clients=args.skip_clients,
            skip_bookings=args.skip_bookings,
            skip_images=args.skip_images,
            update_images=args.update_images,
            force_images=args.force_images,
            only_images=args.only_images,
            dry_run=args.dry_run,
        )
    )


if __name__ == "__main__":
    main()