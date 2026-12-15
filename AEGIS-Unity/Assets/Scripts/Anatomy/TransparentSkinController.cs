using UnityEngine;

namespace AEGIS.Anatomy
{
    public enum SkinDisplayMode
    {
        NormalSkin = 0,
        SemiTransparentSkin = 1,
        InternalAnatomy = 2
    }

    /// <summary>
    /// Controls the 3-mode Transparent Skin System in Unity 6:
    /// Mode A: Normal Skin (opaque exterior),
    /// Mode B: Semi-Transparent Skin (adjustable opacity revealing internal organs),
    /// Mode C: Internal Anatomy (outer skin hidden).
    /// </summary>
    public class TransparentSkinController : MonoBehaviour
    {
        [SerializeField] private Renderer[] skinRenderers;
        [SerializeField] private SkinDisplayMode currentMode = SkinDisplayMode.SemiTransparentSkin;
        [Range(0.05f, 0.95f)]
        [SerializeField] private float semiTransparentOpacity = 0.32f;

        private static readonly int BaseColorProp = Shader.PropertyToID("_BaseColor");

        private void Start()
        {
            ApplySkinMode(currentMode, semiTransparentOpacity);
        }

        public void SetSkinMode(SkinDisplayMode mode)
        {
            currentMode = mode;
            ApplySkinMode(currentMode, semiTransparentOpacity);
        }

        public void SetSkinOpacity(float opacity)
        {
            semiTransparentOpacity = Mathf.Clamp(opacity, 0.05f, 0.95f);
            if (currentMode == SkinDisplayMode.SemiTransparentSkin)
            {
                ApplySkinMode(currentMode, semiTransparentOpacity);
            }
        }

        private void ApplySkinMode(SkinDisplayMode mode, float opacity)
        {
            if (skinRenderers == null) return;

            bool visible = mode != SkinDisplayMode.InternalAnatomy;
            float alpha = mode == SkinDisplayMode.NormalSkin ? 1.0f : opacity;

            foreach (var r in skinRenderers)
            {
                if (r == null) continue;
                r.enabled = visible;
                if (!visible) continue;

                var mat = r.material;
                if (mat.HasProperty(BaseColorProp))
                {
                    Color c = mat.GetColor(BaseColorProp);
                    c.a = alpha;
                    mat.SetColor(BaseColorProp, c);
                }
            }
        }
    }
}
