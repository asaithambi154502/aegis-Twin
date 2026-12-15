using UnityEngine;

namespace AEGIS.Anatomy
{
    /// <summary>
    /// Toggles visibility across the 6 anatomical systems:
    /// Outer Skin, Muscular, Skeletal, Internal Organs, Circulatory, and Nervous Systems.
    /// </summary>
    public class AnatomyLayerController : MonoBehaviour
    {
        [SerializeField] private GameObject outerSkinRoot;
        [SerializeField] private GameObject muscularRoot;
        [SerializeField] private GameObject skeletalRoot;
        [SerializeField] private GameObject internalOrgansRoot;
        [SerializeField] private GameObject circulatoryRoot;
        [SerializeField] private GameObject nervousRoot;

        public void SetLayerVisibility(string systemName, bool visible)
        {
            switch (systemName.ToLowerInvariant())
            {
                case "outer_skin": if (outerSkinRoot) outerSkinRoot.SetActive(visible); break;
                case "muscular_system": if (muscularRoot) muscularRoot.SetActive(visible); break;
                case "skeletal_system": if (skeletalRoot) skeletalRoot.SetActive(visible); break;
                case "internal_organs": if (internalOrgansRoot) internalOrgansRoot.SetActive(visible); break;
                case "circulatory_system": if (circulatoryRoot) circulatoryRoot.SetActive(visible); break;
                case "nervous_system": if (nervousRoot) nervousRoot.SetActive(visible); break;
            }
        }
    }
}
