export type DividerTone = "mustard" | "stone";

export interface ClusterSpec {
  id: "A" | "B" | "C" | "D" | "E";
  name: string;
  shortName: string;
  subtitle: string;
  center: [number, number]; // [x, z] in meters
  rotationY: number;
  bays: 1 | 2; // 2 = 4 desks (2x2), 1 = 2 desks (1x2)
  orientation: "ew" | "ns"; // divider runs along X ('ew') or along Z ('ns')
  dividerTone: DividerTone;
  doubleCabinetEnd?: boolean;
  cameraPreset: {
    position: [number, number, number];
    target: [number, number, number];
  };
  photos: string[];
  perks: string[];
}

export interface DeskSpec {
  id: number;
  code: string;
  clusterId: ClusterSpec["id"];
  clusterName: string;
  seatLabel: string;
  dividerTone: DividerTone;
  /** World center of the individual desk surface [x, y, z] */
  position: [number, number, number];
  /** World chair position [x, y, z] */
  chairPosition: [number, number, number];
  /** Chair Y rotation facing toward the desk/divider */
  chairRotationY: number;
  /** Pin anchor directly above the desk */
  pinPosition: [number, number, number];
  /** World bounding box center for hover wireframe guide */
  boundsSize: [number, number, number];
  windowView: "Parc & Barițiu" | "Str. Barițiu" | "Fereastră laterală" | "Interior luminos";
  kitchenSteps: string;
  vibeTag: string;
  photos: string[];
}

export interface LandmarkSpec {
  id: string;
  label: string;
  roSubtitle: string;
  kind: "park" | "windows" | "entrance" | "kitchen" | "street" | "mural";
  position: [number, number, number];
}

export const OFFICE_META = {
  projectName: "mutare",
  building: "Banca Transilvania · Etaj birouri",
  address: "Strada George Barițiu nr. 1, Centru, Cluj-Napoca",
  mapsUrl: "https://maps.app.goo.gl/yn7ypvUXvuQEMKSx6",
  coords: { lat: 46.7734129, lng: 23.5880387 },
  parkName: "Parcul I.L. Caragiale & Canalul Morii",
  teamTarget: "~20 colegi",
  totalDesks: 18,
  totalClusters: 5,
};

export const GALLERY_PHOTOS: { src: string; title: string; caption: string }[] = [
  {
    src: "photos/wide-windows.jpg",
    title: "Deschiderea spre geamuri",
    caption: "Cele 3 insule de la fereastră cu priveliște spre Str. Barițiu & Parc",
  },
  {
    src: "photos/photo-8.jpg",
    title: "Colțul spre Parcul Caragiale",
    caption: "Insula A (despărțitoare galben-muștar), coloana rotundă și copacii parcului",
  },
  {
    src: "photos/photo-9.jpg",
    title: "Insula de mijloc (Barițiu)",
    caption: "Lumină naturală de dimineață și lampă arhitecturală T-bar",
  },
  {
    src: "photos/photo-6.jpg",
    title: "Insula centrală & peretele grafic",
    caption: "Mese albe mate, dulapuri cu cheie și mocheta în carouri antracit",
  },
  {
    src: "photos/photo-7.jpg",
    title: "Vedere diagonală dinspre colț",
    caption: "Relația dintre insulele galbene, cele gri și ieșirea spre intrare",
  },
  {
    src: "photos/photo-3.jpg",
    title: "Podul de 2 locuri",
    caption: "Colțul retras de 2 birouri lângă geamul lateral și muralul cu arcuri",
  },
  {
    src: "photos/photo-2.jpg",
    title: "Axul central",
    caption: "Circulație largă și semn verde de ieșire spre intrare & bucătărie",
  },
  {
    src: "photos/photo-5.jpg",
    title: "Prima vizită cu echipa",
    caption: "Cutii de mutare, teste de lumină și primele negocieri pe locuri",
  },
  {
    src: "photos/sketch.jpg",
    title: "Schița originală pe hârtie",
    caption: "Planul de bază cu cele 4 insule de 4 + podul de 2, Intrarea și Park Windows",
  },
];

export const CLUSTERS: ClusterSpec[] = [
  {
    id: "A",
    name: "Insula A · Geam Parc",
    shortName: "Geam Parc (01–04)",
    subtitle: "Colțul nord-est, chiar lângă Parcul I.L. Caragiale",
    center: [2.45, -5.05],
    rotationY: -0.1,
    bays: 2,
    orientation: "ew",
    dividerTone: "mustard",
    cameraPreset: {
      position: [8.4, 5.2, -10.8],
      target: [2.4, 0.9, -4.8],
    },
    photos: ["photos/photo-8.jpg", "photos/wide-windows.jpg", "photos/photo-6.jpg"],
    perks: ["Priveliște dublă Parc + Barițiu", "Panouri galben-muștar", "Lumină naturală toată ziua"],
  },
  {
    id: "B",
    name: "Insula B · Geam Centru",
    shortName: "Geam Centru (05–08)",
    subtitle: "Lângă fereastra din mijloc și stâlpul rotund spre Barițiu",
    center: [2.85, -0.85],
    rotationY: -0.04,
    bays: 2,
    orientation: "ew",
    dividerTone: "stone",
    cameraPreset: {
      position: [9.0, 5.0, -3.2],
      target: [2.8, 0.9, -0.8],
    },
    photos: ["photos/photo-9.jpg", "photos/wide-windows.jpg", "photos/photo-7.jpg"],
    perks: ["Vedere directă pe Str. Barițiu", "Panouri gri-piatră calme", "Echilibrat față de intrare"],
  },
  {
    id: "C",
    name: "Insula C · Geam & Cafea",
    shortName: "Geam & Cafea (09–12)",
    subtitle: "Insula din dreapta-jos, cel mai aproape de bucătărie & espressor",
    center: [2.85, 2.95],
    rotationY: 0,
    bays: 2,
    orientation: "ew",
    dividerTone: "stone",
    doubleCabinetEnd: true,
    cameraPreset: {
      position: [8.8, 5.2, 6.2],
      target: [2.8, 0.9, 3.0],
    },
    photos: ["photos/wide-windows.jpg", "photos/photo-7.jpg", "photos/photo-2.jpg"],
    perks: ["3 pași până la espressor", "Dulap dublu la capăt", "Fereastră sud-est luminoasă"],
  },
  {
    id: "D",
    name: "Insula D · Centrală",
    shortName: "Centrală (13–16)",
    subtitle: "Insula galbenă interioară, între intrare și zona de lucru",
    center: [-2.65, 1.45],
    rotationY: 0.02,
    bays: 2,
    orientation: "ew",
    dividerTone: "mustard",
    cameraPreset: {
      position: [-7.6, 5.4, 6.4],
      target: [-2.5, 0.9, 1.4],
    },
    photos: ["photos/photo-6.jpg", "photos/photo-7.jpg", "photos/photo-5.jpg"],
    perks: ["Fără reflexii directe pe monitor", "Panouri galben-muștar", "Acces rapid la toate insulele"],
  },
  {
    id: "E",
    name: "Insula E · Duo Pod",
    shortName: "Duo Pod (17–18)",
    subtitle: "Pod intim de 2 locuri între stâlp, geam și peretele cu arcuri",
    center: [-2.75, -3.55],
    rotationY: 0,
    bays: 1,
    orientation: "ns",
    dividerTone: "stone",
    cameraPreset: {
      position: [-7.6, 4.9, -7.8],
      target: [-2.7, 0.9, -3.5],
    },
    photos: ["photos/photo-3.jpg", "photos/photo-7.jpg", "photos/sketch.jpg"],
    perks: ["Doar 2 birouri în insulă", "Liniște maximă", "Geam lateral dedicat"],
  },
];

export interface CameraTourStop {
  id: string;
  label: string;
  caption: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_TOUR_STOPS: CameraTourStop[] = [
  {
    id: "overview",
    label: "Ansamblu",
    caption: "Tot open-space-ul: 18 birouri, bucătăria din dreapta-jos și geamurile spre parc.",
    position: [-10.8, 12.8, 13.4],
    target: [0.4, 0.4, -0.3],
  },
  {
    id: "park",
    label: "Parc & Geamuri",
    caption: "Latura de est cu priveliște directă spre Parcul I.L. Caragiale și Str. Barițiu.",
    position: [11.2, 6.4, -9.8],
    target: [2.5, 0.9, -2.5],
  },
  {
    id: "kitchen",
    label: "Intrare & Bucătărie",
    caption: "Intri din stânga-jos, iar imediat în dreapta este zona de bucătărie și cafea.",
    position: [-2.8, 6.2, 12.4],
    target: [1.4, 0.8, 5.8],
  },
  {
    id: "duo",
    label: "Duo Pod (2 locuri)",
    caption: "Singura insulă de 2 persoane, retrasă lângă peretele cu arcuri și geam.",
    position: [-8.2, 5.1, -8.0],
    target: [-2.6, 0.9, -3.4],
  },
  {
    id: "top",
    label: "Plan de sus",
    caption: "Unghi orto-like exact ca pe schița desenată pe foaie.",
    position: [0.1, 21.5, 0.3],
    target: [0.1, 0, -0.2],
  },
];

export const LANDMARKS: LandmarkSpec[] = [
  {
    id: "park",
    label: "Parcul I.L. Caragiale",
    roSubtitle: "Copaci & Canalul Morii",
    kind: "park",
    position: [8.4, 1.35, -5.2],
  },
  {
    id: "windows",
    label: "Geamuri Barițiu",
    roSubtitle: "5 ferestre înalte",
    kind: "windows",
    position: [6.8, 2.3, -0.6],
  },
  {
    id: "kitchen",
    label: "Bucătărie & Cafea",
    roSubtitle: "Espressor · Chiuvetă · Bar",
    kind: "kitchen",
    position: [4.0, 1.65, 6.35],
  },
  {
    id: "entrance",
    label: "Intrare",
    roSubtitle: "Acces principal",
    kind: "entrance",
    position: [-4.2, 1.5, 7.35],
  },
  {
    id: "mural",
    label: "Perete Arcuri",
    roSubtitle: "Zonă silențioasă",
    kind: "mural",
    position: [-6.15, 2.2, -3.4],
  },
];

const DESK_HALF_W = 0.78;
const DESK_HALF_D = 0.42;
const DESK_TOP_Y = 0.74;

function rotateOffset(dx: number, dz: number, ry: number): [number, number] {
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  return [dx * c + dz * s, -dx * s + dz * c];
}

function buildDesks(): DeskSpec[] {
  const result: DeskSpec[] = [];
  let nextId = 1;

  for (const cluster of CLUSTERS) {
    const [cx, cz] = cluster.center;
    const ry = cluster.rotationY;

    if (cluster.orientation === "ew" && cluster.bays === 2) {
      // Top row (north side, facing south toward center divider), then bottom row (facing north)
      const offsets: Array<{
        lx: number;
        lz: number;
        chairDx: number;
        chairDz: number;
        localRot: number;
        seatLabel: string;
        windowSide: boolean;
      }> = [
        {
          lx: -DESK_HALF_W,
          lz: -DESK_HALF_D,
          chairDx: -DESK_HALF_W,
          chairDz: -DESK_HALF_D - 0.56,
          localRot: 0,
          seatLabel: "Nord · Interior",
          windowSide: false,
        },
        {
          lx: DESK_HALF_W,
          lz: -DESK_HALF_D,
          chairDx: DESK_HALF_W,
          chairDz: -DESK_HALF_D - 0.56,
          localRot: 0,
          seatLabel: "Nord · Geam",
          windowSide: true,
        },
        {
          lx: -DESK_HALF_W,
          lz: DESK_HALF_D,
          chairDx: -DESK_HALF_W,
          chairDz: DESK_HALF_D + 0.56,
          localRot: Math.PI,
          seatLabel: "Sud · Interior",
          windowSide: false,
        },
        {
          lx: DESK_HALF_W,
          lz: DESK_HALF_D,
          chairDx: DESK_HALF_W,
          chairDz: DESK_HALF_D + 0.56,
          localRot: Math.PI,
          seatLabel: "Sud · Geam",
          windowSide: true,
        },
      ];

      for (const seat of offsets) {
        const id = nextId++;
        const [rx, rz] = rotateOffset(seat.lx, seat.lz, ry);
        const [chx, chz] = rotateOffset(seat.chairDx, seat.chairDz, ry);
        const isEastBank = cluster.id === "A" || cluster.id === "B" || cluster.id === "C";
        const windowView: DeskSpec["windowView"] =
          cluster.id === "A"
            ? "Parc & Barițiu"
            : isEastBank
              ? "Str. Barițiu"
              : "Interior luminos";

        const kitchenSteps =
          cluster.id === "C"
            ? "3m până la cafea"
            : cluster.id === "B"
              ? "7m până la cafea"
              : cluster.id === "D"
                ? "8m până la cafea"
                : "11m până la cafea";

        const vibeTag =
          cluster.id === "A" && seat.windowSide
            ? "Vedere directă în parc"
            : cluster.id === "A"
              ? "Lumină nord + vibe muștar"
              : cluster.id === "B" && seat.windowSide
                ? "La geam, lângă stâlpul rotund"
                : cluster.id === "B"
                  ? "Centrul zonei de geam"
                  : cluster.id === "C" && seat.windowSide
                    ? "Geam + refill instant la cafea"
                    : cluster.id === "C"
                      ? "Aproape de bucătărie & dulap dublu"
                      : seat.seatLabel.includes("Sud")
                        ? "Lângă intrare, conectat cu echipa"
                        : "Centrul camerei,零 reflexii pe ecran".replace("零", "fără");

        result.push({
          id,
          code: `B-${String(id).padStart(2, "0")}`,
          clusterId: cluster.id,
          clusterName: cluster.name,
          seatLabel: seat.seatLabel,
          dividerTone: cluster.dividerTone,
          position: [cx + rx, DESK_TOP_Y, cz + rz],
          chairPosition: [cx + chx, 0, cz + chz],
          chairRotationY: ry + seat.localRot,
          pinPosition: [cx + rx, 1.00, cz + rz],
          boundsSize: [1.54, 0.92, 0.84],
          windowView,
          kitchenSteps,
          vibeTag,
          photos: cluster.photos,
        });
      }
    } else {
      // Cluster E: 1x2 duo pod oriented East-West across a vertical N-S divider (matches mutare.jpeg!)
      const duoOffsets: Array<{
        lx: number;
        lz: number;
        chairDx: number;
        chairDz: number;
        localRot: number;
        seatLabel: string;
      }> = [
        {
          lx: -DESK_HALF_D,
          lz: 0,
          chairDx: -DESK_HALF_D - 0.56,
          chairDz: 0,
          localRot: Math.PI / 2,
          seatLabel: "Vest · Lângă mural",
        },
        {
          lx: DESK_HALF_D,
          lz: 0,
          chairDx: DESK_HALF_D + 0.56,
          chairDz: 0,
          localRot: -Math.PI / 2,
          seatLabel: "Est · Spre cameră",
        },
      ];

      for (const seat of duoOffsets) {
        const id = nextId++;
        const [rx, rz] = rotateOffset(seat.lx, seat.lz, ry);
        const [chx, chz] = rotateOffset(seat.chairDx, seat.chairDz, ry);
        result.push({
          id,
          code: `B-${String(id).padStart(2, "0")}`,
          clusterId: cluster.id,
          clusterName: cluster.name,
          seatLabel: seat.seatLabel,
          dividerTone: cluster.dividerTone,
          position: [cx + rx, DESK_TOP_Y, cz + rz],
          chairPosition: [cx + chx, 0, cz + chz],
          chairRotationY: ry + seat.localRot,
          pinPosition: [cx + rx, 1.00, cz + rz],
          boundsSize: [0.84, 0.92, 1.54],
          windowView: "Fereastră laterală",
          kitchenSteps: "11m până la cafea",
          vibeTag: "Pod de 2 · Focus & liniște",
          photos: cluster.photos,
        });
      }
    }
  }

  return result;
}

export const DESKS: DeskSpec[] = buildDesks();

export const CONTESTED_QUIPS = [
  "Disputat la espressor ☕",
  "Negociere de colț cu echipa",
  "Două tabere, un singur geam",
  "Se rezolvă cu baraj sau o cafea",
  "Loc premium — cerere mare",
];
