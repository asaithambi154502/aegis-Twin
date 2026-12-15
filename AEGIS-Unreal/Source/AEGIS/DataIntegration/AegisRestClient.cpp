#include "AegisRestClient.h"
#include "HttpModule.h"
#include "Interfaces/IHttpResponse.h"
#include "Serialization/JsonSerializer.h"

void UAegisRestClient::FetchPatientDigitalTwin(const FString& PatientId)
{
    TSharedRef<IHttpRequest, ESPMode::ThreadSafe> Request = FHttpModule::Get().CreateRequest();
    Request->SetURL(FString::Printf(TEXT("%s/api/patients/%s/digital-twin"), *BaseUrl, *PatientId));
    Request->SetVerb(TEXT("GET"));
    Request->SetHeader(TEXT("x-aegis-api-key"), ApiKey);
    Request->SetHeader(TEXT("Accept"), TEXT("application/json"));
    Request->OnProcessRequestComplete().BindUObject(this, &UAegisRestClient::HandleDigitalTwinResponse, PatientId);
    Request->ProcessRequest();
}

void UAegisRestClient::RunDrugSimulation(const FString& PatientId, const FString& DrugId, float Dose, int32 HorizonMinutes)
{
    TSharedRef<IHttpRequest, ESPMode::ThreadSafe> Request = FHttpModule::Get().CreateRequest();
    Request->SetURL(FString::Printf(TEXT("%s/api/simulations"), *BaseUrl));
    Request->SetVerb(TEXT("POST"));
    Request->SetHeader(TEXT("Content-Type"), TEXT("application/json"));
    Request->SetHeader(TEXT("x-aegis-api-key"), ApiKey);

    TSharedPtr<FJsonObject> Payload = MakeShareable(new FJsonObject());
    Payload->SetStringField(TEXT("patientId"), PatientId);
    Payload->SetStringField(TEXT("drugId"), DrugId);
    Payload->SetNumberField(TEXT("dose"), Dose);
    Payload->SetNumberField(TEXT("horizonMinutes"), HorizonMinutes);

    FString Body;
    TSharedRef<TJsonWriter<>> Writer = TJsonWriterFactory<>::Create(&Body);
    FJsonSerializer::Serialize(Payload.ToSharedRef(), Writer);
    Request->SetContentAsString(Body);

    Request->OnProcessRequestComplete().BindUObject(this, &UAegisRestClient::HandleSimulationResponse);
    Request->ProcessRequest();
}

void UAegisRestClient::HandleDigitalTwinResponse(FHttpRequestPtr Request, FHttpResponsePtr Response, bool bWasSuccessful, FString PatientId)
{
    if (!bWasSuccessful || !Response.IsValid() || Response->GetResponseCode() != 200)
    {
        UE_LOG(LogTemp, Error, TEXT("[AEGIS UE5] Failed to fetch digital twin for %s"), *PatientId);
        return;
    }

    TSharedPtr<FJsonObject> Root;
    TSharedRef<TJsonReader<>> Reader = TJsonReaderFactory<>::Create(Response->GetContentAsString());
    if (!FJsonSerializer::Deserialize(Reader, Root) || !Root.IsValid()) return;

    FAegisVitals Vitals;
    const TSharedPtr<FJsonObject>* ObservedObj;
    if (Root->TryGetObjectField(TEXT("observedState"), ObservedObj))
    {
        const TSharedPtr<FJsonObject>* VitalsObj;
        if ((*ObservedObj)->TryGetObjectField(TEXT("vitals"), VitalsObj))
        {
            (*VitalsObj)->TryGetNumberField(TEXT("heartRate"), Vitals.HeartRate);
            (*VitalsObj)->TryGetNumberField(TEXT("systolic"), Vitals.Systolic);
            (*VitalsObj)->TryGetNumberField(TEXT("diastolic"), Vitals.Diastolic);
            (*VitalsObj)->TryGetNumberField(TEXT("spo2"), Vitals.SpO2);
            (*VitalsObj)->TryGetNumberField(TEXT("temperature"), Vitals.Temperature);
            (*VitalsObj)->TryGetNumberField(TEXT("respRate"), Vitals.RespRate);
            (*VitalsObj)->TryGetNumberField(TEXT("glucose"), Vitals.Glucose);
        }
    }

    TArray<FAegisOrganState> Organs;
    const TArray<TSharedPtr<FJsonValue>>* OrganArray;
    if (Root->TryGetArrayField(TEXT("organStates"), OrganArray))
    {
        for (const auto& Val : *OrganArray)
        {
            TSharedPtr<FJsonObject> Obj = Val->AsObject();
            if (!Obj.IsValid()) continue;

            FAegisOrganState State;
            Obj->TryGetStringField(TEXT("organId"), State.OrganId);
            Obj->TryGetStringField(TEXT("organName"), State.OrganName);
            Obj->TryGetStringField(TEXT("system"), State.SystemName);
            Obj->TryGetStringField(TEXT("riskLevel"), State.RiskLevel);
            Obj->TryGetStringField(TEXT("visualisationStatus"), State.VisualisationStatus);
            Obj->TryGetStringField(TEXT("stateType"), State.StateType);

            const TSharedPtr<FJsonObject>* IndObj;
            if (Obj->TryGetObjectField(TEXT("healthIndicators"), IndObj))
            {
                (*IndObj)->TryGetStringField(TEXT("indicatorName"), State.IndicatorName);
                (*IndObj)->TryGetStringField(TEXT("unit"), State.Unit);
                double ValNum = 0.0;
                if ((*IndObj)->TryGetNumberField(TEXT("value"), ValNum))
                {
                    State.IndicatorValue = static_cast<float>(ValNum);
                    State.bHasValue = true;
                }
            }
            Organs.Add(State);
        }
    }

    OnDigitalTwinReceived.Broadcast(PatientId, Vitals, Organs);
}

void UAegisRestClient::HandleSimulationResponse(FHttpRequestPtr Request, FHttpResponsePtr Response, bool bWasSuccessful)
{
    if (!bWasSuccessful || !Response.IsValid() || Response->GetResponseCode() < 200 || Response->GetResponseCode() >= 300)
    {
        UE_LOG(LogTemp, Error, TEXT("[AEGIS UE5] Simulation request failed"));
        return;
    }

    TSharedPtr<FJsonObject> Root;
    TSharedRef<TJsonReader<>> Reader = TJsonReaderFactory<>::Create(Response->GetContentAsString());
    if (!FJsonSerializer::Deserialize(Reader, Root) || !Root.IsValid()) return;

    FString SimId;
    Root->TryGetStringField(TEXT("simulationId"), SimId);

    TArray<FAegisSimulationPoint> Trajectory;
    const TArray<TSharedPtr<FJsonValue>>* RespArray;
    if (Root->TryGetArrayField(TEXT("physiologicalResponses"), RespArray))
    {
        for (const auto& Val : *RespArray)
        {
            TSharedPtr<FJsonObject> Obj = Val->AsObject();
            if (!Obj.IsValid()) continue;

            FAegisSimulationPoint Pt;
            Obj->TryGetNumberField(TEXT("minute"), Pt.Minute);
            Obj->TryGetNumberField(TEXT("heartRate"), Pt.HeartRate);
            Obj->TryGetNumberField(TEXT("systolic"), Pt.Systolic);
            Obj->TryGetNumberField(TEXT("diastolic"), Pt.Diastolic);
            Obj->TryGetNumberField(TEXT("meanArterialPressure"), Pt.MeanArterialPressure);
            Obj->TryGetNumberField(TEXT("cardiacOutput"), Pt.CardiacOutput);
            Obj->TryGetNumberField(TEXT("drugPlasmaConc"), Pt.DrugPlasmaConc);
            Trajectory.Add(Pt);
        }
    }

    OnSimulationReceived.Broadcast(SimId, Trajectory);
}
