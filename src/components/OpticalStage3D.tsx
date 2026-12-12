import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { DEG_TO_RAD, type RayKind, type RaySegment, type Vec2 } from '../physics';
import {
  selectFibreResult,
  selectInterfaceResult,
  selectPrismResult,
  useStudioStore,
} from '../store/useStudioStore';

const BEAM_Y = 0.72; // Height of optical ray plane above the maple tabletop (y = 0)
const SCALE_3D = 0.72; // Bench cm -> Three.js meters-like scene units

function benchTo3D(p: Vec2, offsetX = 0, offsetY = 0): [number, number, number] {
  return [(p.x + offsetX) * SCALE_3D, BEAM_Y, -(p.y + offsetY) * SCALE_3D];
}

function rayHexColor(kind: RayKind, isRayB = false): string {
  if (isRayB && kind !== 'leaked' && kind !== 'virtual-extension') {
    return '#1F6E75';
  }
  switch (kind) {
    case 'incident':
      return '#A9364E';
    case 'tir':
      return '#C4882E';
    case 'reflected':
      return '#8D6D43';
    case 'transmitted':
      return '#1F6E75';
    case 'leaked':
      return '#B4532A';
    case 'virtual-extension':
      return '#605784';
  }
}

/**
 * Procedural natural hinoki / warm maple wood grain texture (zero runtime CDNs).
 */
function useWoodTexture(): THREE.CanvasTexture {
  return useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#E5D3B9';
      ctx.fillRect(0, 0, 512, 512);

      // Subtle warm organic grain bands
      for (let y = 0; y < 512; y += 2) {
        const wave = Math.sin(y * 0.045) * 8 + Math.cos(y * 0.017) * 5;
        const alpha = 0.04 + 0.055 * (0.5 + 0.5 * Math.sin(y * 0.09 + wave * 0.1));
        ctx.fillStyle = `rgba(148, 108, 66, ${alpha.toFixed(3)})`;
        ctx.fillRect(0, y, 512, 1.5);
      }

      // Fine silk wood pores
      for (let i = 0; i < 420; i++) {
        const px = (i * 97) % 512;
        const py = (i * 53) % 512;
        const w = 18 + (i % 40);
        ctx.fillStyle = 'rgba(130, 92, 54, 0.045)';
        ctx.fillRect(px, py, w, 1);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
}

/**
 * Offline procedural PMREM Studio Environment for realistic glass & brass PBR reflections.
 */
const StudioEnvironment: React.FC = () => {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const roomEnv = new RoomEnvironment();
    const renderTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = renderTarget.texture;
    scene.environmentIntensity = 0.72;

    return () => {
      scene.environment = null;
      renderTarget.dispose();
      roomEnv.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  return null;
};

/**
 * Renders a crisp 3D optical ray cylinder (or segmented dashed ray for virtual extensions).
 */
const OpticalRay3D: React.FC<{
  seg: RaySegment;
  offsetX?: number;
  offsetY?: number;
  isRayB?: boolean;
}> = ({ seg, offsetX = 0, offsetY = 0, isRayB = false }) => {
  const start = useMemo(
    () => new THREE.Vector3(...benchTo3D(seg.from, offsetX, offsetY)),
    [seg.from.x, seg.from.y, offsetX, offsetY]
  );
  const end = useMemo(
    () => new THREE.Vector3(...benchTo3D(seg.to, offsetX, offsetY)),
    [seg.to.x, seg.to.y, offsetX, offsetY]
  );

  const { mid, len, quat } = useMemo(() => {
    const dir = new THREE.Vector3().subVectors(end, start);
    const length = dir.length();
    const midpoint = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const q = new THREE.Quaternion();
    if (length > 1e-5) {
      q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    }
    return { mid: midpoint, len: length, quat: q };
  }, [start, end]);

  if (len < 0.02) return null;

  const color = rayHexColor(seg.kind, isRayB);
  const baseRadius =
    seg.kind === 'incident' || seg.kind === 'tir'
      ? 0.036
      : seg.dashed
        ? 0.018
        : 0.02 + 0.016 * Math.max(0.15, seg.intensity);
  const opacity = seg.dashed
    ? 0.52
    : seg.kind === 'incident' || seg.kind === 'tir'
      ? 0.96
      : Math.max(0.24, Math.min(0.95, 0.22 + 0.75 * seg.intensity));

  if (seg.dashed) {
    const dashCount = Math.max(2, Math.floor(len / 0.36));
    const dashes = Array.from({ length: dashCount }, (_, i) => {
      const t0 = i / dashCount;
      const t1 = Math.min(1, t0 + 0.55 / dashCount);
      const pA = new THREE.Vector3().lerpVectors(start, end, t0);
      const pB = new THREE.Vector3().lerpVectors(start, end, t1);
      const m = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
      const dLen = pA.distanceTo(pB);
      return { key: i, pos: m, dLen };
    });

    return (
      <group>
        {dashes.map((d) => (
          <mesh key={d.key} position={d.pos} quaternion={quat}>
            <cylinderGeometry args={[baseRadius, baseRadius, d.dLen, 10]} />
            <meshStandardMaterial
              color={color}
              transparent
              opacity={opacity}
              roughness={0.35}
            />
          </mesh>
        ))}
      </group>
    );
  }

  return (
    <mesh position={mid} quaternion={quat}>
      <cylinderGeometry args={[baseRadius, baseRadius, len, 14]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={seg.kind === 'tir' ? 0.42 : 0.24}
        roughness={0.22}
        metalness={0.08}
        transparent={opacity < 0.94}
        opacity={opacity}
      />
    </mesh>
  );
};

/**
 * Machined brass laser collimator barrel aimed from `origin` toward `target`.
 */
const BrassLaserCollimator3D: React.FC<{
  origin: [number, number, number];
  target: [number, number, number];
}> = ({ origin, target }) => {
  const quat = useMemo(() => {
    const o = new THREE.Vector3(...origin);
    const t = new THREE.Vector3(...target);
    const dir = new THREE.Vector3().subVectors(t, o).normalize();
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    return q;
  }, [origin, target]);

  return (
    <group position={origin}>
      {/* Brass pedestal foot down to the wooden bench */}
      <mesh position={[0, -BEAM_Y / 2, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.16, BEAM_Y, 20]} />
        <meshStandardMaterial color="#BFA06D" metalness={0.86} roughness={0.28} />
      </mesh>
      <mesh position={[0, -BEAM_Y + 0.04, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.32, 0.36, 0.08, 24]} />
        <meshStandardMaterial color="#A88652" metalness={0.84} roughness={0.32} />
      </mesh>

      {/* Oriented machined barrel */}
      <group quaternion={quat}>
        <mesh castShadow>
          <cylinderGeometry args={[0.17, 0.17, 1.05, 24]} />
          <meshStandardMaterial color="#C9A875" metalness={0.88} roughness={0.22} />
        </mesh>
        {/* Knurled dark brass ring */}
        <mesh position={[0, -0.22, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.2, 0.22, 24]} />
          <meshStandardMaterial color="#8A6B3F" metalness={0.82} roughness={0.38} />
        </mesh>
        {/* Deep navy optical aperture tip */}
        <mesh position={[0, 0.58, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.14, 0.22, 20]} />
          <meshStandardMaterial color="#1F2F4C" metalness={0.55} roughness={0.35} />
        </mesh>
        {/* Sakura ruby accent ring */}
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.176, 0.176, 0.07, 24]} />
          <meshStandardMaterial color="#A9364E" roughness={0.28} metalness={0.25} />
        </mesh>
      </group>
    </group>
  );
};

/**
 * Delicately drifting 3D Sakura petals in the outer ambient atelier space.
 */
const SakuraPetals3D: React.FC<{ visible: boolean }> = ({ visible }) => {
  const groupRef = useRef<THREE.Group>(null);

  const petalGeo = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(0.11, 0.09, 0.15, 0.23, 0.07, 0.34);
    shape.bezierCurveTo(0.03, 0.39, 0.01, 0.36, 0, 0.33);
    shape.bezierCurveTo(-0.01, 0.36, -0.03, 0.39, -0.07, 0.34);
    shape.bezierCurveTo(-0.15, 0.23, -0.11, 0.09, 0, 0);
    return new THREE.ShapeGeometry(shape, 10);
  }, []);

  const petals = useMemo(
    () => [
      { x: -6.8, y: 4.5, z: -4.2, speed: 0.24, phase: 0.2, sway: 0.55 },
      { x: -5.4, y: 3.1, z: 3.8, speed: 0.19, phase: 1.7, sway: 0.45 },
      { x: 6.4, y: 4.8, z: -3.5, speed: 0.22, phase: 2.8, sway: 0.6 },
      { x: 5.9, y: 2.6, z: 4.1, speed: 0.18, phase: 4.1, sway: 0.42 },
      { x: -2.2, y: 5.2, z: -5.4, speed: 0.21, phase: 0.9, sway: 0.5 },
      { x: 3.1, y: 4.0, z: -5.2, speed: 0.23, phase: 3.4, sway: 0.48 },
      { x: -7.2, y: 2.2, z: -0.6, speed: 0.17, phase: 5.0, sway: 0.4 },
      { x: 7.1, y: 3.4, z: 0.8, speed: 0.2, phase: 2.1, sway: 0.5 },
    ],
    []
  );

  useFrame((state) => {
    if (!visible || !groupRef.current) return;
    const t = state.clock.getElapsedTime();
    groupRef.current.children.forEach((child, idx) => {
      const p = petals[idx];
      if (!p) return;
      const cycle = ((p.y - t * p.speed + 6) % 5.6) + 0.8;
      child.position.set(
        p.x + Math.sin(t * 0.45 + p.phase) * p.sway,
        cycle,
        p.z + Math.cos(t * 0.38 + p.phase) * (p.sway * 0.7)
      );
      child.rotation.set(
        Math.sin(t * 0.6 + p.phase) * 0.6,
        t * 0.35 + p.phase,
        Math.cos(t * 0.5 + p.phase) * 0.5
      );
    });
  });

  if (!visible) return null;

  return (
    <group ref={groupRef}>
      {petals.map((p, i) => (
        <mesh key={i} geometry={petalGeo} position={[p.x, p.y, p.z]} scale={0.78}>
          <meshStandardMaterial
            color="#E8B7C8"
            roughness={0.55}
            side={THREE.DoubleSide}
            transparent
            opacity={0.72}
          />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Apparatus A 3D: Semicircular Optical Glass Dome & Brass Goniometer Bench.
 */
const InterfaceApparatus3D: React.FC = () => {
  const state = useStudioStore();
  const res = useMemo(() => selectInterfaceResult(state), [
    state.n1,
    state.n2,
    state.incidenceDeg,
    state.showVirtualExtensions,
  ]);

  const domeRadius3D = res.domeRadiusCm * SCALE_3D;
  const goniometerR = domeRadius3D + 0.55;

  // Extrude semicircular optical glass block lying flat on y = 0..1.35
  const domeGeo = useMemo(() => {
    const shape = new THREE.Shape();
    // Shape in XY, rotated -PI/2 around X => +Y becomes -Z (Medium 2), -Y becomes +Z (Medium 1)
    // We want Medium 1 at y <= 0 (so in 3D, z >= 0). Shape semicircle in lower half (angles PI..2PI):
    shape.absarc(0, 0, domeRadius3D, Math.PI, Math.PI * 2, false);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.24,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 4,
      curveSegments: 64,
    });
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, [domeRadius3D]);

  const thetaIRad = res.incidenceDeg * DEG_TO_RAD;
  const laserDist = domeRadius3D + 1.35;
  const laserOrigin: [number, number, number] = [
    -Math.sin(thetaIRad) * laserDist,
    BEAM_Y,
    Math.cos(thetaIRad) * laserDist,
  ];

  return (
    <group>
      {/* Graduated Brass Goniometer Base Ring */}
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[goniometerR - 0.16, goniometerR, 96]} />
        <meshStandardMaterial color="#C6A77B" metalness={0.86} roughness={0.26} />
      </mesh>
      {/* Flat Interface Brass Inlay Line (z = 0) */}
      <mesh position={[0, 0.025, 0]}>
        <boxGeometry args={[goniometerR * 2.15, 0.02, 0.045]} />
        <meshStandardMaterial color="#8A6B3F" metalness={0.78} roughness={0.35} />
      </mesh>
      {/* Normal Reference Brass Pin Line (x = 0) */}
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[0.03, 0.015, goniometerR * 2.05]} />
        <meshStandardMaterial color="#6A7890" roughness={0.5} />
      </mesh>

      {/* Semicircular Optical Glass Dome (Medium 1) */}
      <mesh geometry={domeGeo} position={[0, 0.08, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={res.n1 > 1.05 ? '#DDEEEF' : '#FAF6EE'}
          transmission={res.n1 > 1.05 ? 0.86 : 0.94}
          opacity={1}
          transparent
          ior={Math.max(1.01, Math.min(2.3, res.n1))}
          thickness={1.6}
          roughness={0.04}
          clearcoat={0.8}
          clearcoatRoughness={0.06}
        />
      </mesh>

      {/* Medium 2 subtle translucent basin when n2 > 1.02 */}
      {res.n2 > 1.02 && (
        <mesh position={[0, 0.65, -domeRadius3D * 0.52]} receiveShadow>
          <boxGeometry args={[domeRadius3D * 2.05, 1.18, domeRadius3D * 0.98]} />
          <meshPhysicalMaterial
            color="#D6EAEB"
            transmission={0.82}
            transparent
            opacity={0.75}
            ior={Math.max(1.01, Math.min(2.3, res.n2))}
            thickness={1.2}
            roughness={0.07}
          />
        </mesh>
      )}

      {/* Strike-Point Jewel */}
      <mesh position={[0, BEAM_Y, 0]}>
        <sphereGeometry args={[res.isTIR ? 0.11 : 0.075, 20, 20]} />
        <meshStandardMaterial
          color={res.isTIR ? '#D8A652' : '#FFF9F0'}
          emissive={res.isTIR ? '#C4882E' : '#1F6E75'}
          emissiveIntensity={res.isTIR ? 0.65 : 0.2}
          roughness={0.2}
        />
      </mesh>

      {/* Live Physics Rays */}
      {res.rays.map((seg, i) => (
        <OpticalRay3D key={i} seg={seg} />
      ))}

      {/* Brass Collimator Laser Arm */}
      <BrassLaserCollimator3D origin={laserOrigin} target={[0, BEAM_Y, 0]} />
    </group>
  );
};

/**
 * Apparatus B 3D: 45°-90°-45° Crystal Prism on a Polished Brass Rotary Table.
 */
const PrismApparatus3D: React.FC = () => {
  const state = useStudioStore();
  const res = useMemo(() => selectPrismResult(state), [
    state.nPrism,
    state.nEnv,
    state.prismRotationDeg,
    state.prismBeamOffsetCm,
    state.showDualPrismRays,
    state.showVirtualExtensions,
  ]);

  const offsetX = 0.8;

  const prismGeo = useMemo(() => {
    const shape = new THREE.Shape();
    const [v0, v1, v2] = res.vertices;
    shape.moveTo(v0.x * SCALE_3D, v0.y * SCALE_3D);
    shape.lineTo(v1.x * SCALE_3D, v1.y * SCALE_3D);
    shape.lineTo(v2.x * SCALE_3D, v2.y * SCALE_3D);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 1.55,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 3,
    });
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, [res.vertices]);

  const tableCenter: [number, number, number] = [offsetX * SCALE_3D, 0, 0];

  return (
    <group>
      {/* Brass Rotary Table Platform */}
      <mesh position={[tableCenter[0], 0.08, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[3.35, 3.55, 0.16, 64]} />
        <meshStandardMaterial color="#C6A77B" metalness={0.84} roughness={0.28} />
      </mesh>
      <mesh position={[tableCenter[0], 0.17, 0]} receiveShadow>
        <cylinderGeometry args={[3.05, 3.05, 0.04, 64]} />
        <meshStandardMaterial color="#F4ECDF" roughness={0.55} />
      </mesh>

      {/* Extruded Crystal Right-Angle Prism */}
      <mesh geometry={prismGeo} position={[tableCenter[0], 0.2, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#D8ECEE"
          transmission={0.88}
          transparent
          opacity={1}
          ior={Math.max(1.01, Math.min(2.2, res.nPrism))}
          thickness={1.8}
          roughness={0.03}
          clearcoat={0.9}
        />
      </mesh>

      {/* Dual Brass Laser Housing */}
      <BrassLaserCollimator3D
        origin={benchTo3D({ x: -8.6, y: state.prismBeamOffsetCm + (state.showDualPrismRays ? 0.65 : 0) }, offsetX, 0)}
        target={benchTo3D({ x: 0, y: state.prismBeamOffsetCm + (state.showDualPrismRays ? 0.65 : 0) }, offsetX, 0)}
      />
      {state.showDualPrismRays && (
        <BrassLaserCollimator3D
          origin={benchTo3D({ x: -8.6, y: state.prismBeamOffsetCm - 0.65 }, offsetX, 0)}
          target={benchTo3D({ x: 0, y: state.prismBeamOffsetCm - 0.65 }, offsetX, 0)}
        />
      )}

      {/* Exact Traced Rays */}
      {res.traces.map((trace) => (
        <group key={trace.rayId}>
          {trace.segments.map((seg, idx) => (
            <OpticalRay3D
              key={idx}
              seg={seg}
              offsetX={offsetX}
              isRayB={trace.rayId === 'B'}
            />
          ))}
        </group>
      ))}
    </group>
  );
};

/**
 * Apparatus C 3D: Cutaway Step-Index Optical Fibre & 3D Acceptance Cone.
 */
const FibreApparatus3D: React.FC = () => {
  const state = useStudioStore();
  const res = useMemo(() => selectFibreResult(state), [
    state.nCore,
    state.nClad,
    state.nAmbient,
    state.launchAngleDeg,
    state.launchOffsetRatio,
    state.showVirtualExtensions,
  ]);

  const offsetX = -3.6;
  const len3D = res.lengthCm * SCALE_3D;
  const coreR = (res.coreDiameterCm / 2) * SCALE_3D;
  const cladR = coreR * 1.9;
  const centreX = (offsetX + res.lengthCm / 2) * SCALE_3D;
  const entryX = offsetX * SCALE_3D;

  // Acceptance cone 3D height & base radius
  const coneLen = 2.65;
  const coneAngleRad = Math.min(72, Math.max(1, res.acceptanceAngleDeg)) * DEG_TO_RAD;
  const coneRadius = Math.tan(coneAngleRad) * coneLen;

  const incSeg = res.rays[0];
  const laserOrigin = benchTo3D(incSeg.from, offsetX, 0);
  const laserTarget = benchTo3D(incSeg.to, offsetX, 0);

  return (
    <group>
      {/* Brass Optical Fibre Cradle Mounts */}
      {[0.12, 0.5, 0.88].map((frac) => (
        <group key={frac} position={[entryX + len3D * frac, 0, 0]}>
          <mesh position={[0, BEAM_Y * 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.14, 0.22, BEAM_Y * 0.9, 18]} />
            <meshStandardMaterial color="#BFA06D" metalness={0.85} roughness={0.28} />
          </mesh>
        </group>
      ))}

      {/* Brass Entrance Ferrule Collar */}
      <mesh position={[entryX - 0.08, BEAM_Y, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[cladR * 1.24, cladR * 1.24, 0.26, 32]} />
        <meshStandardMaterial color="#C6A77B" metalness={0.88} roughness={0.24} />
      </mesh>

      {/* Cladding Translucent Cylinder */}
      <mesh position={[centreX, BEAM_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[cladR, cladR, len3D, 32, 1, true]} />
        <meshPhysicalMaterial
          color="#F5EBDC"
          transparent
          opacity={0.28}
          roughness={0.18}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* High-Index Optical Core Cylinder */}
      <mesh position={[centreX, BEAM_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[coreR, coreR, len3D, 32, 1, true]} />
        <meshPhysicalMaterial
          color="#CBE4E6"
          transparent
          opacity={0.36}
          roughness={0.08}
          ior={res.nCore}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Translucent Restrained-Teal Acceptance Cone */}
      {state.showAcceptanceCone && res.canGuide && res.acceptanceAngleDeg > 0.5 && (
        <mesh
          position={[entryX - coneLen / 2, BEAM_Y, 0]}
          rotation={[0, 0, -Math.PI / 2]}
        >
          <coneGeometry args={[coneRadius, coneLen, 40, 1, true]} />
          <meshStandardMaterial
            color="#1F6E75"
            transparent
            opacity={0.18}
            roughness={0.4}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Traced Fibre Rays */}
      {res.rays.map((seg, i) => (
        <OpticalRay3D key={i} seg={seg} offsetX={offsetX} />
      ))}

      {/* Pivoting Brass Launch Laser */}
      <BrassLaserCollimator3D origin={laserOrigin} target={laserTarget} />
    </group>
  );
};

type CameraPreset = 'iso' | 'top' | 'low';

const CameraRig: React.FC<{
  preset: CameraPreset;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}> = ({ preset, controlsRef }) => {
  const { camera } = useThree();
  const desiredPos = useRef(new THREE.Vector3(0.4, 8.6, 10.6));

  useEffect(() => {
    if (preset === 'iso') {
      desiredPos.current.set(0.4, 8.6, 10.6);
    } else if (preset === 'top') {
      desiredPos.current.set(0.0, 14.5, 0.25);
    } else {
      desiredPos.current.set(-6.5, 3.6, 8.8);
    }
  }, [preset]);

  useFrame((_, delta) => {
    const step = Math.min(1, delta * 4.5);
    camera.position.lerp(desiredPos.current, step * 0.22);
    controlsRef.current?.update();
  });

  return null;
};

const TabletopScene: React.FC<{
  cameraPreset: CameraPreset;
}> = ({ cameraPreset }) => {
  const apparatus = useStudioStore((s) => s.apparatus);
  const showPetals = useStudioStore((s) => s.showPetals);
  const woodTex = useWoodTexture();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  return (
    <>
      <color attach="background" args={['#F6F1E8']} />
      <fog attach="fog" args={['#F6F1E8', 22, 42]} />

      <StudioEnvironment />

      {/* Soft Natural Daylight Illumination */}
      <hemisphereLight args={['#FFFBF4', '#DFD3C3', 0.9]} />
      <directionalLight
        position={[7, 13, 8]}
        intensity={1.35}
        color="#FFF7EA"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={1}
        shadow-camera-far={34}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={11}
        shadow-camera-bottom={-11}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-8, 6, -6]} intensity={0.45} color="#EBF3F5" />

      {/* Natural Hinoki / Maple Optical Tabletop */}
      <group position={[0, -0.26, 0]}>
        <mesh receiveShadow>
          <boxGeometry args={[18.5, 0.52, 12.2]} />
          <meshStandardMaterial map={woodTex} roughness={0.44} metalness={0.04} />
        </mesh>
        {/* Champagne Brass Inlay Perimeter Trim */}
        <mesh position={[0, 0.265, 6.08]}>
          <boxGeometry args={[18.52, 0.025, 0.06]} />
          <meshStandardMaterial color="#C6A77B" metalness={0.86} roughness={0.26} />
        </mesh>
        <mesh position={[0, 0.265, -6.08]}>
          <boxGeometry args={[18.52, 0.025, 0.06]} />
          <meshStandardMaterial color="#C6A77B" metalness={0.86} roughness={0.26} />
        </mesh>
      </group>

      <ContactShadows
        position={[0, 0.01, 0]}
        opacity={0.3}
        scale={22}
        blur={2.2}
        far={4.5}
        color="#4B3E2E"
      />

      {/* Active 3D Optical Apparatus */}
      {apparatus === 'interface' && <InterfaceApparatus3D />}
      {apparatus === 'prism' && <PrismApparatus3D />}
      {apparatus === 'fibre' && <FibreApparatus3D />}

      {/* Atmospheric Drifting 3D Sakura Petals */}
      <SakuraPetals3D visible={showPetals} />

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        maxPolarAngle={Math.PI / 2 - 0.06}
        minDistance={5.5}
        maxDistance={22}
      />
      <CameraRig preset={cameraPreset} controlsRef={controlsRef} />
    </>
  );
};

export const OpticalStage3D: React.FC = () => {
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso');

  return (
    <div
      className="stage-viewport"
      role="region"
      aria-label="Interactive 3D Sakura Atelier Optical Bench"
    >
      <div className="camera-preset-strip">
        <button
          type="button"
          className="camera-chip"
          onClick={() => setCameraPreset('iso')}
        >
          Studio Angle
        </button>
        <button
          type="button"
          className="camera-chip"
          onClick={() => setCameraPreset('top')}
        >
          Plan View
        </button>
        <button
          type="button"
          className="camera-chip"
          onClick={() => setCameraPreset('low')}
        >
          Grazing Eye-Level
        </button>
      </div>

      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0.4, 8.6, 10.6], fov: 36, near: 0.1, far: 80 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.04 }}
      >
        <TabletopScene cameraPreset={cameraPreset} />
      </Canvas>

      <div className="stage-3d-hint" aria-hidden="true">
        Drag to orbit · Scroll to zoom · Exact physics synced seamlessly with 2D bench
      </div>
    </div>
  );
};
