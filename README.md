# PanelForge

PanelForge je český parametrický editor ovládacích panelů pro 3D tisk a laserové řezání. Editor pracuje v milimetrech, automaticky ukládá rozpracovaný projekt a vytváří skutečné binární STL, standardní 3MF, SVG a verzovaný JSON.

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

Komponentu přidáte kliknutím v levé knihovně. Přetažením ji umístíte, přesné rozměry upravíte vpravo. Přepínač 2D/3D otevře prostorový náhled. Tlačítko Exportovat vytvoří 3MF nebo binární STL; JSON a SVG mají vlastní tlačítka. Delete odstraní vybraný prvek, Escape zruší výběr a Ctrl+S uloží JSON.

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

## Známá omezení

První výrobní verze podporuje kruhové, obdélníkové a zaoblené obdélníkové průchozí otvory. Klientský export zaoblené obdélníky zatím tesselluje jako obdélníky; přesný CadQuery backend je připraven pro další rozšíření. Text, krabička, polygonální otvory, pokročilé zarovnání a plná historie změn jsou navazující funkce a v rozhraní nejsou vydávány za hotové. Doporučený další krok je společný serverový náhled, kapsy a oddělené objekty krabičky v 3MF.
