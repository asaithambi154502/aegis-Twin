using System;
using System.Collections.Generic;

namespace AEGIS.API
{
    /// <summary>
    /// Canonical C# data contracts mirroring shared/digitalTwinContract.ts.
    /// All physiological, PK/PD, and ML computations remain on the Node.js/Python backend.
    /// </summary>
    [Serializable]
    public class PatientDigitalTwinDto
    {
        public string patientId;
        public string patientName;
        public int age;
        public string sex;
        public string timestamp;
        public ObservedTwinStateDto observedState;
        public EstimatedTwinStateDto estimatedState;
        public PredictedTwinStateDto predictedState;
        public SimulationResultDto simulatedState;
        public List<OrganStateDto> organStates;
        public string simulationId;
        public string modelVersion;
    }

    [Serializable]
    public class ObservedTwinStateDto
    {
        public string timestamp;
        public string source;
        public string provenance;
        public string dataQuality;
        public VitalsDto vitals;
    }

    [Serializable]
    public class VitalsDto
    {
        public float heartRate;
        public float systolic;
        public float diastolic;
        public float spo2;
        public float temperature;
        public float respRate;
        public float glucose;
    }

    [Serializable]
    public class EstimatedTwinStateDto
    {
        public string timestamp;
        public string estimatorVersion;
        public float meanArterialPressure;
        public float cardiacOutput;
        public float strokeVolume;
        public float systemicVascularResistance;
        public float ratePressureProduct;
    }

    [Serializable]
    public class PredictedTwinStateDto
    {
        public string timestamp;
        public float compositeRiskScore;
        public string compositeRiskLevel;
        public string disclaimer;
    }

    [Serializable]
    public class OrganStateDto
    {
        public string organId;
        public string organName;
        public string system;
        public HealthIndicatorDto healthIndicators;
        public string riskLevel;            // normal | warning | critical | insufficient_data
        public string visualisationStatus;  // green | amber | red | grey
        public string dataTimestamp;
        public string stateType;            // observed | estimated | simulated
    }

    [Serializable]
    public class HealthIndicatorDto
    {
        public string indicatorName;
        public float value;
        public string unit;
        public string referenceRange;
        public string formula;
        public string confidence;
        public string insufficientReason;
    }

    [Serializable]
    public class SimulationRequestDto
    {
        public string patientId;
        public string drugId;
        public float dose;
        public int horizonMinutes = 240;
    }

    [Serializable]
    public class SimulationResultDto
    {
        public string simulationId;
        public string patientId;
        public string drugId;
        public string drugName;
        public float dose;
        public string doseUnit;
        public int horizonMinutes;
        public List<int> timePoints;
        public List<float> concentrationValues;
        public List<SimulationTimePointDto> physiologicalResponses;
        public List<OrganImpactDto> organImpacts;
        public SimulationUncertaintyDto uncertainty;
        public List<string> evidenceReferences;
        public string modelVersion;
        public string scenarioClassification;
        public bool isHypothetical;
        public string createdAt;
    }

    [Serializable]
    public class SimulationTimePointDto
    {
        public int minute;
        public float heartRate;
        public float systolic;
        public float diastolic;
        public float meanArterialPressure;
        public float cardiacOutput;
        public float strokeVolume;
        public float systemicVascularResistance;
        public float drugPlasmaConc;
    }

    [Serializable]
    public class OrganImpactDto
    {
        public string organId;
        public string organName;
        public float baselineValue;
        public float simulatedValue;
        public float deltaAbsolute;
        public float deltaPercent;
        public string unit;
        public string visualisationStatus;
        public string rationale;
    }

    [Serializable]
    public class SimulationUncertaintyDto
    {
        public string method;
        public string confidenceInterval;
        public List<float> mapLowerBoundMmHg;
        public List<float> mapUpperBoundMmHg;
        public List<float> hrLowerBoundBpm;
        public List<float> hrUpperBoundBpm;
    }
}
