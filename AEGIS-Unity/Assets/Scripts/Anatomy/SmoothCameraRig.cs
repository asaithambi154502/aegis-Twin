using UnityEngine;

namespace AEGIS.Anatomy
{
    /// <summary>
    /// Smooth anatomical camera controller supporting Front, Rear, Side, Organ Focus, and Reset views.
    /// </summary>
    public class SmoothCameraRig : MonoBehaviour
    {
        [SerializeField] private Transform targetPivot;
        [SerializeField] private float smoothSpeed = 6.0f;
        [SerializeField] private Vector3 defaultOffset = new Vector3(0f, 0.6f, 3.2f);

        private Vector3 _desiredPosition;
        private Vector3 _desiredLookAt;

        private void Start()
        {
            ResetCamera();
        }

        private void LateUpdate()
        {
            transform.position = Vector3.Lerp(transform.position, _desiredPosition, Time.deltaTime * smoothSpeed);
            Vector3 dir = (_desiredLookAt - transform.position).normalized;
            if (dir.sqrMagnitude > 0.001f)
            {
                Quaternion targetRot = Quaternion.LookRotation(dir, Vector3.up);
                transform.rotation = Quaternion.Slerp(transform.rotation, targetRot, Time.deltaTime * smoothSpeed);
            }
        }

        public void SetFrontView()
        {
            Vector3 center = targetPivot ? targetPivot.position : new Vector3(0f, 0.8f, 0f);
            _desiredLookAt = center;
            _desiredPosition = center + new Vector3(0f, 0.1f, 3.0f);
        }

        public void SetRearView()
        {
            Vector3 center = targetPivot ? targetPivot.position : new Vector3(0f, 0.8f, 0f);
            _desiredLookAt = center;
            _desiredPosition = center + new Vector3(0f, 0.1f, -3.0f);
        }

        public void FocusOnOrgan(Transform organTransform, float distance = 0.85f)
        {
            if (organTransform == null) return;
            _desiredLookAt = organTransform.position;
            _desiredPosition = organTransform.position + new Vector3(0.25f, 0.15f, distance);
        }

        public void ResetCamera()
        {
            Vector3 center = targetPivot ? targetPivot.position : new Vector3(0f, 0.8f, 0f);
            _desiredLookAt = center;
            _desiredPosition = center + defaultOffset;
        }
    }
}
