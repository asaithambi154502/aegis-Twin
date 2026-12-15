/**
 * Central Organ Mesh Mapping Configuration
 *
 * Maps `.glb` node/mesh names (via case-insensitive regex/substring matching)
 * to the 11 canonical AEGIS Digital Twin organs and anatomical layers.
 */

import type { OrganKey, OrganInspection } from "./VirtualPatient3D";

export interface OrganMeshMappingRule {
  organKey: OrganKey;
  label: string;
  systemCategory: OrganInspection["systemCategory"];
  patterns: RegExp[];
}

export const ORGAN_MESH_MAP: OrganMeshMappingRule[] = [
  {
    organKey: "heart",
    label: "Heart (Cardiovascular)",
    systemCategory: "Cardiovascular",
    patterns: [/heart/i, /cardiac/i, /myocard/i, /ventricle/i, /atrium/i, /vh_m_heart/i, /vh_f_heart/i],
  },
  {
    organKey: "left_lung",
    label: "Left Lung (Pulmonary)",
    systemCategory: "Respiratory",
    patterns: [/left[_.\s-]*lung/i, /lung[_.\s-]*l\b/i, /pulmonary[_.\s-]*left/i, /vh_.*left_lung/i],
  },
  {
    organKey: "right_lung",
    label: "Right Lung (Pulmonary)",
    systemCategory: "Respiratory",
    patterns: [/right[_.\s-]*lung/i, /lung[_.\s-]*r\b/i, /pulmonary[_.\s-]*right/i, /vh_.*right_lung/i],
  },
  {
    organKey: "brain",
    label: "Brain (Central Nervous System)",
    systemCategory: "Nervous",
    patterns: [/brain/i, /cerebrum/i, /cerebellum/i, /encephal/i, /cortex/i],
  },
  {
    organKey: "liver",
    label: "Liver (Hepatic Clearance)",
    systemCategory: "Hepatic",
    patterns: [/liver/i, /hepatic/i],
  },
  {
    organKey: "left_kidney",
    label: "Left Kidney (Renal Perfusion)",
    systemCategory: "Renal",
    patterns: [/left[_.\s-]*kidney/i, /kidney[_.\s-]*l\b/i, /renal[_.\s-]*left/i],
  },
  {
    organKey: "right_kidney",
    label: "Right Kidney (Renal Perfusion)",
    systemCategory: "Renal",
    patterns: [/right[_.\s-]*kidney/i, /kidney[_.\s-]*r\b/i, /renal[_.\s-]*right/i],
  },
  {
    organKey: "stomach",
    label: "Stomach (Gastric)",
    systemCategory: "Gastrointestinal",
    patterns: [/stomach/i, /gastric/i],
  },
  {
    organKey: "pancreas",
    label: "Pancreas (Endocrine Glycemic)",
    systemCategory: "Endocrine",
    patterns: [/pancreas/i, /pancreatic/i],
  },
  {
    organKey: "intestines",
    label: "Intestines (GI Tract)",
    systemCategory: "Gastrointestinal",
    patterns: [/intestin/i, /colon/i, /bowel/i, /duodenum/i, /jejunum/i, /ileum/i],
  },
  {
    organKey: "vessels",
    label: "Major Blood Vessels (Vascular)",
    systemCategory: "Vascular",
    patterns: [/vessel/i, /aorta/i, /artery/i, /arteries/i, /vein/i, /vena[_.\s-]*cava/i, /vascular/i],
  },
];

export const LAYER_MESH_PATTERNS = {
  muscles: [/muscle/i, /pectoral/i, /deltoid/i, /bicep/i, /quadricep/i, /muscular/i],
  skeleton: [/skeleton/i, /bone/i, /rib/i, /spine/i, /vertebra/i, /skull/i, /pelvis/i, /femur/i, /sternum/i],
  vessels: [/vessel/i, /aorta/i, /artery/i, /vein/i, /vascular/i],
  nerves: [/nerve/i, /spinal[_.\s-]*cord/i, /plexus/i, /sciatic/i, /neural/i],
};

export function resolveOrganFromMeshName(meshName: string): OrganMeshMappingRule | null {
  if (!meshName) return null;
  for (const rule of ORGAN_MESH_MAP) {
    if (rule.patterns.some((rx) => rx.test(meshName))) {
      return rule;
    }
  }
  return null;
}
