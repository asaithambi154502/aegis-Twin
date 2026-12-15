using System;
using UnityEngine;
using AEGIS.API;

namespace AEGIS.OrganInteraction
{
    /// <summary>
    /// Attached to each of the 8 anatomical organ meshes.
    /// Supports click selection, highlighting, isolation mode, and physiological overlay binding.
    /// </summary>
    [RequireComponent(typeof(Collider))]
    public class OrganInteractable : MonoBehaviour
    {
        [SerializeField] private string organId;
        [SerializeField] private Renderer targetRenderer;

        public string OrganId => organId;
        public OrganStateDto CurrentState { get; private set; }
        public bool IsIsolated { get; private set; }

        public static event Action<OrganInteractable> OnOrganSelected;

        private Color _baseColor = new Color(0.39f, 0.45f, 0.55f); // Neutral grey until backend data arrives
        private bool _isHighlighted;

        private void Awake()
        {
            if (targetRenderer == null) targetRenderer = GetComponentInChildren<Renderer>();
        }

        private void OnMouseDown()
        {
            OnOrganSelected?.Invoke(this);
        }

        public void BindState(OrganStateDto state)
        {
            CurrentState = state;
        }

        public void SetStatusColor(Color color)
        {
            _baseColor = color;
            ApplyMaterialColor();
        }

        public void SetHighlight(bool highlighted)
        {
            _isHighlighted = highlighted;
            ApplyMaterialColor();
        }

        public void SetIsolationVisibility(bool visible)
        {
            IsIsolated = visible;
            if (targetRenderer != null) targetRenderer.enabled = visible;
        }

        private void ApplyMaterialColor()
        {
            if (targetRenderer == null) return;
            var mat = targetRenderer.material;
            mat.color = _baseColor;
            if (mat.HasProperty("_EmissionColor"))
            {
                mat.SetColor("_EmissionColor", _isHighlighted ? _baseColor * 1.4f : _baseColor * 0.4f);
            }
        }
    }
}
