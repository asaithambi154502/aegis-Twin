# AEGIS-Unity — Interactive Biomedical Digital Twin (Unity 6)

Modular Unity 6 project consuming the shared AEGIS Node.js REST API (`/api/patients/:id/digital-twin`, `/api/simulations`).

## Structure
- `Assets/Scripts/API/`: `AegisContracts.cs`, `AegisApiClient.cs` (authenticated `UnityWebRequest` client)
- `Assets/Scripts/DigitalTwin/`: `DigitalTwinController.cs` (observed vs. simulated state isolation)
- `Assets/Scripts/Anatomy/`: `AnatomicalHierarchy.cs`, `SmoothCameraRig.cs`
- `Assets/Scripts/OrganInteraction/`: `OrganInteractable.cs` (click selection, isolation, highlight)
- `Assets/Scripts/PhysiologicalVisualisation/`: `OrganHeatmapVisualizer.cs` (4-tier Green/Amber/Red/Grey heatmaps + HR/RR animations)
- `Assets/Scripts/DrugSimulation/`: `SimulationPlaybackController.cs` (0m, 15m, 30m, 60m, 120m, 240m scrubber)

## Opening in Unity 6
1. Ensure the AEGIS Node.js server is running (`pnpm dev` on `http://localhost:3000`).
2. Open `AEGIS-Unity/` in **Unity Hub (Unity 6000.0+)**.
3. Open `Assets/Scenes/MainHumanTwin.unity` and press **Play**.
