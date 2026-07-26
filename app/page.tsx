import type { Metadata } from "next";
import { PanelForge } from "./components/PanelForge";

export const metadata: Metadata = {
  title: "PanelForge – parametrický CAD technických panelů",
  description:
    "Navrhněte technický panel, rozmístěte komponenty a exportujte výrobní STL, 3MF, SVG nebo JSON.",
};

export default function Home() {
  return <PanelForge />;
}
