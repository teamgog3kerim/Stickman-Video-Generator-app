/// <reference lib="dom" />
import * as THREE from "three";

type CharacterInput = {
  id: string;
  name: string;
  role: string;
  personality?: string;
  shirtColor: string;
  skinTone: string;
  hairStyle: "short" | "curly" | "long";
  accessory: "none" | "cap" | "glasses" | "headband" | "backpack" | "bow";
};

type Palette = { paper: string; ink: string; accent: string; field: string };
type CharacterAction = "walk" | "run" | "wave" | "think" | "celebrate" | "lift" | "present" | "react" | "talk" | "listen";
type SceneInput = {
  styleId: string;
  context: string;
  palette: Palette;
  characters: CharacterInput[];
  action: CharacterAction;
  groupAction: string;
  entrance: string;
  exit: string;
  shotType: string;
  title: string;
  onScreenText: string;
  visualMetaphor: string;
  language: "en" | "am" | "ar";
};
type StageInput = { entranceProgress?: number; exitProgress?: number };

type LimbRig = { pivot: THREE.Group; elbow?: THREE.Group };
type CharacterRig = {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  arms: LimbRig[];
  legs: LimbRig[];
  eyes: THREE.Mesh[];
  mouth: THREE.Mesh;
  baseX: number;
  index: number;
};
type Director3D = {
  initialize: (width: number, height: number) => void;
  setScene: (input: SceneInput) => void;
  renderFrame: (phase: number, stage: StageInput) => void;
};

declare global {
  interface Window {
    __stickmanDirector3d?: Director3D;
  }
}

const TAU = Math.PI * 2;
let renderer: THREE.WebGLRenderer;
let overlay: HTMLCanvasElement;
let overlayContext: CanvasRenderingContext2D;
let scene: THREE.Scene;
let camera: THREE.PerspectiveCamera;
let stage = new THREE.Group();
let characters: CharacterRig[] = [];
let sceneInput: SceneInput;
let stageWidth = 16;
let rendererWidth = 1280;
let rendererHeight = 720;

function validColor(value: string, fallback: string): THREE.Color {
  return new THREE.Color(/^#[0-9a-f]{6}$/i.test(value) ? value : fallback);
}

function material(
  color: string,
  styleId: string,
  options: { roughness?: number; metalness?: number; transparent?: boolean; opacity?: number } = {},
): THREE.MeshStandardMaterial {
  const roughness = options.roughness ?? (
    styleId === "A2" || styleId === "A7" || styleId === "B6" ? 0.3 :
      styleId === "A3" || styleId === "B2" || styleId === "B8" ? 0.9 : 0.62
  );
  return new THREE.MeshStandardMaterial({
    color: validColor(color, "#808080"),
    roughness,
    metalness: options.metalness ?? (styleId === "A6" ? 0.24 : 0.02),
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
    flatShading: styleId === "B7",
  });
}

function addMesh<T extends THREE.BufferGeometry>(
  parent: THREE.Object3D,
  geometry: T,
  mat: THREE.Material,
  position: [number, number, number],
): THREE.Mesh<T> {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function box(
  parent: THREE.Object3D,
  width: number,
  height: number,
  depth: number,
  color: string,
  position: [number, number, number],
  styleId: string,
  roughness = 0.78,
): THREE.Mesh {
  return addMesh(parent, new THREE.BoxGeometry(width, height, depth), material(color, styleId, { roughness }), position);
}

function sphere(
  parent: THREE.Object3D,
  radius: number,
  color: string,
  position: [number, number, number],
  styleId: string,
  scale: [number, number, number] = [1, 1, 1],
  roughness = 0.52,
): THREE.Mesh {
  const mesh = addMesh(parent, new THREE.SphereGeometry(radius, styleId === "B7" ? 8 : 32, styleId === "B7" ? 6 : 20), material(color, styleId, { roughness }), position);
  mesh.scale.set(...scale);
  return mesh;
}

function cylinder(
  parent: THREE.Object3D,
  radiusTop: number,
  radiusBottom: number,
  height: number,
  color: string,
  position: [number, number, number],
  styleId: string,
  radialSegments = 18,
): THREE.Mesh {
  return addMesh(
    parent,
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, styleId === "B7" ? 7 : radialSegments),
    material(color, styleId),
    position,
  );
}

function makeLimb(
  parent: THREE.Object3D,
  start: [number, number, number],
  upperLength: number,
  lowerLength: number,
  upperMaterial: THREE.Material,
  lowerMaterial: THREE.Material,
  skinMaterial: THREE.Material,
  radius: number,
): LimbRig {
  const pivot = new THREE.Group();
  pivot.position.set(...start);
  parent.add(pivot);
  addMesh(pivot, new THREE.CylinderGeometry(radius * 0.8, radius, upperLength, 14), upperMaterial, [0, -upperLength / 2, 0]);
  sphere(pivot, radius * 1.08, "#ffffff", [0, -upperLength, 0], "A2", [1, 1, 1], 0.5).material = upperMaterial;
  const elbow = new THREE.Group();
  elbow.position.y = -upperLength;
  pivot.add(elbow);
  addMesh(elbow, new THREE.CylinderGeometry(radius * 0.72, radius * 0.82, lowerLength, 14), lowerMaterial, [0, -lowerLength / 2, 0]);
  sphere(elbow, radius * 0.76, "#ffffff", [0, -lowerLength, 0], "A2", [1.28, 0.9, 1]).material = skinMaterial;
  return { pivot, elbow };
}

function hairShape(parent: THREE.Object3D, member: CharacterInput, color: string, styleId: string): void {
  if (member.hairStyle === "long") {
    sphere(parent, 0.47, color, [0, 0.1, -0.03], styleId, [1.08, 1.02, 0.77], 0.86);
    box(parent, 0.16, 0.62, 0.19, color, [-0.4, -0.35, -0.01], styleId);
    box(parent, 0.16, 0.62, 0.19, color, [0.4, -0.35, -0.01], styleId);
  } else if (member.hairStyle === "curly") {
    for (const [x, y, radius] of [[-0.3, 0.33, 0.2], [-0.11, 0.48, 0.21], [0.12, 0.45, 0.22], [0.32, 0.28, 0.19]] as const) {
      sphere(parent, radius, color, [x, y, 0], styleId, [1, 0.9, 0.85], 0.9);
    }
  } else {
    const cap = sphere(parent, 0.47, color, [0, 0.17, 0], styleId, [1.08, 0.7, 0.9], 0.9);
    cap.rotation.z = -0.08;
  }
}

function createCharacter(member: CharacterInput, index: number, count: number, input: SceneInput): CharacterRig {
  const styleId = input.styleId;
  const root = new THREE.Group();
  const spacing = count > 1 ? Math.min(2.35, stageWidth * 0.62 / (count - 1)) : 0;
  const baseX = count === 1 ? 0 : (index - (count - 1) / 2) * spacing;
  root.position.set(baseX, 0, index * 0.035);
  stage.add(root);

  const shirt = material(member.shirtColor, styleId, { roughness: styleId === "A7" ? 0.26 : 0.48 });
  const skin = material(member.skinTone, styleId, { roughness: 0.48 });
  const ink = material(input.palette.ink, styleId, { roughness: 0.62 });
  const trouserColor = new THREE.Color(member.shirtColor).multiplyScalar(0.48).getStyle();
  const trousers = material(trouserColor, styleId, { roughness: 0.74 });
  const shoe = material("#343b40", styleId);
  const eyeWhite = material("#fffaf0", styleId, { roughness: 0.28 });
  const pupil = material("#1d2326", styleId, { roughness: 0.25 });

  const legs: LimbRig[] = [];
  for (const side of [-1, 1]) {
    const leg = makeLimb(root, [side * 0.19, 0.92, 0], 0.51, 0.5, trousers, trousers, skin, 0.11);
    sphere(leg.elbow!, 0.17, "#ffffff", [0.04 * side, -0.46, 0.1], styleId, [1.55, 0.56, 1.04], 0.48).material = shoe;
    legs.push(leg);
  }

  const torso = new THREE.Group();
  torso.position.y = 1.34;
  root.add(torso);
  const body = addMesh(torso, new THREE.CapsuleGeometry(0.39, 0.72, 8, styleId === "B7" ? 7 : 24), shirt, [0, 0.1, 0]);
  body.scale.set(1.04, 1, 0.78);
  cylinder(torso, 0.19, 0.18, 0.2, member.skinTone, [0, 0.66, 0], styleId, 18);
  box(torso, 0.22, 0.075, 0.04, input.palette.paper, [0, 0.49, 0.33], styleId, 0.45);
  sphere(torso, 0.035, input.palette.accent, [0, -0.06, 0.34], styleId, [1, 1, 0.42], 0.28);

  const arms: LimbRig[] = [];
  for (const side of [-1, 1]) {
    arms.push(makeLimb(torso, [side * 0.37, 0.43, 0], 0.43, 0.42, shirt, skin, skin, 0.095));
  }

  const head = new THREE.Group();
  head.position.set(0, 2.35, 0.03);
  root.add(head);
  sphere(head, 0.55, member.skinTone, [0, 0, 0], styleId, [0.96, 1.02, 0.83], 0.5);
  sphere(head, 0.12, member.skinTone, [-0.5, -0.02, 0], styleId, [0.8, 1.2, 0.8]);
  sphere(head, 0.12, member.skinTone, [0.5, -0.02, 0], styleId, [0.8, 1.2, 0.8]);
  hairShape(head, member, index % 2 ? "#302629" : "#221f24", styleId);
  const eyes = [
    sphere(head, 0.08, "#fffaf0", [-0.18, -0.06, 0.447], styleId, [0.82, 1.18, 0.52], 0.22),
    sphere(head, 0.08, "#fffaf0", [0.18, -0.06, 0.447], styleId, [0.82, 1.18, 0.52], 0.22),
  ];
  for (const x of [-0.17, 0.19]) {
    sphere(head, 0.037, "#1d2326", [x, -0.055, 0.49], styleId, [0.95, 1.15, 0.65], 0.18);
    sphere(head, 0.012, "#ffffff", [x - 0.01, -0.035, 0.512], styleId, [1, 1, 0.55], 0.18);
  }
  sphere(head, 0.045, "#ffffff", [0, -0.16, 0.465], styleId, [0.72, 0.72, 0.7], 0.5).material = skin;
  const mouth = sphere(head, 0.055, input.palette.ink, [0, -0.32, 0.45], styleId, [1.5, 0.38, 0.42], 0.4);
  const blush = material("#db8878", styleId, { roughness: 0.75, transparent: true, opacity: 0.42 });
  sphere(head, 0.09, "#db8878", [-0.31, -0.21, 0.4], styleId, [1.1, 0.46, 0.25], 0.75).material = blush;
  sphere(head, 0.09, "#db8878", [0.31, -0.21, 0.4], styleId, [1.1, 0.46, 0.25], 0.75).material = blush;
  const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.09, 4, 8), ink);
  brow.position.set(-0.18, 0.14, 0.46);
  brow.rotation.z = Math.PI / 2 + 0.05;
  head.add(brow);
  const brow2 = brow.clone();
  brow2.position.x = 0.18;
  head.add(brow2);

  if (member.accessory === "cap") {
    sphere(head, 0.49, member.shirtColor, [0, 0.36, 0], styleId, [1.06, 0.38, 0.88], 0.34);
    box(head, 0.63, 0.07, 0.28, member.shirtColor, [0.05, 0.22, 0.38], styleId, 0.3);
  } else if (member.accessory === "glasses") {
    for (const x of [-0.18, 0.18]) {
      const lens = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 8, 24), ink);
      lens.position.set(x, -0.06, 0.5);
      head.add(lens);
    }
    box(head, 0.11, 0.026, 0.025, input.palette.ink, [0, -0.06, 0.52], styleId, 0.2);
  } else if (member.accessory === "headband") {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.045, 8, 32, Math.PI), material(member.shirtColor, styleId));
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.16;
    head.add(band);
  } else if (member.accessory === "bow") {
    sphere(head, 0.13, input.palette.accent, [0.38, 0.4, 0.02], styleId, [1.15, 0.55, 0.4]);
    sphere(head, 0.13, input.palette.accent, [0.62, 0.4, 0.02], styleId, [1.15, 0.55, 0.4]);
  } else if (member.accessory === "backpack") {
    box(root, 0.48, 0.68, 0.3, input.palette.accent, [0, 1.35, -0.34], styleId);
  }

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.75, 32),
    new THREE.MeshBasicMaterial({ color: "#101820", transparent: true, opacity: 0.16 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.025, 0);
  root.add(shadow);
  return { root, torso, head, arms, legs, eyes, mouth, baseX, index };
}

function addTree(x: number, z: number, height: number, palette: Palette, styleId: string): void {
  cylinder(stage, 0.12, 0.19, height * 0.58, "#765643", [x, height * 0.29, z], styleId);
  for (let layer = 0; layer < 3; layer += 1) {
    sphere(stage, height * (0.24 - layer * 0.025), layer === 1 ? "#6f9b6c" : palette.field, [x, height * (0.56 + layer * 0.12), z], styleId, [1.35 - layer * 0.08, 0.86, 1.08], 0.95);
  }
}

function addBuilding(x: number, z: number, width: number, height: number, palette: Palette, styleId: string, index: number): void {
  const color = index % 2 ? palette.field : palette.paper;
  box(stage, width, height, 0.58, color, [x, height / 2, z], styleId, 0.88);
  const rows = Math.max(2, Math.floor(height / 0.68));
  for (let row = 0; row < rows; row += 1) {
    for (const side of [-1, 1]) {
      box(stage, 0.17, 0.22, 0.04, index % 3 ? "#9ac2c9" : palette.accent, [x + side * width * 0.22, 0.35 + row * 0.5, z + 0.32], styleId, 0.2);
    }
  }
}

function addContextEnvironment(input: SceneInput): void {
  const { context, palette, styleId } = input;
  const cave = context === "cave";
  const groundColor = cave ? "#66513f" : palette.field;
  const wallTop = cave ? "#241d1b" : validColor(palette.paper, "#d9e3dd").getStyle();
  const wallBottom = cave ? "#49372c" : validColor(palette.field, "#9caaa0").getStyle();
  const gradientCanvas = document.createElement("canvas");
  gradientCanvas.width = 8;
  gradientCanvas.height = 256;
  const gradientContext = gradientCanvas.getContext("2d")!;
  const gradient = gradientContext.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, wallTop);
  gradient.addColorStop(1, wallBottom);
  gradientContext.fillStyle = gradient;
  gradientContext.fillRect(0, 0, 8, 256);
  const backdropTexture = new THREE.CanvasTexture(gradientCanvas);
  backdropTexture.colorSpace = THREE.SRGBColorSpace;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    material(groundColor, styleId, { roughness: 0.94 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.035;
  ground.receiveShadow = true;
  stage.add(ground);
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 24),
    new THREE.MeshBasicMaterial({ map: backdropTexture, depthWrite: false }),
  );
  back.position.set(0, 8.7, -7);
  stage.add(back);

  if (context === "nature" || context === "park") {
    addTree(-6, -1, 4.8, palette, styleId);
    addTree(6, -1.2, 5.2, palette, styleId);
    addTree(-3.8, -3, 3.8, palette, styleId);
    addTree(4.2, -3.5, 4.1, palette, styleId);
    if (context === "park") {
      box(stage, 2.5, 0.18, 0.55, "#9a6847", [0, 0.9, -1.3], styleId);
      for (const x of [-0.85, 0.85]) cylinder(stage, 0.07, 0.07, 0.85, "#5c4940", [x, 0.45, -1.3], styleId);
    }
  } else if (context === "city" || context === "mall") {
    for (let i = 0; i < 7; i += 1) addBuilding(-8 + i * 2.65, -4 - (i % 2), 2.3, 3.7 + ((i * 7) % 5) * 0.65, palette, styleId, i);
    if (context === "mall") {
      box(stage, 4.2, 2.5, 0.42, palette.accent, [0, 1.25, -1.8], styleId);
      for (const x of [-1.25, 0, 1.25]) box(stage, 0.86, 1.2, 0.08, "#9dc8ce", [x, 0.82, -1.55], styleId, 0.2);
    }
  } else if (context === "cave") {
    for (let i = 0; i < 12; i += 1) {
      const x = -9.2 + i * 1.68;
      const rock = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1, 1),
        material(i % 2 ? "#5a4638" : "#725b48", styleId, { roughness: 0.99 }),
      );
      const positions = rock.geometry.attributes.position as THREE.BufferAttribute;
      for (let vertex = 0; vertex < positions.count; vertex += 1) {
        const wave = Math.sin((vertex + 2) * (i + 3) * 1.37) * 0.12;
        positions.setXYZ(vertex, positions.getX(vertex) * (1 + wave), positions.getY(vertex) * (1 + wave * 0.6), positions.getZ(vertex) * (1 + wave));
      }
      rock.geometry.computeVertexNormals();
      rock.position.set(x, 4.5 + Math.sin(i * 1.8) * 0.38, -4.2);
      rock.scale.set(1.35 + (i % 3) * 0.16, 0.78 + (i % 2) * 0.18, 0.72);
      rock.rotation.z = (i % 2 ? 1 : -1) * 0.12;
      rock.castShadow = true;
      stage.add(rock);
      if (i % 3 === 1) {
        const stalactite = new THREE.Mesh(
          new THREE.ConeGeometry(0.25, 1.1 + (i % 2) * 0.35, 7),
          material("#584436", styleId, { roughness: 0.99 }),
        );
        stalactite.position.set(x + 0.28, 3.78, -3.8);
        stalactite.rotation.z = 0.08;
        stage.add(stalactite);
      }
    }
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5, 1), material("#4a3a30", styleId, { roughness: 0.99 }));
      wall.position.set(side * 8.5, 1.9, -2.6);
      wall.scale.set(1.2, 1.8, 0.8);
      stage.add(wall);
    }
    const torch = new THREE.PointLight(palette.accent, 2.4, 12, 1.7);
    torch.position.set(-3, 3.6, -1.6);
    stage.add(torch);
    sphere(stage, 0.16, "#ffba5a", [-3, 3.65, -1.6], styleId, [0.8, 1.5, 0.8], 0.15);
  } else if (context === "classroom") {
    box(stage, 5.5, 2.6, 0.18, "#315348", [-3.3, 3.4, -3], styleId);
    box(stage, 4.7, 0.12, 0.28, "#c7a16d", [-3.3, 2.05, -2.8], styleId);
    for (const x of [-3.1, 0.7, 3.2]) {
      box(stage, 1.7, 0.18, 0.9, "#b77b54", [x, 0.87, -1.7], styleId);
      for (const dx of [-0.58, 0.58]) cylinder(stage, 0.045, 0.045, 0.82, "#644b3c", [x + dx, 0.44, -1.7], styleId);
    }
  } else if (context === "home") {
    box(stage, 3.2, 2.5, 0.12, "#9cc6d1", [-4.2, 4.2, -2.6], styleId, 0.23);
    box(stage, 0.12, 2.5, 0.18, "#f5ead4", [-4.2, 4.2, -2.45], styleId);
    box(stage, 0.12, 2.5, 0.18, "#f5ead4", [-5.8, 4.2, -2.45], styleId);
    box(stage, 3.4, 0.9, 1.05, "#7e9c89", [3.8, 0.72, -1.6], styleId);
    box(stage, 3.4, 0.65, 0.55, "#8caf98", [3.8, 1.37, -2.03], styleId);
  } else if (context === "office" || context === "technology") {
    box(stage, 4.7, 0.2, 1.3, "#9a704f", [2.9, 1.25, -1.6], styleId);
    for (const x of [1.0, 4.8]) cylinder(stage, 0.07, 0.07, 1.18, "#66594d", [x, 0.64, -1.6], styleId);
    box(stage, 1.65, 1.12, 0.14, "#2b3b48", [2.9, 2.02, -2.1], styleId);
    box(stage, 1.44, 0.84, 0.04, "#7ab3bd", [2.9, 2.02, -2.0], styleId, 0.18);
    if (context === "technology") {
      for (let i = 0; i < 4; i += 1) box(stage, 0.2, 0.11, 0.04, palette.accent, [2.45 + i * 0.3, 2.1, -1.94], styleId, 0.3);
    }
  } else if (context === "learning") {
    for (let i = 0; i < 8; i += 1) {
      const height = 0.45 + (i % 3) * 0.14;
      box(stage, 0.26, height, 0.52, [palette.accent, "#427f91", "#6c8d67", "#d0a24d"][i % 4]!, [-4.2 + (i % 4) * 0.48, height / 2 + Math.floor(i / 4) * 0.85, -2.7], styleId);
    }
    box(stage, 2.8, 0.18, 0.8, "#8a6549", [-3.5, 0.88, -2.65], styleId);
  } else if (context === "food") {
    cylinder(stage, 1.8, 1.8, 0.12, "#9b6a4c", [4.3, 0.95, -1.7], styleId, 36);
    sphere(stage, 0.38, "#dc6551", [3.65, 1.22, -1.7], styleId, [1, 0.7, 1]);
    sphere(stage, 0.32, "#e6b84f", [4.4, 1.21, -1.75], styleId, [1, 0.72, 1]);
    sphere(stage, 0.34, "#82a66c", [5.1, 1.2, -1.7], styleId, [1.05, 0.68, 1]);
  } else if (context === "finance") {
    for (let column = 0; column < 4; column += 1) {
      const height = 0.6 + column * 0.5;
      box(stage, 0.62, height, 0.55, column % 2 ? palette.accent : "#7da28a", [4.2 + column * 0.78, height / 2, -2], styleId);
    }
    for (let i = 0; i < 5; i += 1) cylinder(stage, 0.31, 0.31, 0.08, "#d8aa4e", [4.1 + i * 0.52, 0.16 + (i % 2) * 0.12, -0.7], styleId, 28);
  } else if (context === "science") {
    const center = sphere(stage, 0.52, palette.accent, [4.4, 2.25, -2.1], styleId, [1, 1, 1], 0.22);
    center.material = material(palette.accent, styleId, { metalness: 0.18 });
    for (let i = 0; i < 3; i += 1) {
      const orbit = new THREE.Mesh(new THREE.TorusGeometry(1.1 + i * 0.08, 0.035, 8, 64), material(palette.ink, styleId, { roughness: 0.3 }));
      orbit.position.set(4.4, 2.25, -2.1);
      orbit.rotation.set(i * 0.85, i * 0.32, i * 0.6);
      stage.add(orbit);
      sphere(stage, 0.15, i % 2 ? "#80b2c5" : "#d0a54f", [4.4 + Math.cos(i * 2.1) * 1.1, 2.25 + Math.sin(i * 2.1) * 0.72, -2.1 + Math.sin(i * 1.6)], styleId);
    }
  } else if (context === "health") {
    box(stage, 0.56, 2.2, 0.24, "#d65f54", [4.5, 2.4, -2], styleId);
    box(stage, 2.2, 0.56, 0.24, "#d65f54", [4.5, 2.4, -2], styleId);
    box(stage, 3.2, 0.18, 0.92, "#a7c2c0", [3.5, 0.85, -1.8], styleId);
    for (const x of [2.1, 4.9]) cylinder(stage, 0.05, 0.05, 0.78, "#52646b", [x, 0.42, -1.8], styleId);
  } else if (context === "studio") {
    box(stage, 3.6, 0.18, 1.1, palette.accent, [0, 0.14, -2.4], styleId);
    for (const x of [-5.2, 5.2]) {
      cylinder(stage, 0.07, 0.07, 3.7, "#44545c", [x, 3.3, -2.6], styleId);
      const lamp = sphere(stage, 0.45, "#f0cb83", [x, 5.15, -2.6], styleId, [0.85, 0.5, 0.85], 0.2);
      lamp.material = new THREE.MeshStandardMaterial({ color: "#f0cb83", emissive: "#e8ad51", emissiveIntensity: 0.7 });
    }
  }
}

function styleLighting(styleId: string, palette: Palette): void {
  const ambient = styleId === "A6" || styleId === "B4" ? 0.36 : 0.65;
  scene.add(new THREE.HemisphereLight(palette.paper, palette.field, ambient));
  const key = new THREE.DirectionalLight("#fff3df", styleId === "A6" ? 2.4 : 2.8);
  key.position.set(-4, 8, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -12;
  key.shadow.camera.right = 12;
  key.shadow.camera.top = 12;
  key.shadow.camera.bottom = -5;
  stage.add(key);
  const fill = new THREE.DirectionalLight(styleId === "A6" ? "#e0a64e" : palette.accent, styleId === "A6" ? 1.15 : 0.72);
  fill.position.set(5, 4, -2);
  stage.add(fill);
  const rim = new THREE.PointLight("#ffffff", 0.9, 24, 1.8);
  rim.position.set(0, 5, -5);
  stage.add(rim);
  if (styleId === "A6" || styleId === "B4") {
    const spot = new THREE.SpotLight("#f3c171", 42, 18, Math.PI / 5, 0.7, 1.3);
    spot.position.set(-2.4, 7, 4);
    spot.target.position.set(0, 1.1, 0);
    spot.castShadow = true;
    stage.add(spot, spot.target);
  }
}

function setupScene(input: SceneInput): void {
  sceneInput = input;
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    materials.forEach((item) => {
      if (item instanceof THREE.MeshStandardMaterial || item instanceof THREE.MeshBasicMaterial) item.map?.dispose();
      item.dispose();
    });
  });
  scene.clear();
  stage = new THREE.Group();
  scene.add(stage);
  characters = [];
  scene.background = validColor(input.palette.paper, "#d9e3dd");
  scene.fog = new THREE.Fog(validColor(input.palette.paper, "#d9e3dd"), 16, 35);
  styleLighting(input.styleId, input.palette);
  addContextEnvironment(input);
  const cast = input.characters.length ? input.characters.slice(0, 5) : [
    { id: "lead", name: "Lead", role: "Lead", shirtColor: "#d46c4f", skinTone: "#d8a579", hairStyle: "short" as const, accessory: "none" as const },
    { id: "friend", name: "Friend", role: "Friend", shirtColor: "#5389a8", skinTone: "#f1d2b4", hairStyle: "curly" as const, accessory: "none" as const },
    { id: "helper", name: "Helper", role: "Helper", shirtColor: "#6c9774", skinTone: "#8f5e44", hairStyle: "long" as const, accessory: "none" as const },
  ];
  characters = cast.map((member, index) => createCharacter(member, index, cast.length, input));
  const close = /close|detail|reaction/i.test(input.shotType);
  const wide = /wide|establishing|aerial/i.test(input.shotType);
  camera.fov = wide ? 49 : close ? 37 : 42;
  const portrait = rendererHeight > rendererWidth;
  camera.position.set(0.12, close ? 3.25 : 4.0, portrait ? wide ? 13.8 : close ? 9.9 : 11.2 : wide ? 11.4 : close ? 8.3 : 9.4);
  camera.lookAt(0, 1.45, -0.7);
  camera.updateProjectionMatrix();
}

function actionForCharacter(index: number, input: SceneInput): CharacterAction {
  switch (input.groupAction) {
    case "walk-together": return "walk";
    case "point-together": return "present";
    case "celebrate-together": return "celebrate";
    case "talk-and-react": return index === 0 ? "talk" : index % 2 ? "listen" : "react";
    default:
      if (index === 0) return input.action;
      if (index === 1) return input.action === "celebrate" ? "react" : "listen";
      return input.action === "walk" || input.action === "run" ? "wave" : "react";
  }
}

function updateRig(rig: CharacterRig, action: CharacterAction, phase: number, stageMotion: StageInput, index: number): void {
  const cycle = Math.sin(phase * TAU + index * 1.2);
  const walking = action === "walk" || action === "run";
  const energetic = action === "run" || action === "celebrate" || action === "react";
  const amplitude = action === "run" ? 0.7 : action === "walk" ? 0.38 : energetic ? 0.44 : 0.11;
  const gait = Math.sin(phase * TAU * (action === "run" ? 2 : 1) + index * 1.3);
  const entrance = stageMotion.entranceProgress;
  const exit = stageMotion.exitProgress;
  const direction = sceneInput.entrance.endsWith("right") ? 1 : -1;
  const exitDirection = sceneInput.exit.endsWith("left") ? -1 : 1;
  const ease = (t: number) => t * t * (3 - 2 * t);
  let stageOffset = 0;
  if (entrance !== undefined && sceneInput.entrance !== "already-on-stage") {
    stageOffset = sceneInput.entrance === "pop-in" ? 0 : direction * 6.5 * (1 - ease(entrance));
  } else if (exit !== undefined && sceneInput.exit !== "hold") {
    stageOffset = exitDirection * 6.5 * ease(exit);
  }
  const popScale = entrance !== undefined && sceneInput.entrance === "pop-in"
    ? Math.min(1.08, Math.max(0.05, ease(entrance) * 1.08))
    : 1;
  rig.root.scale.setScalar(popScale * 1.08);
  const coordinatedStep = sceneInput.groupAction === "walk-together" ? Math.sin(phase * TAU) * 0.26 : 0;
  rig.root.position.x = rig.baseX + stageOffset + coordinatedStep;
  rig.root.position.y = walking ? Math.abs(gait) * (action === "run" ? 0.17 : 0.075) : Math.max(0, cycle) * (energetic ? 0.16 : 0.035);
  rig.root.rotation.y = 0.06 + (index % 2 ? -0.1 : 0.1);
  rig.root.rotation.z = action === "run" ? -0.12 + gait * 0.055 : action === "walk" ? gait * 0.04 : cycle * 0.015;
  rig.torso.rotation.z = action === "run" ? -0.12 : action === "think" ? -0.06 : cycle * 0.018;
  rig.torso.rotation.x = action === "present" ? -0.08 : 0;
  rig.head.rotation.z = action === "listen" ? -0.1 + cycle * 0.025 : action === "think" ? 0.14 : cycle * 0.018;
  rig.head.rotation.y = action === "listen" ? 0.1 : Math.sin(phase * TAU + index) * 0.025;
  rig.arms.forEach((arm, armIndex) => {
    const side = armIndex === 0 ? -1 : 1;
    const swing = walking ? gait * amplitude : cycle * 0.1;
    if (action === "celebrate" || action === "react") {
      arm.pivot.rotation.z = side * (-2.25 - Math.abs(cycle) * 0.16);
      arm.pivot.rotation.x = -0.08;
    } else if (action === "wave" && armIndex === 1) {
      arm.pivot.rotation.z = -2.05 + Math.sin(phase * TAU * 2) * 0.24;
    } else if (action === "think" && armIndex === 0) {
      arm.pivot.rotation.z = -0.9;
      arm.pivot.rotation.x = -0.18;
    } else if (action === "present" || action === "lift") {
      arm.pivot.rotation.z = side * -0.86 + Math.sin(phase * TAU) * 0.06;
      arm.pivot.rotation.x = -0.24;
    } else if (action === "talk") {
      arm.pivot.rotation.z = side * -0.48 + Math.sin(phase * TAU * 2) * 0.12;
    } else {
      arm.pivot.rotation.z = side * (-0.06 + swing * (armIndex === 0 ? 1 : -1));
      arm.pivot.rotation.x = 0;
    }
    if (arm.elbow) arm.elbow.rotation.z = action === "talk" ? -0.3 : walking ? -0.12 - Math.abs(swing) * 0.18 : -0.12;
  });
  rig.legs.forEach((leg, legIndex) => {
    const side = legIndex === 0 ? -1 : 1;
    leg.pivot.rotation.z = walking ? gait * amplitude * side : action === "celebrate" ? -0.18 + Math.max(0, cycle) * 0.2 : 0;
    if (leg.elbow) leg.elbow.rotation.z = walking ? Math.max(0, -gait * side) * 0.42 : 0.08;
  });
  const blink = Math.sin(phase * TAU * 2.2 + index * 2) > 0.985;
  rig.eyes.forEach((eye) => { eye.scale.y = blink ? 0.15 : 1.18; });
  rig.mouth.scale.y = action === "talk" && Math.sin(phase * TAU * 3 + index) > 0 ? 0.82 : action === "react" ? 1.05 : action === "celebrate" ? 0.62 : 0.38;
}

function drawText(input: SceneInput): void {
  overlayContext.clearRect(0, 0, rendererWidth, rendererHeight);
  const portrait = rendererHeight > rendererWidth;
  const margin = portrait ? 44 : 80;
  const titleSize = portrait ? 44 : 42;
  const callout = input.onScreenText || input.visualMetaphor;
  overlayContext.save();
  overlayContext.textAlign = input.language === "ar" ? "right" : "left";
  overlayContext.direction = input.language === "ar" ? "rtl" : "ltr";
  overlayContext.font = `700 ${titleSize}px ${input.language === "am" ? "Noto Sans Ethiopic" : input.language === "ar" ? "Noto Naskh Arabic" : "Arial"}, sans-serif`;
  overlayContext.lineWidth = 5;
  overlayContext.strokeStyle = input.styleId === "A6" || input.styleId === "B4" ? "#172027" : input.palette.paper;
  overlayContext.fillStyle = input.palette.ink;
  overlayContext.shadowColor = "rgba(18, 24, 28, .22)";
  overlayContext.shadowBlur = 16;
  overlayContext.shadowOffsetY = 4;
  const title = input.title.trim().slice(0, 120);
  const titleX = input.language === "ar" ? rendererWidth - margin : margin;
  const titleY = portrait ? 84 : 72;
  overlayContext.strokeText(title, titleX, titleY, rendererWidth - margin * 2);
  overlayContext.fillText(title, titleX, titleY, rendererWidth - margin * 2);
  if (callout.trim()) {
    const calloutY = portrait ? rendererHeight * 0.2 : rendererHeight * 0.2;
    const boxHeight = portrait ? 70 : 66;
    const boxWidth = rendererWidth - margin * 2;
    overlayContext.shadowBlur = 10;
    overlayContext.fillStyle = "rgba(248, 244, 232, .91)";
    overlayContext.strokeStyle = "rgba(36, 45, 48, .76)";
    overlayContext.lineWidth = 2;
    overlayContext.beginPath();
    overlayContext.roundRect(margin, calloutY - boxHeight / 2, boxWidth, boxHeight, 18);
    overlayContext.fill();
    overlayContext.stroke();
    overlayContext.textAlign = "center";
    overlayContext.direction = input.language === "ar" ? "rtl" : "ltr";
    overlayContext.fillStyle = input.palette.ink;
    overlayContext.font = `700 ${portrait ? 26 : 25}px ${input.language === "am" ? "Noto Sans Ethiopic" : input.language === "ar" ? "Noto Naskh Arabic" : "Arial"}, sans-serif`;
    overlayContext.shadowBlur = 0;
    overlayContext.fillText(callout.trim().slice(0, 120), rendererWidth / 2, calloutY + 9, boxWidth - 30);
  }
  overlayContext.restore();
}

function initialize(width: number, height: number): void {
  rendererWidth = width;
  rendererHeight = height;
  stageWidth = width / height > 1 ? 16 : 4.2;
  const canvas = document.createElement("canvas");
  canvas.id = "three-canvas";
  canvas.width = width;
  canvas.height = height;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
  overlay = document.createElement("canvas");
  overlay.id = "overlay-canvas";
  overlay.width = width;
  overlay.height = height;
  overlay.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none";
  document.body.replaceChildren(canvas, overlay);
  document.body.style.cssText = `margin:0;overflow:hidden;width:${width}px;height:${height}px;position:relative`;
  overlayContext = overlay.getContext("2d")!;
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = false;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
  camera.position.set(0, 4, width / height > 1 ? 12 : 13.2);
  camera.lookAt(0, 1.4, 0);
}

function renderFrame(phase: number, stageMotion: StageInput): void {
  if (!sceneInput) throw new Error("Set up the 3D scene before rendering frames.");
  characters.forEach((rig, index) => {
    let action = actionForCharacter(index, sceneInput);
    if (stageMotion.entranceProgress !== undefined) {
      if (sceneInput.entrance.startsWith("run")) action = "run";
      else if (sceneInput.entrance.startsWith("walk")) action = "walk";
      else if (sceneInput.entrance === "pop-in") action = index === 0 ? "celebrate" : "react";
    } else if (stageMotion.exitProgress !== undefined) {
      if (sceneInput.exit.startsWith("run")) action = "run";
      else if (sceneInput.exit.startsWith("walk") || sceneInput.exit === "exit-together") action = "walk";
    }
    updateRig(rig, action, phase, stageMotion, index);
  });
  renderer.render(scene, camera);
  drawText(sceneInput);
}

window.__stickmanDirector3d = { initialize, setScene: setupScene, renderFrame };

export {};
