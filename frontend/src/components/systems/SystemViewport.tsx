"use client";
import ViewGizmo from "@/components/ViewGizmo";
import DrawnSignal from "@/components/DrawnSignal";
import ViewNote from "@/components/ViewNote";
import { Canvas, useThree } from "@react-three/fiber";
import { Environment, Grid, Lightformer, OrbitControls, PerspectiveCamera } from "@react-three/drei";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { decodeF32, decodeU32 } from "@/lib/api";
import type { SysBuild } from "@/lib/systems";

// CAD convention: Z is up.
THREE.Object3D.DEFAULT_UP.set(0, 0, 1);

const ACCENT = "#f0692d";

interface Props {
  build: SysBuild; selected: string | null; hovered: string | null; explode: number; pose: number; fitNonce: number;
  /** Parts a check or a refused change names: drawn like the selection, the rest dimmed. */
  focus?: string[] | null;
  onSelect: (part: string | null) => void; onHover: (part: string | null) => void;
}

function useGeometries(build: SysBuild) {
  const geos = useMemo(() => build.components.map((c) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(decodeF32(c.mesh.positions), 3));
    g.setIndex(new THREE.BufferAttribute(decodeU32(c.mesh.indices), 1));
    g.computeVertexNormals();
    const e = new THREE.BufferGeometry();
    e.setAttribute("position", new THREE.BufferAttribute(decodeF32(c.mesh.edges), 3));
    return { name: c.name, part: c.part, color: c.color, purchased: c.kind === "purchased", geometry: g, edges: e };
  }), [build]);
  useEffect(() => () => geos.forEach((g) => { g.geometry.dispose(); g.edges.dispose(); }), [geos]);
  return geos;
}

const STILL = new THREE.Matrix4();

/** Per solid that moves, its rigid motion at `value` of the build's motion: a turn about the line the
 *  server's checks turned the same solid about. Solids that are not in a group stay where they are. */
function usePose(build: SysBuild, value: number) {
  return useMemo(() => {
    const out = new Map<string, THREE.Matrix4>();
    const m = build.motion;
    if (!m || m.kind !== "turn" || value === 0) return out;
    for (const g of m.groups) {
      const o = new THREE.Vector3(...g.origin);
      const t = new THREE.Matrix4().makeTranslation(o.x, o.y, o.z)
        .multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(...g.axis).normalize(), THREE.MathUtils.degToRad(value * g.per_unit)))
        .multiply(new THREE.Matrix4().makeTranslation(-o.x, -o.y, -o.z));
      for (const name of g.components) out.set(name, t);
    }
    return out;
  }, [build, value]);
}

/** The default direction the camera looks from: front-left and above, from −y. */
const FROM = new THREE.Vector3(1, -1.25, 0.8);

/** Where to look from when the system first appears. A system with a motion (the gripper's fingers) is seen
 *  from the side where its moving solids reach the edge of the machine, so what moves is in front, not
 *  behind the parts that stand still. Each horizontal axis is turned only when the moving solids clearly
 *  reach one side more than the other (by over 5 % of the machine's size); otherwise the default stays. */
export function viewFrom(build: SysBuild, boxOf: (name: string) => THREE.Box3 | null): THREE.Vector3 {
  const from = FROM.clone();
  const m = build.motion;
  if (!m) return from;
  const moving = new THREE.Box3();
  for (const g of m.groups) for (const name of g.components) { const b = boxOf(name); if (b) moving.union(b); }
  if (moving.isEmpty()) return from;
  const { min, max, size } = build.bbox;
  for (const [axis, k] of [["x", 0], ["y", 1]] as const) {
    const gapPlus = max[k] - moving.max[axis], gapMinus = moving.min[axis] - min[k];
    if (Math.abs(gapPlus - gapMinus) <= 0.05 * size[k]) continue;
    from[axis] = Math.abs(from[axis]) * (gapPlus < gapMinus ? 1 : -1);
  }
  return from;
}

/** Frames the system when it first appears and when asked (fitNonce); an edit keeps the view.
 *  `drawn` is the box round the solids where they are drawn: turned and exploded. */
function CameraRig({ drawn, fitNonce, from }: { drawn: () => THREE.Box3; fitNonce: number; from: THREE.Vector3 }) {
  const { camera, controls, size } = useThree() as unknown as {
    camera: THREE.PerspectiveCamera; controls: OrbitControlsImpl | null; size: { width: number; height: number } };
  useEffect(() => {
    if (!controls) return;
    const box = drawn();
    const c = box.getCenter(new THREE.Vector3());
    const r = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 1);
    // far enough that the bounding sphere fits the narrower of the view's two angles
    const half = THREE.MathUtils.degToRad(camera.fov / 2);
    const dist = r / Math.sin(Math.min(half, Math.atan(Math.tan(half) * (size.width / Math.max(size.height, 1))))) * 1.05;
    camera.up.set(0, 0, 1);
    camera.position.copy(c.clone().add(from.clone().normalize().multiplyScalar(dist)));
    camera.near = Math.max(dist / 1000, 0.01);
    camera.far = dist * 50;
    camera.lookAt(c);
    camera.updateProjectionMatrix();
    controls.target.copy(c);
    controls.update();
    // an edit must not move the camera: only the first build and an explicit "fit" do
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controls, fitNonce]);
  return null;
}

function Scene({ build, selected, hovered, explode, pose, fitNonce, focus, onSelect, onHover }: Props) {
  const geos = useGeometries(build);
  const focused = useMemo(() => (focus?.length ? new Set(focus) : null), [focus]);
  const turned = usePose(build, pose);
  const offsets = useMemo(() => new Map(build.explode.map((e) => [e.component, e])), [build]);
  const span = Math.max(build.bbox.size[0], build.bbox.size[1], 20);
  const drawn = () => {
    const { min, max } = build.bbox;
    if (!explode && !pose) return new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max));
    return geos.reduce((all, g) => {
      g.geometry.computeBoundingBox();
      const b = g.geometry.boundingBox!.clone().applyMatrix4(turned.get(g.name) ?? STILL), o = offsets.get(g.name);
      return all.union(o ? b.translate(new THREE.Vector3(...o.direction).multiplyScalar(o.distance * explode)) : b);
    }, new THREE.Box3());
  };
  const from = useMemo(() => viewFrom(build, (name) => {
    const g = geos.find((x) => x.name === name);
    if (!g) return null;
    g.geometry.computeBoundingBox();
    return g.geometry.boundingBox!.clone();
  }), [build, geos]);
  const cell = span > 300 ? 10 : span > 60 ? 5 : 1;
  return (
    <>
      <PerspectiveCamera makeDefault fov={35} position={[150, -150, 120]} />
      <OrbitControls makeDefault enableDamping dampingFactor={0.12} rotateSpeed={0.8}
                     mouseButtons={{ LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }} />
      <CameraRig drawn={drawn} fitNonce={fitNonce} from={from} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[80, -120, 200]} intensity={1.6} />
      <directionalLight position={[-120, 80, 60]} intensity={0.5} />
      <Environment resolution={256}>
        <Lightformer intensity={2} position={[0, 0, 10]} scale={[10, 10, 1]} />
        <Lightformer intensity={1} position={[10, -5, 2]} rotation={[0, Math.PI / 2, 0]} scale={[20, 2, 1]} />
        <Lightformer intensity={0.6} color="#ffd7b5" position={[-10, 5, 2]} rotation={[0, -Math.PI / 2, 0]} scale={[20, 2, 1]} />
      </Environment>
      <group onPointerMissed={() => onSelect(null)}>
        {geos.map((g) => {
          const o = offsets.get(g.name);
          const k = o ? o.distance * explode : 0;
          const on = focused?.has(g.part) ?? false, dim = !!focused && !on;
          // while a check's parts are shown, only they are drawn in the selection colour
          const sel = focused ? on : g.part === selected, hov = g.part === hovered && !sel;
          return (
            <group key={g.name} position={o ? [o.direction[0] * k, o.direction[1] * k, o.direction[2] * k] : [0, 0, 0]}>
              {/* the turn first, about the solid's true axis; the exploded-view shift (above) moves the turned solid */}
              <group matrixAutoUpdate={false} matrix={turned.get(g.name) ?? STILL}>
              <mesh geometry={g.geometry} name={g.name} userData={{ focus: on, dim }}
                onClick={(e) => { e.stopPropagation(); onSelect(g.part); }}
                onPointerOver={(e) => { e.stopPropagation(); onHover(g.part); }}
                onPointerOut={() => onHover(null)}>
                {/* keyed: three compiles a material opaque or see-through, so dimming needs a new one */}
                <meshStandardMaterial key={dim ? "dim" : "solid"} color={sel ? ACCENT : g.color} metalness={g.purchased ? 0.55 : 0.05}
                  roughness={g.purchased ? 0.45 : 0.7} envMapIntensity={0.55}
                  emissive={hov ? ACCENT : "#000000"} emissiveIntensity={hov ? 0.18 : 0}
                  transparent={dim} opacity={dim ? 0.3 : 1} depthWrite={!dim}
                  polygonOffset polygonOffsetFactor={1} polygonOffsetUnits={1} />
              </mesh>
              <lineSegments geometry={g.edges} raycast={() => null}>
                <lineBasicMaterial color={sel ? "#3a1605" : "#141312"} transparent opacity={dim ? 0.2 : 0.55} />
              </lineSegments>
              </group>
            </group>
          );
        })}
      </group>
      <Grid position={[0, 0, build.bbox.min[2] - 0.01]} rotation={[Math.PI / 2, 0, 0]} args={[10, 10]}
            cellSize={cell} sectionSize={cell * 10} cellThickness={0.6} sectionThickness={1.1}
            cellColor="#2a2926" sectionColor="#3f3d39" fadeDistance={span * 8} fadeStrength={1.5}
            infiniteGrid followCamera={false} />
      <ViewGizmo above={132} />
    </>
  );
}

/** The browser tests read where the camera stands from here too (e2e/judge-1214.spec.ts). */
function ExposeCamera() {
  const { camera, gl } = useThree();
  useEffect(() => { (gl.domElement as HTMLCanvasElement & { __forgeCamera?: THREE.Camera }).__forgeCamera = camera; }, [camera, gl]);
  return null;
}

export default function SystemViewport(props: Props) {
  const [drawn, setDrawn] = useState(false);
  return (
    <div className="relative h-full w-full">
    <div role="img" className="h-full w-full"
      aria-label="3D view of the system. Drag to turn it, scroll or pinch to zoom, click a part to select it. The parts, their dimensions and the checks are in the panels beside it.">
    <Canvas dpr={[1, 2]} gl={{ antialias: true, preserveDrawingBuffer: true }}
      className={props.hovered ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"}
      onCreated={({ gl, scene }) => {
        gl.setClearColor("#161513"); gl.toneMapping = THREE.ACESFilmicToneMapping;
        // the browser tests read where each solid is drawn from here (e2e/systems.spec.ts)
        (gl.domElement as HTMLCanvasElement & { __forgeScene?: THREE.Scene }).__forgeScene = scene;
      }}>
      <ExposeCamera />
      <Scene {...props} />
      <DrawnSignal onDrawn={() => setDrawn(true)} />
    </Canvas>
    </div>
    {!drawn && <ViewNote />}
    </div>
  );
}
