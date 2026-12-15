# AEGIS Anatomical Asset Audit & Replacement Strategy

**Repository:** `https://github.com/asaithambi154502/aegis-Twin`  
**Audit Date:** 2026-11-25  

---

## 1. Current Human Model Implementation (`VirtualPatient3D.tsx`)
- **Rendering Engine:** Three.js (`0.185.1`) via `@react-three/fiber` (`9.7.0`) and `@react-three/drei` (`10.7.8`).
- **Outer Body (`HumanShell`):** `LatheGeometry` contoured torso, sphere/cylinder head & neck, capsule arms and legs in relaxed A-pose using cyan holographic `meshPhysicalMaterial` (`opacity: 0.13`) + subtle wireframe.
- **Skeletal System (`SkeletalAnatomy`):** Procedural cranium, cervical/thoracic/lumbar spine, 10 rib pairs, sternum, clavicles, scapulae, pelvic girdle, humeri, radii/ulnae, femora, tibiae/fibulae.
- **Existing Organ IDs (`11`):** `heart`, `left_lung`, `right_lung`, `brain`, `liver`, `left_kidney`, `right_kidney`, `stomach`, `pancreas`, `intestines`, `vessels`.
- **Patient Data Connections:** Connected to `UnifiedDigitalTwin` (`observed`, `estimated`, `predicted`, `simulated`) via `TwinPage.tsx` and `/api/patients/:id/digital-twin`.

---

## 2. Missing Anatomical Systems & Structures
1. **3-Mode Transparent Skin System:** No Normal Skin (`opacity: 1.0`), Semi-Transparent Skin (slider), or Internal Anatomy mode exists yet.
2. **Muscular System Layer:** Missing anatomical muscle groups (pectoralis, deltoids, rectus abdominis, biceps, quadriceps).
3. **Nervous System Layer:** Missing spinal cord and peripheral nerve trunks.
4. **Respiratory Airway:** Missing **Trachea & Bronchi** connecting larynx to left/right lungs.
5. **Separated Intestines & Urinary Bladder:** `intestines` is currently a single combined mesh; needs separate `small_intestine`, `large_intestine`, and `urinary_bladder` selectable structures.
6. **Left / Right Camera Presets:** Currently has `front`, `side`, `rear`, `angled`, `organ_focus`; needs explicit `left` and `right` anatomical views.

---

## 3. Unity 6 & Unreal Engine 5 Integration Requirements
- **Shared Manifest (`shared/anatomyManifest.json`):** Maps each `organId` to `.glb` (Web), `.fbx` (Unity Y-up meters), and `.fbx` (UE5 Z-up cm).
- **Unity 6 (`AEGIS-Unity/`):** Requires `HumanAnatomyManager.cs`, `TransparentSkinController.cs`, `AnatomyLayerController.cs`, `OrganSelectionManager.cs`, `OrganHighlightController.cs`.
- **Unreal Engine 5 (`AEGIS-Unreal/`):** Requires `AegisAnatomyManager` (`BP_HumanAnatomyManager` base) and `AegisTransparentSkinComponent` (`BP_TransparentSkinController` base) driving Material Instance parameters (`SkinOpacity`, `SkinMode`).

---

## 4. Performance & Transparency Risks
- **Alpha Sorting / Flickering:** Rendering multiple nested transparent meshes (Skin -> Muscle -> Organs) with `depthWrite: true` causes z-fighting and sorting pops. Mitigation: set `depthWrite: false` and `renderOrder` layering (`organs: 1`, `vessels/nerves: 2`, `skeleton: 3`, `muscle: 4`, `skin: 5`) with `FrontSide` culling.
- **External GLB Assets:** Currently no third-party `.glb`/`.fbx` meshes are bundled in `frontend/public/models/` to avoid unlicensed assets. The procedural multi-part anatomical meshes remain the active WebGL implementation, ready to be swapped per-organ when licensed 3D Slicer / BodyParts3D `.glb` files are placed at the manifest paths.
