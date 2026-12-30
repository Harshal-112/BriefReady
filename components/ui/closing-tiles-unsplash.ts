import type { ClosingTile } from "@/components/ui/closing-tiles-sphere";

// Stock photography for the BriefReady closing scene (Unsplash).
// Pass as `tiles` to <ClosingTiles /> to override the original floo.design shots.
const photo = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=640&q=80`;

export const UNSPLASH_CLOSING_TILES: ClosingTile[] = [
  { src: photo("photo-1460925895917-afdab827c52f"), title: "Clear reporting", tag: "Analytics" },
  { src: photo("photo-1551288049-bebda4e38f71"), title: "Data at a glance", tag: "Dashboards" },
  { src: photo("photo-1519389950473-47ba0277781c"), title: "Aligned teams", tag: "Workspace" },
  { src: photo("photo-1498050108023-c5249f4df085"), title: "Built with care", tag: "Engineering" },
  { src: photo("photo-1522071820081-009f0129c71c"), title: "Working together", tag: "Collaboration" },
  { src: photo("photo-1559028012-481c04fa702d"), title: "Thoughtful design", tag: "Product" },
  { src: photo("photo-1507238691740-187a5b1d37b8"), title: "Interface craft", tag: "UX" },
  { src: photo("photo-1558655146-d09347e92766"), title: "From sketch to ship", tag: "Design" },
  { src: photo("photo-1486406146926-c627a92ad1ab"), title: "Structure that lasts", tag: "Architecture" },
  { src: photo("photo-1517245386807-bb43f82c33c4"), title: "Shared space", tag: "Studio" },
  { src: photo("photo-1531482615713-2afd69097998"), title: "Ideas in motion", tag: "Planning" },
  { src: photo("photo-1556761175-b413da4baf72"), title: "Client partnership", tag: "Team" },
  { src: photo("photo-1521737711867-e3b97375f902"), title: "Every voice heard", tag: "Workshop" },
  { src: photo("photo-1497366754035-f200968a6e72"), title: "Room to think", tag: "Office" },
  { src: photo("photo-1497366811353-6870744d04b2"), title: "Focused work", tag: "Office" },
  { src: photo("photo-1516321318423-f06f85e504b3"), title: "Clear delivery", tag: "Workflow" },
  { src: photo("photo-1461749280684-dccba630e2f6"), title: "Clean implementation", tag: "Code" },
  { src: photo("photo-1531297484001-80022131f5a1"), title: "Ready to launch", tag: "Product" },
  { src: photo("photo-1522202176988-66273c2fd55f"), title: "Learning together", tag: "Team" },
  { src: photo("photo-1542744173-8e7e53415bb0"), title: "Next steps", tag: "Strategy" },
];
