/**
 * AEGIS Enterprise 3D Anatomical Biomedical Digital Twin
 * 
 * Features:
 *   - Deep Black & Gold Medical Technology Interface (#090B0D, #111418, #171B20, #D4AF37)
 *   - Anatomically informed 3D human body in horizontal T-pose with 8 independently selectable structures:
 *       1. Heart (Atria, ventricles, aortic root, dual-beat systole/diastole pulse)
 *       2. Left Lung (Superior & inferior lobes, cardiac notch, respiratory expansion)
 *       3. Right Lung (Superior, middle, inferior lobes, respiratory expansion)
 *       4. Brain (Cerebral hemispheres, longitudinal fissure, cerebellum, brainstem)
 *       5. Liver (Right & left lobes, falciform demarcation, diaphragmatic contour)
 *       6. Left Kidney (Reniform bean contour, renal hilum, arterial branch)
 *       7. Right Kidney (Reniform contour, anatomically lower due to hepatic displacement)
 *       8. Major Blood Vessels (Ascending aorta, arch, thoracic/abdominal aorta, vena cava, iliacs - interactive!)
 *   - Dynamic Layer Toggles: Holographic Body Shell, Skeletal Framework, Vascular Tree, Internal Organs
 *   - Camera Presets & Smooth Organ Targeting (Front, Side, Rear, Angled, Organ Focus, Full Body Reset)
 *   - Procedural Holographic Concentric Platform with ambient photon field and radial ticks
 *   - Clinical Visualization States: Normal, Monitoring, Warning, Critical, Simulated Response, Unavailable
 */

import React, { useMemo, useRef, useEffect } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { type OrganDamage } from "@aegis/damage";

export const organColors = {
  green: "#10b981",
  yellow: "#f59e0b",
  orange: "#f97316",
  red: "#ef4444",
  cyan: "#00f0ff",
  gold: "#D4AF37",
  slate: "#64748b",
} as const;

export type OrganKey =
  | "heart"
  | "left_lung"
  | "right_lung"
  | "lungs"
  | "brain"
  | "liver"
  | "left_kidney"
  | "right_kidney"
  | "kidneys"
  | "vessels"
  | "skeleton";

export type ClinicalState =
  | "Normal"
  | "Monitoring"
  | "Warning"
  | "Critical"
  | "Simulated Response"
  | "Data Unavailable";

export type OrganInspection = {
  key: OrganKey;
  label: string;
  damage: number;
  colorKey: keyof typeof organColors;
  systemCategory: "Cardiovascular" | "Respiratory" | "Nervous" | "Hepatic" | "Renal" | "Vascular" | "Skeletal";
  status: ClinicalState;
  position: [number, number, number];
};

export type LiveVitals = {
  heartRate: number;
  systolic: number;
  diastolic: number;
  spo2: number;
  temperature: number;
  respRate: number;
  glucose: number;
};

export type ViewpointMode = "front" | "side" | "rear" | "angled" | "organ_focus";

export const ORGAN_COORDINATES: Record<string, [number, number, number]> = {
  heart: [-0.08, 0.88, 0.16],
  left_lung: [-0.20, 0.94, 0.12],
  right_lung: [0.20, 0.92, 0.12],
  lungs: [0, 0.92, 0.12],
  brain: [0, 1.64, 0.08],
  liver: [0.16, 0.48, 0.14],
  left_kidney: [-0.18, 0.25, -0.02],
  right_kidney: [0.18, 0.20, -0.02],
  kidneys: [0, 0.22, -0.02],
  vessels: [0, 0.72, 0.06],
  skeleton: [0, 0.94, 0],
};

export function getClinicalStatus(damage: number, isHypothetical = false, organKey?: string): {
  status: ClinicalState;
  colorKey: keyof typeof organColors;
  hex: string;
} {
  // If Liver data is not measured (e.g., P001/P003 where liver enzymes are not instrumented):
  if (organKey === "liver" && damage === 0) {
    return { status: "Data Unavailable", colorKey: "slate", hex: "#64748b" };
  }
  if (isHypothetical) {
    return { status: "Simulated Response", colorKey: "gold", hex: "#E6C875" };
  }
  if (damage >= 75) {
    return { status: "Critical", colorKey: "red", hex: "#ef4444" };
  }
  if (damage >= 50) {
    return { status: "Warning", colorKey: "orange", hex: "#f97316" };
  }
  if (damage >= 25) {
    return { status: "Monitoring", colorKey: "yellow", hex: "#f59e0b" };
  }
  return { status: "Normal", colorKey: "green", hex: "#10b981" };
}

// -------------------------------------------------------------
// Gold Selection Aura Ring for Highlighted Organ
// -------------------------------------------------------------
function SelectionAura({
  position,
  radius = 0.22,
}: {
  position: [number, number, number];
  radius?: number;
}) {
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!ringRef.current) return;
    const t = clock.getElapsedTime();
    ringRef.current.rotation.z = t * 0.8;
    const scale = 1 + Math.sin(t * 3) * 0.08;
    ringRef.current.scale.set(scale, scale, scale);
  });

  return (
    <group position={position}>
      {/* Outer spinning gold ring */}
      <mesh ref={ringRef}>
        <ringGeometry args={[radius * 1.05, radius * 1.15, 32]} />
        <meshBasicMaterial color="#D4AF37" transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>
      {/* Inner subtle glow sphere */}
      <mesh>
        <sphereGeometry args={[radius * 0.95, 16, 16]} />
        <meshBasicMaterial color="#E6C875" transparent opacity={0.12} wireframe />
      </mesh>
    </group>
  );
}

// -------------------------------------------------------------
// Procedural Holographic Platform Under Feet
// -------------------------------------------------------------
function ProceduralHoloPlatform({ yPosition = -2.05 }: { yPosition?: number }) {
  const outerRingRef = useRef<THREE.Group>(null);
  const innerRingRef = useRef<THREE.Group>(null);
  const particleGroupRef = useRef<THREE.Points>(null);

  const ticks = useMemo(() => {
    const list: { angle: number; isMajor: boolean }[] = [];
    for (let i = 0; i < 72; i++) {
      const angle = (i * Math.PI * 2) / 72;
      list.push({ angle, isMajor: i % 6 === 0 });
    }
    return list;
  }, []);

  const particles = useMemo(() => {
    const count = 55;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 0.2 + Math.random() * 1.9;
      const theta = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(theta) * r;
      pos[i * 3 + 1] = Math.random() * 1.3;
      pos[i * 3 + 2] = Math.sin(theta) * r;
    }
    return pos;
  }, []);

  useFrame((_state, delta) => {
    if (outerRingRef.current) outerRingRef.current.rotation.y += delta * 0.06;
    if (innerRingRef.current) innerRingRef.current.rotation.y -= delta * 0.09;
    if (particleGroupRef.current) {
      const positions = particleGroupRef.current.geometry.attributes.position.array as Float32Array;
      for (let i = 0; i < positions.length; i += 3) {
        positions[i + 1] += delta * 0.22;
        if (positions[i + 1] > 2.2) positions[i + 1] = 0;
      }
      particleGroupRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  return (
    <group position={[0, yPosition, 0]}>
      {/* Central glow disc with gold rim accent */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <circleGeometry args={[2.0, 48]} />
        <meshBasicMaterial color="#090B0D" transparent opacity={0.6} depthWrite={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
        <circleGeometry args={[1.2, 40]} />
        <meshBasicMaterial color="#00384d" transparent opacity={0.35} depthWrite={false} />
      </mesh>

      {/* Gold outer alignment ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <ringGeometry args={[2.02, 2.05, 72]} />
        <meshBasicMaterial color="#D4AF37" transparent opacity={0.7} />
      </mesh>

      {/* Concentric cyan rings */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <ringGeometry args={[0.55, 0.57, 48]} />
        <meshBasicMaterial color="#00f0ff" transparent opacity={0.8} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <ringGeometry args={[1.08, 1.11, 64]} />
        <meshBasicMaterial color="#00f0ff" transparent opacity={0.65} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
        <ringGeometry args={[1.58, 1.61, 64]} />
        <meshBasicMaterial color="#E6C875" transparent opacity={0.5} />
      </mesh>

      {/* Rotating outer ring with segmented tick marks */}
      <group ref={outerRingRef} position={[0, 0.02, 0]}>
        {ticks.map((t, idx) => {
          const r = 1.88;
          const x = Math.cos(t.angle) * r;
          const z = Math.sin(t.angle) * r;
          const len = t.isMajor ? 0.09 : 0.045;
          return (
            <mesh key={idx} position={[x, 0, z]} rotation={[0, -t.angle, 0]}>
              <boxGeometry args={[len, 0.005, 0.01]} />
              <meshBasicMaterial color={t.isMajor ? "#D4AF37" : "#0088aa"} transparent opacity={0.8} />
            </mesh>
          );
        })}
      </group>

      {/* Rotating inner ring with 4 compass markers */}
      <group ref={innerRingRef} position={[0, 0.025, 0]}>
        {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((angle, idx) => {
          const r = 0.88;
          return (
            <mesh key={idx} position={[Math.cos(angle) * r, 0, Math.sin(angle) * r]} rotation={[0, -angle, 0]}>
              <boxGeometry args={[0.08, 0.006, 0.02]} />
              <meshBasicMaterial color="#E6C875" />
            </mesh>
          );
        })}
      </group>

      {/* Upward rising ambient photon particles */}
      <points ref={particleGroupRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[particles, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.035} color="#00f0ff" transparent opacity={0.7} blending={THREE.AdditiveBlending} />
      </points>
    </group>
  );
}

// -------------------------------------------------------------
// Detailed Anatomical Skeleton (T-Pose)
// -------------------------------------------------------------
function SkeletalAnatomy({ opacity = 0.7 }: { opacity?: number }) {
  const boneMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#99f6e4",
        emissive: "#00e5ff",
        emissiveIntensity: 0.45,
        transparent: true,
        opacity,
        roughness: 0.3,
        metalness: 0.2,
      }),
    [opacity]
  );

  const sides = [-1, 1] as const;

  return (
    <group position={[0, 0, 0]}>
      {/* Cranium & Facial Bones */}
      <mesh position={[0, 1.62, 0]} material={boneMat} scale={[0.82, 0.98, 0.88]}>
        <sphereGeometry args={[0.22, 24, 20]} />
      </mesh>
      <mesh position={[0, 1.48, 0.06]} material={boneMat} scale={[0.7, 0.4, 0.7]}>
        <boxGeometry args={[0.16, 0.08, 0.14]} />
      </mesh>

      {/* Cervical Spine (C1-C7) */}
      <mesh position={[0, 1.34, -0.02]} material={boneMat}>
        <cylinderGeometry args={[0.038, 0.045, 0.18, 12]} />
      </mesh>

      {/* Sternum (breastbone) */}
      <mesh position={[0, 0.94, 0.22]} material={boneMat}>
        <boxGeometry args={[0.045, 0.32, 0.02]} />
      </mesh>

      {/* Spine column (Thoracic & Lumbar) */}
      <mesh position={[0, 0.75, -0.08]} material={boneMat}>
        <cylinderGeometry args={[0.042, 0.048, 0.82, 14]} />
      </mesh>

      {/* 10 Bilateral Ribs */}
      {[0, 1, 2, 3, 4, 5, 6].map(i => {
        const y = 1.12 - i * 0.055;
        const radius = 0.22 + i * 0.015;
        return (
          <group key={i} position={[0, y, 0.05]}>
            {sides.map(side => (
              <mesh
                key={side}
                position={[side * 0.02, 0, 0]}
                rotation={[side * 0.08, 0, side * 0.12]}
                material={boneMat}
              >
                <torusGeometry args={[radius, 0.014, 8, 24, Math.PI * 0.85]} />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* Clavicles & Scapulae */}
      {sides.map(side => (
        <group key={`shoulder-${side}`}>
          <mesh position={[side * 0.24, 1.22, 0.04]} rotation={[0, 0, side * 0.08]} material={boneMat}>
            <cylinderGeometry args={[0.016, 0.018, 0.36, 8]} />
          </mesh>
          <mesh position={[side * 0.26, 1.05, -0.12]} rotation={[0, side * 0.3, 0]} material={boneMat} scale={[1, 1.2, 0.3]}>
            <boxGeometry args={[0.16, 0.2, 0.02]} />
          </mesh>
        </group>
      ))}

      {/* Pelvic Girdle */}
      <mesh position={[0, 0.26, -0.01]} material={boneMat} scale={[1.35, 0.65, 0.85]}>
        <torusGeometry args={[0.22, 0.045, 10, 24]} />
      </mesh>
      <mesh position={[0, 0.22, -0.06]} material={boneMat}>
        <boxGeometry args={[0.12, 0.18, 0.06]} />
      </mesh>

      {/* Outstretched Arms in T-Pose */}
      {sides.map(side => (
        <group key={`arm-${side}`}>
          <mesh position={[side * 0.62, 1.16, 0]} rotation={[0, 0, Math.PI / 2]} material={boneMat}>
            <cylinderGeometry args={[0.028, 0.032, 0.48, 10]} />
          </mesh>
          <mesh position={[side * 0.88, 1.16, 0]} material={boneMat}>
            <sphereGeometry args={[0.035, 12, 12]} />
          </mesh>
          <mesh position={[side * 1.14, 1.17, 0.012]} rotation={[0, 0, Math.PI / 2]} material={boneMat}>
            <cylinderGeometry args={[0.02, 0.024, 0.44, 8]} />
          </mesh>
          <mesh position={[side * 1.14, 1.15, -0.012]} rotation={[0, 0, Math.PI / 2]} material={boneMat}>
            <cylinderGeometry args={[0.018, 0.022, 0.44, 8]} />
          </mesh>
          <mesh position={[side * 1.42, 1.16, 0]} material={boneMat} scale={[1.2, 0.35, 0.8]}>
            <boxGeometry args={[0.12, 0.04, 0.08]} />
          </mesh>
        </group>
      ))}

      {/* Lower Limbs */}
      {sides.map(side => (
        <group key={`leg-${side}`}>
          <mesh position={[side * 0.22, -0.32, 0]} material={boneMat}>
            <cylinderGeometry args={[0.042, 0.038, 0.68, 12]} />
          </mesh>
          <mesh position={[side * 0.22, -0.72, 0.05]} material={boneMat}>
            <sphereGeometry args={[0.042, 14, 12]} />
          </mesh>
          <mesh position={[side * 0.21, -1.22, 0.01]} material={boneMat}>
            <cylinderGeometry args={[0.036, 0.032, 0.72, 12]} />
          </mesh>
          <mesh position={[side * 0.26, -1.22, -0.01]} material={boneMat}>
            <cylinderGeometry args={[0.018, 0.016, 0.68, 8]} />
          </mesh>
          <mesh position={[side * 0.22, -1.78, 0.08]} material={boneMat} scale={[0.9, 0.5, 1.8]}>
            <boxGeometry args={[0.09, 0.08, 0.16]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// -------------------------------------------------------------
// Transparent Holographic Outer Body Shell (Anatomical Sculpted Torso)
// -------------------------------------------------------------
function HumanShell({
  stress = 0,
  vitals,
}: {
  stress?: number;
  vitals?: LiveVitals;
}) {
  const scanSweepRef = useRef<THREE.Mesh>(null);
  const sides = [-1, 1] as const;

  const shellColor = stress >= 60 ? "#f97316" : "#00f0ff";
  const wireColor = stress >= 60 ? "#ea580c" : "#38bdf8";

  const rr = vitals?.respRate ?? 16;
  const breathCycle = 1 + Math.sin(Date.now() * 0.003 * (rr / 16)) * 0.018;

  // Anatomically contoured torso profile using LatheGeometry (pelvis -> waist -> ribcage -> shoulders)
  const torsoGeometry = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.01, 0.08),
      new THREE.Vector2(0.24, 0.14),  // Pelvis base
      new THREE.Vector2(0.27, 0.28),  // Iliac crest / hips
      new THREE.Vector2(0.22, 0.48),  // Tapered waist
      new THREE.Vector2(0.26, 0.72),  // Lower ribcage
      new THREE.Vector2(0.32, 0.98),  // Pectoral / upper chest
      new THREE.Vector2(0.36, 1.18),  // Deltoid / shoulder breadth
      new THREE.Vector2(0.16, 1.27),  // Trapezius slope to neck
      new THREE.Vector2(0.09, 1.32),  // Neck base
    ];
    return new THREE.LatheGeometry(pts, 36);
  }, []);

  useFrame(({ clock }) => {
    if (scanSweepRef.current) {
      const t = (clock.getElapsedTime() * 0.8) % 3.6 - 1.8;
      scanSweepRef.current.position.y = t;
    }
  });

  const transparentShell = (
    <meshPhysicalMaterial
      color={shellColor}
      emissive={shellColor}
      emissiveIntensity={0.18}
      transparent
      opacity={0.13}
      depthWrite={false}
      roughness={0.15}
      metalness={0.05}
      clearcoat={0.6}
    />
  );

  const wireframeShell = (
    <meshBasicMaterial
      color={wireColor}
      wireframe
      transparent
      opacity={0.09}
      depthWrite={false}
    />
  );

  return (
    <group scale={[1, breathCycle, 1]}>
      {/* Anatomically Contoured Cranium, Jaw & Neck */}
      <mesh position={[0, 1.66, 0.01]} scale={[0.78, 0.95, 0.88]}>
        <sphereGeometry args={[0.20, 32, 24]} />
        {transparentShell}
      </mesh>
      <mesh position={[0, 1.54, 0.05]} scale={[0.62, 0.65, 0.72]}>
        <cylinderGeometry args={[0.14, 0.09, 0.16, 20]} />
        {transparentShell}
      </mesh>
      <mesh position={[0, 1.37, 0]}>
        <cylinderGeometry args={[0.088, 0.115, 0.22, 20]} />
        {transparentShell}
      </mesh>

      {/* Sculpted Torso (flattened front-to-back for realistic human proportion) */}
      <mesh geometry={torsoGeometry} scale={[1.05, 1.0, 0.66]}>
        {transparentShell}
      </mesh>
      <mesh geometry={torsoGeometry} scale={[1.055, 1.0, 0.665]}>
        {wireframeShell}
      </mesh>

      {/* Anatomical Relaxed A-Pose Arms */}
      {sides.map(side => (
        <group key={`shell-arm-${side}`} position={[side * 0.36, 1.18, 0]} rotation={[0, 0, side * -1.18]}>
          {/* Shoulder deltoid cap */}
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[0.095, 18, 14]} />
            {transparentShell}
          </mesh>
          {/* Upper Arm */}
          <mesh position={[side * 0.24, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.068, 0.34, 8, 16]} />
            {transparentShell}
          </mesh>
          {/* Forearm */}
          <mesh position={[side * 0.68, 0, 0.02]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.052, 0.36, 8, 16]} />
            {transparentShell}
          </mesh>
          {/* Hand */}
          <mesh position={[side * 0.96, 0, 0.03]} scale={[1.1, 0.35, 0.75]}>
            <sphereGeometry args={[0.065, 14, 12]} />
            {transparentShell}
          </mesh>
        </group>
      ))}

      {/* Anatomically Tapered Standing Legs */}
      {sides.map(side => (
        <group key={`shell-leg-${side}`}>
          {/* Thigh */}
          <mesh position={[side * 0.17, -0.30, 0]} rotation={[0, 0, side * 0.04]}>
            <capsuleGeometry args={[0.115, 0.56, 10, 18]} />
            {transparentShell}
          </mesh>
          <mesh position={[side * 0.17, -0.30, 0]} rotation={[0, 0, side * 0.04]}>
            <capsuleGeometry args={[0.116, 0.56, 8, 14]} />
            {wireframeShell}
          </mesh>
          {/* Calf */}
          <mesh position={[side * 0.16, -1.18, -0.01]}>
            <capsuleGeometry args={[0.082, 0.60, 10, 18]} />
            {transparentShell}
          </mesh>
          {/* Foot */}
          <mesh position={[side * 0.16, -1.78, 0.07]} scale={[0.9, 0.38, 1.85]}>
            <sphereGeometry args={[0.075, 16, 12]} />
            {transparentShell}
          </mesh>
        </group>
      ))}

      {/* Periodic Scanning Laser Line */}
      <mesh ref={scanSweepRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.1, 0.75, 32]} />
        <meshBasicMaterial color="#00f0ff" transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

// -------------------------------------------------------------
// 1. Anatomical Heart (Atria, Ventricles, Outflow Tracts)
// -------------------------------------------------------------
function PulsingHeart({
  color,
  rate = 74,
  isSelected,
  onClick,
}: {
  color: string;
  rate?: number;
  isSelected?: boolean;
  onClick?: () => void;
}) {
  const heartGroupRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!heartGroupRef.current) return;
    const hz = Math.max(0.6, Math.min(2.5, rate / 60));
    // Physiological dual-beat curve: systole (sharp ejection) + diastole (filling)
    const t = (clock.getElapsedTime() * hz) % 1;
    const s1 = Math.sin(t * Math.PI * 2);
    const s2 = Math.sin((t * Math.PI * 2) * 2) * 0.35;
    const pulse = 1 + (s1 + s2) * 0.065;
    heartGroupRef.current.scale.set(pulse, pulse * 1.08, pulse * 0.94);
  });

  return (
    <group
      position={[-0.08, 0.88, 0.16]}
      rotation={[0.12, -0.22, 0.15]}
      onClick={e => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerOver={() => { document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}
    >
      {isSelected && <SelectionAura position={[0, 0, 0]} radius={0.18} />}

      <group ref={heartGroupRef}>
        {/* Left & Right Ventricles (Muscular apex) */}
        <mesh position={[0, -0.04, 0]} scale={[0.85, 1.15, 0.85]}>
          <coneGeometry args={[0.11, 0.22, 24]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.65} roughness={0.25} metalness={0.15} />
        </mesh>

        {/* Right Atrium & Auricle */}
        <mesh position={[0.07, 0.06, 0.02]} scale={[0.9, 0.8, 0.9]}>
          <sphereGeometry args={[0.07, 20, 16]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5} roughness={0.3} />
        </mesh>

        {/* Left Atrium */}
        <mesh position={[-0.06, 0.07, -0.02]} scale={[0.85, 0.75, 0.85]}>
          <sphereGeometry args={[0.065, 20, 16]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.5} roughness={0.3} />
        </mesh>

        {/* Ascending Aorta Root */}
        <mesh position={[0.01, 0.13, 0.01]} rotation={[-0.1, 0, -0.15]}>
          <cylinderGeometry args={[0.028, 0.032, 0.09, 14]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.6} />
        </mesh>

        {/* Pulmonary Trunk */}
        <mesh position={[-0.03, 0.11, 0.04]} rotation={[0.2, 0, 0.2]}>
          <cylinderGeometry args={[0.024, 0.026, 0.08, 12]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.6} />
        </mesh>
      </group>
    </group>
  );
}

const AnatomicalHeart3D = PulsingHeart;

// -------------------------------------------------------------
// 2. Anatomical Left Lung (2 Lobes + Cardiac Notch)
// -------------------------------------------------------------
function AnatomicalLeftLung3D({
  color,
  respRate = 16,
  isSelected,
  onClick,
}: {
  color: string;
  respRate?: number;
  isSelected?: boolean;
  onClick?: () => void;
}) {
  const meshRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const hz = Math.max(0.15, Math.min(0.8, respRate / 60));
    const cycle = 1 + Math.sin(clock.getElapsedTime() * hz * Math.PI * 2) * 0.055;
    meshRef.current.scale.set(cycle, cycle * 1.04, cycle);
  });

  return (
    <group
      position={[-0.20, 0.94, 0.12]}
      onClick={e => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerOver={() => { document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}
    >
      {isSelected && <SelectionAura position={[0, 0, 0]} radius={0.22} />}

      <group ref={meshRef}>
        {/* Superior Lobe (Curved with Cardiac Notch indent) */}
        <mesh position={[0, 0.06, 0]} scale={[0.75, 1.1, 0.7]}>
          <sphereGeometry args={[0.13, 22, 18]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.42} transparent opacity={0.82} />
        </mesh>
        {/* Inferior Lobe */}
        <mesh position={[0.01, -0.09, 0]} scale={[0.82, 0.95, 0.75]}>
          <sphereGeometry args={[0.12, 22, 18]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.42} transparent opacity={0.82} />
        </mesh>
      </group>
    </group>
  );
}

// -------------------------------------------------------------
// 3. Anatomical Right Lung (3 Lobes: Superior, Middle, Inferior)
// -------------------------------------------------------------
function AnatomicalRightLung3D({
  color,
  respRate = 16,
  isSelected,
  onClick,
}: {
  color: string;
  respRate?: number;
  isSelected?: boolean;
  onClick?: () => void;
}) {
  const meshRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const hz = Math.max(0.15, Math.min(0.8, respRate / 60));
    const cycle = 1 + Math.sin(clock.getElapsedTime() * hz * Math.PI * 2) * 0.055;
    meshRef.current.scale.set(cycle, cycle * 1.04, cycle);
  });

  return (
    <group
      position={[0.20, 0.92, 0.12]}
      onClick={e => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerOver={() => { document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}
    >
      {isSelected && <SelectionAura position={[0, 0, 0]} radius={0.23} />}

      <group ref={meshRef}>
        {/* Superior Lobe */}
        <mesh position={[0, 0.08, 0]} scale={[0.82, 1.0, 0.78]}>
          <sphereGeometry args={[0.12, 22, 18]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.42} transparent opacity={0.82} />
        </mesh>
        {/* Middle Lobe */}
        <mesh position={[0.02, -0.01, 0.02]} scale={[0.78, 0.75, 0.75]}>
          <sphereGeometry args={[0.10, 20, 16]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.42} transparent opacity={0.82} />
        </mesh>
        {/* Inferior Lobe (Broader base sitting above liver) */}
        <mesh position={[0, -0.11, -0.01]} scale={[0.88, 0.85, 0.82]}>
          <sphereGeometry args={[0.13, 22, 18]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.42} transparent opacity={0.82} />
        </mesh>
      </group>
    </group>
  );
}

// -------------------------------------------------------------
// 4. Anatomical Brain (Hemispheres, Cerebellum, Brainstem)
// -------------------------------------------------------------
function AnatomicalBrain3D({
  color,
  isSelected,
  onClick,
}: {
  color: string;
  isSelected?: boolean;
  onClick?: () => void;
}) {
  const brainRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!brainRef.current) return;
    // Rhythmic metabolic neural pulse
    const wave = 1 + Math.sin(clock.getElapsedTime() * 1.5) * 0.018;
    brainRef.current.scale.set(wave, wave, wave);
  });

  return (
    <group
      position={[0, 1.64, 0.08]}
      onClick={e => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerOver={() => { document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}
    >
      {isSelected && <SelectionAura position={[0, 0, 0]} radius={0.21} />}

      <group ref={brainRef}>
        {/* Left Cerebral Hemisphere */}
        <mesh position={[-0.055, 0.02, 0]} scale={[0.88, 1.05, 1.25]}>
          <sphereGeometry args={[0.10, 22, 18]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.52} roughness={0.3} transparent opacity={0.88} />
        </mesh>

        {/* Right Cerebral Hemisphere */}
        <mesh position={[0.055, 0.02, 0]} scale={[0.88, 1.05, 1.25]}>
          <sphereGeometry args={[0.10, 22, 18]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.52} roughness={0.3} transparent opacity={0.88} />
        </mesh>

        {/* Cerebellum (Postero-inferior) */}
        <mesh position={[0, -0.07, -0.06]} scale={[1.2, 0.7, 0.8]}>
          <sphereGeometry args={[0.065, 18, 14]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.45} transparent opacity={0.85} />
        </mesh>

        {/* Brainstem (Descending toward cervical canal) */}
        <mesh position={[0, -0.11, -0.01]} rotation={[0.1, 0, 0]}>
          <cylinderGeometry args={[0.025, 0.028, 0.09, 12]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.45} transparent opacity={0.85} />
        </mesh>
      </group>
    </group>
  );
}

// -------------------------------------------------------------
// 5. Anatomical Liver (Right Lobe, Left Lobe, Diaphragmatic Contour)
// -------------------------------------------------------------
function AnatomicalLiver3D({
  color,
  isSelected,
  onClick,
}: {
  color: string;
  isSelected?: boolean;
  onClick?: () => void;
}) {
  return (
    <group
      position={[0.14, 0.48, 0.14]}
      rotation={[0.15, -0.18, -0.1]}
      onClick={e => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerOver={() => { document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}
    >
      {isSelected && <SelectionAura position={[0, 0, 0]} radius={0.24} />}

      {/* Large Right Lobe (Convex diaphragmatic curve) */}
      <mesh position={[0.04, 0, 0]} scale={[1.35, 0.75, 1.05]}>
        <sphereGeometry args={[0.13, 24, 20]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.48} roughness={0.35} transparent opacity={0.85} />
      </mesh>

      {/* Flatter Left Lobe extending medially */}
      <mesh position={[-0.10, -0.02, 0.02]} scale={[1.05, 0.55, 0.85]}>
        <sphereGeometry args={[0.09, 20, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.48} roughness={0.35} transparent opacity={0.85} />
      </mesh>

      {/* Falciform boundary demarcator line */}
      <mesh position={[-0.02, 0.02, 0.08]} rotation={[0, 0, -0.4]}>
        <boxGeometry args={[0.012, 0.14, 0.015]} />
        <meshBasicMaterial color="#D4AF37" transparent opacity={0.65} />
      </mesh>
    </group>
  );
}

// -------------------------------------------------------------
// 6. Anatomical Left Kidney (Reniform Contour + Hilum)
// -------------------------------------------------------------
function AnatomicalLeftKidney3D({
  color,
  isSelected,
  onClick,
}: {
  color: string;
  isSelected?: boolean;
  onClick?: () => void;
}) {
  return (
    <group
      position={[-0.18, 0.25, -0.02]}
      rotation={[0, 0.2, 0.1]}
      onClick={e => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerOver={() => { document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}
    >
      {isSelected && <SelectionAura position={[0, 0, 0]} radius={0.16} />}

      {/* Reniform bean body */}
      <mesh scale={[0.7, 1.25, 0.65]}>
        <sphereGeometry args={[0.085, 22, 18]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.52} roughness={0.25} transparent opacity={0.88} />
      </mesh>

      {/* Renal Hilum artery entry */}
      <mesh position={[0.045, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.012, 0.014, 0.05, 10]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.7} />
      </mesh>
    </group>
  );
}

// -------------------------------------------------------------
// 7. Anatomical Right Kidney (Displaced slightly inferiorly)
// -------------------------------------------------------------
function AnatomicalRightKidney3D({
  color,
  isSelected,
  onClick,
}: {
  color: string;
  isSelected?: boolean;
  onClick?: () => void;
}) {
  // Anatomically positioned ~0.05 units lower than left kidney due to liver
  return (
    <group
      position={[0.18, 0.20, -0.02]}
      rotation={[0, -0.2, -0.1]}
      onClick={e => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerOver={() => { document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}
    >
      {isSelected && <SelectionAura position={[0, 0, 0]} radius={0.16} />}

      {/* Reniform bean body */}
      <mesh scale={[0.7, 1.25, 0.65]}>
        <sphereGeometry args={[0.085, 22, 18]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.52} roughness={0.25} transparent opacity={0.88} />
      </mesh>

      {/* Renal Hilum artery entry */}
      <mesh position={[-0.045, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <cylinderGeometry args={[0.012, 0.014, 0.05, 10]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.7} />
      </mesh>
    </group>
  );
}

// -------------------------------------------------------------
// 8. Major Blood Vessels / Vascular Network (Fully Interactive!)
// -------------------------------------------------------------
function InteractiveVascularNetwork3D({
  color,
  rate = 74,
  isSelected,
  onClick,
}: {
  color: string;
  rate?: number;
  isSelected?: boolean;
  onClick?: () => void;
}) {
  const pulseRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!pulseRef.current) return;
    const hz = Math.max(0.6, Math.min(2.5, rate / 60));
    const pulse = 1 + Math.sin(clock.getElapsedTime() * hz * Math.PI * 2) * 0.035;
    pulseRef.current.scale.set(pulse, 1, pulse);
  });

  return (
    <group
      position={[0, 0.72, 0.06]}
      onClick={e => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerOver={() => { document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}
    >
      {isSelected && <SelectionAura position={[0, 0, 0]} radius={0.35} />}

      <group ref={pulseRef}>
        {/* Thoracic and Abdominal Aorta */}
        <mesh position={[0, 0, 0]}>
          <cylinderGeometry args={[0.026, 0.022, 0.86, 12]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.65} transparent opacity={0.82} />
        </mesh>

        {/* Inferior Vena Cava (Right of Aorta) */}
        <mesh position={[0.045, -0.02, 0]}>
          <cylinderGeometry args={[0.028, 0.025, 0.82, 12]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.6} transparent opacity={0.8} />
        </mesh>

        {/* Aortic Arch */}
        <mesh position={[-0.04, 0.44, 0]} rotation={[0, 0, Math.PI / 4]}>
          <torusGeometry args={[0.075, 0.02, 10, 20, Math.PI]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.7} />
        </mesh>

        {/* Carotid Arteries (Bilateral ascending to neck/brain) */}
        {[-1, 1].map(side => (
          <mesh key={`carotid-${side}`} position={[side * 0.05, 0.62, 0]} rotation={[0, 0, side * 0.06]}>
            <cylinderGeometry args={[0.014, 0.016, 0.28, 8]} />
            <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.6} />
          </mesh>
        ))}

        {/* Common Iliac Bifurcation (Descending into lower limbs) */}
        {[-1, 1].map(side => (
          <mesh key={`iliac-${side}`} position={[side * 0.11, -0.50, 0]} rotation={[0, 0, side * 0.38]}>
            <cylinderGeometry args={[0.018, 0.015, 0.34, 10]} />
            <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.65} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

// -------------------------------------------------------------
// Dynamic Camera Controller with Smooth Organ Targeting
// -------------------------------------------------------------
function CameraRig({
  viewpoint,
  selectedOrganKey,
}: {
  viewpoint: ViewpointMode;
  selectedOrganKey?: string | null;
}) {
  const controlsRef = useRef<any>(null);
  const { camera } = useThree();

  useEffect(() => {
    if (!controlsRef.current) return;

    if (viewpoint === "organ_focus" && selectedOrganKey && ORGAN_COORDINATES[selectedOrganKey]) {
      const [tx, ty, tz] = ORGAN_COORDINATES[selectedOrganKey];
      // Target camera directly at the organ center with close-up offset
      camera.position.set(tx * 0.6, ty + 0.05, tz + 1.4);
      controlsRef.current.target.set(tx, ty, tz);
      controlsRef.current.update();
      return;
    }

    const targets: Record<Exclude<ViewpointMode, "organ_focus">, [number, number, number]> = {
      front: [0, 0.05, 5.2],
      side: [4.9, 0.05, 0.1],
      rear: [0, 0.05, -5.2],
      angled: [3.4, 1.2, 3.6],
    };

    const key = viewpoint === "organ_focus" ? "front" : viewpoint;
    const [x, y, z] = targets[key] || targets.front;
    camera.position.set(x, y, z);
    controlsRef.current.target.set(0, -0.1, 0);
    controlsRef.current.update();
  }, [viewpoint, selectedOrganKey, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={true}
      minDistance={0.8}
      maxDistance={8.5}
      makeDefault
    />
  );
}

// -------------------------------------------------------------
// Central Patient Model Group
// -------------------------------------------------------------
function PatientModelGroup({
  rotating,
  showShell,
  showSkeleton,
  showVessels,
  showOrgans,
  damage,
  vitals,
  averageStress,
  selectedOrganKey,
  isHypotheticalActive,
  inspect,
}: {
  rotating: boolean;
  showShell: boolean;
  showSkeleton: boolean;
  showVessels: boolean;
  showOrgans: boolean;
  damage: OrganDamage;
  vitals?: LiveVitals;
  averageStress: number;
  selectedOrganKey?: string | null;
  isHypotheticalActive?: boolean;
  inspect: (key: OrganKey, label: string, category: OrganInspection["systemCategory"]) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_state, delta) => {
    if (rotating && groupRef.current) {
      groupRef.current.rotation.y += delta * 0.14;
    }
  });

  const getColor = (dmg: number, key?: string) => {
    const info = getClinicalStatus(dmg, isHypotheticalActive, key);
    return info.hex;
  };

  return (
    <group ref={groupRef} position={[0, -0.05, 0]}>
      {/* 1. Skeletal Framework Layer */}
      {showSkeleton && <SkeletalAnatomy opacity={0.68} />}

      {/* 2. Holographic Outer Body Shell */}
      {showShell && <HumanShell stress={averageStress} vitals={vitals} />}

      {/* 3. Major Blood Vessels Layer (Interactive) */}
      {showVessels && (
        <InteractiveVascularNetwork3D
          color={getColor(damage.vessels, "vessels")}
          rate={vitals?.heartRate ?? 74}
          isSelected={selectedOrganKey === "vessels"}
          onClick={() => inspect("vessels", "Major Blood Vessels", "Vascular")}
        />
      )}

      {/* 4. Internal Organs Layer */}
      {showOrgans && (
        <>
          {/* Heart */}
          <PulsingHeart
            color={getColor(damage.heart, "heart")}
            rate={vitals?.heartRate ?? 74}
            isSelected={selectedOrganKey === "heart"}
            onClick={() => inspect("heart", "Heart (Cardiovascular)", "Cardiovascular")}
          />

          {/* Left Lung */}
          <AnatomicalLeftLung3D
            color={getColor(damage.lungs, "left_lung")}
            respRate={vitals?.respRate ?? 16}
            isSelected={selectedOrganKey === "left_lung"}
            onClick={() => inspect("left_lung", "Left Lung (Pulmonary)", "Respiratory")}
          />

          {/* Right Lung */}
          <AnatomicalRightLung3D
            color={getColor(damage.lungs, "right_lung")}
            respRate={vitals?.respRate ?? 16}
            isSelected={selectedOrganKey === "right_lung"}
            onClick={() => inspect("right_lung", "Right Lung (Pulmonary)", "Respiratory")}
          />

          {/* Brain */}
          <AnatomicalBrain3D
            color={getColor(damage.brain, "brain")}
            isSelected={selectedOrganKey === "brain"}
            onClick={() => inspect("brain", "Brain (Central Nervous System)", "Nervous")}
          />

          {/* Liver */}
          <AnatomicalLiver3D
            color={getColor(damage.liver, "liver")}
            isSelected={selectedOrganKey === "liver"}
            onClick={() => inspect("liver", "Liver (Hepatic Clearance)", "Hepatic")}
          />

          {/* Left Kidney */}
          <AnatomicalLeftKidney3D
            color={getColor(damage.kidneys, "left_kidney")}
            isSelected={selectedOrganKey === "left_kidney"}
            onClick={() => inspect("left_kidney", "Left Kidney (Renal Perfusion)", "Renal")}
          />

          {/* Right Kidney */}
          <AnatomicalRightKidney3D
            color={getColor(damage.kidneys, "right_kidney")}
            isSelected={selectedOrganKey === "right_kidney"}
            onClick={() => inspect("right_kidney", "Right Kidney (Renal Perfusion)", "Renal")}
          />
        </>
      )}
    </group>
  );
}

// -------------------------------------------------------------
// Main Exported VirtualPatient3D Component
// -------------------------------------------------------------
export function VirtualPatient3D({
  damage,
  vitals,
  selectedOrganKey,
  viewpoint = "front",
  rotating = false,
  showShell = true,
  showSkeleton = true,
  showVessels = true,
  showOrgans = true,
  isHypotheticalActive = false,
  onOrganSelect,
}: {
  damage: OrganDamage;
  vitals?: LiveVitals;
  selectedOrganKey?: string | null;
  viewpoint?: ViewpointMode;
  rotating?: boolean;
  showShell?: boolean;
  showSkeleton?: boolean;
  showVessels?: boolean;
  showOrgans?: boolean;
  isHypotheticalActive?: boolean;
  onOrganSelect?: (organ: OrganInspection) => void;
}) {
  const averageStress = useMemo(
    () => (damage.brain + damage.heart + damage.lungs + damage.liver + damage.kidneys + damage.vessels) / 6,
    [damage]
  );

  const inspect = (key: OrganKey, label: string, systemCategory: OrganInspection["systemCategory"]) => {
    let dmg = 0;
    if (key === "heart") dmg = damage.heart;
    else if (key === "left_lung" || key === "right_lung" || key === "lungs") dmg = damage.lungs;
    else if (key === "brain") dmg = damage.brain;
    else if (key === "liver") dmg = damage.liver;
    else if (key === "left_kidney" || key === "right_kidney" || key === "kidneys") dmg = damage.kidneys;
    else if (key === "vessels") dmg = damage.vessels;

    const info = getClinicalStatus(dmg, isHypotheticalActive);

    onOrganSelect?.({
      key,
      label,
      damage: dmg,
      colorKey: info.colorKey,
      systemCategory,
      status: info.status,
      position: ORGAN_COORDINATES[key] || [0, 0, 0],
    });
  };

  return (
    <div className="relative h-full w-full select-none overflow-hidden bg-[#090B0D]">
      {/* Background Subtle Tech Radial Glow */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(212,175,55,0.06)_0%,rgba(9,11,13,0.96)_75%)]" />

      <Canvas
        camera={{ position: [0, 0.05, 5.2], fov: 36 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true }}
      >
        {/* Precision Medical Lighting */}
        <ambientLight intensity={0.55} color="#cffafe" />
        <directionalLight position={[0, 4, 3]} intensity={1.2} color="#D4AF37" />
        <pointLight position={[3, 2, 2]} intensity={0.9} color="#00f0ff" />
        <pointLight position={[-3, -1, -2]} intensity={0.6} color="#0284c7" />

        <CameraRig viewpoint={viewpoint} selectedOrganKey={selectedOrganKey} />

        {/* Procedural Luminous Platform Under Feet */}
        <ProceduralHoloPlatform yPosition={-2.05} />

        {/* Central Rotating Human Model Group in Horizontal T-Pose */}
        <PatientModelGroup
          rotating={rotating}
          showShell={showShell}
          showSkeleton={showSkeleton}
          showVessels={showVessels}
          showOrgans={showOrgans}
          damage={damage}
          vitals={vitals}
          averageStress={averageStress}
          selectedOrganKey={selectedOrganKey}
          isHypotheticalActive={isHypotheticalActive}
          inspect={inspect}
        />
      </Canvas>
    </div>
  );
}

// -------------------------------------------------------------
// Clinical Status & Damage Legend Component
// -------------------------------------------------------------
export function OrganDamageLegend({
  damage,
  organIndicators,
  selectedOrganKey,
  onSelectOrgan,
}: {
  damage: OrganDamage;
  organIndicators?: Record<string, { status: string; value: number | null; unit: string }>;
  selectedOrganKey?: string | null;
  onSelectOrgan?: (key: OrganKey) => void;
}) {
  const organs: { key: OrganKey; label: string; dmg: number }[] = [
    { key: "heart", label: "Heart (Cardiovascular)", dmg: damage.heart },
    { key: "left_lung", label: "Left Lung (Pulmonary)", dmg: damage.lungs },
    { key: "right_lung", label: "Right Lung (Pulmonary)", dmg: damage.lungs },
    { key: "brain", label: "Brain (CNS)", dmg: damage.brain },
    { key: "liver", label: "Liver (Hepatic)", dmg: damage.liver },
    { key: "left_kidney", label: "Left Kidney (Renal)", dmg: damage.kidneys },
    { key: "right_kidney", label: "Right Kidney (Renal)", dmg: damage.kidneys },
    { key: "vessels", label: "Blood Vessels (Vascular)", dmg: damage.vessels },
  ];

  const statusHex = (status: string, fallbackHex: string) => {
    if (status === "normal") return "#10b981";
    if (status === "warning") return "#f59e0b";
    if (status === "critical") return "#ef4444";
    if (status === "insufficient_data") return "#64748b";
    return fallbackHex;
  };

  return (
    <div className="space-y-1.5">
      {organs.map(item => {
        const isSelected = selectedOrganKey === item.key;
        const ind = organIndicators?.[item.key];
        const info = getClinicalStatus(item.dmg, false, item.key);
        const hex = ind ? statusHex(ind.status, info.hex) : info.hex;
        const isInsufficient = ind?.status === "insufficient_data" || (item.key === "liver" && item.dmg === 0);
        const displayValue = isInsufficient
          ? "No Data"
          : ind?.value != null
          ? `${ind.value}`
          : `${item.dmg.toFixed(0)}%`;

        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onSelectOrgan?.(item.key)}
            className={`flex w-full items-center justify-between rounded border px-2.5 py-1 text-left transition ${
              isSelected
                ? "border-[#D4AF37] bg-[#20252B] shadow-[0_0_10px_rgba(212,175,55,0.15)] ring-1 ring-[#D4AF37]"
                : "border-[#D4AF37]/15 bg-[#111418] hover:border-[#D4AF37]/40 hover:bg-[#171B20]"
            }`}
          >
            <span className={`text-[9px] font-semibold uppercase tracking-wider truncate max-w-[140px] ${
              isSelected ? "text-[#D4AF37]" : "text-[#F5F5F0]"
            }`}>
              {item.label}
            </span>
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-10 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full transition-all duration-700"
                  style={{ width: isInsufficient ? "100%" : `${Math.max(8, Math.min(100, item.dmg))}%`, backgroundColor: hex }}
                />
              </div>
              <span className="w-14 text-right font-mono text-[9px] font-bold" style={{ color: hex }}>
                {displayValue}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
