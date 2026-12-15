# 12. Unresolved Blockers

1. **MySQL / Docker Unavailable (`BLOCKED`):** Neither `mysql`, `mysqld`, nor `docker` is installed in the execution environment, preventing live database migration and CRUD execution tests.
2. **Playwright Browser E2E (`BLOCKED`):** `playwright` is not installed; live headless Chromium DOM/WebGL interaction tests were not executed.
3. **Missing `united-organs.glb` (`UNRESOLVED`):** `frontend/public/models/` includes `muscles.glb` and `skeleton.glb`, but not `united-organs.glb`; procedural Three.js internal organ meshes remain active.
4. **Live Bedside Sensors & Clinical EHR Feeds (`UNRESOLVED`):** No physical patient monitors or HL7/FHIR lab feeds are connected; `P001`/`P002`/`P003` runtime calls still mark missing non-vital labs/EHR fields as `unavailable` (while `P004` runs on vital signs only).
5. **Unity 6 & Unreal Engine 5 Native Builds (`NOT RUN`):** `AEGIS-Unity/` and `AEGIS-Unreal/` native editor builds were not executed.
6. **Production npm Advisories (`REPORTED`):** `pnpm audit --prod` reports 102 transitive advisories (3 critical) in upstream dependencies (`@aws-sdk/client-s3`, `express`, `mermaid`).
