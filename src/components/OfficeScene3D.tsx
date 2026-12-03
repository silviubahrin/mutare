import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Coffee, DoorOpen, Palette, Sun, Trees } from "lucide-react";
import {
  CLUSTERS,
  DESKS,
  LANDMARKS,
  type LandmarkSpec,
} from "../data/officeLayout";
import type { DeskClaim } from "../services/dibsSync";

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
  stamp: number;
}

interface OfficeScene3DProps {
  claimsByDesk: Map<number, DeskClaim[]>;
  selectedDeskId: number | null;
  hoveredDeskId: number | null;
  cameraPose: CameraPose;
  showLandmarks: boolean;
  onSelectDesk: (deskId: number) => void;
  onHoverDesk: (deskId: number | null) => void;
}

function makeCarpetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const tones = ["#2D2F35", "#35383E", "#3F4147", "#484744", "#31333A", "#3A3C42"];
  const cols = 8;
  const rows = 16;
  const cw = canvas.width / cols;
  const ch = canvas.height / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = (r * 7 + c * 13 + (r % 2) * 3) % tones.length;
      ctx.fillStyle = tones[idx];
      ctx.fillRect(c * cw, r * ch, cw, ch);

      // Subtle architectural woven striations
      ctx.fillStyle = "rgba(255,255,255,0.03)";
      for (let i = 0; i < 4; i++) {
        if ((r + c) % 2 === 0) {
          ctx.fillRect(c * cw + i * (cw / 4), r * ch, 1.2, ch);
        } else {
          ctx.fillRect(c * cw, r * ch + i * (ch / 4), cw, 1.2);
        }
      }

      ctx.strokeStyle = "rgba(0,0,0,0.22)";
      ctx.lineWidth = 1;
      ctx.strokeRect(c * cw + 0.5, r * ch + 0.5, cw - 1, ch - 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4.5, 5.2);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeArchMuralTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#EFECE5";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Soft geometric organic blocks matching photo-3 & photo-6
  ctx.fillStyle = "#E5E0D5";
  ctx.beginPath();
  ctx.arc(260, 512, 190, Math.PI, 0);
  ctx.fill();

  ctx.fillStyle = "#E8E3D9";
  ctx.beginPath();
  ctx.arc(690, 512, 230, Math.PI, 0);
  ctx.fill();

  // Architectural fine parallel charcoal lines inside arches
  ctx.strokeStyle = "rgba(42, 44, 48, 0.35)";
  ctx.lineWidth = 2;
  for (let x = 350; x <= 490; x += 12) {
    const dx = x - 420;
    const h = Math.sqrt(Math.max(0, 95 * 95 - dx * dx));
    ctx.beginPath();
    ctx.moveTo(x, 512);
    ctx.lineTo(x, 512 - h - 130);
    ctx.stroke();
  }
  for (let x = 790; x <= 930; x += 12) {
    const dx = x - 860;
    const h = Math.sqrt(Math.max(0, 88 * 88 - dx * dx));
    ctx.beginPath();
    ctx.moveTo(x, 512);
    ctx.lineTo(x, 512 - h - 90);
    ctx.stroke();
  }

  // Horizontal base architectural lines (visible bottom of mural in photo-3)
  ctx.strokeStyle = "rgba(42, 44, 48, 0.28)";
  ctx.lineWidth = 3;
  for (let y = 450; y <= 492; y += 14) {
    ctx.beginPath();
    ctx.moveTo(60, y);
    ctx.lineTo(960, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeEntranceArrowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, 256, 256);

  ctx.strokeStyle = "rgba(244, 242, 237, 0.72)";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.moveTo(48, 208);
  ctx.lineTo(188, 68);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(134, 70);
  ctx.lineTo(188, 68);
  ctx.lineTo(186, 122);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildOfficeChair(): THREE.Group {
  const chair = new THREE.Group();
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x1c1e22,
    roughness: 0.58,
    metalness: 0.15,
  });
  const meshBackMat = new THREE.MeshStandardMaterial({
    color: 0x26282e,
    roughness: 0.75,
    metalness: 0.05,
  });

  // Base post
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.36, 10), blackMat);
  stem.position.y = 0.22;
  chair.add(stem);

  // 5-star caster legs
  for (let i = 0; i < 5; i++) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.29), blackMat);
    const angle = (i * Math.PI * 2) / 5;
    leg.position.set(Math.sin(angle) * 0.14, 0.045, Math.cos(angle) * 0.14);
    leg.rotation.y = angle;
    chair.add(leg);
  }

  // Seat cushion
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.44), meshBackMat);
  seat.position.set(0, 0.43, 0);
  seat.castShadow = true;
  chair.add(seat);

  // Curved backrest facing +Z desk
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.045), meshBackMat);
  back.position.set(0, 0.72, -0.2);
  back.rotation.x = -0.08;
  back.castShadow = true;
  chair.add(back);

  // Armrests
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.26), blackMat);
    arm.position.set(side * 0.24, 0.6, -0.02);
    chair.add(arm);
  }

  return chair;
}

function buildStylizedTree(seed: number): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.13, 1.35, 8),
    new THREE.MeshStandardMaterial({ color: 0x6b5643, roughness: 0.9 }),
  );
  trunk.position.y = 0.67;
  trunk.castShadow = true;
  tree.add(trunk);

  const leafColors = [0x58744d, 0x668459, 0x4b6341];
  const crownMat = new THREE.MeshStandardMaterial({
    color: leafColors[seed % leafColors.length],
    roughness: 0.85,
  });

  const blobs: Array<[number, number, number, number]> = [
    [0, 1.85, 0, 0.72],
    [0.38, 1.55, 0.2, 0.48],
    [-0.36, 1.62, -0.18, 0.5],
    [0.1, 2.35, -0.05, 0.46],
  ];
  for (const [bx, by, bz, r] of blobs) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), crownMat);
    m.position.set(bx, by, bz);
    m.castShadow = true;
    m.receiveShadow = true;
    tree.add(m);
  }
  return tree;
}

const LANDMARK_ICONS: Record<LandmarkSpec["kind"], React.ReactNode> = {
  park: <Trees className="h-3.5 w-3.5 text-[#3F6337]" />,
  windows: <Sun className="h-3.5 w-3.5 text-[#C28424]" />,
  kitchen: <Coffee className="h-3.5 w-3.5 text-[#7C4E2B]" />,
  entrance: <DoorOpen className="h-3.5 w-3.5 text-[#237A4B]" />,
  street: <Sun className="h-3.5 w-3.5 text-[#5D6673]" />,
  mural: <Palette className="h-3.5 w-3.5 text-[#5D5952]" />,
};

export const OfficeScene3D: React.FC<OfficeScene3DProps> = ({
  claimsByDesk,
  selectedDeskId,
  hoveredDeskId,
  cameraPose,
  showLandmarks,
  onSelectDesk,
  onHoverDesk,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const deskLabelRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const landmarkRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [webglError, setWebglError] = useState<string | null>(null);

  // Latest props in refs so the Three.js animation loop reads zero stale closures
  const selectedRef = useRef(selectedDeskId);
  const hoveredRef = useRef(hoveredDeskId);
  const onSelectRef = useRef(onSelectDesk);
  const onHoverRef = useRef(onHoverDesk);
  const claimsRef = useRef(claimsByDesk);
  const desiredCameraRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    gliding: boolean;
  }>({
    pos: new THREE.Vector3(...cameraPose.position),
    target: new THREE.Vector3(...cameraPose.target),
    gliding: false,
  });

  selectedRef.current = selectedDeskId;
  hoveredRef.current = hoveredDeskId;
  onSelectRef.current = onSelectDesk;
  onHoverRef.current = onHoverDesk;
  claimsRef.current = claimsByDesk;

  useEffect(() => {
    desiredCameraRef.current = {
      pos: new THREE.Vector3(...cameraPose.position),
      target: new THREE.Vector3(...cameraPose.target),
      gliding: true,
    };
  }, [cameraPose]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch {
      setWebglError("WebGL indisponibil pe acest dispozitiv — folosește Planul 2D.");
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.touchAction = "none";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f2ed);
    scene.fog = new THREE.Fog(0xf4f2ed, 28, 55);

    const initAspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(
      initAspect < 0.85 ? 54 : 39,
      initAspect,
      0.1,
      100,
    );
    camera.position.set(...cameraPose.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...cameraPose.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 4.2;
    controls.maxDistance = 28;
    controls.minPolarAngle = 0.14;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.update();

    const stopGlide = () => {
      desiredCameraRef.current.gliding = false;
    };
    controls.addEventListener("start", stopGlide);

    // ─── Architectural Daylight & Warm Office Illumination ──────────────────────
    const hemiLight = new THREE.HemisphereLight(0xf6f9fc, 0x3b3d42, 0.92);
    scene.add(hemiLight);

    // Morning/daytime sun pouring from Parcul Caragiale / Str. Barițiu (East +X)
    const sunLight = new THREE.DirectionalLight(0xfff5e4, 1.55);
    sunLight.position.set(16, 15, -4);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 42;
    sunLight.shadow.camera.left = -14;
    sunLight.shadow.camera.right = 14;
    sunLight.shadow.camera.top = 14;
    sunLight.shadow.camera.bottom = -14;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0xeef2f7, 0.45);
    fillLight.position.set(-10, 10, 9);
    scene.add(fillLight);

    // ─── Floor Plate (Carpet + Kitchen Tile Zone + Architectural Slab) ─────────
    const slabMat = new THREE.MeshStandardMaterial({ color: 0xe6e1d6, roughness: 0.9 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.28, 17.2), slabMat);
    slab.position.set(0, -0.15, -0.1);
    slab.receiveShadow = true;
    scene.add(slab);

    const carpetTex = makeCarpetTexture();
    const carpetMat = new THREE.MeshStandardMaterial({
      map: carpetTex,
      roughness: 0.94,
      metalness: 0.02,
    });
    const carpetShape = new THREE.Shape();
    carpetShape.moveTo(-6.3, -7.8);
    carpetShape.lineTo(4.4, -7.8);
    carpetShape.lineTo(6.3, -4.1);
    carpetShape.lineTo(6.3, 7.6);
    carpetShape.lineTo(-6.3, 7.6);
    carpetShape.closePath();

    const carpetGeo = new THREE.ShapeGeometry(carpetShape);
    carpetGeo.rotateX(-Math.PI / 2);
    // RotateX(-PI/2) flips Y -> -Z, so let's build cleanly with negative Z coords flipped:
    const carpetShapeExact = new THREE.Shape();
    carpetShapeExact.moveTo(-6.3, 7.8); // maps to Z = -7.8
    carpetShapeExact.lineTo(4.4, 7.8);
    carpetShapeExact.lineTo(6.3, 4.1);
    carpetShapeExact.lineTo(6.3, -7.6); // maps to Z = +7.6
    carpetShapeExact.lineTo(-6.3, -7.6);
    carpetShapeExact.closePath();

    const floorGeo = new THREE.ShapeGeometry(carpetShapeExact);
    floorGeo.rotateX(-Math.PI / 2);
    // Normalize UVs for carpet texture tiling
    const posAttr = floorGeo.attributes.position;
    const uvArray = new Float32Array(posAttr.count * 2);
    for (let i = 0; i < posAttr.count; i++) {
      uvArray[i * 2] = (posAttr.getX(i) + 6.5) / 13.0;
      uvArray[i * 2 + 1] = (posAttr.getZ(i) + 8.0) / 15.8;
    }
    floorGeo.setAttribute("uv", new THREE.BufferAttribute(uvArray, 2));

    const floorMesh = new THREE.Mesh(floorGeo, carpetMat);
    floorMesh.position.y = 0.005;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // Kitchen LVT light stone tile zone bottom-right (x: 0.7..6.1, z: 4.8..7.4)
    const kitchenTileMat = new THREE.MeshStandardMaterial({
      color: 0xe3ddd0,
      roughness: 0.55,
      metalness: 0.05,
    });
    const kitchenFloor = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.014, 2.55), kitchenTileMat);
    kitchenFloor.position.set(3.45, 0.01, 6.18);
    kitchenFloor.receiveShadow = true;
    scene.add(kitchenFloor);

    // ─── Exterior World: Parcul I.L. Caragiale, Canalul Morii, Bike Lane ─────
    const parkGround = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 24),
      new THREE.MeshStandardMaterial({ color: 0xdce6d4, roughness: 0.96 }),
    );
    parkGround.rotation.x = -Math.PI / 2;
    parkGround.position.set(11.4, -0.08, -0.2);
    parkGround.receiveShadow = true;
    scene.add(parkGround);

    // Green bike lane strip visible right outside photo-8 & photo-9!
    const bikeLane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 22),
      new THREE.MeshStandardMaterial({ color: 0x4f8a73, roughness: 0.85 }),
    );
    bikeLane.rotation.x = -Math.PI / 2;
    bikeLane.position.set(7.45, -0.05, -0.2);
    scene.add(bikeLane);

    // Canalul Morii water ribbon beside the park edge
    const canal = new THREE.Mesh(
      new THREE.PlaneGeometry(1.35, 22),
      new THREE.MeshStandardMaterial({
        color: 0x769aa8,
        roughness: 0.22,
        metalness: 0.15,
      }),
    );
    canal.rotation.x = -Math.PI / 2;
    canal.position.set(8.85, -0.06, -0.5);
    scene.add(canal);

    const treePositions: Array<[number, number]> = [
      [10.8, -7.2],
      [12.2, -5.0],
      [10.6, -3.2],
      [12.0, -0.8],
      [10.9, 1.9],
      [12.3, 4.4],
      [10.4, 6.5],
    ];
    treePositions.forEach(([tx, tz], i) => {
      const tree = buildStylizedTree(i);
      tree.position.set(tx, -0.06, tz);
      const s = 0.85 + (i % 3) * 0.18;
      tree.scale.set(s, s, s);
      scene.add(tree);
    });

    // ─── Cutaway Gallery Walls, Windows & West Arch Mural ─────────────────────
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xf4f2ed,
      roughness: 0.88,
    });
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x2c3138,
      roughness: 0.45,
      metalness: 0.3,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6f4fa,
      transparent: true,
      opacity: 0.2,
      roughness: 0.08,
      metalness: 0.02,
      depthWrite: false,
    });

    const addWindowBay = (
      parent: THREE.Object3D,
      widthX: number,
      heightY: number,
      spanZ: number,
      x: number,
      y: number,
      z: number,
    ) => {
      const t = 0.075;
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(widthX, t, spanZ), frameMat);
      topBar.position.y = heightY / 2 - t / 2;
      g.add(topBar);
      const botBar = new THREE.Mesh(new THREE.BoxGeometry(widthX, t, spanZ), frameMat);
      botBar.position.y = -heightY / 2 + t / 2;
      g.add(botBar);
      for (const side of [-1, 1]) {
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(widthX, heightY, t), frameMat);
        jamb.position.z = side * (spanZ / 2 - t / 2);
        g.add(jamb);
      }
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.03, heightY - t * 2, spanZ - t * 2), glassMat);
      g.add(pane);
      parent.add(g);
    };

    // North-West back wall with Duo Pod window cutout
    const wallNorth = new THREE.Mesh(new THREE.BoxGeometry(10.8, 3.05, 0.2), wallMat);
    wallNorth.position.set(-0.95, 1.52, -7.85);
    wallNorth.castShadow = true;
    wallNorth.receiveShadow = true;
    scene.add(wallNorth);

    // West inner wall with geometric arch mural texture (visible behind Duo Pod + Insula D)
    const muralTex = makeArchMuralTexture();
    const westWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 3.05, 11.4),
      [
        new THREE.MeshStandardMaterial({ map: muralTex, roughness: 0.88 }), // +X interior face
        wallMat,
        wallMat,
        wallMat,
        wallMat,
        wallMat,
      ],
    );
    westWall.position.set(-6.35, 1.52, 0.2);
    westWall.receiveShadow = true;
    scene.add(westWall);

    // Duo pod narrow window frame on NW corner (open perimeter frame)
    addWindowBay(scene, 0.24, 2.24, 1.45, -6.35, 1.38, -6.2);

    // Low cutaway parapet wall on South (so Entrance & Kitchen are clearly open to view)
    const southLowWall = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.42, 0.18), wallMat);
    southLowWall.position.set(1.5, 0.21, 7.65);
    scene.add(southLowWall);

    // East Window Wall segments & 4 tall dark-framed see-through windows
    const eastWindowCentersZ = [-2.5, -0.3, 1.9, 4.1];
    const pierZPositions = [-4.05, -1.4, 0.8, 3.0, 5.2, 7.0];
    for (let i = 0; i < pierZPositions.length; i++) {
      const zA = pierZPositions[i];
      const nextZ = i < pierZPositions.length - 1 ? pierZPositions[i + 1] : null;
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.85, 0.72), wallMat);
      pier.position.set(6.35, 1.42, zA);
      pier.castShadow = true;
      pier.receiveShadow = true;
      scene.add(pier);

      if (nextZ !== null && i < eastWindowCentersZ.length) {
        const wZ = eastWindowCentersZ[i];
        const sill = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 1.65), wallMat);
        sill.position.set(6.35, 0.17, wZ);
        scene.add(sill);

        addWindowBay(scene, 0.14, 2.28, 1.5, 6.35, 1.48, wZ);
      }
    }

    // Angled NE Park corner window (see-through perimeter frame facing Parcul Caragiale)
    const cornerWinGroup = new THREE.Group();
    cornerWinGroup.position.set(5.38, 1.45, -5.95);
    cornerWinGroup.rotation.y = Math.atan2(1.9, 3.7);
    const cornerSill = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 3.9), wallMat);
    cornerSill.position.y = -1.28;
    cornerWinGroup.add(cornerSill);
    addWindowBay(cornerWinGroup, 0.14, 2.28, 2.8, 0, 0.02, 0);
    scene.add(cornerWinGroup);

    // ─── 2 Structural Round White Columns (photo-7 & photo-8) ──────────────────
    const colGeo = new THREE.CylinderGeometry(0.46, 0.46, 2.95, 28);
    const colPositions: Array<[number, number]> = [
      [4.35, -2.8], // North window column between A & B
      [-1.55, -2.4], // Interior column near Duo Pod E & Insula D
    ];
    for (const [cx, cz] of colPositions) {
      const col = new THREE.Mesh(colGeo, wallMat);
      col.position.set(cx, 1.47, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      scene.add(col);
    }

    // ─── Entrance Zone (Bottom-Left) & Exit Sign ──────────────────────────────
    const arrowTex = makeEntranceArrowTexture();
    const arrowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 1.75),
      new THREE.MeshBasicMaterial({ map: arrowTex, transparent: true }),
    );
    arrowPlane.rotation.x = -Math.PI / 2;
    arrowPlane.position.set(-4.3, 0.015, 6.2);
    scene.add(arrowPlane);

    const doorThreshold = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.03, 0.25),
      frameMat,
    );
    doorThreshold.position.set(-4.3, 0.015, 7.6);
    scene.add(doorThreshold);

    // Iconic green illuminated EXIT sign above entrance (matches photo-2 & photo-7)
    const exitSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.24, 0.06),
      new THREE.MeshStandardMaterial({
        color: 0x2d8a56,
        emissive: 0x1a5934,
        emissiveIntensity: 0.65,
      }),
    );
    exitSign.position.set(-4.3, 2.4, 7.55);
    scene.add(exitSign);

    // ─── Kitchen & Coffee Zone (Bottom-Right up to Insula C) ──────────────────
    const kitchenGroup = new THREE.Group();
    const counterBaseMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.65 });
    const stoneTopMat = new THREE.MeshStandardMaterial({ color: 0x34363b, roughness: 0.42 });
    const oakMat = new THREE.MeshStandardMaterial({ color: 0xc29763, roughness: 0.72 });

    // Back counter against East/South right edge
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 0.74), counterBaseMat);
    counter.position.set(4.15, 0.45, 7.05);
    counter.castShadow = true;
    counter.receiveShadow = true;
    kitchenGroup.add(counter);

    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.44, 0.05, 0.78), stoneTopMat);
    counterTop.position.set(4.15, 0.92, 7.05);
    kitchenGroup.add(counterTop);

    // Espresso machine + warm ceramic cups
    const espressoBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.36, 0.42),
      new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.35, metalness: 0.55 }),
    );
    espressoBody.position.set(3.2, 1.13, 7.05);
    espressoBody.castShadow = true;
    kitchenGroup.add(espressoBody);

    const chromeAccent = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.06, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xd0d3d8, roughness: 0.2, metalness: 0.85 }),
    );
    chromeAccent.position.set(3.2, 1.1, 6.84);
    kitchenGroup.add(chromeAccent);

    // Coffee Island Bar + 2 Stools closer to Insula C
    const barIsland = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.92, 0.76), oakMat);
    barIsland.position.set(3.2, 0.46, 5.45);
    barIsland.castShadow = true;
    barIsland.receiveShadow = true;
    kitchenGroup.add(barIsland);

    const barTop = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.05, 0.82), counterBaseMat);
    barTop.position.set(3.2, 0.94, 5.45);
    kitchenGroup.add(barTop);

    for (const sx of [2.65, 3.75]) {
      const stoolSeat = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 16), oakMat);
      stoolSeat.position.set(sx, 0.68, 4.92);
      kitchenGroup.add(stoolSeat);
      const stoolStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.66, 10), frameMat);
      stoolStem.position.set(sx, 0.33, 4.92);
      kitchenGroup.add(stoolStem);
    }

    // Tall matte fridge at far right kitchen corner
    const fridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 2.0, 0.75),
      new THREE.MeshStandardMaterial({ color: 0xd8d5ce, roughness: 0.4, metalness: 0.2 }),
    );
    fridge.position.set(5.78, 1.0, 6.18);
    fridge.castShadow = true;
    kitchenGroup.add(fridge);
    scene.add(kitchenGroup);

    // ─── Build 5 Desk Islands, T-Bar Lights, Cabinets & Chairs ────────────────
    const whiteDeskMat = new THREE.MeshStandardMaterial({ color: 0xf6f4ee, roughness: 0.62 });
    const cabinetMat = new THREE.MeshStandardMaterial({ color: 0xd9d5cd, roughness: 0.72 });
    const legSilverMat = new THREE.MeshStandardMaterial({
      color: 0xc2c5ca,
      roughness: 0.35,
      metalness: 0.65,
    });
    const ledGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff8e6 });
    const mustardMat = new THREE.MeshStandardMaterial({ color: 0xd8a13b, roughness: 0.88 });
    const stoneDividerMat = new THREE.MeshStandardMaterial({ color: 0xdedcd6, roughness: 0.88 });

    for (const cluster of CLUSTERS) {
      const cGroup = new THREE.Group();
      cGroup.position.set(cluster.center[0], 0, cluster.center[1]);
      cGroup.rotation.y = cluster.rotationY;

      const divMat = cluster.dividerTone === "mustard" ? mustardMat : stoneDividerMat;

      if (cluster.orientation === "ew" && cluster.bays === 2) {
        // Acoustic center dividers (split in 2 segments with silver post between bays)
        for (const bx of [-0.78, 0.78]) {
          const panel = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.42, 0.045), divMat);
          panel.position.set(bx, 0.96, 0);
          panel.castShadow = true;
          cGroup.add(panel);
        }

        // Putty lockable end cabinets on both ends (matches photos!)
        const cabLeft = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 1.62), cabinetMat);
        cabLeft.position.set(-1.76, 0.36, 0);
        cabLeft.castShadow = true;
        cabLeft.receiveShadow = true;
        cGroup.add(cabLeft);

        const cabRightWidth = cluster.doubleCabinetEnd ? 0.68 : 0.42;
        const cabRight = new THREE.Mesh(new THREE.BoxGeometry(cabRightWidth, 0.72, 1.62), cabinetMat);
        cabRight.position.set(1.55 + cabRightWidth / 2, 0.36, 0);
        cabRight.castShadow = true;
        cabRight.receiveShadow = true;
        cGroup.add(cabRight);

        // Tall silver architectural T-bar LED floor lamp post (signature feature in photos!)
        for (const lx of [-1.45, 1.45]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.92, 0.055), legSilverMat);
          post.position.set(lx, 0.96, 0);
          post.castShadow = true;
          cGroup.add(post);

          const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 1.1), legSilverMat);
          head.position.set(lx, 1.92, 0);
          head.castShadow = true;
          cGroup.add(head);

          const glowStrip = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.98), ledGlowMat);
          glowStrip.rotation.x = Math.PI / 2;
          glowStrip.position.set(lx, 1.898, 0);
          cGroup.add(glowStrip);
        }
      } else {
        // Duo Pod (1x2, orientation ns): vertical central divider & L-bar lamp (photo-3.jpeg!)
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.42, 1.44), divMat);
        panel.position.set(0, 0.96, 0);
        panel.castShadow = true;
        cGroup.add(panel);

        const cabBack = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.72, 0.44), cabinetMat);
        cabBack.position.set(0, 0.36, -0.98);
        cabBack.castShadow = true;
        cabBack.receiveShadow = true;
        cGroup.add(cabBack);

        const post = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.92, 0.055), legSilverMat);
        post.position.set(0, 0.96, -0.72);
        cGroup.add(post);

        const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.035, 0.28), legSilverMat);
        head.position.set(0, 1.92, -0.2);
        cGroup.add(head);

        const glowStrip = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.18), ledGlowMat);
        glowStrip.rotation.x = Math.PI / 2;
        glowStrip.position.set(0, 1.898, -0.2);
        cGroup.add(glowStrip);
      }

      scene.add(cGroup);
    }

    // ─── Individual Clickable Desks (1..18), Hover Guides & Chairs ────────────
    const deskMeshes: THREE.Mesh[] = [];
    const deskMaterials = new Map<number, THREE.MeshStandardMaterial>();
    const outlineMeshes = new Map<number, THREE.LineSegments>();

    DESKS.forEach((desk) => {
      const isDuo = desk.clusterId === "E";
      const [w, d] = isDuo ? [0.8, 1.52] : [1.52, 0.8];

      const mat = whiteDeskMat.clone();
      deskMaterials.set(desk.id, mat);

      const deskTop = new THREE.Mesh(new THREE.BoxGeometry(w, 0.045, d), mat);
      const parentCluster = CLUSTERS.find((c) => c.id === desk.clusterId)!;
      deskTop.position.set(desk.position[0], desk.position[1], desk.position[2]);
      deskTop.rotation.y = parentCluster.rotationY;
      deskTop.castShadow = true;
      deskTop.receiveShadow = true;
      deskTop.userData.deskId = desk.id;
      scene.add(deskTop);
      deskMeshes.push(deskTop);

      // Clean white/mustard desk leg supports underneath
      const legMesh = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.85, 0.72, d * 0.72),
        new THREE.MeshStandardMaterial({ color: 0xe6e3dc, roughness: 0.75 }),
      );
      legMesh.position.set(desk.position[0], 0.36, desk.position[2]);
      legMesh.rotation.y = parentCluster.rotationY;
      legMesh.castShadow = true;
      legMesh.userData.deskId = desk.id;
      scene.add(legMesh);
      deskMeshes.push(legMesh);

      // Subtle architectural prop (minimalist laptop/monitor silhouette on half the desks)
      if (desk.id % 2 === 1) {
        const laptop = new THREE.Mesh(
          new THREE.BoxGeometry(0.34, 0.018, 0.24),
          new THREE.MeshStandardMaterial({ color: 0xb9bdc2, roughness: 0.3, metalness: 0.6 }),
        );
        laptop.position.set(desk.position[0], 0.77, desk.position[2]);
        laptop.rotation.y = parentCluster.rotationY;
        scene.add(laptop);
      }

      // Wireframe selection/hover guide (ObjectHoverGuides style)
      const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.08, 0.84, d + 0.08));
      const outline = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color: 0x18191c, transparent: true, opacity: 0.9 }),
      );
      outline.position.set(desk.position[0], 0.42, desk.position[2]);
      outline.rotation.y = parentCluster.rotationY;
      outline.visible = false;
      scene.add(outline);
      outlineMeshes.set(desk.id, outline);

      // Ergonomic black mesh chair
      const chair = buildOfficeChair();
      chair.position.set(...desk.chairPosition);
      chair.rotation.y = desk.chairRotationY;
      scene.add(chair);
    });

    // ─── Raycasting: Tap vs Drag (Mobile & Desktop friendly) ───────────────────
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;
    let downTime = 0;

    const getIntersectedDeskId = (clientX: number, clientY: number): number | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(deskMeshes, false);
      if (hits.length === 0) return null;
      const foundId = hits[0].object.userData.deskId;
      return typeof foundId === "number" ? foundId : null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
      downTime = performance.now();
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const hitId = getIntersectedDeskId(e.clientX, e.clientY);
      if (hitId !== hoveredRef.current) {
        onHoverRef.current(hitId);
      }
      renderer.domElement.style.cursor = hitId !== null ? "pointer" : "grab";
    };

    const handlePointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      const elapsed = performance.now() - downTime;
      if (dist < 8 && elapsed < 380) {
        const hitId = getIntersectedDeskId(e.clientX, e.clientY);
        if (hitId !== null) {
          onSelectRef.current(hitId);
        }
      }
    };

    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    renderer.domElement.addEventListener("pointermove", handlePointerMove);
    renderer.domElement.addEventListener("pointerup", handlePointerUp);

    // ResizeObserver for crisp viewport sizing on mobile rotation & split screens
    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      camera.fov = aspect < 0.85 ? 54 : 39;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    // Reusable vector for 3D -> 2D pin projections
    const proj = new THREE.Vector3();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);

      // Smooth damped camera glide when a tour chapter or desk is selected
      if (desiredCameraRef.current.gliding) {
        camera.position.lerp(desiredCameraRef.current.pos, 0.08);
        controls.target.lerp(desiredCameraRef.current.target, 0.08);
        if (
          camera.position.distanceTo(desiredCameraRef.current.pos) < 0.03 &&
          controls.target.distanceTo(desiredCameraRef.current.target) < 0.03
        ) {
          desiredCameraRef.current.gliding = false;
        }
      }

      controls.update();

      // Update desk materials & hover/selection wireframe guide
      const curSelected = selectedRef.current;
      const curHovered = hoveredRef.current;
      const curClaims = claimsRef.current;

      for (const desk of DESKS) {
        const mat = deskMaterials.get(desk.id)!;
        const outline = outlineMeshes.get(desk.id)!;
        const claims = curClaims.get(desk.id) ?? [];

        const isSel = curSelected === desk.id;
        const isHov = curHovered === desk.id;
        outline.visible = isSel || isHov;

        const lineMat = outline.material as THREE.LineBasicMaterial;
        if (isSel) {
          lineMat.color.setHex(0xd8a13b);
        } else if (isHov) {
          lineMat.color.setHex(0x18191c);
        }

        if (isSel) {
          mat.color.setHex(0xfff1cf);
        } else if (claims.length > 1) {
          mat.color.setHex(0xfde6e1);
        } else if (claims.length === 1) {
          mat.color.setHex(0xfff7e3);
        } else {
          mat.color.setHex(0xf6f4ee);
        }
      }

      renderer.render(scene, camera);

      // Project 3D desk & landmark pins cleanly into overlay coordinates
      const cw = container.clientWidth;
      const ch = container.clientHeight;

      for (const desk of DESKS) {
        const el = deskLabelRefs.current[desk.id];
        if (!el) continue;
        proj.set(...desk.pinPosition).project(camera);
        if (proj.z > 1) {
          el.style.opacity = "0";
          el.style.pointerEvents = "none";
          continue;
        }
        const x = (proj.x * 0.5 + 0.5) * cw;
        const y = (-proj.y * 0.5 + 0.5) * ch;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
        el.style.opacity = "1";
        el.style.pointerEvents = "auto";
      }

      for (const lm of LANDMARKS) {
        const el = landmarkRefs.current[lm.id];
        if (!el) continue;
        proj.set(...lm.position).project(camera);
        if (proj.z > 1) {
          el.style.opacity = "0";
          continue;
        }
        const x = (proj.x * 0.5 + 0.5) * cw;
        const y = (-proj.y * 0.5 + 0.5) * ch;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
        el.style.opacity = "0.95";
      }
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener("start", stopGlide);
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      renderer.domElement.removeEventListener("pointermove", handlePointerMove);
      renderer.domElement.removeEventListener("pointerup", handlePointerUp);
      controls.dispose();
      carpetTex.dispose();
      muralTex.dispose();
      arrowTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const deskPins = useMemo(() => DESKS, []);

  if (webglError) {
    return (
      <div className="flex h-full w-full items-center justify-center p-6 text-center text-sm text-[#57534E]">
        {webglError}
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#F4F2ED]">
      <div ref={mountRef} className="h-full w-full" />

      {/* Architectural landmark pins */}
      {showLandmarks && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {LANDMARKS.map((lm) => (
            <div
              key={lm.id}
              ref={(node) => {
                landmarkRefs.current[lm.id] = node;
              }}
              className="absolute top-0 left-0 flex items-center gap-1.5 rounded-full border border-[#D8D3C8] bg-[#FAF9F6]/88 px-2.5 py-1 text-[11px] font-medium text-[#18191C] shadow-xs backdrop-blur-xs transition-opacity"
              style={{ opacity: 0 }}
            >
              {LANDMARK_ICONS[lm.kind]}
              <span className="whitespace-nowrap">{lm.label}</span>
            </div>
          ))}
        </div>
      )}

      {/* Minimal 3D desk dibs badges */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {deskPins.map((desk) => {
          const claims = claimsByDesk.get(desk.id) ?? [];
          const isSel = selectedDeskId === desk.id;
          const isContested = claims.length > 1;
          const isClaimed = claims.length === 1;
          const numStr = String(desk.id).padStart(2, "0");

          let badgeClasses =
            "border-[#CFCAC0] bg-[#FAF9F6]/90 text-[#3B3934] hover:border-[#18191C]";
          if (isClaimed) {
            badgeClasses = "border-[#D8A13B] bg-[#FFF8E6]/95 text-[#18191C]";
          } else if (isContested) {
            badgeClasses = "border-[#C44B37] bg-[#FCECE8]/96 text-[#9B2C1B]";
          }

          if (isSel) {
            badgeClasses += " ring-2 ring-[#18191C] scale-105 z-20";
          }

          const shortClaimant =
            claims.length === 0
              ? null
              : claims.length === 1
                ? claims[0].name.split(" ")[0]
                : `${claims[0].name.split(" ")[0]} +${claims.length - 1}`;

          return (
            <button
              key={desk.id}
              type="button"
              ref={(node) => {
                deskLabelRefs.current[desk.id] = node;
              }}
              onClick={() => onSelectDesk(desk.id)}
              onMouseEnter={() => onHoverDesk(desk.id)}
              onMouseLeave={() => onHoverDesk(null)}
              className={`absolute top-0 left-0 flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] shadow-xs backdrop-blur-xs transition-[border-color,transform] cursor-pointer ${badgeClasses}`}
              style={{ opacity: 0 }}
              title={`${desk.code} — ${desk.clusterName}`}
            >
              <span className="font-mono-num font-semibold">{numStr}</span>
              {shortClaimant && (
                <span className="max-w-[74px] truncate font-medium">{shortClaimant}</span>
              )}
              {isContested && (
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#C44B37]" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
