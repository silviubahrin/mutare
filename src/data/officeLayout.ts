export type DividerTone = "mustard" | "stone";

export interface ClusterSpec {
  id: "A" | "B" | "C" | "D" | "E";
  name: string;
  center: [number, number];
  rotationY: number;
  bays: 1 | 2;
  orientation: "ew" | "ns";
  dividerTone: DividerTone;
  doubleCabinetEnd?: boolean;
  cameraPreset: {
    position: [number, number, number];
    target: [number, number, number];
  };
}

export interface DeskSpec {
  id: number;
  code: string;
  clusterId: ClusterSpec["id"];
  clusterName: string;
  seatLabel: string;
  dividerTone: DividerTone;
  position: [number, number, number];
  chairPosition: [number, number, number];
  chairRotationY: number;
  pinPosition: [number, number, number];
}

export interface LandmarkSpec {
  id: string;
  label: string;
  kind: "park" | "windows" | "kitchen" | "entrance";
  position: [number, number, number];
}

export const CLUSTERS: ClusterSpec[] = [
  {
    id: "A",
    name: "Insula A · Parc",
    center: [2.05, -3.55],
    rotationY: -0.08,
    bays: 2,
    orientation: "ew",
    dividerTone: "mustard",
    cameraPreset: {
      position: [6.8, 4.4, -7.8],
      target: [2.0, 0.85, -3.4],
    },
  },
  {
    id: "B",
    name: "Insula B · Geam",
    center: [2.25, 0.0],
    rotationY: -0.02,
    bays: 2,
    orientation: "ew",
    dividerTone: "stone",
    cameraPreset: {
      position: [7.4, 4.3, -1.6],
      target: [2.2, 0.85, 0.0],
    },
  },
  {
    id: "C",
    name: "Insula C · Sud",
    center: [2.25, 3.35],
    rotationY: 0,
    bays: 2,
    orientation: "ew",
    dividerTone: "stone",
    doubleCabinetEnd: true,
    cameraPreset: {
      position: [7.2, 4.4, 6.2],
      target: [2.2, 0.85, 3.3],
    },
  },
  {
    id: "D",
    name: "Insula D · Centru",
    center: [-2.15, 1.35],
    rotationY: 0.02,
    bays: 2,
    orientation: "ew",
    dividerTone: "mustard",
    cameraPreset: {
      position: [-6.4, 4.6, 5.4],
      target: [-2.1, 0.85, 1.3],
    },
  },
  {
    id: "E",
    name: "Insula E · Duo",
    center: [-2.35, -2.55],
    rotationY: 0,
    bays: 1,
    orientation: "ns",
    dividerTone: "stone",
    cameraPreset: {
      position: [-6.2, 4.2, -5.8],
      target: [-2.3, 0.85, -2.5],
    },
  },
];

export interface CameraTourStop {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_TOUR_STOPS: CameraTourStop[] = [
  {
    id: "overview",
    label: "Ansamblu",
    position: [-8.8, 10.6, 10.8],
    target: [0.1, 0.35, -0.1],
  },
  {
    id: "park",
    label: "Parc",
    position: [9.4, 5.4, -7.8],
    target: [2.1, 0.8, -1.8],
  },
  {
    id: "duo",
    label: "Duo 2",
    position: [-6.8, 4.4, -6.2],
    target: [-2.2, 0.8, -2.4],
  },
  {
    id: "entrance",
    label: "Intrare",
    position: [-2.4, 5.2, 10.4],
    target: [-0.4, 0.7, 3.6],
  },
  {
    id: "top",
    label: "De sus",
    position: [0.05, 17.5, 0.25],
    target: [0.05, 0, -0.1],
  },
];

export const LANDMARKS: LandmarkSpec[] = [
  {
    id: "park",
    label: "Parcul Caragiale",
    kind: "park",
    position: [6.8, 1.3, -3.5],
  },
  {
    id: "windows",
    label: "Geamuri",
    kind: "windows",
    position: [5.25, 2.35, 0.35],
  },
  {
    id: "entrance",
    label: "Intrare",
    kind: "entrance",
    position: [-3.1, 1.3, 5.5],
  },
  {
    id: "kitchen",
    label: "Bucătărie →",
    kind: "kitchen",
    position: [1.0, 1.45, 5.55],
  },
];

const DESK_HALF_W = 0.70;
const DESK_HALF_D = 0.40;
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
      const offsets = [
        { lx: -DESK_HALF_W, lz: -DESK_HALF_D, cdx: -DESK_HALF_W, cdz: -DESK_HALF_D - 0.52, rot: 0, seatLabel: "Nord · Interior" },
        { lx: DESK_HALF_W, lz: -DESK_HALF_D, cdx: DESK_HALF_W, cdz: -DESK_HALF_D - 0.52, rot: 0, seatLabel: "Nord · Geam" },
        { lx: -DESK_HALF_W, lz: DESK_HALF_D, cdx: -DESK_HALF_W, cdz: DESK_HALF_D + 0.52, rot: Math.PI, seatLabel: "Sud · Interior" },
        { lx: DESK_HALF_W, lz: DESK_HALF_D, cdx: DESK_HALF_W, cdz: DESK_HALF_D + 0.52, rot: Math.PI, seatLabel: "Sud · Geam" },
      ];

      for (const seat of offsets) {
        const id = nextId++;
        const [rx, rz] = rotateOffset(seat.lx, seat.lz, ry);
        const [chx, chz] = rotateOffset(seat.cdx, seat.cdz, ry);
        result.push({
          id,
          code: `B-${String(id).padStart(2, "0")}`,
          clusterId: cluster.id,
          clusterName: cluster.name,
          seatLabel: seat.seatLabel,
          dividerTone: cluster.dividerTone,
          position: [cx + rx, DESK_TOP_Y, cz + rz],
          chairPosition: [cx + chx, 0, cz + chz],
          chairRotationY: ry + seat.rot,
          pinPosition: [cx + rx, 0.98, cz + rz],
        });
      }
    } else {
      const duoOffsets = [
        { lx: -DESK_HALF_D, lz: 0, cdx: -DESK_HALF_D - 0.52, cdz: 0, rot: Math.PI / 2, seatLabel: "Vest · Geam" },
        { lx: DESK_HALF_D, lz: 0, cdx: DESK_HALF_D + 0.52, cdz: 0, rot: -Math.PI / 2, seatLabel: "Est · Interior" },
      ];

      for (const seat of duoOffsets) {
        const id = nextId++;
        const [rx, rz] = rotateOffset(seat.lx, seat.lz, ry);
        const [chx, chz] = rotateOffset(seat.cdx, seat.cdz, ry);
        result.push({
          id,
          code: `B-${String(id).padStart(2, "0")}`,
          clusterId: cluster.id,
          clusterName: cluster.name,
          seatLabel: seat.seatLabel,
          dividerTone: cluster.dividerTone,
          position: [cx + rx, DESK_TOP_Y, cz + rz],
          chairPosition: [cx + chx, 0, cz + chz],
          chairRotationY: ry + seat.rot,
          pinPosition: [cx + rx, 0.98, cz + rz],
        });
      }
    }
  }

  return result;
}

export const DESKS: DeskSpec[] = buildDesks();
