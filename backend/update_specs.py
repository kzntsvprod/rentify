import argparse
import asyncio
import os
import re
from pathlib import Path
from motor.motor_asyncio import AsyncIOMotorClient

try:
    from dotenv import load_dotenv
    load_dotenv(Path.cwd() / ".env")
except ImportError:
    pass


def s(pairs: list[tuple[str, str]]) -> list[dict[str, str]]:
    return [{"label": k, "value": v} for k, v in pairs]


SPECS_BY_NAME: dict[str, list[dict[str, str]]] = {
    "PlayStation 5 Pro 2TB + 2 геймпади DualSense": s([
        ("Накопичувач", "2 TB SSD"), ("Геймпади", "2× DualSense"), ("Відеовихід", "HDMI 2.1, до 8K / 4K 120 Гц"), ("Мережа", "Wi-Fi 7, Gigabit Ethernet")
    ]),
    "PlayStation 5 Slim Digital + набір хітів": s([
        ("Накопичувач", "1 TB SSD"), ("Геймпади", "2× DualSense"), ("Дисковод", "Немає (Digital)"), ("Відеовихід", "HDMI 2.1, 4K 120 Гц")
    ]),
    "Xbox Series X 1TB + Game Pass Ultimate": s([
        ("Накопичувач", "1 TB NVMe SSD"), ("Геймпади", "2× Xbox Wireless"), ("Продуктивність", "12 TFLOPS, 4K 120 Гц"), ("Підписка", "Game Pass Ultimate")
    ]),
    "Nintendo Switch OLED (повний комплект)": s([
        ("Дисплей", "7\" OLED, 1280×720"), ("Пам'ять", "64 ГБ + microSD"), ("Комплект", "Joy-Con + Pro Controller + 4 гри"), ("Автономність", "4.5–9 год")
    ]),
    "Steam Machine OLED 1TB + док-станція 4K": s([
        ("Дисплей", "OLED 90 Гц, HDR"), ("Накопичувач", "1 TB NVMe SSD"), ("Док-станція", "HDMI, Ethernet, USB-C PD"), ("ОС", "SteamOS")
    ]),
    "Meta Quest 3 512GB + BoboVR S3 Pro": s([
        ("Пам'ять", "512 ГБ"), ("Оптика", "Pancake, 2064×2208 на око"), ("Частота", "До 120 Гц"), ("Комплект", "Ремінець BoboVR + батарея")
    ]),
    "Meta Quest 3S 128GB + захисний кейс": s([
        ("Пам'ять", "128 ГБ"), ("Чипсет", "Snapdragon XR2 Gen 2"), ("Частота", "До 120 Гц"), ("Трекінг", "Автономний 6DoF")
    ]),
    "PlayStation VR2 (Horizon Edition)": s([
        ("Дисплей", "2× OLED 2000×2040, HDR"), ("Частота", "90 / 120 Гц"), ("Функції", "Трекінг очей, вібрація шолома"), ("Сумісність", "PlayStation 5")
    ]),
    "Meta Quest Pro 256GB для бізнес-презентацій": s([
        ("Пам'ять", "256 ГБ"), ("ОЗП", "12 ГБ"), ("Сенсори", "Трекінг очей та міміки"), ("Контролери", "Touch Pro (самотрекінг)")
    ]),
    "Valve Index VR Full Kit (2 базові станції)": s([
        ("Частота", "80 / 90 / 120 / 144 Гц"), ("Трекінг", "2× Base Station 2.0"), ("Контролери", "Knuckles (трекінг пальців)"), ("Підключення", "ПК (DisplayPort + USB 3.0)")
    ]),
    "Moza R5 Direct Drive Racing Bundle 5.5Nm": s([
        ("Крутний момент", "5.5 Nm (Direct Drive)"), ("Кермо", "ES Racing 280 мм"), ("Педалі", "SR-P Lite (сталеві)"), ("Кріплення", "Настільна струбцина")
    ]),
    "Moza R12 Direct Drive + кермо KS Formula": s([
        ("Крутний момент", "12 Nm (Direct Drive)"), ("Кермо", "KS Formula/GT 300 мм"), ("Педалі", "SR-P Load Cell 75 кг"), ("Платформа", "ПК")
    ]),
    "Fanatec CSL DD Ready2Race 8Nm Boost Kit": s([
        ("Крутний момент", "8 Nm (Boost Kit 180)"), ("Кермо", "CSL P1 V2"), ("Кріплення", "Quick Release"), ("Сумісність", "ПК, Xbox")
    ]),
    "Logitech G Pro Racing Wheel 11Nm + педалі": s([
        ("Крутний момент", "11 Nm (Direct Drive)"), ("Віддача", "TRUEFORCE"), ("Гальмо", "Load Cell (тензометричне)"), ("Сумісність", "ПК, PS5 / PS4")
    ]),
    "Кокпіт Hator Race Pro + стійка для керма": s([
        ("Конструкція", "Складна сталева рама"), ("Сидіння", "Анатомічний ківш"), ("Регулювання", "Висота, нахил керма і педалей"), ("Сумісність", "Moza, Fanatec, Logitech")
    ]),
    "DJI Mavic 3 Pro Cine Premium Combo": s([
        ("Камери", "Hasselblad 4/3\" + 70 мм + 166 мм"), ("Відео", "Apple ProRes 422, 5.1K"), ("Пульт", "DJI RC Pro"), ("Акумулятори", "3 шт. + хаб + ND-фільтри")
    ]),
    "DJI Mini 4 Pro Fly More Combo Plus": s([
        ("Вага", "249 г (стандартна батарея)"), ("Відео", "4K/60 HDR, вертикальна зйомка"), ("Сенсори", "Всенаправлені (360°)"), ("Акумулятори", "3 шт. + DJI RC 2")
    ]),
    "DJI Air 3 Fly More Combo (RC 2 з екраном)": s([
        ("Камери", "24 мм + 70 мм (3× зум)"), ("Час польоту", "До 46 хв"), ("Пульт", "DJI RC 2 з екраном"), ("Акумулятори", "3 шт. + хаб")
    ]),
    "DJI Avata 2 FPV Fly More Combo + Goggles 3": s([
        ("Тип", "FPV Cinewhoop із захистом пропелерів"), ("Окуляри", "DJI Goggles 3"), ("Відео", "4K/60, 10-bit D-Log M"), ("Акумулятори", "3 шт. + RC Motion 3")
    ]),
    "FPV-дрон Cinewhoop 3.5\" 4K O3 + пульт ELRS": s([
        ("Рама", "Cinewhoop 3.5\" (ducted)"), ("Відеосистема", "DJI O3 Air Unit, 4K/120"), ("Приймач / пульт", "ELRS 2.4 ГГц"), ("Живлення", "4× LiPo акумулятори")
    ]),
    "Sony FX3 Full-Frame Cinema Camera Body": s([
        ("Матриця", "Повнокадрова 12.1 МП"), ("Відео", "4K/120p 10-bit 4:2:2"), ("Аудіо", "XLR-ручка в комплекті"), ("Карти пам'яті", "2× CFexpress Type A")
    ]),
    "Sony A7 IV + об'єктив 24-70mm f/2.8 GM II": s([
        ("Матриця", "33 МП Full-Frame"), ("Об'єктив", "FE 24-70mm f/2.8 GM II"), ("Відео", "4K/60p 10-bit"), ("Комплект", "3 батареї, 2 карти V90")
    ]),
    "Insta360 X4 8K + невидима селфі-палка": s([
        ("Відео 360°", "8K/30, 5.7K/60"), ("Пам'ять", "microSD 256 ГБ"), ("Монопод", "114 см (невидимий)"), ("Живлення", "2 акумулятори")
    ]),
    "Insta360 Ace Pro 2 + набір екшн-кріплень": s([
        ("Оптика", "Leica Summarit"), ("Відео", "До 8K/30, 4K/60 PureVideo"), ("Екран", "Відкидний 2.5\""), ("Кріплення", "На шолом, груди, кермо")
    ]),
    "GoPro HERO13 Black Creator Edition": s([
        ("Відео", "5.3K/60, 4K/120"), ("Стабілізація", "HyperSmooth 6.0"), ("Аксесуари", "Volta grip + Media Mod"), ("Світло", "LED-модуль у комплекті")
    ]),
    "Стабілізатор DJI RS 4 Pro Combo (карбон)": s([
        ("Навантаження", "До 4.5 кг"), ("Матеріал", "Карбонове волокно"), ("Фокус", "Focus Pro Motor"), ("Передавач", "RavenEye у комплекті")
    ]),
    "Стабілізатор DJI RS 4 Mini для камер": s([
        ("Навантаження", "До 2 кг"), ("Зйомка", "Нативна вертикальна"), ("Автономність", "До 10–13 год"), ("Комплект", "Міні-штатив, швидкознімна площадка")
    ]),
    "Стабілізатор DJI Osmo Pocket 3 Creator Combo": s([
        ("Сенсор", "1\" CMOS"), ("Відео", "4K/120p 10-bit D-Log M"), ("Аудіо", "DJI Mic 2 у комплекті"), ("Екран", "Поворотний 2\" OLED")
    ]),
    "Об'єктив Sony FE 70-200mm f/2.8 GM OSS II": s([
        ("Байонет", "Sony E (Full-Frame)"), ("Діафрагма", "f/2.8 постійна"), ("Стабілізація", "OSS"), ("Вага", "1045 г")
    ]),
    "Об'єктив Sigma 35mm f/1.4 DG DN Art (Sony E)": s([
        ("Байонет", "Sony E (Full-Frame)"), ("Діафрагма", "f/1.4"), ("Діаметр фільтра", "67 мм"), ("Вага", "640 г")
    ]),
    "EcoFlow DELTA Pro 3600Wh (3600 Вт)": s([
        ("Ємність", "3600 Вт·год (LiFePO4)"), ("Потужність", "3600 Вт (пік 7200 Вт)"), ("Виходи", "AC 220В, USB-C 100W, 12В"), ("Мобільність", "Колеса + телескопічна ручка")
    ]),
    "EcoFlow DELTA 2 Max 2048Wh LiFePO4": s([
        ("Ємність", "2048 Вт·год (LiFePO4)"), ("Потужність", "2400 Вт (4× AC 220В)"), ("USB-C", "2× 100W PD"), ("Швидка зарядка", "0–80% за ~43 хв")
    ]),
    "EcoFlow RIVER 2 Pro 768Wh (800 Вт)": s([
        ("Ємність", "768 Вт·год (LiFePO4)"), ("Потужність", "800 Вт (X-Boost 1600 Вт)"), ("Вага", "7.8 кг"), ("Зарядка від мережі", "~70 хв")
    ]),
    "Сонячна панель EcoFlow 220W Bifacial": s([
        ("Потужність", "220 Вт (лицьова) + до 155 Вт (тильна)"), ("Захист", "IP68 (вологостійка)"), ("Конектор", "XT60"), ("Конструкція", "Складна, чохол-підставка")
    ]),
    "Павербанк Proove Giant 60000mAh PD 100W": s([
        ("Ємність", "60 000 мА·год"), ("Потужність", "USB-C PD 100W"), ("Функції", "LED-ліхтарик, дисплей заряду"), ("Комплект", "Кабель Type-C 100W")
    ]),
    "ПК для 3D та AI: NVIDIA RTX 4090 24GB": s([
        ("Відеокарта", "NVIDIA RTX 4090 24GB"), ("Процесор", "AMD Ryzen 9 7950X"), ("ОЗП / SSD", "64 ГБ DDR5 / 4 TB NVMe"), ("Охолодження", "Рідинне (СРО)")
    ]),
    "ПК для рендеру: NVIDIA RTX 4080 Super": s([
        ("Відеокарта", "NVIDIA RTX 4080 Super 16GB"), ("Процесор", "Intel Core i7-14700K"), ("ОЗП / SSD", "64 ГБ DDR5 / 2 TB NVMe"), ("Призначення", "4K/8K монтаж, 3D, ігри")
    ]),
    "Ігровий ПК Cyber Compact: NVIDIA RTX 4070 Ti Super": s([
        ("Відеокарта", "NVIDIA RTX 4070 Ti Super 16GB"), ("Процесор", "AMD Ryzen 7 7800X3D"), ("ОЗП / SSD", "32 ГБ DDR5 / 2 TB NVMe"), ("Форм-фактор", "SFF із ручкою")
    ]),
    "Зовнішня відеокарта eGPU NVIDIA RTX 4070 Super": s([
        ("Відеокарта", "NVIDIA RTX 4070 Super 12GB"), ("Інтерфейс", "Thunderbolt 4 / USB4"), ("Блок живлення", "650 Вт вбудований"), ("Комплект", "Жорсткий кейс")
    ]),
    "Стрімінг-ПК Hator Studio RTX 4070 + 4K Capture": s([
        ("Відеокарта", "NVIDIA RTX 4070 12GB"), ("Захоплення", "Карта 4K/60 HDMI"), ("ОЗП", "32 ГБ DDR5"), ("Периферія", "Набір Hator у комплекті")
    ]),
    "Ноутбук Creator Studio 16\" Mini-LED RTX 4090": s([
        ("Дисплей", "16\" Mini-LED, 100% DCI-P3"), ("CPU / GPU", "Core i9 / RTX 4090 Laptop 16GB"), ("ОЗП / SSD", "64 ГБ / 2 TB NVMe"), ("Зарядка", "GaN-адаптер")
    ]),
    "Ноутбук ASUS ROG Zephyrus G16 OLED RTX 4080": s([
        ("Дисплей", "16\" OLED 240 Гц"), ("Відеокарта", "RTX 4080 Laptop 12GB"), ("ОЗП / SSD", "32 ГБ LPDDR5X / 2 TB"), ("Корпус", "Алюмінієвий")
    ]),
    "Ноутбук MacBook Pro 16\" M3 Max 48GB / 1TB": s([
        ("Чип", "Apple M3 Max (16 CPU / 40 GPU)"), ("Пам'ять", "48 ГБ Unified / 1 TB SSD"), ("Дисплей", "16.2\" Liquid Retina XDR"), ("Колір", "Space Black")
    ]),
    "Монітор LG UltraGear 32\" 4K OLED 240Hz": s([
        ("Діагональ", "32\" OLED"), ("Роздільна здатність", "3840×2160 (4K)"), ("Частота / відгук", "240 Гц / 0.03 мс"), ("Порти", "HDMI 2.1, DisplayPort")
    ]),
    "Портативний монітор ASUS ZenScreen 16\" OLED": s([
        ("Діагональ", "15.6\" / 16\" OLED"), ("Охоплення", "DCI-P3"), ("Підключення", "USB-C, mini-HDMI"), ("Комплект", "Чохол-підставка")
    ]),
    "LED-світло Aputure Amaran 200d S + софтбокс": s([
        ("Потужність", "200 Вт, 5600K"), ("Якість світла", "CRI 96+"), ("Байонет", "Bowens"), ("Комплект", "Октабокс 90 см + стійка 2.6 м")
    ]),
    "LED-трубки Aputure Amaran PT4c RGB (2 шт.)": s([
        ("Довжина", "120 см (2 шт.)"), ("Режим", "RGBWW піксельні"), ("Живлення", "Вбудований акумулятор"), ("Кріплення", "Магнітні тримачі + стійки")
    ]),
    "Мікрофон Shure MV7+ USB-C/XLR для подкастів": s([
        ("Тип", "Динамічний"), ("Підключення", "USB-C / XLR"), ("Обробка", "DSP-шумозаглушення"), ("Комплект", "Пантограф, кабелі")
    ]),
    "Радіосистема DJI Mic 2 (2 петлички + кейс)": s([
        ("Запис", "32-bit float внутрішній"), ("Канали", "2 передавачі + приймач"), ("Функції", "Інтелектуальне шумозаглушення"), ("Адаптери", "Type-C / Lightning")
    ]),
    "Світлова панель Key Light Air + аудіомікшер": s([
        ("Температура", "2900–7000K"), ("Кріплення", "Телескопічна стійка"), ("Аудіо", "4-канальний USB-мікшер"), ("Призначення", "Стрімінг, подкасти")
    ]),
}


async def main() -> None:
    parser = argparse.ArgumentParser(description="Оновлення specs для наявних девайсів")
    parser.add_argument(
        "--mongo-uri",
        default=os.getenv("MONGODB_URL") or os.getenv("MONGO_URI") or "mongodb://localhost:27017",
    )
    parser.add_argument(
        "--db-name",
        default=os.getenv("DB_NAME") or os.getenv("MONGO_DB") or "rentify",
    )
    args = parser.parse_args()

    client = AsyncIOMotorClient(args.mongo_uri)
    col = client[args.db_name]["equipment"]
    updated = 0
    missing = 0

    try:
        for name, specs in SPECS_BY_NAME.items():
            pattern = f"^{re.escape(name)}$"
            res = await col.update_one(
                {"name": {"$regex": pattern, "$options": "i"}},
                {"$set": {"specs": specs}},
            )
            if res.matched_count:
                updated += 1
            else:
                missing += 1
                print(f"[MISS] Не знайдено: {name}")
        print(f"Готово! Оновлено характеристик: {updated}, не знайдено: {missing}")
    finally:
        client.close()


if __name__ == "__main__":
    asyncio.run(main())