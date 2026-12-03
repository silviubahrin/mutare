import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Coffee, DoorOpen, Sun, Trees } from "lucide-react";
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
  tex.repeat.set(3.8, 4.2);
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

  ctx.fillStyle = "#E5E0D5";
  ctx.beginPath();
  ctx.arc(260, 512, 190, Math.PI, 0);
  ctx.fill();

  ctx.fillStyle = "#E8E3D9";
  ctx.beginPath();
  ctx.arc(690, 512, 230, Math.PI, 0);
  ctx.fill();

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

  ctx.strokeStyle = "rgba(244, 242, 237, 0.78)";
  ctx.lineWidth = 10;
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

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.36, 10), blackMat);
  stem.position.y = 0.22;
  chair.add(stem);

  for (let i = 0; i < 5; i++) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.028, 0.27), blackMat);
    const angle = (i * Math.PI * 2) / 5;
    leg.position.set(Math.sin(angle) * 0.13, 0.04, Math.cos(angle) * 0.13);
    leg.rotation.y = angle;
    chair.add(leg);
  }

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.055, 0.43), meshBackMat);
  seat.position.set(0, 0.43, 0);
  seat.castShadow = true;
  chair.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.5, 0.042), meshBackMat);
  back.position.set(0, 0.71, -0.19);
  back.rotation.x = -0.08;
  back.castShadow = true;
  chair.add(back);

  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.028, 0.24), blackMat);
    arm.position.set(side * 0.23, 0.59, -0.02);
    chair.add(arm);
  }

  return chair;
}

function buildStylizedTree(seed: number): THREE.Group {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.12, 1.3, 8),
    new THREE.MeshStandardMaterial({ color: 0x6b5643, roughness: 0.9 }),
  );
  trunk.position.y = 0.65;
  trunk.castShadow = true;
  tree.add(trunk);

  const leafColors = [0x58744d, 0x668459, 0x4b6341];
  const crownMat = new THREE.MeshStandardMaterial({
    color: leafColors[seed % leafColors.length],
    roughness: 0.85,
  });

  const blobs: Array<[number, number, number, number]> = [
    [0, 1.75, 0, 0.68],
    [0.34, 1.48, 0.18, 0.44],
    [-0.32, 1.54, -0.16, 0.46],
    [0.08, 2.22, -0.04, 0.42],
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
};

export const OfficeScene3D: React.FC<OfficeScene3DProps> = ({
  claimsByDesk,
  selectedDeskId,
  hoveredDeskId,
  cameraPose,
  onSelectDesk,
  onHoverDesk,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const deskLabelRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const landmarkRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [webglError, setWebglError] = useState<string | null>(null);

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
      setWebglError("WebGL indisponibil — folosește Planul 2D.");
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
    scene.fog = new THREE.Fog(0xf4f2ed, 26, 52);

    const initAspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(
      initAspect < 0.85 ? 54 : 38,
      initAspect,
      0.1,
      100,
    );
    camera.position.set(...cameraPose.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...cameraPose.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 4.0;
    controls.maxDistance = 24;
    controls.minPolarAngle = 0.14;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.update();

    const stopGlide = () => {
      desiredCameraRef.current.gliding = false;
    };
    controls.addEventListener("start", stopGlide);

    // ─── Lighting ─────────────────────────────────────────────────────────────
    const hemiLight = new THREE.HemisphereLight(0xf6f9fc, 0x3b3d42, 0.94);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff5e4, 1.55);
    sunLight.position.set(14, 13, -3);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 36;
    sunLight.shadow.camera.left = -11;
    sunLight.shadow.camera.right = 11;
    sunLight.shadow.camera.top = 11;
    sunLight.shadow.camera.bottom = -11;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0xeef2f7, 0.45);
    fillLight.position.set(-9, 9, 8);
    scene.add(fillLight);

    // ─── Compact Real-Scale Floorplate (10.2m x 11.4m) ────────────────────────
    const slabMat = new THREE.MeshStandardMaterial({ color: 0xe6e1d6, roughness: 0.9 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.28, 12.8), slabMat);
    slab.position.set(0, -0.15, 0);
    slab.receiveShadow = true;
    scene.add(slab);

    const carpetTex = makeCarpetTexture();
    const carpetMat = new THREE.MeshStandardMaterial({
      map: carpetTex,
      roughness: 0.94,
      metalness: 0.02,
    });
    const carpetShape = new THREE.Shape();
    carpetShape.moveTo(-5.0, 5.6); // -> (-5.0, Z=-5.6)
    carpetShape.lineTo(3.1, 5.6); // -> (3.1, Z=-5.6)
    carpetShape.lineTo(5.0, 2.8); // -> (5.0, Z=-2.8)
    carpetShape.lineTo(5.0, -5.6); // -> (5.0, Z=+5.6)
    carpetShape.lineTo(-5.0, -5.6); // -> (-5.0, Z=+5.6)
    carpetShape.closePath();

    const floorGeo = new THREE.ShapeGeometry(carpetShape);
    floorGeo.rotateX(-Math.PI / 2);
    const posAttr = floorGeo.attributes.position;
    const uvArray = new Float32Array(posAttr.count * 2);
    for (let i = 0; i < posAttr.count; i++) {
      uvArray[i * 2] = (posAttr.getX(i) + 5.0) / 10.0;
      uvArray[i * 2 + 1] = (posAttr.getZ(i) + 5.6) / 11.2;
    }
    floorGeo.setAttribute("uv", new THREE.BufferAttribute(uvArray, 2));

    const floorMesh = new THREE.Mesh(floorGeo, carpetMat);
    floorMesh.position.y = 0.005;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // ─── Exterior Parcul I.L. Caragiale, Canalul Morii, Bike Lane ────────────
    const parkGround = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 18),
      new THREE.MeshStandardMaterial({ color: 0xdce6d4, roughness: 0.96 }),
    );
    parkGround.rotation.x = -Math.PI / 2;
    parkGround.position.set(9.4, -0.08, -0.1);
    parkGround.receiveShadow = true;
    scene.add(parkGround);

    const bikeLane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 17),
      new THREE.MeshStandardMaterial({ color: 0x4f8a73, roughness: 0.85 }),
    );
    bikeLane.rotation.x = -Math.PI / 2;
    bikeLane.position.set(6.0, -0.05, -0.1);
    scene.add(bikeLane);

    const canal = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 17),
      new THREE.MeshStandardMaterial({
        color: 0x769aa8,
        roughness: 0.22,
        metalness: 0.15,
      }),
    );
    canal.rotation.x = -Math.PI / 2;
    canal.position.set(7.25, -0.06, -0.2);
    scene.add(canal);

    const treePositions: Array<[number, number]> = [
      [8.6, -5.8],
      [9.9, -3.8],
      [8.5, -1.6],
      [9.7, 0.8],
      [8.7, 3.0],
      [9.8, 5.2],
    ];
    treePositions.forEach(([tx, tz], i) => {
      const tree = buildStylizedTree(i);
      tree.position.set(tx, -0.06, tz);
      const s = 0.85 + (i % 3) * 0.16;
      tree.scale.set(s, s, s);
      scene.add(tree);
    });

    // ─── Architectural Walls & Transparent Perimeter Window Frames ──────────────
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ed, roughness: 0.88 });
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x2c3138,
      roughness: 0.45,
      metalness: 0.3,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6f4fa,
      transparent: true,
      opacity: 0.18,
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
      const t = 0.07;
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

    // North back wall
    const wallNorth = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.85, 0.18), wallMat);
    wallNorth.position.set(-0.95, 1.42, -5.65);
    wallNorth.castShadow = true;
    wallNorth.receiveShadow = true;
    scene.add(wallNorth);

    // West inner wall with arch mural (Duo Pod + Insula D)
    const muralTex = makeArchMuralTexture();
    const westWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 2.85, 8.8),
      [
        new THREE.MeshStandardMaterial({ map: muralTex, roughness: 0.88 }),
        wallMat,
        wallMat,
        wallMat,
        wallMat,
        wallMat,
      ],
    );
    westWall.position.set(-5.05, 1.42, 0.25);
    westWall.receiveShadow = true;
    scene.add(westWall);

    // NW Duo Pod tall window
    addWindowBay(scene, 0.2, 2.15, 1.25, -5.05, 1.35, -4.65);

    // East Window Wall segments (4 transparent bays facing Barițiu)
    const eastWindowCentersZ = [-1.5, 0.65, 2.8, 4.7];
    const pierZPositions = [-2.75, -0.45, 1.7, 3.85, 5.5];
    for (let i = 0; i < pierZPositions.length; i++) {
      const zA = pierZPositions[i];
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.75, 0.58), wallMat);
      pier.position.set(5.05, 1.37, zA);
      pier.castShadow = true;
      pier.receiveShadow = true;
      scene.add(pier);

      if (i < eastWindowCentersZ.length) {
        const wZ = eastWindowCentersZ[i];
        const sill = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 1.55), wallMat);
        sill.position.set(5.05, 0.15, wZ);
        scene.add(sill);
        addWindowBay(scene, 0.12, 2.2, 1.42, 5.05, 1.42, wZ);
      }
    }

    // Angled NE Park corner window
    const cornerWinGroup = new THREE.Group();
    cornerWinGroup.position.set(4.05, 1.4, -4.2);
    cornerWinGroup.rotation.y = Math.atan2(1.9, 2.85);
    const cornerSill = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 3.3), wallMat);
    cornerSill.position.y = -1.25;
    cornerWinGroup.add(cornerSill);
    addWindowBay(cornerWinGroup, 0.12, 2.2, 2.55, 0, 0.02, 0);
    scene.add(cornerWinGroup);

    // South wall cutaway + Kitchen hallway door next to Entrance
    const southLowWall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.38, 0.18), wallMat);
    southLowWall.position.set(1.4, 0.19, 5.65);
    scene.add(southLowWall);

    // Door frame + ajar warm wood door signaling Kitchen right outside at Entrance
    const kitchenDoorGroup = new THREE.Group();
    kitchenDoorGroup.position.set(1.0, 0, 5.65);
    const kFrameLeft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.1, 0.22), frameMat);
    kFrameLeft.position.set(-0.55, 1.05, 0);
    kitchenDoorGroup.add(kFrameLeft);
    const kFrameRight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.1, 0.22), frameMat);
    kFrameRight.position.set(0.55, 1.05, 0);
    kitchenDoorGroup.add(kFrameRight);
    const kHeader = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.1, 0.22), frameMat);
    kHeader.position.set(0, 2.12, 0);
    kitchenDoorGroup.add(kHeader);
    // Warm wood door slightly ajar outward
    const doorLeaf = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 2.04, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xd4c8b4, roughness: 0.65 }),
    );
    doorLeaf.position.set(-0.08, 1.02, 0.28);
    doorLeaf.rotation.y = 0.55;
    kitchenDoorGroup.add(doorLeaf);
    scene.add(kitchenDoorGroup);

    // ─── 2 Structural Round White Columns ─────────────────────────────────────
    const colGeo = new THREE.CylinderGeometry(0.4, 0.4, 2.8, 28);
    const colPositions: Array<[number, number]> = [
      [3.65, -1.85], // North column between Insula A & B
      [-1.25, -1.25], // Interior column near Duo Pod E & Insula D
    ];
    for (const [cx, cz] of colPositions) {
      const col = new THREE.Mesh(colGeo, wallMat);
      col.position.set(cx, 1.4, cz);
      col.castShadow = true;
      col.receiveShadow = true;
      scene.add(col);
    }

    // ─── Main Entrance (Bottom-Left) & Exit Sign ──────────────────────────────
    const arrowTex = makeEntranceArrowTexture();
    const arrowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 1.45),
      new THREE.MeshBasicMaterial({ map: arrowTex, transparent: true }),
    );
    arrowPlane.rotation.x = -Math.PI / 2;
    arrowPlane.position.set(-3.1, 0.015, 4.65);
    scene.add(arrowPlane);

    const doorThreshold = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.03, 0.22), frameMat);
    doorThreshold.position.set(-3.1, 0.015, 5.65);
    scene.add(doorThreshold);

    const exitSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.22, 0.05),
      new THREE.MeshStandardMaterial({
        color: 0x2d8a56,
        emissive: 0x1a5934,
        emissiveIntensity: 0.65,
      }),
    );
    exitSign.position.set(-3.1, 2.25, 5.58);
    scene.add(exitSign);

    // ─── 5 Desk Clusters (Real 140x80cm Desks, Lamps, Cabinets, Chairs) ────────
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
        for (const bx of [-0.7, 0.7]) {
          const panel = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.4, 0.042), divMat);
          panel.position.set(bx, 0.94, 0);
          panel.castShadow = true;
          cGroup.add(panel);
        }

        const cabLeft = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.72, 1.56), cabinetMat);
        cabLeft.position.set(-1.58, 0.36, 0);
        cabLeft.castShadow = true;
        cabLeft.receiveShadow = true;
        cGroup.add(cabLeft);

        const cabRightWidth = cluster.doubleCabinetEnd ? 0.62 : 0.38;
        const cabRight = new THREE.Mesh(new THREE.BoxGeometry(cabRightWidth, 0.72, 1.56), cabinetMat);
        cabRight.position.set(1.4 + cabRightWidth / 2, 0.36, 0);
        cabRight.castShadow = true;
        cabRight.receiveShadow = true;
        cGroup.add(cabRight);

        for (const lx of [-1.32, 1.32]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.88, 0.05), legSilverMat);
          post.position.set(lx, 0.94, 0);
          post.castShadow = true;
          cGroup.add(post);

          const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.032, 1.02), legSilverMat);
          head.position.set(lx, 1.88, 0);
          head.castShadow = true;
          cGroup.add(head);

          const glowStrip = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.9), ledGlowMat);
          glowStrip.rotation.x = Math.PI / 2;
          glowStrip.position.set(lx, 1.86, 0);
          cGroup.add(glowStrip);
        }
      } else {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.4, 1.3), divMat);
        panel.position.set(0, 0.94, 0);
        panel.castShadow = true;
        cGroup.add(panel);

        const cabBack = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.72, 0.4), cabinetMat);
        cabBack.position.set(0, 0.36, -0.9);
        cabBack.castShadow = true;
        cabBack.receiveShadow = true;
        cGroup.add(cabBack);

        const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.88, 0.05), legSilverMat);
        post.position.set(0, 0.94, -0.66);
        cGroup.add(post);

        const head = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.032, 0.26), legSilverMat);
        head.position.set(0, 1.88, -0.18);
        cGroup.add(head);

        const glowStrip = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.16), ledGlowMat);
        glowStrip.rotation.x = Math.PI / 2;
        glowStrip.position.set(0, 1.86, -0.18);
        cGroup.add(glowStrip);
      }

      scene.add(cGroup);
    }

    // ─── 18 Clickable Desks (140x80cm) + Chairs ──────────────────────────────
    const deskMeshes: THREE.Mesh[] = [];
    const deskMaterials = new Map<number, THREE.MeshStandardMaterial>();
    const outlineMeshes = new Map<number, THREE.LineSegments>();

    DESKS.forEach((desk) => {
      const isDuo = desk.clusterId === "E";
      const [w, d] = isDuo ? [0.78, 1.38] : [1.38, 0.78];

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

      if (desk.id % 2 === 1) {
        const laptop = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.018, 0.22),
          new THREE.MeshStandardMaterial({ color: 0xb9bdc2, roughness: 0.3, metalness: 0.6 }),
        );
        laptop.position.set(desk.position[0], 0.77, desk.position[2]);
        laptop.rotation.y = parentCluster.rotationY;
        scene.add(laptop);
      }

      const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.07, 0.84, d + 0.07));
      const outline = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color: 0x18191c, transparent: true, opacity: 0.92 }),
      );
      outline.position.set(desk.position[0], 0.42, desk.position[2]);
      outline.rotation.y = parentCluster.rotationY;
      outline.visible = false;
      scene.add(outline);
      outlineMeshes.set(desk.id, outline);

      const chair = buildOfficeChair();
      chair.position.set(...desk.chairPosition);
      chair.rotation.y = desk.chairRotationY;
      scene.add(chair);
    });

    // ─── Tap vs Orbit Gesture Raycaster ───────────────────────────────────────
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

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      camera.fov = aspect < 0.85 ? 54 : 38;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    const proj = new THREE.Vector3();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);

      if (desiredCameraRef.current.gliding) {
        camera.position.lerp(desiredCameraRef.current.pos, 0.085);
        controls.target.lerp(desiredCameraRef.current.target, 0.085);
        if (
          camera.position.distanceTo(desiredCameraRef.current.pos) < 0.03 &&
          controls.target.distanceTo(desiredCameraRef.current.target) < 0.03
        ) {
          desiredCameraRef.current.gliding = false;
        }
      }

      controls.update();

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
        lineMat.color.setHex(isSel ? 0xd8a13b : 0x18191c);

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

      {/* 4 essential architectural landmarks */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {LANDMARKS.map((lm) => (
          <div
            key={lm.id}
            ref={(node) => {
              landmarkRefs.current[lm.id] = node;
            }}
            className="absolute top-0 left-0 flex items-center gap-1.5 rounded-full border border-[#D8D3C8] bg-[#FAF9F6]/90 px-2.5 py-1 text-[11px] font-semibold text-[#18191C] shadow-xs backdrop-blur-xs"
            style={{ opacity: 0 }}
          >
            {LANDMARK_ICONS[lm.kind]}
            <span className="whitespace-nowrap">{lm.label}</span>
          </div>
        ))}
      </div>

      {/* 18 Desk pins */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {deskPins.map((desk) => {
          const claims = claimsByDesk.get(desk.id) ?? [];
          const isSel = selectedDeskId === desk.id;
          const isContested = claims.length > 1;
          const isClaimed = claims.length === 1;
          const numStr = String(desk.id).padStart(2, "0");

          let badgeClasses =
            "border-[#CFCAC0] bg-[#FAF9F6]/92 text-[#232428] hover:border-[#18191C]";
          if (isClaimed) {
            badgeClasses = "border-[#D8A13B] bg-[#FFF8E6]/96 text-[#18191C]";
          } else if (isContested) {
            badgeClasses = "border-[#C44B37] bg-[#FCECE8]/98 text-[#9B2C1B]";
          }
          if (isSel) {
            badgeClasses += " ring-2 ring-[#18191C] scale-105 z-20";
          }

          const isMulti = claims.length > 1;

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
              className={`absolute top-0 left-0 flex items-center gap-1.5 border px-2 py-0.5 text-[11px] shadow-xs backdrop-blur-xs transition-[border-color,transform] cursor-pointer ${
                isMulti ? "rounded-xl py-1 items-start" : "rounded-full"
              } ${badgeClasses}`}
              style={{ opacity: 0 }}
            >
              <span className="font-mono-num font-bold leading-tight">{numStr}</span>
              {claims.length > 0 && (
                <span className="flex flex-col text-left leading-tight">
                  {claims.map((c) => (
                    <span key={c.claimId} className="max-w-[110px] truncate font-semibold">
                      {c.name}
                    </span>
                  ))}
                </span>
              )}
              {isContested && (
                <span className="mt-1 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#C44B37]" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
