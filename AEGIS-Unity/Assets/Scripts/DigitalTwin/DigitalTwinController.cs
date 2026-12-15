using System;
using System.Collections.Generic;
using UnityEngine;
using AEGIS.API;
using AEGIS.OrganInteraction;
using AEGIS.PhysiologicalVisualisation;

namespace AEGIS.DigitalTwin
{
    /// <summary>
    /// Central Unity Digital Twin Coordinator.
    /// Strictly separates Observed baseline state from Hypothetical Simulated state.
    /// </summary>
    public class DigitalTwinController : MonoBehaviour
    {
        [Header("Dependencies")]
        [SerializeField] private AegisApiClient apiClient;
        [SerializeField] private OrganHeatmapVisualizer heatmapVisualizer;

        [Header("Active Patient & Mode")]
        [SerializeField] private string activePatientId = "P001";
        [SerializeField] private bool isSimulatedViewActive = false;

        public PatientDigitalTwinDto ObservedTwin { get; private set; }
        public SimulationResultDto ActiveSimulation { get; private set; }

        public event Action<PatientDigitalTwinDto> OnTwinLoaded;
        public event Action<SimulationResultDto> OnSimulationLoaded;
        public event Action<bool> OnViewModeChanged;

        private readonly Dictionary<string, OrganInteractable> _organs = new Dictionary<string, OrganInteractable>();

        private void Start()
        {
            RegisterSceneOrgans();
            LoadPatientTwin(activePatientId);
        }

        public void RegisterSceneOrgans()
        {
            _organs.Clear();
            foreach (var organ in FindObjectsByType<OrganInteractable>(FindObjectsSortMode.None))
            {
                if (!string.IsNullOrEmpty(organ.OrganId))
                {
                    _organs[organ.OrganId] = organ;
                }
            }
        }

        public void LoadPatientTwin(string patientId)
        {
            activePatientId = patientId;
            isSimulatedViewActive = false;
            OnViewModeChanged?.Invoke(false);

            StartCoroutine(apiClient.GetDigitalTwin(
                patientId,
                twin =>
                {
                    ObservedTwin = twin;
                    ApplyObservedVisuals();
                    OnTwinLoaded?.Invoke(twin);
                },
                err => Debug.LogError($"[AEGIS Unity] Failed to fetch digital twin: {err}")
            ));
        }

        public void RunDrugSimulation(string drugId, float dose, int horizonMinutes = 240)
        {
            var req = new SimulationRequestDto
            {
                patientId = activePatientId,
                drugId = drugId,
                dose = dose,
                horizonMinutes = horizonMinutes
            };

            StartCoroutine(apiClient.RunSimulation(
                req,
                sim =>
                {
                    ActiveSimulation = sim;
                    isSimulatedViewActive = true;
                    OnViewModeChanged?.Invoke(true);
                    OnSimulationLoaded?.Invoke(sim);
                },
                err => Debug.LogError($"[AEGIS Unity] Simulation failed: {err}")
            ));
        }

        public void ResetToObservedState()
        {
            isSimulatedViewActive = false;
            OnViewModeChanged?.Invoke(false);
            if (ObservedTwin != null)
            {
                ApplyObservedVisuals();
            }
        }

        private void ApplyObservedVisuals()
        {
            if (ObservedTwin == null || heatmapVisualizer == null) return;
            heatmapVisualizer.ApplyOrganStates(ObservedTwin.organStates, ObservedTwin.observedState?.vitals, _organs);
        }
    }
}
