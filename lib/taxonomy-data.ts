import type { MaterialUnit } from "@/lib/database.types";

/**
 * §3 materials taxonomy — seeded exactly. HSN codes: ferrous 7204,
 * copper 7404, aluminium 7602, paper 4707, plastics 3915.
 */

export interface GradeSeed {
  slug: string;
  name: string;
  subcategory?: string;
  isri_code?: string;
  unit?: MaterialUnit;
  hsn_code?: string;
  description?: string;
}

export interface CategorySeed {
  slug: string;
  name: string;
  grades: GradeSeed[];
}

export const TAXONOMY: CategorySeed[] = [
  {
    slug: "ferrous",
    name: "Ferrous",
    grades: [
      { slug: "hms-1", name: "HMS 1", isri_code: "ISRI 200-206", hsn_code: "7204", description: "Heavy melting steel scrap, minimum 1/4\" thickness, free of cast and galvanised material." },
      { slug: "hms-1-2-80-20", name: "HMS 1&2 (80:20)", hsn_code: "7204", description: "Blend of 80% HMS 1 and 20% HMS 2 — the standard import blend." },
      { slug: "hms-1-2-70-30", name: "HMS 1&2 (70:30)", hsn_code: "7204", description: "Blend of 70% HMS 1 and 30% HMS 2." },
      { slug: "lms", name: "LMS (Light Melting Scrap)", hsn_code: "7204", description: "Light-gauge steel scrap: sheets, strips, light structurals." },
      { slug: "shredded-scrap", name: "Shredded Scrap", isri_code: "ISRI 210-211", hsn_code: "7204", description: "Homogeneous shredded steel, typically from auto shredders." },
      { slug: "crc-bundles", name: "CRC Bundles", hsn_code: "7204", description: "Cold-rolled coil offcuts, hydraulically bundled." },
      { slug: "plate-structural", name: "Plate & Structural (P&S)", hsn_code: "7204", description: "Cut plate and structural steel, 3ft and under." },
      { slug: "turnings-borings", name: "Turnings & Borings", hsn_code: "7204", description: "Machine-shop turnings and borings, free of excess oil." },
      { slug: "rail-scrap", name: "Rail Scrap", hsn_code: "7204", description: "Used rails (R50/R65), cut or uncut." },
      { slug: "ci-scrap", name: "Cast Iron (CI) Scrap", hsn_code: "7204", description: "Machinery castings, pipes, counterweights." },
    ],
  },
  {
    slug: "non-ferrous",
    name: "Non-Ferrous",
    grades: [
      { slug: "millberry", name: "Millberry (Bare Bright)", subcategory: "Copper", hsn_code: "7404", description: "Clean, uncoated, unalloyed copper wire, min 99% Cu." },
      { slug: "berry-candy", name: "Berry/Candy (#1)", subcategory: "Copper", hsn_code: "7404", description: "#1 copper: clean tube, heavy wire, clippings." },
      { slug: "birch-cliff", name: "Birch/Cliff (#2)", subcategory: "Copper", hsn_code: "7404", description: "#2 copper: burnt wire, light tube, plated copper." },
      { slug: "copper-cable", name: "Copper Cable Scrap", subcategory: "Copper", hsn_code: "7404", description: "Insulated copper cable, recovery % declared by seller." },
      { slug: "brass-honey", name: "Brass Honey", subcategory: "Copper", hsn_code: "7404", description: "Yellow brass solids." },
      { slug: "brass-pipe", name: "Brass Pipe", subcategory: "Copper", hsn_code: "7404", description: "Clean brass pipe, free of fittings." },
      { slug: "gun-metal", name: "Gun Metal", subcategory: "Copper", hsn_code: "7404", description: "Machinery bronze / gunmetal solids (Ebony)." },
      { slug: "tense", name: "Tense (Cast)", subcategory: "Aluminium", hsn_code: "7602", description: "Mixed aluminium castings." },
      { slug: "taint-tabor", name: "Taint/Tabor (Sheet)", subcategory: "Aluminium", hsn_code: "7602", description: "Clean mixed old alloy aluminium sheet." },
      { slug: "zorba", name: "Zorba (Shredded Mix)", subcategory: "Aluminium", hsn_code: "7602", description: "Shredded mixed non-ferrous, predominantly aluminium." },
      { slug: "trump", name: "Trump (Turnings)", subcategory: "Aluminium", hsn_code: "7602", description: "Aluminium turnings and borings." },
      { slug: "ubc", name: "UBC (Used Beverage Cans)", subcategory: "Aluminium", hsn_code: "7602", description: "Baled or loose used beverage cans." },
      { slug: "aluminium-wheels", name: "Aluminium Wheels (Troma)", subcategory: "Aluminium", hsn_code: "7602", description: "Clean auto wheels, free of steel and lead weights." },
      { slug: "aluminium-wire", name: "Aluminium Wire Scrap", subcategory: "Aluminium", hsn_code: "7602", description: "EC-grade wire and cable, clean or with steel core declared." },
      { slug: "lead-battery", name: "Lead Battery Scrap (Rains)", subcategory: "Other", description: "Drained lead-acid batteries." },
      { slug: "zinc-die-cast", name: "Zinc Die Cast (Saves)", subcategory: "Other", description: "Zinc-base die castings, clean." },
      { slug: "ss-304", name: "Stainless Steel 304", subcategory: "Other", description: "18-8 stainless solids and clips." },
      { slug: "ss-316", name: "Stainless Steel 316", subcategory: "Other", description: "Moly-bearing stainless solids." },
    ],
  },
  {
    slug: "plastics",
    name: "Plastics",
    grades: [
      { slug: "pet-bottles", name: "PET Bottles (Clear/Baled)", unit: "KG", hsn_code: "3915", description: "Post-consumer clear PET bottles, baled." },
      { slug: "pet-flakes", name: "PET Flakes", unit: "KG", hsn_code: "3915", description: "Hot-washed clear PET flakes." },
      { slug: "hdpe", name: "HDPE (Blow/Injection)", unit: "KG", hsn_code: "3915", description: "HDPE regrind or baled — blow-moulding and injection grades." },
      { slug: "ldpe-film", name: "LDPE Film", unit: "KG", hsn_code: "3915", description: "Natural or mixed-colour LDPE film, baled." },
      { slug: "pp", name: "PP (Mixed/Battery Cases)", unit: "KG", hsn_code: "3915", description: "Polypropylene: mixed rigids or washed battery-case regrind." },
      { slug: "pvc", name: "PVC", unit: "KG", hsn_code: "3915", description: "PVC pipe, profile and cable insulation scrap." },
      { slug: "abs", name: "ABS", unit: "KG", hsn_code: "3915", description: "ABS regrind or baled appliance scrap." },
    ],
  },
  {
    slug: "paper",
    name: "Paper",
    grades: [
      { slug: "occ", name: "OCC (Old Corrugated Cartons)", hsn_code: "4707", description: "Baled corrugated containers." },
      { slug: "onp", name: "ONP (Old Newspaper)", hsn_code: "4707", description: "Baled old newspapers, over-issue or post-consumer." },
      { slug: "mixed-office-paper", name: "Mixed Office Paper", hsn_code: "4707", description: "Sorted office paper, staples ok." },
      { slug: "kraft-waste", name: "Kraft Waste", hsn_code: "4707", description: "Kraft bags and sack waste." },
    ],
  },
  {
    slug: "e-waste",
    name: "E-waste",
    grades: [
      { slug: "pcb-high", name: "PCB Scrap (High Grade)", unit: "KG", description: "Telecom/server boards with gold content." },
      { slug: "pcb-medium", name: "PCB Scrap (Medium Grade)", unit: "KG", description: "Computer motherboards and similar." },
      { slug: "pcb-low", name: "PCB Scrap (Low Grade)", unit: "KG", description: "TV/appliance boards." },
      { slug: "mixed-e-waste", name: "Mixed E-waste", unit: "KG", description: "Unsorted WEEE, category declared by seller." },
      { slug: "wire-cable-scrap", name: "Wire & Cable Scrap", unit: "KG", description: "Mixed insulated wire and cable." },
    ],
  },
  {
    slug: "rubber-tyre",
    name: "Rubber & Tyre",
    grades: [
      { slug: "whole-tyres", name: "Whole Tyres", description: "Used whole tyres, truck/passenger, baled or loose." },
      { slug: "tyre-shreds", name: "Tyre Shreds", description: "Shredded tyres, 50-150mm." },
      { slug: "crumb-rubber", name: "Crumb Rubber", unit: "KG", description: "Granulated rubber, mesh size declared." },
    ],
  },
  {
    slug: "other",
    name: "Other",
    grades: [
      { slug: "glass-cullet", name: "Glass Cullet", description: "Sorted container-glass cullet." },
      { slug: "textile-waste", name: "Textile Waste", unit: "KG", description: "Pre/post-consumer textile clippings and rags." },
      { slug: "used-batteries", name: "Used Batteries (Misc)", unit: "KG", description: "Mixed used batteries, chemistry declared." },
    ],
  },
];
