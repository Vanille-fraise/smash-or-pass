import type React from "react";
import type { RecapData, RecapDesignId } from "../types";
import { MosaicStampWall } from "./MosaicStampWall";
import { SplitTally } from "./SplitTally";
import { TcgBinderShelf } from "./TcgBinderShelf";
import { StatsPoster } from "./StatsPoster";

export type RecapDesignRender = (
  data: RecapData,
  logo: string | null,
) => React.ReactElement;

export type RecapDesignDef = {
  id: RecapDesignId;
  label: string;
  render: RecapDesignRender;
};

export const RECAP_DESIGNS: RecapDesignDef[] = [
  { id: 1, label: "Mosaic Stamp Wall", render: MosaicStampWall },
  { id: 3, label: "Split Tally", render: SplitTally },
  { id: 5, label: "Stacked Mosaics", render: TcgBinderShelf },
  { id: 6, label: "Stats Poster", render: StatsPoster },
  {
    id: 7,
    label: "Corner Marks",
    render: (data, logo) => MosaicStampWall(data, logo, "corner"),
  },
  {
    id: 8,
    label: "Verdict Banners",
    render: (data, logo) => MosaicStampWall(data, logo, "banner"),
  },
];

export function getDesign(id: RecapDesignId): RecapDesignDef {
  const design = RECAP_DESIGNS.find((d) => d.id === id);
  if (!design) throw new Error(`Unknown recap design id: ${id}`);
  return design;
}
