# PanelForge

PanelForge je parametrický webový CAD pro technické panely, montážní desky a držáky elektronických komponent. Výrobní solid vytváří backend pomocí CadQuery; servisní zóny a vizualizační obálky se do výrobních exportů nepřidávají.

## Pracovní režimy

- **Čelní panel** – displeje, ovládací prvky, kontrolky, konektory a montážní otvory.
- **Vnitřní panel** – PCB, napájecí moduly, senzory, DIN komponenty a kabelové prvky.
- **Držáky** – výběr komponent a tvorba parametrického držáku.
- **Rack & DIN** – rackové a rozvaděčové panely.
- **Šablona** – vrtací a montážní přípravky.

## Model projektu v6

Projekt ukládá panel, výrobní parametry, komponenty, držáky, servisní zóny, konstrukční geometrii, parametrické vazby a uživatelskou knihovnu. Starší panelové JSON projekty jsou při načtení doplněny o nové kolekce.

Knihovna je oddělená od React rozhraní v `app/lib/component-library.ts`. Obsahuje mikrokontroléry, displeje, ovládací prvky, konektory, průchodky, napájecí moduly, senzory, DIN prvky, baterie, ventilátory a normalizované montážní otvory. Každá položka nese stav ověření a seznam kompatibilních držáků.

## Funkční držáky

CadQuery backend vytváří:

- čtyři PCB sloupky s průchozími otvory,
- vystouplou montážní plochu spojenou čtyřmi podporami,
- boční zacvakávací packy,
- dvě zasouvací kolejničky se zadním dorazem,
- zapuštěnou kapsu s kontrolou zbývající stěny,
- integrovaný DIN klip,
- samostatný přítlačný rámeček s montážními otvory.

Integrované držáky se boolean sjednotí s hlavním panelem. Přítlačný rámeček je samostatný 3MF objekt a v balíčku STL samostatný soubor.

## Exporty

- **STL** – hlavní integrovaný výrobní díl.
- **ZIP STL** – endpoint `/api/generate/stl-package` pro všechny samostatné díly.
- **3MF** – standardní balíček v milimetrech s pojmenovanými objekty.
- **SVG** – vrstvy `PANEL_OUTLINE`, `CUTOUTS`, `POCKETS`, `ENGRAVING`, `TEXT`, `SYMBOLS`, `DIMENSIONS`, `CONSTRUCTION` a `DRILL_POINTS`.
- **JSON** – editovatelný projekt v6.
- **CSV/JSON kusovník** – komponenty a držáky seskupené podle typu.

Projekty s orientačními komponentami vyžadují před výrobním exportem potvrzení.

## Spuštění

```bash
npm install
docker compose up --build
```

Samostatně:

```bash
npm run dev
cd backend
python -m pip install -r requirements.txt
uvicorn app.main:app --reload
```

Přesné STL/3MF držáků vyžadují běžící backend na `http://localhost:8000`. Jinou adresu lze nastavit přes `NEXT_PUBLIC_PANELFORGE_API`.

## Kontroly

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

Backendové testy kontrolují platný panelový solid, průchozí otvory, základní montážní prvky, šest typů integrovaných držáků, samostatný rámeček, počet 3MF objektů a prostorové kolize.

## Aktuální omezení

- Vlastní komponenta zatím pokrývá základní rozměry PCB a servisní obálku; detailní průvodce konektory a montážními otvory bude další iterace.
- Přesný prohlížečový náhled držáků používá zjednodušené obálky. Výrobní geometrie a export vznikají v CadQuery backendu.
- Specializované varianty žeber, maticových kapes, závitových vložek, vícebarevných textů, QR kódů, automatického odlehčení a dělení velkého panelu nejsou v této verzi hotové.
- Online Sites nasazení neobsahuje Python/CadQuery proces; přesný export držáků je dostupný při lokálním nebo vlastním Docker nasazení backendu.
