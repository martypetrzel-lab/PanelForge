import type { Metadata } from "next";
import { PanelForge } from "./components/PanelForge";

export const metadata: Metadata = {
  title: "PanelForge – parametrický generátor panelů",
  description: "Navrhněte ovládací panel a exportujte výrobní STL, 3MF, SVG nebo JSON.",
};

export default function Home() {
  return <PanelForge />;
}
