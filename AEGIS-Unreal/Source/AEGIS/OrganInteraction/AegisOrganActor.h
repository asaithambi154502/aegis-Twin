#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "DataIntegration/AegisDigitalTwinTypes.h"
#include "AegisOrganActor.generated.h"

/**
 * Interactive Unreal Engine 5 organ actor supporting line-trace selection,
 * isolation mode, dynamic material status coloring, and Niagara perfusion VFX.
 */
UCLASS(Blueprintable)
class AEGIS_API AAegisOrganActor : public AActor
{
    GENERATED_BODY()

public:
    AAegisOrganActor();

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "AEGIS|Organ")
    FString OrganId;

    UPROPERTY(VisibleAnywhere, BlueprintReadOnly, Category = "AEGIS|Organ")
    UStaticMeshComponent* OrganMesh;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Organ")
    FAegisOrganState CurrentState;

    UFUNCTION(BlueprintCallable, Category = "AEGIS|Organ")
    void ApplyOrganState(const FAegisOrganState& NewState);

    UFUNCTION(BlueprintCallable, Category = "AEGIS|Organ")
    void SetIsolationMode(bool bVisible, bool bHighlighted);

    static FLinearColor StatusToLinearColor(const FString& VisualisationStatus);
};
