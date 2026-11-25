// Seed script: creates demo patients with synthetic (research-prototype) data and
// backfills 2 hours of historical vitals so charts render immediately.
import "dotenv/config";
import mysql from "mysql2/promise";

const patients = [
  {
    patientId: "PAT-001",
    name: "Rhea Nakamura",
    age: 42,
    sex: "Female",
    weight: 64,
    height: 166,
    medicalHistory: "Routine check-ups. No chronic conditions.",
    diseases: "None reported",
    currentMedications: "None",
    avatarSeed: 1,
  },
  {
    patientId: "PAT-002",
    name: "Marcus Okonkwo",
    age: 58,
    sex: "Male",
    weight: 88,
    height: 174,
    medicalHistory: "Type 2 diabetes diagnosed 2021; stage-2 hypertension.",
    diseases: "Type 2 Diabetes, Hypertension",
    currentMedications: "Metformin 500mg, Lisinopril 10mg",
    avatarSeed: 2,
  },
  {
    patientId: "PAT-003",
    name: "Elena Vasquez",
    age: 29,
    sex: "Female",
    weight: 58,
    height: 162,
    medicalHistory: "Post-operative recovery day 3, otherwise healthy.",
    diseases: "None active",
    currentMedications: "Paracetamol 500mg PRN",
    avatarSeed: 3,
  },
  {
    patientId: "PAT-004",
    name: "Dmitri Volkov",
    age: 67,
    sex: "Male",
    weight: 79,
    height: 171,
    medicalHistory: "Heart failure (NYHA II), CKD stage 3, uncontrolled diabetes.",
    diseases: "Heart Failure, CKD Stage 3, Type 2 Diabetes",
    currentMedications: "Metoprolol 50mg, Furosemide 40mg, Insulin 8 units",
    avatarSeed: 4,
  },
];

const baselines = {
  "PAT-001": { hr: 76, sbp: 122, dbp: 78, spo2: 98, temp: 36.7, rr: 16, glu: 105 },
  "PAT-002": { hr: 94, sbp: 148, dbp: 92, spo2: 93, temp: 37.4, rr: 22, glu: 235 },
  "PAT-003": { hr: 68, sbp: 118, dbp: 74, spo2: 97, temp: 36.5, rr: 14, glu: 92 },
  "PAT-004": { hr: 108, sbp: 162, dbp: 98, spo2: 90, temp: 38.2, rr: 26, glu: 268 },
};

const conn = await mysql.createConnection(process.env.DATABASE_URL);

for (const p of patients) {
  await conn.execute(
    `INSERT INTO patients (patientId, name, age, sex, weight, height, medicalHistory, diseases, currentMedications, avatarSeed)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE name = VALUES(name)`,
    [p.patientId, p.name, p.age, p.sex, p.weight, p.height, p.medicalHistory, p.diseases, p.currentMedications, p.avatarSeed]
  );
}

// Backfill 120 historical readings per patient (2 hours at 1/min), walking toward baseline
let prev = {};
for (const pid of Object.keys(baselines)) {
  const b = baselines[pid];
  const drift = { "PAT-001": 0.15, "PAT-002": 0.55, "PAT-003": 0.1, "PAT-004": 0.85 }[pid];
  let s = { hr: b.hr, sbp: b.sbp, dbp: b.dbp, spo2: b.spo2, temp: b.temp, rr: b.rr, glu: b.glu };
  for (let i = 0; i < 120; i++) {
    const target = {
      hr: b.hr + drift * 45, sbp: b.sbp + drift * 40, dbp: b.dbp + drift * 25,
      spo2: b.spo2 - drift * 10, temp: b.temp + drift * 1.8, rr: b.rr + drift * 12, glu: b.glu + drift * 160,
    };
    const n = (scale) => (Math.random() - 0.5) * 2 * scale;
    const cl = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    s = {
      hr: cl(Math.round(s.hr + (target.hr - s.hr) * 0.12 + n(3)), 40, 220),
      sbp: cl(Math.round(s.sbp + (target.sbp - s.sbp) * 0.1 + n(4)), 70, 260),
      dbp: cl(Math.round(s.dbp + (target.dbp - s.dbp) * 0.1 + n(3)), 40, 160),
      spo2: cl(parseFloat((s.spo2 + (target.spo2 - s.spo2) * 0.12 + n(0.6)).toFixed(1)), 70, 100),
      temp: cl(parseFloat((s.temp + (target.temp - s.temp) * 0.08 + n(0.15)).toFixed(1)), 33, 41),
      rr: cl(parseFloat((s.rr + (target.rr - s.rr) * 0.1 + n(1)).toFixed(1)), 8, 40),
      glu: cl(Math.round(s.glu + (target.glu - s.glu) * 0.06 + n(6)), 40, 400),
    };
    const recordedAt = new Date(Date.now() - (120 - i) * 60 * 1000);
    await conn.execute(
      `INSERT INTO vital_records (patientId, recordedAt, heartRate, systolic, diastolic, spo2, temperature, respRate, glucose)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [pid, recordedAt, s.hr, s.sbp, s.dbp, s.spo2, s.temp, s.rr, s.glu]
    );
  }
}

const [rows] = await conn.execute("SELECT patientId, name FROM patients");
console.log("Seeded patients:", rows.length);
await conn.end();
process.exit(0);
