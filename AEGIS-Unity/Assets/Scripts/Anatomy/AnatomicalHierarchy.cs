using UnityEngine;

namespace AEGIS.Anatomy
{
    /// <summary>
    /// Canonical anatomical hierarchy constants matching shared/digitalTwinContract.ts.
    /// Ensures consistent organ IDs, coordinate conventions (Y-up, meters), and mesh naming across Unity & Unreal.
    /// </summary>
    public static class AnatomicalHierarchy
    {
        public static readonly string[] CanonicalOrganIds =
        {
            "heart",
            "left_lung",
            "right_lung",
            "brain",
            "liver",
            "left_kidney",
            "right_kidney",
            "vessels"
        };

        public static Vector3 GetCanonicalLocalPosition(string organId)
        {
            return organId switch
            {
                "heart" => new Vector3(-0.08f, 0.88f, 0.16f),
                "left_lung" => new Vector3(-0.20f, 0.94f, 0.12f),
                "right_lung" => new Vector3(0.20f, 0.92f, 0.12f),
                "brain" => new Vector3(0.00f, 1.64f, 0.08f),
                "liver" => new Vector3(0.16f, 0.48f, 0.14f),
                "left_kidney" => new Vector3(-0.18f, 0.25f, -0.02f),
                "right_kidney" => new Vector3(0.18f, 0.20f, -0.02f),
                "vessels" => new Vector3(0.00f, 0.72f, 0.06f),
                _ => Vector3.zero
            };
        }
    }
}
