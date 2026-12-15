#pragma once

#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "Interfaces/IHttpRequest.h"
#include "AegisDigitalTwinTypes.h"
#include "AegisRestClient.generated.h"

DECLARE_DYNAMIC_MULTICAST_DELEGATE_ThreeParams(FOnDigitalTwinReceived, const FString&, PatientId, const FAegisVitals&, ObservedVitals, const TArray<FAegisOrganState>&, OrganStates);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FOnSimulationReceived, const FString&, SimulationId, const TArray<FAegisSimulationPoint>&, Trajectory);

/**
 * Authenticated HTTP/JSON subsystem connecting Unreal Engine 5 to the AEGIS Node.js backend.
 */
UCLASS()
class AEGIS_API UAegisRestClient : public UGameInstanceSubsystem
{
    GENERATED_BODY()

public:
    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "AEGIS|Config")
    FString BaseUrl = TEXT("http://localhost:3000");

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "AEGIS|Config")
    FString ApiKey = TEXT("aegis-local-dev-key");

    UPROPERTY(BlueprintAssignable, Category = "AEGIS|Events")
    FOnDigitalTwinReceived OnDigitalTwinReceived;

    UPROPERTY(BlueprintAssignable, Category = "AEGIS|Events")
    FOnSimulationReceived OnSimulationReceived;

    UFUNCTION(BlueprintCallable, Category = "AEGIS|API")
    void FetchPatientDigitalTwin(const FString& PatientId);

    UFUNCTION(BlueprintCallable, Category = "AEGIS|API")
    void RunDrugSimulation(const FString& PatientId, const FString& DrugId, float Dose, int32 HorizonMinutes = 240);

private:
    void HandleDigitalTwinResponse(FHttpRequestPtr Request, FHttpResponsePtr Response, bool bWasSuccessful, FString PatientId);
    void HandleSimulationResponse(FHttpRequestPtr Request, FHttpResponsePtr Response, bool bWasSuccessful);
};
