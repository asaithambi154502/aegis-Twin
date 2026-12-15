# AEGIS-Unreal — High-Fidelity Anatomical Visualisation (Unreal Engine 5)

Modular UE 5.4+ C++ & Blueprint project consuming the shared AEGIS Node.js REST API (`/api/patients/:id/digital-twin`, `/api/simulations`).

## Structure
- `AEGIS.uproject` & `Source/AEGIS/AEGIS.Build.cs` (HTTP, Json, JsonUtilities, UMG, Niagara)
- `Source/AEGIS/DataIntegration/`: `AegisDigitalTwinTypes.h`, `AegisRestClient.h/.cpp`
- `Source/AEGIS/OrganInteraction/`: `AegisOrganActor.h/.cpp` (line-trace selection, isolation, dynamic status materials)

## Opening in Unreal Engine 5
1. Ensure the AEGIS Node.js backend is running (`pnpm dev` on `http://localhost:3000`).
2. Right-click `AEGIS.uproject` -> **Generate Visual Studio project files**, build the `AEGIS` target, and open in **Unreal Engine 5.4+**.
3. Configure Nanite & Lumen in Project Settings according to target GPU hardware (disable Lumen hardware raytracing on integrated GPUs).
