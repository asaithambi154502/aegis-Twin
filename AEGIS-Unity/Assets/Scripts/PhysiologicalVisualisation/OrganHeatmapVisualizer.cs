using System.Collections.Generic;
using UnityEngine;
using AEGIS.API;

namespace AEGIS.PhysiologicalVisualisation
{
    /// <summary>
    /// Data-driven 4-tier organ heatmap & physiological animation driver.
    /// Green = Normal, Amber = Warning, Red = Critical, Grey = Insufficient Data.
    /// Drives heart pulsation from Heart Rate (bpm) and lung expansion from Respiratory Rate (br/min).
    /// </summary>
    public class OrganHeatmapVisualizer : MonoBehaviour
    {
        private static readonly Color GreenNormal = new Color(0.06f, 0.73f, 0.51f);    // #10b981
        private static readonly Color AmberWarning = new Color(0.96f, 0.62f, 0.04f);   // #f59e0b
        private static readonly Color RedCritical = new Color(0.94f, 0.27f, 0.27f);    // #ef4444
        private static readonly Color GreyUnavailable = new Color(0.39f, 0.45f, 0.55f); // #64748b

        [SerializeField] private Transform heartTransform;
        [SerializeField] private Transform leftLungTransform;
        [SerializeField] private Transform rightLungTransform;

        private float _heartRateBpm = 72f;
        private float _respRateBrMin = 16f;

        private void Update()
        {
            // Heart pulsation driven strictly by backend heartRate
            if (heartTransform != null)
            {
                float hz = Mathf.Clamp(_heartRateBpm / 60f, 0.5f, 3.0f);
                float pulse = 1f + Mathf.Sin(Time.time * hz * Mathf.PI * 2f) * 0.065f;
                heartTransform.localScale = new Vector3(pulse, pulse * 1.05f, pulse);
            }

            // Bilateral lung expansion driven strictly by backend respRate
            float respHz = Mathf.Clamp(_respRateBrMin / 60f, 0.1f, 0.8f);
            float expansion = 1f + Mathf.Sin(Time.time * respHz * Mathf.PI * 2f) * 0.05f;
            if (leftLungTransform != null) leftLungTransform.localScale = Vector3.one * expansion;
            if (rightLungTransform != null) rightLungTransform.localScale = Vector3.one * expansion;
        }

        public void ApplyOrganStates(
            List<OrganStateDto> organStates,
            VitalsDto vitals,
            Dictionary<string, OrganInteraction.OrganInteractable> organMap)
        {
            if (vitals != null)
            {
                _heartRateBpm = vitals.heartRate > 0 ? vitals.heartRate : 72f;
                _respRateBrMin = vitals.respRate > 0 ? vitals.respRate : 16f;
            }

            if (organStates == null) return;

            foreach (var state in organStates)
            {
                if (!organMap.TryGetValue(state.organId, out var interactable)) continue;
                interactable.BindState(state);
                interactable.SetStatusColor(ParseVisualStatus(state.visualisationStatus));
            }
        }

        public static Color ParseVisualStatus(string status)
        {
            return status switch
            {
                "green" => GreenNormal,
                "amber" => AmberWarning,
                "red" => RedCritical,
                _ => GreyUnavailable
            };
        }
    }
}
