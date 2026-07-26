# PanelForge

PanelForge je webová aplikace pro návrh a export technických panelů pro 3D tisk, CNC a laserové řezání. Projekt je zaměřen výhradně na panely; původní generátor prostorových obalů a všechny jeho datové modely, API, náhledy a testy byly odstraněny.

## Režimy návrhu

- **Čelní panel** – ovládací a přístrojové panely.
- **Vnitřní panel** – montážní desky a nosné vložky.
- **Rack & DIN** – panely pro rackové a DIN sestavy.
- **Šablona** – opakovaně použitelné rozvržení.

Všechny režimy používají společné přesné 2D plátno, knihovnu otvorů, živé kóty, přichycení k mřížce a osám a interaktivní 3D náhled.

## Exporty

- **STL** – binární, uzavřená triangulovaná geometrie v milimetrech.
- **3MF** – jeden panelový objekt, jednotky a metadata projektu.
- **SVG** – obrys panelu a oddělené skupiny `PANEL_OUTLINE`, `CUTOUTS`, `ENGRAVING` a `DIMENSIONS`.
- **JSON** – editovatelný projekt PanelForge verze 5.

Tolerance otvorů se přidává podle výrobního nastavení. Skryté prvky nejsou zahrnuty do 3D výrobní geometrie.

## Spuštění

```bash
npm install
npm run dev
```

Aplikace bude dostupná na lokální adrese vypsané vývojovým serverem.

Volitelný CadQuery backend:

```bash
cd backend
python -m pip install -r requirements.txt
uvicorn app.main:app --reload
```

Backend poskytuje:

- `GET /api/health`
- `POST /api/generate/stl`
- `POST /api/generate/3mf`

## Ověření

```bash
npm run lint
npm run test
npm run build
cd backend
pytest
ruff check .
```

Frontendové testy kontrolují watertight mesh, binární STL, strukturu 3MF, vrstvy SVG a panelový JSON. Backendové testy ověřují jediný platný CadQuery solid s průchozím otvorem a oba 3D exporty.

## Struktura

- `app/components/PanelForge.tsx` – rozhraní editoru a čtyři pracovní režimy.
- `app/lib/model.ts` – panelový datový model a knihovna komponent.
- `app/lib/geometry.ts` – panelový mesh a exporty STL, 3MF a SVG.
- `backend/app/main.py` – validace, CadQuery geometrie a exportní API.
- `tests/exports.test.ts` – testy exportů v prohlížeči.
- `backend/tests/test_panel.py` – testy přesné backendové geometrie.

## Souřadnice a komponenty

Editor používá počátek v levém horním rohu panelu. `x` roste doprava a `y` dolů, rozměry jsou v milimetrech. Nový typ otvoru se přidává do pole `definitions` v `app/lib/model.ts`; každý záznam definuje název, kategorii, tvar a výchozí rozměry.

## Známá omezení

- Čtyři režimy zatím sdílejí stejný panelový editor; specializované rackové rozteče, DIN průvodci a správa knihovny šablon nejsou samostatné generátory.
- Prohlížečový mesh aproximuje kruhy 32 segmenty a zaoblené obdélníkové otvory exportuje jako obdélníky. Přesnější výrobní solid vytváří volitelný CadQuery backend.
- Operace `pocketFront` je přesně vyhodnocena v backendu; lokální prohlížečový STL/3MF export je určen především pro průchozí otvory.
