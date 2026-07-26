"use client";

import type { PointerEvent, ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

type ResizableSidebarProps = {
  side: "left" | "right";
  width: number;
  collapsed: boolean;
  onWidthChange: (width: number) => void;
  onToggle: () => void;
  label: string;
  children: ReactNode;
};

export function ResizableSidebar({
  side,
  width,
  collapsed,
  onWidthChange,
  onToggle,
  label,
  children,
}: ResizableSidebarProps) {
  const startResize = (event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = width;
    let frame = 0;
    const move = (pointerEvent: globalThis.PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const delta = pointerEvent.clientX - startX;
        onWidthChange(startWidth + (side === "left" ? delta : -delta));
      });
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      document.body.classList.remove("is-resizing-sidebar");
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", stop);
    };
    document.body.classList.add("is-resizing-sidebar");
    addEventListener("pointermove", move);
    addEventListener("pointerup", stop, { once: true });
  };

  return (
    <aside
      className={`editor-sidebar editor-sidebar-${side} ${collapsed ? "is-collapsed" : ""}`}
      aria-label={label}
      data-testid={`${side}-sidebar`}
    >
      <div className="sidebar-rail">
        <button
          className="icon-button"
          onClick={onToggle}
          title={collapsed ? `Zobrazit ${label}` : `Skrýt ${label}`}
          aria-label={collapsed ? `Zobrazit ${label}` : `Skrýt ${label}`}
        >
          {side === "left" ? (
            collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />
          ) : collapsed ? (
            <ChevronLeft size={16} />
          ) : (
            <ChevronRight size={16} />
          )}
        </button>
        {collapsed && <span className="rail-label">{label}</span>}
      </div>
      {!collapsed && <div className="sidebar-content">{children}</div>}
      {!collapsed && (
        <div
          className={`sidebar-resizer sidebar-resizer-${side}`}
          onPointerDown={startResize}
          role="separator"
          aria-orientation="vertical"
          aria-label={`Změnit šířku: ${label}`}
        />
      )}
    </aside>
  );
}
