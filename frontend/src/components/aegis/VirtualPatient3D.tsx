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

import React, { Suspense, useMemo, useRef, useEffect, useState, useCallback } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Html } from "@react-three/drei";
import * as THREE from "three";
import { type OrganDamage } from "@aegis/damage";
import { createFresnelSkinMaterial } from "./FresnelSkinMaterial";
import {
  useGlbAvailability,
  GltfOrgansLayer,
  GltfSkeletonLayer,
  GltfMusclesBodyLayer,
} from "./AnatomicalGltfLoader";

export const organColors = {
  green: "#10b981",
  yellow: "#f59e0b",
  orange: "#f97316",
  red: "#ef4444",
  cyan: "#00f0ff",
  gold: "#D4AF37",
  slate: "#64748b",
} as const;

export type SkinMode = "normal_skin" | "semi_transparent" | "internal_anatomy";

export type HeatmapMode =
  | "organ_health"
  | "disease_risk"
  | "physiological_deviation"
  | "drug_impact"
  | "baseline_vs_simulated";

export type OrganKey =
  | "heart"
  | "left_lung"
  | "right_lung"
  | "lungs"
  | "trachea_bronchi"
  | "brain"
  | "liver"
  | "left_kidney"
  | "right_kidney"
  | "kidneys"
  | "stomach"
  | "pancreas"
  | "intestines"
  | "small_intestine"
  | "large_intestine"
  | "urinary_bladder"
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
  systemCategory:
    | "Cardiovascular"
    | "Respiratory"
    | "Nervous"
    | "Hepatic"
    | "Renal"
    | "Vascular"
    | "Gastrointestinal"
    | "Endocrine"
    | "Skeletal";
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

export type ViewpointMode = "front" | "side" | "rear" | "left" | "right" | "angled" | "organ_focus";

import {
  computeAllOrganDiagnostics,
  getSeverityColor,
  type OrganDiagnosticResult,
} from "./organDiagnostics";

export const ORGAN_COORDINATES: Record<string, [number, number, number]> = {
  heart: [-0.035, 0.44, 0.07],
  left_lung: [-0.13, 0.49, 0.03],
  right_lung: [0.13, 0.48, 0.03],
  lungs: [0, 0.49, 0.03],
  trachea_bronchi: [0, 0.72, 0.03],
  brain: [0, 1.16, 0.02],
  liver: [0.10, 0.19, 0.06],
  left_kidney: [-0.10, 0.06, -0.05],
  right_kidney: [0.10, 0.03, -0.05],
  kidneys: [0, 0.05, -0.05],
  stomach: [-0.09, 0.17, 0.06],
  pancreas: [-0.01, 0.11, 0.02],
  intestines: [0, -0.10, 0.05],
  small_intestine: [0, -0.10, 0.06],
  large_intestine: [0, -0.10, 0.04],
  urinary_bladder: [0, -0.26, 0.05],
  vessels: [0, 0.34, 0.02],
  skeleton: [0, 0.35, 0],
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
// Muscular System Layer (Striated Anatomical Muscle Groups)
// -------------------------------------------------------------
function MuscularAnatomy({ opacity = 0.72 }: { opacity?: number }) {
  const sides = [-1, 1] as const;
  const muscleMat = (
    <meshStandardMaterial
      color="#9f3a38"
      emissive="#450a0a"
      emissiveIntensity={0.25}
      roughness={0.55}
      metalness={0.05}
      transparent={opacity < 1}
      opacity={opacity}
      depthWrite={opacity >= 0.99}
    />
  );

  return (
    <group renderOrder={4}>
      {/* Pectoralis Major */}
      {sides.map(side => (
        <mesh key={`pec-${side}`} position={[side * 0.14, 1.02, 0.19]} scale={[1.25, 0.78, 0.42]}>
          <sphereGeometry args={[0.11, 18, 14]} />
          {muscleMat}
        </mesh>
      ))}
      {/* Rectus Abdominis */}
      {sides.map(side => (
        <mesh key={`abs-${side}`} position={[side * 0.065, 0.54, 0.16]} scale={[0.55, 1.9, 0.32]}>
          <capsuleGeometry args={[0.07, 0.14, 8, 12]} />
          {muscleMat}
        </mesh>
      ))}
      {/* Deltoids & Biceps */}
      {sides.map(side => (
        <group key={`arm-m-${side}`} position={[side * 0.36, 1.18, 0]} rotation={[0, 0, side * -1.18]}>
          <mesh position={[0, 0, 0]} scale={[1.1, 0.9, 0.9]}>
            <sphereGeometry args={[0.088, 16, 12]} />
            {muscleMat}
          </mesh>
          <mesh position={[side * 0.24, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.056, 0.30, 8, 14]} />
            {muscleMat}
          </mesh>
        </group>
      ))}
      {/* Quadriceps & Calves */}
      {sides.map(side => (
        <group key={`leg-m-${side}`}>
          <mesh position={[side * 0.17, -0.30, 0.02]} rotation={[0, 0, side * 0.04]}>
            <capsuleGeometry args={[0.098, 0.52, 8, 16]} />
            {muscleMat}
          </mesh>
          <mesh position={[side * 0.16, -1.15, -0.02]}>
            <capsuleGeometry args={[0.068, 0.50, 8, 14]} />
            {muscleMat}
          </mesh>
        </group>
      ))}
    </group>
  );
}

// -------------------------------------------------------------
// Nervous System Layer (Spinal Cord & Major Nerve Trunks)
// -------------------------------------------------------------
function NervousSystem3D() {
  const sides = [-1, 1] as const;
  const nerveMat = (
    <meshStandardMaterial
      color="#facc15"
      emissive="#eab308"
      emissiveIntensity={0.45}
      roughness={0.3}
      transparent
      opacity={0.85}
    />
  );

  return (
    <group renderOrder={2}>
      {/* Spinal Cord */}
      <mesh position={[0, 0.85, -0.10]}>
        <cylinderGeometry args={[0.012, 0.010, 1.25, 10]} />
        {nerveMat}
      </mesh>
      {/* Brachial & Sciatic Nerve Trunks */}
      {sides.map(side => (
        <group key={`nerve-${side}`}>
          <mesh position={[side * 0.36, 1.18, -0.02]} rotation={[0, 0, side * -1.18]}>
            <cylinderGeometry args={[0.006, 0.004, 0.65, 8]} />
            {nerveMat}
          </mesh>
          <mesh position={[side * 0.17, -0.36, -0.04]}>
            <cylinderGeometry args={[0.008, 0.005, 1.15, 8]} />
            {nerveMat}
          </mesh>
        </group>
      ))}
    </group>
  );
}

// -------------------------------------------------------------
// Transparent Skin System (Mode A: Normal, Mode B: Semi-Transparent, Mode C: Hidden)
// -------------------------------------------------------------
function HumanShell({
  stress = 0,
  vitals,
  skinMode = "semi_transparent",
  skinOpacity = 0.32,
}: {
  stress?: number;
  vitals?: LiveVitals;
  skinMode?: SkinMode;
  skinOpacity?: number;
}) {
  const scanSweepRef = useRef<THREE.Mesh>(null);
  const sides = [-1, 1] as const;

  const isNormal = skinMode === "normal_skin";
  const effectiveOpacity = isNormal ? 1.0 : Math.max(0.05, Math.min(0.95, skinOpacity));
  const skinColor = isNormal ? "#d4a383" : stress >= 60 ? "#eab308" : "#0ea5e9";

  const fresnelMaterial = useMemo(
    () =>
      createFresnelSkinMaterial({
        baseColor: stress >= 60 ? "#f59e0b" : "#0ea5e9",
        rimColor: stress >= 60 ? "#fbbf24" : "#38bdf8",
        opacity: effectiveOpacity,
      }),
    [stress]
  );

  useEffect(() => {
    fresnelMaterial.uniforms.uOpacity.value = effectiveOpacity;
  }, [fresnelMaterial, effectiveOpacity]);

  const rr = vitals?.respRate ?? 16;
  const breathCycle = 1 + Math.sin(Date.now() * 0.003 * (rr / 16)) * 0.015;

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

  if (skinMode === "internal_anatomy") {
    return null;
  }

  const normalMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: "#d4a383",
        emissive: "#3b2316",
        emissiveIntensity: 0.08,
        roughness: 0.55,
        metalness: 0.02,
        clearcoat: 0.12,
        side: THREE.FrontSide,
      }),
    []
  );

  const activeSkinMaterial = isNormal ? normalMaterial : fresnelMaterial;

  const wireframeShell = (
    <meshBasicMaterial
      color="#38bdf8"
      wireframe
      transparent
      opacity={0.06}
      depthWrite={false}
    />
  );

  return (
    <group scale={[1, breathCycle, 1]} renderOrder={5}>
      {/* Anatomically Contoured Cranium, Jaw & Neck */}
      <mesh position={[0, 1.66, 0.01]} scale={[0.78, 0.95, 0.88]} material={activeSkinMaterial}>
        <sphereGeometry args={[0.20, 32, 24]} />
      </mesh>
      <mesh position={[0, 1.54, 0.05]} scale={[0.62, 0.65, 0.72]} material={activeSkinMaterial}>
        <cylinderGeometry args={[0.14, 0.09, 0.16, 20]} />
      </mesh>
      <mesh position={[0, 1.37, 0]} material={activeSkinMaterial}>
        <cylinderGeometry args={[0.088, 0.115, 0.22, 20]} />
      </mesh>

      {/* Sculpted Torso */}
      <mesh geometry={torsoGeometry} scale={[1.05, 1.0, 0.66]} material={activeSkinMaterial} />
      {!isNormal && (
        <mesh geometry={torsoGeometry} scale={[1.055, 1.0, 0.665]}>
          {wireframeShell}
        </mesh>
      )}

      {/* Anatomical Relaxed A-Pose Arms */}
      {sides.map(side => (
        <group key={`shell-arm-${side}`} position={[side * 0.36, 1.18, 0]} rotation={[0, 0, side * -1.18]}>
          <mesh position={[0, 0, 0]} material={activeSkinMaterial}>
            <sphereGeometry args={[0.095, 18, 14]} />
          </mesh>
          <mesh position={[side * 0.24, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={activeSkinMaterial}>
            <capsuleGeometry args={[0.068, 0.34, 8, 16]} />
          </mesh>
          <mesh position={[side * 0.68, 0, 0.02]} rotation={[0, 0, Math.PI / 2]} material={activeSkinMaterial}>
            <capsuleGeometry args={[0.052, 0.36, 8, 16]} />
          </mesh>
          <mesh position={[side * 0.96, 0, 0.03]} scale={[1.1, 0.35, 0.75]} material={activeSkinMaterial}>
            <sphereGeometry args={[0.065, 14, 12]} />
          </mesh>
        </group>
      ))}

      {/* Anatomically Tapered Standing Legs */}
      {sides.map(side => (
        <group key={`shell-leg-${side}`}>
          <mesh position={[side * 0.17, -0.30, 0]} rotation={[0, 0, side * 0.04]} material={activeSkinMaterial}>
            <capsuleGeometry args={[0.115, 0.56, 10, 18]} />
          </mesh>
          <mesh position={[side * 0.16, -1.18, -0.01]} material={activeSkinMaterial}>
            <capsuleGeometry args={[0.082, 0.60, 10, 18]} />
          </mesh>
          <mesh position={[side * 0.16, -1.78, 0.07]} scale={[0.9, 0.38, 1.85]} material={activeSkinMaterial}>
            <sphereGeometry args={[0.075, 16, 12]} />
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
      position={[-0.035, 0.44, 0.07]}
      rotation={[0.12, -0.22, 0.18]}
      scale={0.72}
      onClick={e => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerOver={() => { document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}
    >
      {isSelected && <SelectionAura position={[0, 0, 0]} radius={0.18} />}

      <group ref={heartGroupRef}>
        {/* Smooth Sculpted Left & Right Ventricles */}
        <mesh position={[-0.015, -0.035, 0]} rotation={[0.1, 0, 0.22]} scale={[0.92, 1.25, 0.85]}>
          <sphereGeometry args={[0.085, 24, 20]} />
          <meshPhysicalMaterial color={color} emissive={color} emissiveIntensity={0.48} roughness={0.3} metalness={0.05} clearcoat={0.35} />
        </mesh>

        {/* Right Atrium & Auricle */}
        <mesh position={[0.06, 0.05, 0.015]} scale={[0.85, 0.78, 0.85]}>
          <sphereGeometry args={[0.062, 20, 16]} />
          <meshPhysicalMaterial color={color} emissive={color} emissiveIntensity={0.42} roughness={0.32} clearcoat={0.3} />
        </mesh>

        {/* Left Atrium */}
        <mesh position={[-0.055, 0.06, -0.015]} scale={[0.82, 0.75, 0.82]}>
          <sphereGeometry args={[0.058, 20, 16]} />
          <meshPhysicalMaterial color={color} emissive={color} emissiveIntensity={0.42} roughness={0.32} clearcoat={0.3} />
        </mesh>

        {/* Ascending Aorta Root */}
        <mesh position={[0.01, 0.11, 0.01]} rotation={[-0.1, 0, -0.15]}>
          <capsuleGeometry args={[0.022, 0.06, 8, 14]} />
          <meshPhysicalMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.5} roughness={0.3} />
        </mesh>

        {/* Pulmonary Trunk */}
        <mesh position={[-0.03, 0.10, 0.035]} rotation={[0.2, 0, 0.2]}>
          <capsuleGeometry args={[0.019, 0.05, 8, 12]} />
          <meshPhysicalMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.45} roughness={0.3} />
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
      position={[-0.13, 0.49, 0.03]}
      scale={0.68}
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
      position={[0.13, 0.48, 0.03]}
      scale={0.68}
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
      position={[0, 1.16, 0.02]}
      scale={0.76}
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
      position={[0.10, 0.19, 0.06]}
      rotation={[0.15, -0.18, -0.1]}
      scale={0.64}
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
      position={[-0.10, 0.06, -0.05]}
      rotation={[0, 0.2, 0.1]}
      scale={0.68}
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
      position={[0.10, 0.03, -0.05]}
      rotation={[0, -0.2, -0.1]}
      scale={0.68}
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
  mapValue = 93,
  isSelected,
  onClick,
}: {
  color: string;
  rate?: number;
  mapValue?: number;
  isSelected?: boolean;
  onClick?: () => void;
}) {
  const pulseRef = useRef<THREE.Group>(null);
  const particlesRef = useRef<THREE.Group>(null);

  const flowColor = mapValue >= 110 ? "#ef4444" : mapValue < 68 ? "#f59e0b" : "#38bdf8";

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (pulseRef.current) {
      const hz = Math.max(0.6, Math.min(2.5, rate / 60));
      const pulse = 1 + Math.sin(t * hz * Math.PI * 2) * 0.032;
      pulseRef.current.scale.set(pulse, 1, pulse);
    }
    if (particlesRef.current) {
      const flowSpeed = Math.max(0.4, Math.min(2.2, (mapValue / 90) * (rate / 72)));
      particlesRef.current.children.forEach((child, idx) => {
        const phase = ((t * flowSpeed * 0.45) + idx * 0.14) % 1;
        // Flow descending along aorta from y = +0.42 down to -0.45
        child.position.y = 0.42 - phase * 0.87;
      });
    }
  });

  return (
    <group
      position={[0, 0.34, 0.02]}
      scale={0.68}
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
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.55} transparent opacity={0.78} />
        </mesh>

        {/* Inferior Vena Cava */}
        <mesh position={[0.045, -0.02, 0]}>
          <cylinderGeometry args={[0.028, 0.025, 0.82, 12]} />
          <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.5} transparent opacity={0.75} />
        </mesh>

        {/* Aortic Arch */}
        <mesh position={[-0.04, 0.44, 0]} rotation={[0, 0, Math.PI / 4]}>
          <torusGeometry args={[0.075, 0.02, 10, 20, Math.PI]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.6} />
        </mesh>

        {/* Carotid Arteries */}
        {[-1, 1].map(side => (
          <mesh key={`carotid-${side}`} position={[side * 0.05, 0.62, 0]} rotation={[0, 0, side * 0.06]}>
            <cylinderGeometry args={[0.014, 0.016, 0.28, 8]} />
            <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.55} />
          </mesh>
        ))}

        {/* Common Iliac Bifurcation */}
        {[-1, 1].map(side => (
          <mesh key={`iliac-${side}`} position={[side * 0.11, -0.50, 0]} rotation={[0, 0, side * 0.38]}>
            <cylinderGeometry args={[0.018, 0.015, 0.34, 10]} />
            <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.55} />
          </mesh>
        ))}
      </group>

      {/* Animated Arterial Flow Particles (speed & color reflect BP / MAP) */}
      <group ref={particlesRef}>
        {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
          <mesh key={`flow-${idx}`} position={[0, 0.42 - idx * 0.12, 0.01]}>
            <sphereGeometry args={[0.018, 8, 8]} />
            <meshBasicMaterial color={flowColor} transparent opacity={0.9} />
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
  isolatedOrganKey,
  dynamicCenters,
}: {
  viewpoint: ViewpointMode;
  selectedOrganKey?: string | null;
  isolatedOrganKey?: string | null;
  dynamicCenters?: Record<string, [number, number, number]>;
}) {
  const controlsRef = useRef<any>(null);
  const { camera } = useThree();
  const desiredPos = useRef(new THREE.Vector3(0, 0.05, 5.2));
  const desiredTarget = useRef(new THREE.Vector3(0, -0.1, 0));
  const isAnimating = useRef(false);

  useEffect(() => {
    const focusKey = isolatedOrganKey || (viewpoint === "organ_focus" ? selectedOrganKey : null);
    const coords = focusKey ? (dynamicCenters?.[focusKey] || ORGAN_COORDINATES[focusKey]) : null;

    if (coords) {
      const [tx, ty, tz] = coords;
      desiredPos.current.set(tx * 0.6, ty + 0.05, tz + 1.45);
      desiredTarget.current.set(tx, ty, tz);
      isAnimating.current = true;
      return;
    }

    const targets: Record<Exclude<ViewpointMode, "organ_focus">, [number, number, number]> = {
      front: [0, 0.05, 5.2],
      side: [4.9, 0.05, 0.1],
      left: [-4.9, 0.05, 0.1],
      right: [4.9, 0.05, 0.1],
      rear: [0, 0.05, -5.2],
      angled: [3.4, 1.2, 3.6],
    };

    const key = viewpoint === "organ_focus" ? "front" : viewpoint;
    const [x, y, z] = targets[key] || targets.front;
    desiredPos.current.set(x, y, z);
    desiredTarget.current.set(0, -0.1, 0);
    isAnimating.current = true;
  }, [viewpoint, selectedOrganKey, isolatedOrganKey, dynamicCenters]);

  useFrame((_state, delta) => {
    if (!isAnimating.current || !controlsRef.current) return;
    const alpha = Math.min(1, delta * 6.5);
    camera.position.lerp(desiredPos.current, alpha);
    controlsRef.current.target.lerp(desiredTarget.current, alpha);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(desiredPos.current) < 0.02 &&
      controlsRef.current.target.distanceTo(desiredTarget.current) < 0.02
    ) {
      isAnimating.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={true}
      minDistance={0.8}
      maxDistance={8.5}
      onStart={() => {
        isAnimating.current = false;
      }}
      makeDefault
    />
  );
}

// -------------------------------------------------------------
// 8. Anatomical Stomach (J-Shaped Gastric Pouch)
// -------------------------------------------------------------
function AnatomicalStomach3D({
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
      position={[-0.09, 0.17, 0.06]}
      rotation={[0.1, 0.15, -0.45]}
      scale={0.64}
      onClick={e => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerOver={() => { document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}
    >
      {isSelected && <SelectionAura position={[0, 0, 0]} radius={0.16} />}
      <mesh position={[-0.02, 0.03, 0]} scale={[0.9, 1.35, 0.75]}>
        <sphereGeometry args={[0.075, 20, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.35} transparent opacity={0.85} />
      </mesh>
      <mesh position={[0.06, -0.06, 0.01]} rotation={[0, 0, 0.8]} scale={[0.7, 1.1, 0.65]}>
        <capsuleGeometry args={[0.04, 0.08, 8, 14]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.35} transparent opacity={0.85} />
      </mesh>
    </group>
  );
}

// -------------------------------------------------------------
// 9. Anatomical Pancreas (Endocrine Head, Body & Tail)
// -------------------------------------------------------------
function AnatomicalPancreas3D({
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
      position={[-0.01, 0.11, 0.02]}
      rotation={[0.05, 0, 0.18]}
      scale={0.65}
      onClick={e => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerOver={() => { document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}
    >
      {isSelected && <SelectionAura position={[0, 0, 0]} radius={0.16} />}
      <mesh rotation={[0, 0, Math.PI / 2]} scale={[0.7, 1.0, 0.6]}>
        <capsuleGeometry args={[0.042, 0.18, 8, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.48} roughness={0.3} transparent opacity={0.9} />
      </mesh>
    </group>
  );
}

// -------------------------------------------------------------
// 10. Anatomical Intestines (Small Bowel Coils + Colon Frame)
// -------------------------------------------------------------
function AnatomicalIntestines3D({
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
      position={[0, -0.10, 0.05]}
      scale={0.66}
      onClick={e => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerOver={() => { document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}
    >
      {isSelected && <SelectionAura position={[0, 0, 0]} radius={0.23} />}
      <mesh position={[0, 0.01, 0]} scale={[1.15, 0.95, 0.55]}>
        <torusGeometry args={[0.13, 0.036, 12, 28]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.3} roughness={0.4} transparent opacity={0.82} />
      </mesh>
      {[-0.04, 0.02].map((y, idx) => (
        <mesh key={idx} position={[0, y, 0.015]} rotation={[0.3, idx * 0.4, 0]} scale={[1.0, 0.65, 0.55]}>
          <torusGeometry args={[0.075, 0.024, 10, 22]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.3} roughness={0.4} transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  );
}

// -------------------------------------------------------------
// 11. Anatomical Trachea & Main Bronchi
// -------------------------------------------------------------
function AnatomicalTracheaBronchi3D({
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
      position={[0, 0.72, 0.03]}
      scale={0.72}
      onClick={e => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerOver={() => { document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}
    >
      {isSelected && <SelectionAura position={[0, 0, 0]} radius={0.18} />}
      {/* Trachea */}
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.022, 0.024, 0.24, 14]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.4} transparent opacity={0.88} />
      </mesh>
      {/* Left Main Bronchus */}
      <mesh position={[-0.08, -0.06, 0.02]} rotation={[0, 0, 0.85]}>
        <cylinderGeometry args={[0.015, 0.017, 0.16, 12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.4} transparent opacity={0.88} />
      </mesh>
      {/* Right Main Bronchus */}
      <mesh position={[0.08, -0.05, 0.02]} rotation={[0, 0, -0.78]}>
        <cylinderGeometry args={[0.016, 0.018, 0.15, 12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.4} transparent opacity={0.88} />
      </mesh>
    </group>
  );
}

// -------------------------------------------------------------
// 12. Anatomical Urinary Bladder
// -------------------------------------------------------------
function AnatomicalUrinaryBladder3D({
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
      position={[0, -0.26, 0.05]}
      scale={0.7}
      onClick={e => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerOver={() => { document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}
    >
      {isSelected && <SelectionAura position={[0, 0, 0]} radius={0.12} />}
      <mesh scale={[1.05, 0.88, 0.85]}>
        <sphereGeometry args={[0.055, 18, 14]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.35} transparent opacity={0.86} />
      </mesh>
    </group>
  );
}

// -------------------------------------------------------------
// 3D Anatomical Label Overlay
// -------------------------------------------------------------
function OrganLabel3D({
  position,
  label,
  valueText,
  color,
}: {
  position: [number, number, number];
  label: string;
  valueText: string;
  color: string;
}) {
  return (
    <Html position={position} center distanceFactor={5} zIndexRange={[10, 0]}>
      <div
        className="pointer-events-none whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[9px] shadow-lg backdrop-blur-sm"
        style={{
          backgroundColor: "rgba(9, 13, 22, 0.85)",
          borderColor: color,
          color: "#F1F5F9",
        }}
      >
        <span className="font-bold" style={{ color }}>{label}</span>{" "}
        <span className="text-[8px] text-slate-300">{valueText}</span>
      </div>
    </Html>
  );
}

// -------------------------------------------------------------
// Central Patient Model Group
// -------------------------------------------------------------
function PatientModelGroup({
  rotating,
  showShell,
  showMuscles,
  showSkeleton,
  showVessels,
  showNerves,
  showOrgans,
  showLabels,
  skinMode = "semi_transparent",
  skinOpacity = 0.32,
  damage,
  organIndicators,
  heatmapMode = "organ_health",
  vitals,
  averageStress,
  selectedOrganKey,
  isolatedOrganKey,
  isHypotheticalActive,
  inspect,
}: {
  rotating: boolean;
  showShell: boolean;
  showMuscles: boolean;
  showSkeleton: boolean;
  showVessels: boolean;
  showNerves: boolean;
  showOrgans: boolean;
  showLabels?: boolean;
  skinMode?: SkinMode;
  skinOpacity?: number;
  damage: OrganDamage;
  organIndicators?: Record<string, { status: string; value: number | null; unit: string }>;
  heatmapMode?: HeatmapMode;
  vitals?: LiveVitals;
  averageStress: number;
  selectedOrganKey?: string | null;
  isolatedOrganKey?: string | null;
  isHypotheticalActive?: boolean;
  inspect: (key: OrganKey, label: string, category: OrganInspection["systemCategory"]) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_state, delta) => {
    if (rotating && groupRef.current) {
      groupRef.current.rotation.y += delta * 0.14;
    }
  });

  const getOrganHeatmapColor = (dmg: number, key: OrganKey) => {
    const ind = organIndicators?.[key];
    if (ind?.status === "insufficient_data") return "#64748b"; // Data unavailable -> Slate Grey

    if (heatmapMode === "drug_impact" || heatmapMode === "baseline_vs_simulated") {
      if (isHypotheticalActive) {
        // Simulated improvement vs deterioration based on organ key
        if (key === "heart" || key === "vessels" || key === "left_kidney" || key === "right_kidney") {
          return "#38bdf8"; // Cyan = Simulated Improvement / Modulation
        }
        return "#f59e0b";
      }
    }

    if (heatmapMode === "disease_risk" || heatmapMode === "physiological_deviation") {
      if (ind?.status === "critical") return "#ef4444";
      if (ind?.status === "warning") return "#f59e0b";
      if (ind?.status === "normal") return "#10b981";
    }

    if (ind?.status === "critical") return "#ef4444";
    if (ind?.status === "warning") return "#f59e0b";
    if (ind?.status === "normal") return "#10b981";

    const info = getClinicalStatus(dmg, isHypotheticalActive, key);
    return info.hex;
  };

  const isVisible = (key: OrganKey) => !isolatedOrganKey || isolatedOrganKey === key;

  const labelValue = (key: OrganKey) => {
    const ind = organIndicators?.[key];
    if (!ind || ind.status === "insufficient_data" || ind.value == null) return "N/A";
    return `${ind.value} ${ind.unit.split(" ")[0]}`;
  };

  return (
    <group ref={groupRef} position={[0, -0.05, 0]}>
      {/* 1. Skeletal Framework Layer */}
      {showSkeleton && !isolatedOrganKey && <SkeletalAnatomy opacity={0.75} />}

      {/* 2. Muscular System Layer */}
      {showMuscles && !isolatedOrganKey && <MuscularAnatomy opacity={skinMode === "internal_anatomy" ? 0.85 : 0.45} />}

      {/* 3. Nervous System Layer */}
      {showNerves && !isolatedOrganKey && <NervousSystem3D />}

      {/* 4. Transparent Skin Outer Body Envelope */}
      {showShell && !isolatedOrganKey && (
        <HumanShell stress={averageStress} vitals={vitals} skinMode={skinMode} skinOpacity={skinOpacity} />
      )}

      {/* 3. Major Blood Vessels Layer (Interactive) */}
      {showVessels && isVisible("vessels") && (
        <InteractiveVascularNetwork3D
          color={getOrganHeatmapColor(damage.vessels, "vessels")}
          rate={vitals?.heartRate ?? 74}
          isSelected={selectedOrganKey === "vessels"}
          onClick={() => inspect("vessels", "Major Blood Vessels", "Vascular")}
        />
      )}

      {/* 4. Internal Organs Layer */}
      {showOrgans && (
        <>
          {isVisible("heart") && (
            <PulsingHeart
              color={getOrganHeatmapColor(damage.heart, "heart")}
              rate={vitals?.heartRate ?? 74}
              isSelected={selectedOrganKey === "heart"}
              onClick={() => inspect("heart", "Heart (Cardiovascular)", "Cardiovascular")}
            />
          )}

          {isVisible("left_lung") && (
            <AnatomicalLeftLung3D
              color={getOrganHeatmapColor(damage.lungs, "left_lung")}
              respRate={vitals?.respRate ?? 16}
              isSelected={selectedOrganKey === "left_lung"}
              onClick={() => inspect("left_lung", "Left Lung (Pulmonary)", "Respiratory")}
            />
          )}

          {isVisible("right_lung") && (
            <AnatomicalRightLung3D
              color={getOrganHeatmapColor(damage.lungs, "right_lung")}
              respRate={vitals?.respRate ?? 16}
              isSelected={selectedOrganKey === "right_lung"}
              onClick={() => inspect("right_lung", "Right Lung (Pulmonary)", "Respiratory")}
            />
          )}

          {isVisible("brain") && (
            <AnatomicalBrain3D
              color={getOrganHeatmapColor(damage.brain, "brain")}
              isSelected={selectedOrganKey === "brain"}
              onClick={() => inspect("brain", "Brain (Central Nervous System)", "Nervous")}
            />
          )}

          {isVisible("liver") && (
            <AnatomicalLiver3D
              color={getOrganHeatmapColor(damage.liver, "liver")}
              isSelected={selectedOrganKey === "liver"}
              onClick={() => inspect("liver", "Liver (Hepatic Clearance)", "Hepatic")}
            />
          )}

          {isVisible("left_kidney") && (
            <AnatomicalLeftKidney3D
              color={getOrganHeatmapColor(damage.kidneys, "left_kidney")}
              isSelected={selectedOrganKey === "left_kidney"}
              onClick={() => inspect("left_kidney", "Left Kidney (Renal Perfusion)", "Renal")}
            />
          )}

          {isVisible("right_kidney") && (
            <AnatomicalRightKidney3D
              color={getOrganHeatmapColor(damage.kidneys, "right_kidney")}
              isSelected={selectedOrganKey === "right_kidney"}
              onClick={() => inspect("right_kidney", "Right Kidney (Renal Perfusion)", "Renal")}
            />
          )}

          {isVisible("stomach") && (
            <AnatomicalStomach3D
              color={getOrganHeatmapColor(0, "stomach")}
              isSelected={selectedOrganKey === "stomach"}
              onClick={() => inspect("stomach", "Stomach (Gastric)", "Gastrointestinal")}
            />
          )}

          {isVisible("pancreas") && (
            <AnatomicalPancreas3D
              color={getOrganHeatmapColor(0, "pancreas")}
              isSelected={selectedOrganKey === "pancreas"}
              onClick={() => inspect("pancreas", "Pancreas (Endocrine Glycemic)", "Endocrine")}
            />
          )}

          {isVisible("intestines") && (
            <AnatomicalIntestines3D
              color={getOrganHeatmapColor(0, "intestines")}
              isSelected={selectedOrganKey === "intestines" || selectedOrganKey === "small_intestine" || selectedOrganKey === "large_intestine"}
              onClick={() => inspect("intestines", "Intestines (Small & Large Bowel)", "Gastrointestinal")}
            />
          )}

          {isVisible("trachea_bronchi") && (
            <AnatomicalTracheaBronchi3D
              color={getOrganHeatmapColor(damage.lungs, "left_lung")}
              isSelected={selectedOrganKey === "trachea_bronchi"}
              onClick={() => inspect("trachea_bronchi", "Trachea & Bronchi (Airway)", "Respiratory")}
            />
          )}

          {isVisible("urinary_bladder") && (
            <AnatomicalUrinaryBladder3D
              color={getOrganHeatmapColor(0, "urinary_bladder")}
              isSelected={selectedOrganKey === "urinary_bladder"}
              onClick={() => inspect("urinary_bladder", "Urinary Bladder (Renal/Urinary)", "Renal")}
            />
          )}

          {showLabels && (
            <>
              {isVisible("brain") && <OrganLabel3D position={[0, 1.33, 0.04]} label="Brain" valueText={labelValue("brain")} color={getOrganHeatmapColor(damage.brain, "brain")} />}
              {isVisible("heart") && <OrganLabel3D position={[-0.22, 0.46, 0.14]} label="Heart" valueText={labelValue("heart")} color={getOrganHeatmapColor(damage.heart, "heart")} />}
              {isVisible("right_lung") && <OrganLabel3D position={[0.28, 0.54, 0.08]} label="R. Lung" valueText={labelValue("right_lung")} color={getOrganHeatmapColor(damage.lungs, "right_lung")} />}
              {isVisible("liver") && <OrganLabel3D position={[0.26, 0.21, 0.10]} label="Liver" valueText={labelValue("liver")} color={getOrganHeatmapColor(damage.liver, "liver")} />}
              {isVisible("stomach") && <OrganLabel3D position={[-0.24, 0.18, 0.10]} label="Stomach" valueText={labelValue("stomach")} color={getOrganHeatmapColor(0, "stomach")} />}
              {isVisible("pancreas") && <OrganLabel3D position={[-0.20, 0.09, 0.06]} label="Pancreas" valueText={labelValue("pancreas")} color={getOrganHeatmapColor(0, "pancreas")} />}
              {isVisible("intestines") && <OrganLabel3D position={[0.24, -0.10, 0.10]} label="Intestines" valueText={labelValue("intestines")} color={getOrganHeatmapColor(0, "intestines")} />}
            </>
          )}
        </>
      )}
    </group>
  );
}

// -------------------------------------------------------------
// Animated 3D Curved Cascade Pathways + Floating Organ HUD Card
// -------------------------------------------------------------
function CascadePathways3D({
  sourceKey,
  targetKeys,
  centers,
  color,
}: {
  sourceKey: string;
  targetKeys: string[];
  centers: Record<string, [number, number, number]>;
  color: string;
}) {
  const pulseRefs = useRef<(THREE.Mesh | null)[]>([]);
  const curves = useMemo(() => {
    const startArr = centers[sourceKey] || ORGAN_COORDINATES[sourceKey] || [0, 0.4, 0];
    const start = new THREE.Vector3(...startArr);
    return targetKeys.map((tk) => {
      const endArr = centers[tk] || ORGAN_COORDINATES[tk] || [0, 0.2, 0];
      const end = new THREE.Vector3(...endArr);
      const mid = start.clone().add(end).multiplyScalar(0.5);
      mid.z += 0.16;
      return new THREE.QuadraticBezierCurve3(start, mid, end);
    });
  }, [sourceKey, targetKeys, centers]);

  const tubeGeometries = useMemo(
    () => curves.map((c) => new THREE.TubeGeometry(c, 20, 0.0055, 6, false)),
    [curves]
  );

  useEffect(() => {
    return () => {
      tubeGeometries.forEach((g) => g.dispose());
    };
  }, [tubeGeometries]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    curves.forEach((curve, idx) => {
      const mesh = pulseRefs.current[idx];
      if (!mesh) return;
      const pt = curve.getPoint((t * 0.55 + idx * 0.2) % 1);
      mesh.position.copy(pt);
    });
  });

  return (
    <group renderOrder={6}>
      {tubeGeometries.map((geo, idx) => (
        <group key={`cascade-${idx}`}>
          <mesh geometry={geo}>
            <meshBasicMaterial color={color} transparent opacity={0.65} />
          </mesh>
          <mesh ref={(el) => { pulseRefs.current[idx] = el; }}>
            <sphereGeometry args={[0.014, 10, 10]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function FloatingOrganHud3D({
  diag,
  baselineDiag,
  position,
  isHypotheticalActive,
  activeDrugName,
}: {
  diag: OrganDiagnosticResult;
  baselineDiag?: OrganDiagnosticResult;
  position: [number, number, number];
  isHypotheticalActive?: boolean;
  activeDrugName?: string | null;
}) {
  const color = getSeverityColor(diag.affectedPercent, diag.provenance);
  const delta = baselineDiag ? diag.affectedPercent - baselineDiag.affectedPercent : 0;

  return (
    <Html position={[position[0] + 0.18, position[1] + 0.1, position[2] + 0.12]} distanceFactor={4.2} zIndexRange={[30, 0]}>
      <div className="pointer-events-none w-52 rounded-lg border border-cyan-500/40 bg-[#090D16]/92 p-2.5 text-[10px] text-slate-100 shadow-2xl backdrop-blur-md">
        <div className="flex items-center justify-between border-b border-slate-800 pb-1">
          <span className="font-bold text-cyan-300">{diag.organName}</span>
          <span
            className="rounded px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase"
            style={{ backgroundColor: `${color}22`, color, border: `1px solid ${color}55` }}
          >
            {diag.provenance === "Unobserved" ? "Unobserved" : diag.severityTier}
          </span>
        </div>

        <div className="mt-1.5 flex items-center justify-between font-mono text-[9px]">
          <span className="text-slate-400">{diag.primaryVitalLabel}:</span>
          <span className="font-bold text-slate-100">{diag.primaryVitalValue}</span>
        </div>

        <div className="mt-1.5">
          <div className="flex items-center justify-between font-mono text-[9px]">
            <span className="text-slate-400">Affected:</span>
            <span className="font-bold" style={{ color }}>
              {diag.provenance === "Unobserved" ? "No Data" : `${diag.affectedPercent}%`}
            </span>
          </div>
          <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full transition-all duration-500"
              style={{ width: `${diag.provenance === "Unobserved" ? 0 : Math.max(4, diag.affectedPercent)}%`, backgroundColor: color }}
            />
          </div>
        </div>

        {isHypotheticalActive && activeDrugName && baselineDiag && diag.provenance !== "Unobserved" && (
          <div className="mt-1.5 rounded bg-slate-900/90 px-1.5 py-1 font-mono text-[8px] text-cyan-300">
            {activeDrugName}: {baselineDiag.affectedPercent}% → {diag.affectedPercent}% ({delta > 0 ? `+${delta}%` : `${delta}%`})
          </div>
        )}
      </div>
    </Html>
  );
}

// -------------------------------------------------------------
// Main Exported VirtualPatient3D Component
// -------------------------------------------------------------
export function VirtualPatient3D({
  damage,
  organIndicators,
  baselineVitals,
  activeDrugName,
  heatmapMode = "organ_health",
  skinMode = "semi_transparent",
  skinOpacity = 0.32,
  vitals,
  selectedOrganKey,
  isolatedOrganKey,
  viewpoint = "front",
  rotating = false,
  showShell = true,
  showMuscles = false,
  showSkeleton = true,
  showVessels = true,
  showNerves = false,
  showOrgans = true,
  showLabels = false,
  isHypotheticalActive = false,
  onOrganSelect,
}: {
  damage: OrganDamage;
  organIndicators?: Record<string, { status: string; value: number | null; unit: string }>;
  baselineVitals?: LiveVitals;
  activeDrugName?: string | null;
  heatmapMode?: HeatmapMode;
  skinMode?: SkinMode;
  skinOpacity?: number;
  vitals?: LiveVitals;
  selectedOrganKey?: string | null;
  isolatedOrganKey?: string | null;
  viewpoint?: ViewpointMode;
  rotating?: boolean;
  showShell?: boolean;
  showMuscles?: boolean;
  showSkeleton?: boolean;
  showVessels?: boolean;
  showNerves?: boolean;
  showOrgans?: boolean;
  showLabels?: boolean;
  isHypotheticalActive?: boolean;
  onOrganSelect?: (organ: OrganInspection) => void;
}) {
  const organsGlbStatus = useGlbAvailability("/models/united-organs.glb");
  const skeletonGlbStatus = useGlbAvailability("/models/skeleton.glb");
  const musclesGlbStatus = useGlbAvailability("/models/muscles.glb");
  const [dynamicCenters, setDynamicCenters] = useState<Record<string, [number, number, number]>>({});

  const liveVitals: LiveVitals = vitals ?? {
    heartRate: 74,
    systolic: 122,
    diastolic: 78,
    spo2: 98.4,
    temperature: 36.8,
    respRate: 16,
    glucose: 118,
  };

  const diagnostics = useMemo(
    () => computeAllOrganDiagnostics(liveVitals, organIndicators, activeDrugName),
    [liveVitals, organIndicators, activeDrugName]
  );

  const baselineDiagnostics = useMemo(
    () =>
      baselineVitals
        ? computeAllOrganDiagnostics(baselineVitals, organIndicators, null)
        : undefined,
    [baselineVitals, organIndicators]
  );

  const averageStress = useMemo(
    () => (damage.brain + damage.heart + damage.lungs + damage.liver + damage.kidneys + damage.vessels) / 6,
    [damage]
  );

  const isOrganUnobserved = useCallback(
    (key: OrganKey) => diagnostics[key]?.provenance === "Unobserved",
    [diagnostics]
  );

  const getOrganColor = useCallback(
    (key: OrganKey) => {
      const diag = diagnostics[key];
      if (diag?.provenance === "Unobserved") return "#475569";
      if ((heatmapMode === "drug_impact" || heatmapMode === "baseline_vs_simulated") && isHypotheticalActive && baselineDiagnostics?.[key]) {
        const delta = (diag?.affectedPercent ?? 0) - baselineDiagnostics[key].affectedPercent;
        if (delta < 0) return "#38bdf8"; // Simulated improvement
        if (delta > 0) return "#f97316"; // Simulated deterioration
      }
      if (diag) return getSeverityColor(diag.affectedPercent, diag.provenance);
      return getClinicalStatus(0, isHypotheticalActive, key).hex;
    },
    [diagnostics, baselineDiagnostics, heatmapMode, isHypotheticalActive]
  );

  const inspect = (key: OrganKey, label: string, systemCategory: OrganInspection["systemCategory"], customCenter?: [number, number, number]) => {
    let dmg = 0;
    if (key === "heart") dmg = damage.heart;
    else if (key === "left_lung" || key === "right_lung" || key === "lungs") dmg = damage.lungs;
    else if (key === "brain") dmg = damage.brain;
    else if (key === "liver") dmg = damage.liver;
    else if (key === "left_kidney" || key === "right_kidney" || key === "kidneys") dmg = damage.kidneys;
    else if (key === "vessels") dmg = damage.vessels;

    const info = getClinicalStatus(dmg, isHypotheticalActive, key);

    onOrganSelect?.({
      key,
      label,
      damage: dmg,
      colorKey: info.colorKey,
      systemCategory,
      status: info.status,
      position: customCenter || dynamicCenters[key] || ORGAN_COORDINATES[key] || [0, 0, 0],
    });
  };

  const hasGlbOrgans = organsGlbStatus === "available";
  const hasGlbSkeleton = skeletonGlbStatus === "available";
  const hasGlbMuscles = musclesGlbStatus === "available";
  const hasAnyGlbBody = hasGlbMuscles || hasGlbSkeleton;

  return (
    <div className="aegis-3d-stage relative h-full w-full select-none overflow-hidden bg-[#090B0D]">
      {/* Background Subtle Tech Radial Glow */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.06)_0%,rgba(9,11,13,0.96)_75%)]" />

      <Canvas
        camera={{ position: [0, 0.05, 5.2], fov: 36 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true }}
      >
        {/* Precision Medical Lighting */}
        <ambientLight intensity={0.6} color="#cffafe" />
        <directionalLight position={[0, 4, 3]} intensity={1.1} color="#e2e8f0" />
        <pointLight position={[3, 2, 2]} intensity={0.9} color="#00f0ff" />
        <pointLight position={[-3, -1, -2]} intensity={0.6} color="#0284c7" />

        <CameraRig
          viewpoint={viewpoint}
          selectedOrganKey={selectedOrganKey}
          isolatedOrganKey={isolatedOrganKey}
          dynamicCenters={dynamicCenters}
        />

        {/* Procedural Luminous Platform Under Feet */}
        <ProceduralHoloPlatform yPosition={-2.05} />

        {/* Real GLB Anatomical Models (normalized to identical 3.4m Box3 height & centered on platform) */}
        <Suspense fallback={null}>
          {hasGlbOrgans && showOrgans && (
            <GltfOrgansLayer
              url="/models/united-organs.glb"
              selectedOrganKey={selectedOrganKey}
              isolatedOrganKey={isolatedOrganKey}
              showVessels={showVessels}
              showMuscles={showMuscles}
              showNerves={showNerves}
              vitals={vitals}
              getOrganColor={getOrganColor}
              isOrganUnobserved={isOrganUnobserved}
              onOrganSelect={(k, l, c, center) => inspect(k, l, c, center)}
              onCentersComputed={setDynamicCenters}
            />
          )}
          {hasGlbSkeleton && (
            <GltfSkeletonLayer
              url="/models/skeleton.glb"
              visible={showSkeleton && !isolatedOrganKey && skinMode !== "normal_skin"}
            />
          )}
          {hasGlbMuscles && showShell && !isolatedOrganKey && (
            <GltfMusclesBodyLayer
              url="/models/muscles.glb"
              skinMode={skinMode}
              skinOpacity={skinOpacity}
              visible={showMuscles}
            />
          )}
        </Suspense>

        {/* Procedural Fallback (limbs/shell/skeleton/muscles/nerves disabled whenever .glb body models are loaded) */}
        <PatientModelGroup
          rotating={rotating}
          showShell={showShell && !hasAnyGlbBody}
          showMuscles={showMuscles && !hasAnyGlbBody && !hasGlbOrgans}
          showSkeleton={showSkeleton && !hasGlbSkeleton}
          showVessels={showVessels && !hasGlbOrgans}
          showNerves={showNerves && !hasAnyGlbBody && !hasGlbOrgans}
          showOrgans={showOrgans && !hasGlbOrgans}
          showLabels={showLabels}
          skinMode={skinMode}
          skinOpacity={skinOpacity}
          damage={damage}
          organIndicators={organIndicators}
          heatmapMode={heatmapMode}
          vitals={vitals}
          averageStress={averageStress}
          selectedOrganKey={selectedOrganKey}
          isolatedOrganKey={isolatedOrganKey}
          isHypotheticalActive={isHypotheticalActive}
          inspect={inspect}
        />

        {/* Animated 3D Curved Cascade Pathways & Floating Diagnostic HUD Card */}
        {selectedOrganKey && diagnostics[selectedOrganKey] && (
          <>
            <CascadePathways3D
              sourceKey={selectedOrganKey}
              targetKeys={diagnostics[selectedOrganKey].cascadeTargets}
              centers={dynamicCenters}
              color={getOrganColor(selectedOrganKey as OrganKey)}
            />
            <FloatingOrganHud3D
              diag={diagnostics[selectedOrganKey]}
              baselineDiag={baselineDiagnostics?.[selectedOrganKey]}
              position={dynamicCenters[selectedOrganKey] || ORGAN_COORDINATES[selectedOrganKey] || [0, 0.4, 0]}
              isHypotheticalActive={isHypotheticalActive}
              activeDrugName={activeDrugName}
            />
          </>
        )}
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
    { key: "stomach", label: "Stomach (Gastric)", dmg: 0 },
    { key: "pancreas", label: "Pancreas (Endocrine)", dmg: 0 },
    { key: "intestines", label: "Intestines (GI Tract)", dmg: 0 },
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
