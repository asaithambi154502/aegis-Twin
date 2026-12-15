using System.Collections.Generic;
using UnityEngine;
using AEGIS.API;
using AEGIS.PhysiologicalVisualisation;

namespace AEGIS.DrugSimulation
{
    /// <summary>
    /// Time-dependent simulation playback controller (0m to 240m checkpoints).
    /// Consumes physiologicalResponses[] computed by the AEGIS Node.js Windkessel engine.
    /// </summary>
    public class SimulationPlaybackController : MonoBehaviour
    {
        [SerializeField] private OrganHeatmapVisualizer visualizer;
        [SerializeField] private float secondsPerCheckpoint = 1.5f;

        private SimulationResultDto _activeSimulation;
        private readonly int[] _checkpoints = { 0, 15, 30, 60, 120, 240 };
        private int _checkpointIndex = 0;
        private bool _isPlaying = false;
        private float _timer = 0f;

        public int CurrentMinute => _checkpoints[_checkpointIndex];
        public SimulationTimePointDto CurrentTimePoint { get; private set; }

        public void LoadSimulation(SimulationResultDto simulation)
        {
            _activeSimulation = simulation;
            _checkpointIndex = 0;
            _isPlaying = false;
            ApplyCheckpoint(0);
        }

        public void Play() => _isPlaying = true;
        public void Pause() => _isPlaying = false;

        public void ScrubToMinute(int minute)
        {
            _isPlaying = false;
            for (int i = 0; i < _checkpoints.Length; i++)
            {
                if (_checkpoints[i] == minute)
                {
                    _checkpointIndex = i;
                    break;
                }
            }
            ApplyCheckpoint(minute);
        }

        private void Update()
        {
            if (!_isPlaying || _activeSimulation == null) return;
            _timer += Time.deltaTime;
            if (_timer >= secondsPerCheckpoint)
            {
                _timer = 0f;
                _checkpointIndex = (_checkpointIndex + 1) % _checkpoints.Length;
                ApplyCheckpoint(_checkpoints[_checkpointIndex]);
            }
        }

        private void ApplyCheckpoint(int minute)
        {
            if (_activeSimulation?.physiologicalResponses == null || _activeSimulation.physiologicalResponses.Count == 0)
                return;

            SimulationTimePointDto closest = _activeSimulation.physiologicalResponses[0];
            int bestDiff = Mathf.Abs(closest.minute - minute);
            foreach (var pt in _activeSimulation.physiologicalResponses)
            {
                int diff = Mathf.Abs(pt.minute - minute);
                if (diff < bestDiff)
                {
                    bestDiff = diff;
                    closest = pt;
                }
            }

            CurrentTimePoint = closest;
        }
    }
}
