# AEGIS Anatomical Asset Pipeline & Cross-Engine Standards

## 1. Segmentation & Mesh Preparation (3D Slicer -> Blender -> Unity / UE5)
1. **Medical Imaging Source:** Anonymized CT/MRI DICOM volumes segmented in **3D Slicer** (Segment Editor) into 8 isolated anatomical structures:
   - `heart`, `left_lung`, `right_lung`, `brain`, `liver`, `left_kidney`, `right_kidney`, `vessels`
2. **Export Format:**
   - **Unity 6 (`AEGIS-Unity/Assets/Models/Organs/`):** `.glb` / `.fbx` (1 unit = 1 meter, Y-up, forward -Z).
   - **Unreal Engine 5 (`AEGIS-Unreal/Content/Organs/`):** `.fbx` (1 unit = 1 cm, Z-up, forward +X; convert scale x100 on import).
3. **Canonical Mesh Naming:** Every organ mesh root node must match its `organId` in `shared/digitalTwinContract.ts`.
4. **Licensing & Provenance:** Do not bundle unlicensed third-party meshes. Only use open-license anatomical datasets (e.g., BodyParts3D CC-BY-SA, NIH 3D Print Exchange public domain) or verified institutional CT segmentations.

## 2. Browser Deployment vs. Desktop Engines
- **WebGL Fallback (Active in Browser):** `frontend/src/components/aegis/VirtualPatient3D.tsx` (Three.js + React Three Fiber) runs natively in any browser with zero external runtime.
- **Unity 6 Desktop / WebGL:** Desktop builds connect directly to `http://localhost:3000/api/patients/:id/digital-twin`. WebGL builds require CORS headers and cannot exceed browser memory limits.
- **Unreal Engine 5 Desktop / Pixel Streaming:** Desktop builds connect via `UAegisRestClient`. Browser viewing requires an **Unreal Pixel Streaming** signaling server + GPU instance (cannot run natively inside standard HTML5 `<canvas>`).
