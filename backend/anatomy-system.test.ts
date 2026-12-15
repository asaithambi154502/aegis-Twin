import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

describe("AEGIS Realistic Anatomy & Transparent Skin System Verification", () => {
  const root = process.cwd();

  it("validates shared/anatomyManifest.json contains all 6 systems and required organs", () => {
    const manifest = JSON.parse(
      fs.readFileSync(path.join(root, "shared", "anatomyManifest.json"), "utf8")
    );
    expect(manifest.systems).toEqual([
      "outer_skin",
      "muscular_system",
      "skeletal_system",
      "internal_organs",
      "circulatory_system",
      "nervous_system",
    ]);

    const ids = manifest.structures.map((s: any) => s.organId);
    for (const req of [
      "brain",
      "heart",
      "left_lung",
      "right_lung",
      "trachea_bronchi",
      "liver",
      "left_kidney",
      "right_kidney",
      "stomach",
      "pancreas",
      "small_intestine",
      "large_intestine",
      "urinary_bladder",
      "vessels",
    ]) {
      expect(ids).toContain(req);
    }
  });

  it("verifies VirtualPatient3D and TwinPage implement 3 skin modes, opacity slider, muscles, nerves, and L/R views", () => {
    const vp3d = fs.readFileSync(
      path.join(root, "frontend", "src", "components", "aegis", "VirtualPatient3D.tsx"),
      "utf8"
    );
    const twinPage = fs.readFileSync(
      path.join(root, "frontend", "src", "pages", "TwinPage.tsx"),
      "utf8"
    );

    expect(vp3d).toContain("normal_skin");
    expect(vp3d).toContain("semi_transparent");
    expect(vp3d).toContain("internal_anatomy");
    expect(vp3d).toContain("MuscularAnatomy");
    expect(vp3d).toContain("NervousSystem3D");
    expect(vp3d).toContain("AnatomicalTracheaBronchi3D");
    expect(vp3d).toContain("AnatomicalUrinaryBladder3D");

    expect(twinPage).toContain("Skin Opacity:");
    expect(twinPage).toContain("Normal Skin");
    expect(twinPage).toContain("Semi-Transparent Skin");
    expect(twinPage).toContain("Internal Anatomy");
  });

  it("verifies Unity 6 and Unreal Engine 5 implement TransparentSkin controllers", () => {
    const unitySkin = fs.readFileSync(
      path.join(root, "AEGIS-Unity", "Assets", "Scripts", "Anatomy", "TransparentSkinController.cs"),
      "utf8"
    );
    const ueSkin = fs.readFileSync(
      path.join(root, "AEGIS-Unreal", "Source", "AEGIS", "Anatomy", "AegisTransparentSkinComponent.cpp"),
      "utf8"
    );

    expect(unitySkin).toContain("SemiTransparentSkin");
    expect(unitySkin).toContain("SetSkinOpacity");
    expect(ueSkin).toContain("SkinOpacity");
    expect(ueSkin).toContain("InternalAnatomy");
  });

  it("verifies GLB loader, Meshopt/Draco decoders, ORGAN_MESH_MAP (11 organs), and Fresnel X-ray shader", () => {
    const meshMap = fs.readFileSync(
      path.join(root, "frontend", "src", "components", "aegis", "organMeshMap.ts"),
      "utf8"
    );
    const fresnel = fs.readFileSync(
      path.join(root, "frontend", "src", "components", "aegis", "FresnelSkinMaterial.ts"),
      "utf8"
    );
    const glbLoader = fs.readFileSync(
      path.join(root, "frontend", "src", "components", "aegis", "AnatomicalGltfLoader.tsx"),
      "utf8"
    );

    for (const organ of [
      "heart",
      "left_lung",
      "right_lung",
      "brain",
      "liver",
      "left_kidney",
      "right_kidney",
      "stomach",
      "pancreas",
      "intestines",
      "vessels",
    ]) {
      expect(meshMap).toContain(`"${organ}"`);
    }

    expect(fresnel).toContain("uFresnelPower");
    expect(fresnel).toContain("depthWrite: options?.depthWrite ?? false");
    expect(glbLoader).toContain("MeshoptDecoder");
    expect(glbLoader).toContain("DRACOLoader");
    expect(glbLoader).toContain("MeshPhysicalMaterial");
    expect(glbLoader).toContain("useGLTF");
    expect(fs.existsSync(path.join(root, "frontend", "public", "models", "skeleton.glb"))).toBe(true);
    expect(fs.existsSync(path.join(root, "frontend", "public", "models", "muscles.glb"))).toBe(true);
  });
});
