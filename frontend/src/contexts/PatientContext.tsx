import { createContext, useContext, useEffect, useState, useMemo } from "react";

export type ClinicalFocus = "Cardiovascular" | "Respiratory" | "Diabetes";

export type CanonicalPatient = {
  patientId: string;
  name: string;
  age: number;
  sex: "Male" | "Female";
  weight: number;
  height: number;
  clinicalFocus: ClinicalFocus;
  focusLabel: string;
  summary: string;
  medicalHistory: string;
  diseases: string;
  currentMedications: string;
  dataSource: string;
  citation: string;
  availableMeasurements: string[];
  missingMeasurements: string[];
  baselineSummary: {
    primaryMetric: string;
    primaryValue: string;
    clinicalConcern: string;
  };
};

export const CANONICAL_PATIENTS: Record<string, CanonicalPatient> = {
  P001: {
    patientId: "P001",
    name: "Arthur Pendelton",
    age: 58,
    sex: "Male",
    weight: 82,
    height: 175,
    clinicalFocus: "Cardiovascular",
    focusLabel: "Cardiovascular Focus",
    summary: "Stage 2 Systolic Hypertension, Coronary Artery Disease, exertional angina",
    medicalHistory: "Longstanding essential hypertension, exertional angina (Canadian Cardiovascular Society Class II). Evaluated via Cleveland exercise treadmill ECG protocol.",
    diseases: "Coronary Artery Disease, Stage 2 Hypertension, Hyperlipidemia",
    currentMedications: "Amlodipine 10mg PO daily, Metoprolol 50mg BID, Aspirin 81mg daily",
    dataSource: "UCI Heart Disease (Cleveland Clinical Benchmark, Record #001)",
    citation: "Detrano, R., et al. (1989). Am J Cardiol.",
    availableMeasurements: ["heartRate", "systolic", "diastolic", "glucose"],
    missingMeasurements: ["spo2", "temperature", "respRate"],
    baselineSummary: {
      primaryMetric: "Systolic Blood Pressure",
      primaryValue: "145 mmHg",
      clinicalConcern: "Elevated arterial afterload and coronary perfusion pressure",
    },
  },
  P002: {
    patientId: "P002",
    name: "Elena Rostova",
    age: 64,
    sex: "Female",
    weight: 68,
    height: 162,
    clinicalFocus: "Respiratory",
    focusLabel: "Respiratory Focus",
    summary: "Acute Hypoxemic Respiratory Failure, COVID-19 Viral Pneumonitis",
    medicalHistory: "Acute onset febrile hypoxemic respiratory failure with bilateral inflammatory infiltrates, requiring high-flow supplemental oxygen therapy.",
    diseases: "ARDS, COVID-19 Viral Pneumonitis, Asthma",
    currentMedications: "Dexamethasone 6mg IV daily, Remdesivir 100mg IV daily, Salbutamol nebulization Q4H",
    dataSource: "Mendeley COVID-19 Clinical Severity Dataset (Patient #002)",
    citation: "Sampaio, V., et al. (2020). Clinical, laboratory and imaging dataset of COVID-19 hospital admissions.",
    availableMeasurements: ["heartRate", "systolic", "diastolic", "spo2", "temperature", "respRate", "glucose"],
    missingMeasurements: [],
    baselineSummary: {
      primaryMetric: "Oxygen Saturation (SpO₂)",
      primaryValue: "89.0%",
      clinicalConcern: "Severe arterial hypoxemia with compensatory tachypnea (28/min)",
    },
  },
  P003: {
    patientId: "P003",
    name: "Samuel Jenkins",
    age: 61,
    sex: "Male",
    weight: 94,
    height: 178,
    clinicalFocus: "Diabetes",
    focusLabel: "Diabetes Focus",
    summary: "Type 2 Diabetes Mellitus with chronic hyperglycemia, diabetic nephropathy",
    medicalHistory: "Poorly controlled Type 2 Diabetes Mellitus with microvascular complications (early nephropathy, peripheral neuropathy) under multi-agent insulin/oral therapy.",
    diseases: "Type 2 Diabetes Mellitus, Chronic Kidney Disease Stage 2, Neuropathy",
    currentMedications: "Metformin 1000mg BID, Insulin Glargine 24u qHS, Atorvastatin 40mg qHS",
    dataSource: "UCI Diabetes 130-US Hospitals Cohort (1999–2008, Encounter #144)",
    citation: "Strack, B., et al. (2014). BioMed Research International.",
    availableMeasurements: ["heartRate", "systolic", "diastolic", "spo2", "glucose"],
    missingMeasurements: ["temperature", "respRate"],
    baselineSummary: {
      primaryMetric: "Blood Glucose",
      primaryValue: "215 mg/dL",
      clinicalConcern: "Severe hyperglycemia and osmotic diuresis risk",
    },
  },
};

export function normalizePatientId(id: string): string {
  if (!id) return "P001";
  const clean = id.toUpperCase().trim();
  if (clean === "PAT-001" || clean === "P001" || clean === "1") return "P001";
  if (clean === "PAT-002" || clean === "P002" || clean === "2") return "P002";
  if (clean === "PAT-003" || clean === "P003" || clean === "3") return "P003";
  return clean;
}

export type HypotheticalState = {
  drugName?: string;
  activeDrug?: string;
  dose: number;
  doseUnit: string;
  simulatedAt?: Date;
  timestamp?: number | Date;
  horizonMinutes?: number;
  vitals: {
    heartRate?: number;
    systolic?: number;
    diastolic?: number;
    spo2?: number;
    temperature?: number;
    respRate?: number;
    glucose?: number;
  };
  organDelta: {
    heart?: number;
    lungs?: number;
    brain?: number;
    liver?: number;
    kidneys?: number;
    vessels?: number;
  };
  classification: "appropriate" | "adverse" | "unknown";
  riskLevel: "Low" | "Medium" | "High";
  observation: string;
};

type PatientContextValue = {
  patientId: string;
  setPatientId: (id: string) => void;
  currentPatient: CanonicalPatient;
  availablePatients: CanonicalPatient[];
  activeDataMode: "original" | "playback" | "simulated";
  setActiveDataMode: (mode: "original" | "playback" | "simulated") => void;
  viewingMode: "observed" | "hypothetical";
  setViewingMode: (mode: "observed" | "hypothetical") => void;
  hypotheticalState: HypotheticalState | null;
  setHypotheticalState: (state: HypotheticalState | null) => void;
  resetToObserved: () => void;
};

const PatientContext = createContext<PatientContextValue | null>(null);

export function PatientProvider({ children }: { children: React.ReactNode }) {
  const [patientId, setRawPatientId] = useState<string>(() => {
    const saved = localStorage.getItem("aegis-patient-id");
    return normalizePatientId(saved ?? "P001");
  });

  const [activeDataMode, setActiveDataMode] = useState<"original" | "playback" | "simulated">("original");
  const [viewingMode, setViewingMode] = useState<"observed" | "hypothetical">("observed");
  const [hypotheticalState, setHypotheticalState] = useState<HypotheticalState | null>(null);

  const setPatientId = (id: string) => {
    const normalized = normalizePatientId(id);
    setRawPatientId(normalized);
    localStorage.setItem("aegis-patient-id", normalized);
    // When patient changes, reset hypothetical simulation to prevent crosstalk
    setViewingMode("observed");
    setHypotheticalState(null);
  };

  const resetToObserved = () => {
    setViewingMode("observed");
    setHypotheticalState(null);
  };

  const currentPatient = useMemo(() => {
    return CANONICAL_PATIENTS[patientId] || CANONICAL_PATIENTS.P001;
  }, [patientId]);

  const availablePatients = useMemo(() => {
    return Object.values(CANONICAL_PATIENTS);
  }, []);

  const value = useMemo<PatientContextValue>(() => ({
    patientId,
    setPatientId,
    currentPatient,
    availablePatients,
    activeDataMode,
    setActiveDataMode,
    viewingMode,
    setViewingMode,
    hypotheticalState,
    setHypotheticalState,
    resetToObserved,
  }), [
    patientId,
    currentPatient,
    availablePatients,
    activeDataMode,
    viewingMode,
    hypotheticalState,
  ]);

  return (
    <PatientContext.Provider value={value}>
      {children}
    </PatientContext.Provider>
  );
}

export function usePatientContext(): PatientContextValue {
  const ctx = useContext(PatientContext);
  if (!ctx) {
    // Fallback safe context if used outside provider
    const fallbackId = "P001";
    return {
      patientId: fallbackId,
      setPatientId: () => {},
      currentPatient: CANONICAL_PATIENTS.P001,
      availablePatients: Object.values(CANONICAL_PATIENTS),
      activeDataMode: "original",
      setActiveDataMode: () => {},
      viewingMode: "observed",
      setViewingMode: () => {},
      hypotheticalState: null,
      setHypotheticalState: () => {},
      resetToObserved: () => {},
    };
  }
  return ctx;
}
