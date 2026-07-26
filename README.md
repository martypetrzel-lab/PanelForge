# PanelForge

PanelForge je parametrický webový CAD nástroj pro návrh technických panelů, montážních desek a držáků elektronických komponent pro 3D tisk a laserové řezání.

## 1. Přehled projektu

Editor kombinuje přesné 2D rozmístění prvků, rychlý 3D náhled a výrobní backend postavený nad CadQuery. Frontend běží na Reactu a vinextu, backend poskytuje validaci solidů a přesné exporty.

## 2. Aktuální stav

Projekt je ve stavu **Development / Alpha**. Základní panelové výřezy, knihovna komponent, hlavní typy držáků, projektový JSON a výrobní exporty jsou implementované. Některé specializované držáky a pokročilé CAD operace zůstávají experimentální nebo plánované.

## 3. Hlavní funkce

- návrh panelu v milimetrech,
- knihovna 88 komponent se stavem ověření rozměrů,
- průchozí otvory a kapsy,
- integrované i samostatné držáky,
- servisní zóny a základní 3D kolizní kontrola,
- lokální ukládání a JSON projekty v6,
- STL, 3MF, SVG a kusovník CSV/JSON.

## 4. Typy panelů

Rozhraní obsahuje režimy Čelní panel, Vnitřní panel, Držáky, Rack & DIN a Šablona. Všechny sdílejí společný parametrický panel; specializované rackové normy a vlastní obrysy zatím nejsou kompletní.

## 5. Knihovna komponent

Datově řízená knihovna je v `app/lib/component-library.ts`. Obsahuje vývojové desky, displeje, ovládací prvky, kontrolky, konektory, průchodky, napájecí moduly, senzory, DIN prvky, baterie, chlazení a montážní otvory.

Rozměry označené jako `datasheetVerified` jsou ověřené podle výrobních podkladů. Položky `approximate` musí uživatel před výrobou přeměřit.

## 6. Component Mount Designer

Kompatibilní komponenta nabízí vytvoření držáku. Výrobní backend podporuje:

- čtyři PCB sloupky s průchozími otvory,
- vystouplou montážní plochu,
- zacvakávací a rohové packy,
- zasouvací kolejničky se zadním dorazem,
- zapuštěnou kapsu,
- DIN klip,
- samostatný přítlačný rámeček.

Integrované typy jsou boolean spojeny s panelem. Přítlačný rámeček je samostatný tisknutelný objekt.

## 7. Živé kótování

Při výběru a přesunu prvku editor zobrazuje souřadnice středu a vzdálenosti od hran panelu. Hodnoty X a Y lze zadat přesně v milimetrech. Pokročilé referenční režimy kót jsou plánované.

## 8. Chytré přichytávání

Funguje přichycení k mřížce, středu panelu a osám ostatních prvků. Klávesa Alt přichycení během přesunu dočasně vypne.

## 9. 2D editor

2D editor používá responzivní CAD rozložení s knihovnou komponent, centrální pracovní plochou, inspectorem vlastností, kompaktním toolbarem a stavovým řádkem. Pracovní plocha se měří přes `ResizeObserver`; panel se centruje pouze uvnitř ní. Podporuje zoom ke kurzoru, posun prostředním tlačítkem nebo kombinací Space + levé tlačítko, vícenásobný výběr a přizpůsobení klávesou F. Šířky a stav bočních panelů se ukládají lokálně.

## 10. 3D náhled

Frontend poskytuje rychlý náhled panelu a obálek držáků. Přesná výrobní geometrie držáků vzniká v CadQuery backendu; frontendový náhled ji zatím nereprodukuje ve všech detailech.

## 11. STL export

Panel bez držáků lze exportovat lokálně v prohlížeči. Projekt s držáky používá endpoint `POST /api/generate/stl`. Endpoint `POST /api/generate/stl-package` vytváří ZIP hlavního panelu a samostatných dílů.

## 12. 3MF export

Endpoint `POST /api/generate/3mf` vytváří standardní 3MF v milimetrech. Hlavní panel a odnímatelné díly jsou pojmenované samostatné objekty.

## 13. SVG export

SVG používá skutečné rozměry v milimetrech a vrstvy `PANEL_OUTLINE`, `CUTOUTS`, `POCKETS`, `ENGRAVING`, `TEXT`, `SYMBOLS`, `DIMENSIONS`, `CONSTRUCTION` a `DRILL_POINTS`.

## 14. Použité technologie

- React 19, TypeScript a vinext,
- Three.js a React Three Fiber,
- FastAPI, Pydantic a CadQuery,
- Vitest, Node test runner, pytest, Ruff a mypy,
- Docker Compose pro společné lokální spuštění.

## 15. Struktura projektu

```text
app/                    frontend a editor
app/components/editor/  modulární CAD rozhraní a viewport
app/lib/                datový model, knihovna a exporty
backend/app/            FastAPI a CadQuery geometrie
backend/tests/          backendové výrobní testy
tests/                  frontendové a serverové testy
worker/                 Cloudflare/vinext vstupní bod
build/                  zdrojový plugin pro balení Sites
.github/                CI a šablony GitHubu
```

Projekt používá frontend v kořeni a samostatný backend; nejde o klasické workspace monorepo.

## 16. Požadavky

- Node.js 22.13 nebo novější kompatibilní verze,
- npm,
- Python 3.12,
- volitelně Docker s Compose.

## 17. Instalace

```bash
npm ci
cd backend
python -m venv .venv
```

Windows:

```powershell
.venv\Scripts\Activate.ps1
```

Linux/macOS:

```bash
source .venv/bin/activate
```

Poté:

```bash
pip install -r requirements.txt
```

## 18. Spuštění frontendu

Z kořenového adresáře:

```bash
npm run dev
```

Frontend standardně běží na `http://localhost:3000`.

## 19. Spuštění backendu

Ve složce `backend`:

```bash
uvicorn app.main:app --reload
```

Backend standardně běží na `http://localhost:8000`.

## 20. Spuštění přes Docker

Z kořenového adresáře:

```bash
docker compose up --build
```

## 21. Proměnné prostředí

Bezpečný příklad je v `.env.example`:

```dotenv
NEXT_PUBLIC_PANELFORGE_API=http://localhost:8000
```

Skutečné `.env` soubory jsou ignorované a nesmí obsahovat verzované přístupové údaje.

## 22. Testování

Frontend:

```bash
npm run lint
npm run test
npm run test:exports
npm run build
npm run test:e2e
npx playwright install chromium
npm run test:layout
```

Backend ze složky `backend`:

```bash
pytest -q
ruff check .
mypy app
```

Exportní testy kontrolují watertight mesh, objem, počet trojúhelníků, binární STL, jednotky a objekty 3MF, SVG vrstvy, komponentovou knihovnu a kusovník. Backend navíc ověřuje integrované držáky, samostatný rámeček a prostorové kolize.

## 23. Přidání nové komponenty

Přidejte definici do `componentLibrary` v `app/lib/component-library.ts`. Každá položka potřebuje unikátní ID, kategorii, stav ověření, kladné rozměry a alespoň jeden kompatibilní typ držáku. U PCB musí montážní otvory ležet uvnitř desky.

Uživatelskou komponentu lze v editoru vytvořit akcí **Vlastní +**. Základní průvodce ukládá rozměry PCB a servisní obálku do projektového JSON.

## 24. Známá omezení

- Online statický web nehostuje Python/CadQuery; přesný export držáků vyžaduje lokální nebo samostatně nasazený backend.
- 68 knihovních položek má orientační rozměry.
- Pokročilé maticové kapsy, závitové vložky, výztužná žebra a mechanická simulace pacek nejsou dokončené.
- Vlastní obrysy panelu, QR kódy, vícebarevný text, automatické odlehčení a modulární dělení jsou plánované.
- Přímá typecheck kontrola celé Cloudflare vrstvy vyžaduje její ambientní typy; produkční sestavení probíhá přes vinext.

## 25. Roadmap

1. přesný backendový 3D náhled,
2. rozšířený průvodce vlastní komponentou,
3. závitové vložky a maticové kapsy,
4. pokročilé konstrukční vazby,
5. rackové a DIN normové průvodce,
6. import vlastních SVG obrysů,
7. automatické odlehčení a dělení podle tiskové plochy.

## 26. Licence

Projekt zatím nemá zvolenou licenci. Bez výslovného rozhodnutí vlastníka není dovoleno předpokládat oprávnění k dalšímu šíření nebo vytvářet konkrétní licenční soubor.
