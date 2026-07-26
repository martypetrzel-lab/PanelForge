"use client";

import { memo, useMemo, useState } from "react";
import {
  Box,
  ChevronDown,
  CirclePlus,
  Filter,
  Plus,
  Search,
  Star,
} from "lucide-react";
import type { PanelComponentDefinition } from "../../lib/component-library";
import { definitions, type DesignerMode, type LibraryDefinition } from "../../lib/model";

const modeLabels: Record<DesignerMode, string> = {
  frontPanel: "Čelní panel",
  internalPanel: "Vnitřní panel",
  componentMount: "Držáky",
  rackPanel: "Rack & DIN",
  template: "Šablona",
};

type LibraryFilters = {
  verified: boolean;
  approximate: boolean;
  custom: boolean;
  mountable: boolean;
  panelOnly: boolean;
  internalOnly: boolean;
};

export function ComponentSearch({
  value,
  count,
  onChange,
}: {
  value: string;
  count: number;
  onChange: (value: string) => void;
}) {
  return (
    <label className="component-search">
      <Search size={14} />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={`Hledat v ${count} komponentách…`}
      />
    </label>
  );
}

export const ComponentLibraryItem = memo(function ComponentLibraryItem({
  definition,
  favorite,
  onFavorite,
  onAdd,
}: {
  definition: LibraryDefinition;
  favorite: boolean;
  onFavorite: () => void;
  onAdd: () => void;
}) {
  return (
    <div className="component-library-item">
      <div className="component-icon">
        {definition.shape === "circle" ? <CirclePlus size={16} /> : <Box size={16} />}
      </div>
      <button className="component-copy" onClick={onAdd}>
        <strong>{definition.name}</strong>
        <span>
          {definition.verificationStatus === "datasheetVerified"
            ? "Ověřeno"
            : definition.verificationStatus === "custom"
              ? "Vlastní"
              : "Orientační"}
          {definition.compatibleMountTypes.length ? " · držák" : ""}
        </span>
      </button>
      <button
        className={`favorite-button ${favorite ? "active" : ""}`}
        onClick={onFavorite}
        aria-label={favorite ? "Odebrat z oblíbených" : "Přidat do oblíbených"}
      >
        <Star size={13} fill={favorite ? "currentColor" : "none"} />
      </button>
      <button className="add-component-button" onClick={onAdd} aria-label={`Přidat ${definition.name}`}>
        <Plus size={14} />
      </button>
    </div>
  );
});

function customDefinitions(custom: PanelComponentDefinition[]): LibraryDefinition[] {
  return custom.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    shape:
      item.cutout?.shape === "circle"
        ? "circle"
        : item.cutout?.shape === "roundedRectangle"
          ? "roundedRectangle"
          : "rectangle",
    width: item.cutout?.width ?? item.pcb?.width,
    height: item.cutout?.height ?? item.pcb?.height,
    diameter: item.cutout?.diameter,
    cutout: Boolean(item.cutout),
    verificationStatus: item.verificationStatus,
    compatibleMountTypes: item.compatibleMountTypes,
    modes: item.cutout
      ? ["frontPanel", "rackPanel", "template"]
      : ["internalPanel", "componentMount", "rackPanel"],
  }));
}

export function ComponentLibrary({
  mode,
  custom,
  onAdd,
  onOpenCustom,
}: {
  mode: DesignerMode;
  custom: PanelComponentDefinition[];
  onAdd: (definition: LibraryDefinition) => void;
  onOpenCustom: () => void;
}) {
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState<Set<string>>(() => new Set());
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<LibraryFilters>({
    verified: false,
    approximate: false,
    custom: false,
    mountable: false,
    panelOnly: false,
    internalOnly: false,
  });

  const available = useMemo(
    () =>
      [...customDefinitions(custom), ...definitions].filter((definition) =>
        (definition.modes as string[]).includes(mode),
      ),
    [custom, mode],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("cs");
    return available.filter((definition) => {
      const searchText = [
        definition.name,
        definition.id,
        definition.category,
        definition.verificationStatus,
      ].join(" ").toLocaleLowerCase("cs");
      if (needle && !searchText.includes(needle)) return false;
      if (filters.verified && definition.verificationStatus !== "datasheetVerified") return false;
      if (filters.approximate && definition.verificationStatus !== "approximate") return false;
      if (filters.custom && definition.verificationStatus !== "custom") return false;
      if (filters.mountable && !definition.compatibleMountTypes.length) return false;
      if (filters.panelOnly && !definition.cutout) return false;
      if (filters.internalOnly && definition.cutout) return false;
      return true;
    });
  }, [available, filters, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, LibraryDefinition[]>();
    for (const definition of filtered) {
      const current = map.get(definition.category) ?? [];
      current.push(definition);
      map.set(definition.category, current);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b, "cs"));
  }, [filtered]);

  const setFilter = (key: keyof LibraryFilters) =>
    setFilters((current) => ({ ...current, [key]: !current[key] }));

  return (
    <div className="component-library">
      <div className="component-library-header">
        <div>
          <span>Knihovna komponent</span>
          <strong>{modeLabels[mode]}</strong>
        </div>
        <button className="text-action" onClick={onOpenCustom}>Vlastní +</button>
      </div>
      <div className="library-controls">
        <ComponentSearch value={query} count={available.length} onChange={setQuery} />
        <button
          className={`filter-toggle ${filtersOpen ? "active" : ""}`}
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <Filter size={13} /> Filtry <ChevronDown size={12} />
        </button>
        {filtersOpen && (
          <div className="filter-grid">
            {([
              ["verified", "Ověřené"],
              ["approximate", "Orientační"],
              ["custom", "Vlastní"],
              ["mountable", "S držákem"],
              ["panelOnly", "Panelové"],
              ["internalOnly", "Vnitřní"],
            ] as const).map(([key, label]) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={filters[key]}
                  onChange={() => setFilter(key)}
                />
                {label}
              </label>
            ))}
          </div>
        )}
      </div>
      <div className="library-scroll" data-testid="library-scroll">
        {grouped.map(([category, items]) => (
          <details className="library-category" key={category} open>
            <summary>
              <span>{category}</span>
              <small>{items.length}</small>
            </summary>
            <div>
              {items.map((definition) => (
                <ComponentLibraryItem
                  key={definition.id}
                  definition={definition}
                  favorite={favorites.has(definition.id)}
                  onFavorite={() =>
                    setFavorites((current) => {
                      const next = new Set(current);
                      if (next.has(definition.id)) next.delete(definition.id);
                      else next.add(definition.id);
                      return next;
                    })
                  }
                  onAdd={() => onAdd(definition)}
                />
              ))}
            </div>
          </details>
        ))}
        {!grouped.length && <div className="library-empty">Žádná komponenta neodpovídá filtrům.</div>}
      </div>
    </div>
  );
}
