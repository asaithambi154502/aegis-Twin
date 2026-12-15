import { describe, it, expect, afterAll } from "vitest";
import mysql from "mysql2/promise";
import { eq } from "drizzle-orm";
import { getDb } from "./db";
import { patients, vitalRecords, simulations } from "../database/schema";

const dbUrl = process.env.DATABASE_URL;
const describeMySQL = dbUrl ? describe : describe.skip;

describeMySQL("AEGIS Real MySQL Integration Tests (CRUD, Transactions, Rollback)", () => {
  let conn: mysql.Connection | null = null;
  const testPatientId = `TEST-CI-${Date.now()}`;

  afterAll(async () => {
    if (conn) {
      await conn.end();
    }
  });

  it("verifies MySQL tables, executes CRUD via backend/db.ts, persists vitals/simulations, and verifies rollback", async () => {
    conn = await mysql.createConnection(dbUrl!);
    const [tables] = await conn.query("SHOW TABLES");
    expect(Array.isArray(tables)).toBe(true);
    expect((tables as any[]).length).toBeGreaterThanOrEqual(10);

    const db = await getDb();
    expect(db).not.toBeNull();

    // 1. CREATE patient
    await db!.insert(patients).values({
      patientId: testPatientId,
      name: "CI Integration Test Patient",
      age: 55,
      sex: "Male",
      weight: 78,
      height: 175,
      diseases: "Hypertension",
      active: "active",
    });

    // 2. READ patient
    const rows = await db!.select().from(patients).where(eq(patients.patientId, testPatientId));
    expect(rows.length).toBe(1);
    expect(rows[0].name).toBe("CI Integration Test Patient");

    // 3. UPDATE patient
    await db!.update(patients).set({ age: 56 }).where(eq(patients.patientId, testPatientId));
    const updated = await db!.select().from(patients).where(eq(patients.patientId, testPatientId));
    expect(updated[0].age).toBe(56);

    // 4. Persist vital record & simulation
    await db!.insert(vitalRecords).values({
      patientId: testPatientId,
      heartRate: 82,
      systolic: 138,
      diastolic: 86,
      spo2: 98,
      temperature: 36.7,
      respRate: 16,
      glucose: 110,
    });
    await db!.insert(simulations).values({
      patientId: testPatientId,
      drugName: "Lisinopril",
      dose: 10,
      doseUnit: "mg",
      classification: "appropriate",
      riskLevel: "Low",
      applied: "no",
    });

    // 5. Transaction rollback test
    await expect(
      db!.transaction(async (tx) => {
        await tx.update(patients).set({ age: 99 }).where(eq(patients.patientId, testPatientId));
        throw new Error("Intentional rollback test");
      })
    ).rejects.toThrow("Intentional rollback test");

    const afterRollback = await db!.select().from(patients).where(eq(patients.patientId, testPatientId));
    expect(afterRollback[0].age).toBe(56);

    // 6. DELETE disposable test records
    await db!.delete(simulations).where(eq(simulations.patientId, testPatientId));
    await db!.delete(vitalRecords).where(eq(vitalRecords.patientId, testPatientId));
    await db!.delete(patients).where(eq(patients.patientId, testPatientId));
    const afterDelete = await db!.select().from(patients).where(eq(patients.patientId, testPatientId));
    expect(afterDelete.length).toBe(0);
  }, 20000);
});
