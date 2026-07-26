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

Přesnou geometrii krabičky vytváří výhradně CadQuery backend. Vstupní parametry jsou vnitřní šířka X, vnitřní hloubka Y a vnitřní výška Z. Backend vypočítá vnější rozměry, vytvoří zaoblený vnější solid, odečte přesahující vnitřní solid otevřený směrem nahoru, sjednotí čtyři rohové sloupky a odečte jejich otvory. Výsledek musí být právě jeden platný solid s kladným objemem.

Víko je druhý samostatný CadQuery solid. Obsahuje zaoblenou desku, boolean sjednocené spodní vodicí osazení a čtyři otvory ve shodných XY souřadnicích se sloupky. Přesný STL náhled je generován ze stejných solidů jako STL a 3MF export.

Montážní a tisková orientace jsou oddělené transformace scény. Základní BufferGeometry se nikdy neotáčí ani nemění kvůli pohledu. Korpus a víko mají oddělené geometrie; po načtení se počítají normály, bounding box a bounding sphere. Neplatné, nekonečné nebo extrémní souřadnice se nezobrazí.

Když backend není dostupný, editor zobrazuje výslovně označený pracovní náhled. Výrobní export krabičky se v takovém případě zastaví; klientský přibližný mesh se za výrobní soubor nevydává.

Testy klientské kompatibility spustíte pomocí `npm run test:exports`. Autoritativní CadQuery testy:

```bash
cd backend
pytest -q
```

## Známá omezení

Stabilizovaná verze podporuje pouze šroubovací korpus, čtyři sloupky, víko s vodicím osazením, samostatné STL a společný dvouobjektový 3MF. Pokročilé typy víka byly z rozhraní odstraněny.

Otvory v jednotlivých stěnách a jejich lokální 2D editory zatím nejsou zapojené do nové CadQuery pipeline. Chybí také ZIP všech STL a vizuální screenshotový regresní test. Online statické nasazení nemá Python proces, proto poskytuje pracovní náhled; plně autoritativní náhled a export fungují při lokálním spuštění přes Docker Compose nebo se samostatným backendem. Panelový klientský export zaoblené obdélníky stále tesselluje jako obdélníky.
