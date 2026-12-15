using System;
using System.Collections;
using System.Text;
using UnityEngine;
using UnityEngine.Networking;

namespace AEGIS.API
{
    /// <summary>
    /// Authenticated REST client connecting Unity 6 to the AEGIS Node.js backend.
    /// Never duplicates PK/PD or ML calculations locally.
    /// </summary>
    public class AegisApiClient : MonoBehaviour
    {
        [Header("AEGIS Backend Configuration")]
        [SerializeField] private string baseUrl = "http://localhost:3000";
        [SerializeField] private string apiKey = "aegis-local-dev-key";

        public void Configure(string serverUrl, string key)
        {
            baseUrl = serverUrl.TrimEnd('/');
            apiKey = key;
        }

        public IEnumerator GetDigitalTwin(string patientId, Action<PatientDigitalTwinDto> onSuccess, Action<string> onError)
        {
            string url = $"{baseUrl}/api/patients/{UnityWebRequest.EscapeURL(patientId)}/digital-twin";
            using var req = UnityWebRequest.Get(url);
            req.SetRequestHeader("x-aegis-api-key", apiKey);
            req.SetRequestHeader("Accept", "application/json");

            yield return req.SendWebRequest();

            if (req.result != UnityWebRequest.Result.Success)
            {
                onError?.Invoke($"[{req.responseCode}] {req.error}: {req.downloadHandler.text}");
                yield break;
            }

            var dto = JsonUtility.FromJson<PatientDigitalTwinDto>(req.downloadHandler.text);
            onSuccess?.Invoke(dto);
        }

        public IEnumerator RunSimulation(SimulationRequestDto requestPayload, Action<SimulationResultDto> onSuccess, Action<string> onError)
        {
            string url = $"{baseUrl}/api/simulations";
            string json = JsonUtility.ToJson(requestPayload);
            byte[] bodyRaw = Encoding.UTF8.GetBytes(json);

            using var req = new UnityWebRequest(url, "POST");
            req.uploadHandler = new UploadHandlerRaw(bodyRaw);
            req.downloadHandler = new DownloadHandlerBuffer();
            req.SetRequestHeader("Content-Type", "application/json");
            req.SetRequestHeader("x-aegis-api-key", apiKey);

            yield return req.SendWebRequest();

            if (req.result != UnityWebRequest.Result.Success)
            {
                onError?.Invoke($"[{req.responseCode}] {req.error}: {req.downloadHandler.text}");
                yield break;
            }

            var result = JsonUtility.FromJson<SimulationResultDto>(req.downloadHandler.text);
            onSuccess?.Invoke(result);
        }

        public IEnumerator GetSimulationTimeline(string simulationId, Action<SimulationResultDto> onSuccess, Action<string> onError)
        {
            string url = $"{baseUrl}/api/simulations/{UnityWebRequest.EscapeURL(simulationId)}/timeline";
            using var req = UnityWebRequest.Get(url);
            req.SetRequestHeader("x-aegis-api-key", apiKey);

            yield return req.SendWebRequest();

            if (req.result != UnityWebRequest.Result.Success)
            {
                onError?.Invoke($"[{req.responseCode}] {req.error}");
                yield break;
            }

            var result = JsonUtility.FromJson<SimulationResultDto>(req.downloadHandler.text);
            onSuccess?.Invoke(result);
        }
    }
}
