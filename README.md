# PanelForge

PanelForge je český parametrický editor ovládacích panelů pro 3D tisk a laserové řezání. Editor pracuje v milimetrech, automaticky ukládá rozpracovaný projekt a vytváří skutečné binární STL, standardní 3MF, SVG a verzovaný JSON.

Aktuální MVP obsahuje tři režimy: Panel, Krabička a Sestava. Panelový editor při přesouvání zobrazuje živé kóty od všech hran, souřadnice středu a pomocné osy. Přichytává k mřížce, středu panelu a osám ostatních prvků; Alt přichycení dočasně vypne. Hodnoty X a Y lze přepsat přímo v plovoucím panelu přesného umístění.

## Spuštění

Požadavky: Node.js 22+, Python 3.12 a pro výrobní API knihovna CadQuery.

```bash
npm install
npm run dev
```

Web poběží na adrese vypsané v terminálu. Lokální výrobní API:

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

API dokumentace je na `http://localhost:8000/docs`, health endpoint na `/api/health`, exporty na `POST /api/generate/stl` a `POST /api/generate/3mf`.

Celou sestavu lze spustit příkazem `docker compose up --build`.

## Ovládání a export

Komponentu přidáte kliknutím v levé knihovně. Přetažením ji umístíte, přesné rozměry upravíte vpravo. Přepínač 2D/3D otevře prostorový náhled. V režimu Krabička lze nastavit vnější rozměry, hloubku, tloušťku stěn a dna, víko a jeho vůli. Sestava zobrazuje panel, dutou krabičku a víko společně. Tlačítko Exportovat vytvoří 3MF se třemi pojmenovanými objekty nebo binární STL zvoleného dílu; JSON a SVG mají vlastní tlačítka. Delete odstraní vybraný prvek, Escape zruší výběr a Ctrl+S uloží JSON.

Frontendový export je dostupný i bez backendu. Používá triangulaci 2D obrysu s vnitřními prstenci a extruzi do uzavřeného meshe. Backend je přesnější referenční generátor: CadQuery provádí skutečné boolean operace na B-Rep solidu, ověřuje platnost i kladný objem a teprve poté tesselluje model.

## Souřadnice a datový model

Editor používá počátek vlevo nahoře, X doprava, Y dolů. Backend převádí souřadnice do středu panelu a obrací Y. Z je tloušťka od zadní k přední straně. Projekt je verzovaný (`version: 1`) a obsahuje panel, výrobní nastavení, prvky a nastavení editoru.

## Testy a kontrola

```bash
npm run lint
npm run test
npm run test:exports
npm run build
cd backend
pytest
ruff check .
mypy app
```

## Struktura

- `app/components` – editor, knihovna, vlastnosti, 3D náhled a exportní dialog
- `app/lib/model.ts` – datový model, předvolby a ukázkový projekt
- `app/lib/geometry.ts` – triangulace a export STL/3MF/SVG
- `backend/app/main.py` – validace, CadQuery solid a výrobní API
- `tests` – kontrola obsahu exportů

## Živé kóty, snapping a vazby

Polohy jsou odvozené od středu prvku. Vzdálenost od levé hrany je `x − polovina šířky`, od pravé `šířka panelu − x − polovina šířky`; stejně funguje svislá osa. Při tahu se pozice nejprve zaokrouhlí na mřížku, potom se v toleranci přichytí na střed panelu nebo osu jiného prvku. Přepis X/Y funguje jako jednoduchá parametrická vazba k absolutní souřadnici. Obecný solver trvalých vazeb je připraven jako navazující práce.

## Krabička a kolize

Krabička se skládá z uzavřeného dna a čtyř uzavřených stěn, takže její vnitřní prostor zůstává dutý. Víko je samostatný výrobní objekt s nastavitelnou vůlí. Režim Sestava poskytuje základní vizuální kontrolu kompatibility; plný prostorový collision engine a obálky elektronických součástek jsou následující fáze.

## Známá omezení

První výrobní verze podporuje kruhové, obdélníkové a zaoblené obdélníkové průchozí otvory. Klientský export zaoblené obdélníky zatím tesselluje jako obdélníky. Text, otvory ve stěnách krabičky, PCB sloupky, obecné parametrické vazby, úplná historie a přesná prostorová kontrola kolizí jsou navazující funkce a v rozhraní nejsou vydávány za hotové. Doporučený další krok je rozšíření CadQuery backendu o krabičku, sloupky a serverový glTF náhled.
