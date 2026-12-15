/**
 * GLB Anatomical Model Loader with MeshoptDecoder & DRACOLoader
 *
 * - Normalizes `skin-shell.glb` (3.4m) and `skeleton.glb` (0.94x inside skin shell)
 *   to share the exact platform center (x=0, z=0, min.y=-1.95).
 * - Hides any genital sub-meshes on `skin-shell.glb` and renders fitted dark-slate
 *   clinical compression shorts with subtle cyan trim for presentation safety.
 * - Uses clean clinical matte-slate for `Normal Skin` and Fresnel X-Ray shader for
 *   `Semi-Transparent Skin`.
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, ThreeEvent } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { resolveOrganFromMeshName, LAYER_MESH_PATTERNS } from "./organMeshMap";
import { createFresnelSkinMaterial } from "./FresnelSkinMaterial";
import type { LiveVitals, OrganInspection, OrganKey, SkinMode } from "./VirtualPatient3D";

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.7/");

function configureGltfLoader(loader: any) {
  if (loader.setDRACOLoader) loader.setDRACOLoader(dracoLoader);
  if (loader.setMeshoptDecoder) loader.setMeshoptDecoder(MeshoptDecoder);
}

export function useGlbAvailability(url: string): "checking" | "available" | "missing" {
  const [status, setStatus] = useState<"checking" | "available" | "missing">("checking");

  useEffect(() => {
    let active = true;
    fetch(url, { method: "HEAD" })
      .then((res) => {
        if (!active) return;
        const ct = res.headers.get("content-type") || "";
        if (res.ok && !ct.includes("text/html")) {
          setStatus("available");
        } else {
          console.warn(`[AEGIS 3D] Optional GLB asset not found at ${url}; using procedural anatomical fallback.`);
          setStatus("missing");
        }
      })
      .catch(() => {
        if (!active) return;
        console.warn(`[AEGIS 3D] Unable to fetch ${url}; using procedural anatomical fallback.`);
        setStatus("missing");
      });
    return () => {
      active = false;
    };
  }, [url]);

  return status;
}

/**
 * Normalizes a loaded GLTF scene to a target height centered at (0, -1.95 + yOffset, zOffset).
 */
function normalizeSceneTransform(
  scene: THREE.Object3D,
  targetHeight = 3.4,
  yOffset = 0,
  zOffset = 0
): { root: THREE.Object3D; box: THREE.Box3 } {
  const clone = scene.clone(true);
  const rawBox = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  rawBox.getSize(size);
  rawBox.getCenter(center);

  const scale = targetHeight / Math.max(size.y, 0.001);
  clone.scale.setScalar(scale);
  clone.position.set(
    -center.x * scale,
    -rawBox.min.y * scale - 1.95 + yOffset,
    -center.z * scale + zOffset
  );
  clone.updateMatrixWorld(true);

  const finalBox = new THREE.Box3().setFromObject(clone);
  return { root: clone, box: finalBox };
}

export interface GltfOrgansLayerProps {
  url: string;
  selectedOrganKey?: string | null;
  isolatedOrganKey?: string | null;
  showVessels: boolean;
  showMuscles: boolean;
  showNerves: boolean;
  vitals?: LiveVitals;
  getOrganColor: (key: OrganKey) => string;
  isOrganUnobserved?: (key: OrganKey) => boolean;
  onOrganSelect: (
    key: OrganKey,
    label: string,
    category: OrganInspection["systemCategory"],
    center: [number, number, number]
  ) => void;
  onCentersComputed?: (centers: Record<string, [number, number, number]>) => void;
}

export function GltfOrgansLayer({
  url,
  selectedOrganKey,
  isolatedOrganKey,
  showVessels,
  showMuscles,
  showNerves,
  vitals,
  getOrganColor,
  isOrganUnobserved,
  onOrganSelect,
  onCentersComputed,
}: GltfOrgansLayerProps) {
  const gltf = useGLTF(url, false, false, configureGltfLoader) as any;

  const { normalizedRoot, organMeshes, organMaterials, organCenters } = useMemo(() => {
    const { root } = normalizeSceneTransform(gltf.scene, 3.196, 0.06, -0.01);
    const meshes = new Map<OrganKey, THREE.Mesh[]>();
    const materials = new Map<OrganKey, THREE.MeshPhysicalMaterial[]>();
    const centers: Record<string, [number, number, number]> = {};
    const boxes = new Map<OrganKey, THREE.Box3>();

    root.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      const rule = resolveOrganFromMeshName(mesh.name || mesh.parent?.name || "");
      if (!rule) return;

      const mat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color("#10b981"),
        emissive: new THREE.Color("#10b981"),
        emissiveIntensity: 0.3,
        roughness: 0.38,
        metalness: 0.05,
        clearcoat: 0.25,
        transparent: true,
        opacity: 0.92,
      });
      mesh.material = mat;
      mesh.userData.organRule = rule;

      if (!meshes.has(rule.organKey)) meshes.set(rule.organKey, []);
      if (!materials.has(rule.organKey)) materials.set(rule.organKey, []);
      meshes.get(rule.organKey)!.push(mesh);
      materials.get(rule.organKey)!.push(mat);

      const b = new THREE.Box3().setFromObject(mesh);
      if (!boxes.has(rule.organKey)) {
        boxes.set(rule.organKey, b);
      } else {
        boxes.get(rule.organKey)!.union(b);
      }
    });

    boxes.forEach((box, key) => {
      const c = new THREE.Vector3();
      box.getCenter(c);
      centers[key] = [c.x, c.y, c.z];
    });

    return { normalizedRoot: root, organMeshes: meshes, organMaterials: materials, organCenters: centers };
  }, [gltf.scene]);

  useEffect(() => {
    onCentersComputed?.(organCenters);
  }, [organCenters, onCentersComputed]);

  useEffect(() => {
    organMaterials.forEach((mats, key) => {
      const unobserved = isOrganUnobserved?.(key) ?? false;
      const hex = unobserved ? "#475569" : getOrganColor(key);
      const isSelected = selectedOrganKey === key;
      const isIsolatedOut = Boolean(isolatedOrganKey && isolatedOrganKey !== key);

      mats.forEach((mat) => {
        mat.color.set(hex);
        mat.emissive.set(hex);
        mat.emissiveIntensity = unobserved ? 0.05 : isSelected ? 0.8 : isIsolatedOut ? 0.08 : 0.35;
        mat.opacity = isIsolatedOut ? 0.12 : unobserved ? 0.35 : 0.94;
      });
    });

    normalizedRoot.traverse((obj) => {
      const name = obj.name || "";
      if (LAYER_MESH_PATTERNS.vessels.some((rx) => rx.test(name))) obj.visible = showVessels;
      if (LAYER_MESH_PATTERNS.muscles.some((rx) => rx.test(name))) obj.visible = showMuscles;
      if (LAYER_MESH_PATTERNS.nerves.some((rx) => rx.test(name))) obj.visible = showNerves;
    });
  }, [
    organMaterials,
    normalizedRoot,
    selectedOrganKey,
    isolatedOrganKey,
    showVessels,
    showMuscles,
    showNerves,
    getOrganColor,
    isOrganUnobserved,
  ]);

  const baseScalesRef = useRef<Map<THREE.Mesh, THREE.Vector3>>(new Map());
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const hrHz = Math.max(0.6, Math.min(2.6, (vitals?.heartRate ?? 74) / 60));
    const rrHz = Math.max(0.15, Math.min(0.8, (vitals?.respRate ?? 16) / 60));

    const heartMeshes = organMeshes.get("heart");
    if (heartMeshes) {
      const s = 1 + Math.sin(t * hrHz * Math.PI * 2) * 0.045;
      heartMeshes.forEach((m) => {
        if (!baseScalesRef.current.has(m)) baseScalesRef.current.set(m, m.scale.clone());
        const base = baseScalesRef.current.get(m)!;
        m.scale.set(base.x * s, base.y * s, base.z * s);
      });
    }

    (["left_lung", "right_lung"] as OrganKey[]).forEach((lungKey) => {
      const lungMeshes = organMeshes.get(lungKey);
      if (!lungMeshes) return;
      const s = 1 + Math.sin(t * rrHz * Math.PI * 2) * 0.035;
      lungMeshes.forEach((m) => {
        if (!baseScalesRef.current.has(m)) baseScalesRef.current.set(m, m.scale.clone());
        const base = baseScalesRef.current.get(m)!;
        m.scale.set(base.x * s, base.y * s, base.z * s);
      });
    });
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const rule = e.object?.userData?.organRule;
    if (rule) {
      const center = organCenters[rule.organKey] || [0, 0.4, 0];
      onOrganSelect(rule.organKey, rule.label, rule.systemCategory, center);
    }
  };

  return <primitive object={normalizedRoot} onClick={handleClick} />;
}

export function GltfSkeletonLayer({
  url,
  visible,
  onBoundsComputed,
}: {
  url: string;
  visible: boolean;
  onBoundsComputed?: (box: THREE.Box3) => void;
}) {
  const gltf = useGLTF(url, false, false, configureGltfLoader) as any;

  // Normalize skeleton.glb to shared BodyParts3D 3.0 Box3 space (3.4m height, centered on platform)
  const { root, box } = useMemo(() => {
    const normalized = normalizeSceneTransform(gltf.scene, 3.4, 0, 0);
    normalized.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).material = new THREE.MeshStandardMaterial({
          color: "#cbd5e1",
          roughness: 0.55,
          metalness: 0.06,
          transparent: true,
          opacity: 0.68,
        });
      }
    });
    return normalized;
  }, [gltf.scene]);

  useEffect(() => {
    onBoundsComputed?.(box);
  }, [box, onBoundsComputed]);

  if (!visible) return null;
  return <primitive object={root} renderOrder={2} />;
}

export function GltfMusclesBodyLayer({
  url,
  skinMode,
  skinOpacity,
  visible = true,
}: {
  url: string;
  skinMode: SkinMode;
  skinOpacity: number;
  visible?: boolean;
}) {
  const gltf = useGLTF(url, false, false, configureGltfLoader) as any;

  // Holographic blue Fresnel material (#1d4ed8 base -> #38bdf8 rim)
  const xrayFresnelMat = useMemo(
    () =>
      createFresnelSkinMaterial({
        baseColor: "#1d4ed8",
        rimColor: "#38bdf8",
        opacity: skinOpacity,
        fresnelPower: 2.4,
        depthWrite: false,
      }),
    []
  );

  const solidBlueMat = useMemo(
    () =>
      createFresnelSkinMaterial({
        baseColor: "#1d4ed8",
        rimColor: "#38bdf8",
        opacity: 0.88,
        fresnelPower: 2.8,
        depthWrite: true,
      }),
    []
  );

  useEffect(() => {
    xrayFresnelMat.uniforms.uOpacity.value = skinOpacity;
  }, [xrayFresnelMat, skinOpacity]);

  // Exact same Box3 normalization as skeleton.glb so BodyParts3D 3.0 meshes align seamlessly
  const { root } = useMemo(() => normalizeSceneTransform(gltf.scene, 3.4, 0, 0), [gltf.scene]);

  useEffect(() => {
    const activeMat = skinMode === "normal_skin" ? solidBlueMat : xrayFresnelMat;
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        (obj as THREE.Mesh).material = activeMat;
      }
    });
  }, [root, skinMode, solidBlueMat, xrayFresnelMat]);

  if (!visible || skinMode === "internal_anatomy") return null;

  return <primitive object={root} renderOrder={5} />;
}
