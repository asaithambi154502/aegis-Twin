#include "AegisOrganActor.h"
#include "Components/StaticMeshComponent.h"
#include "Materials/MaterialInstanceDynamic.h"

AAegisOrganActor::AAegisOrganActor()
{
    PrimaryActorTick.bCanEverTick = true;
    OrganMesh = CreateDefaultSubobject<UStaticMeshComponent>(TEXT("OrganMesh"));
    RootComponent = OrganMesh;
}

void AAegisOrganActor::ApplyOrganState(const FAegisOrganState& NewState)
{
    CurrentState = NewState;
    if (!OrganMesh) return;

    UMaterialInstanceDynamic* DynMat = OrganMesh->CreateAndSetMaterialInstanceDynamic(0);
    if (DynMat)
    {
        const FLinearColor StatusColor = StatusToLinearColor(NewState.VisualisationStatus);
        DynMat->SetVectorParameterValue(TEXT("BaseStatusColor"), StatusColor);
        DynMat->SetScalarParameterValue(TEXT("EmissiveStrength"), NewState.VisualisationStatus == TEXT("grey") ? 0.1f : 0.8f);
    }
}

void AAegisOrganActor::SetIsolationMode(bool bVisible, bool bHighlighted)
{
    SetActorHiddenInGame(!bVisible);
    if (!OrganMesh) return;

    UMaterialInstanceDynamic* DynMat = Cast<UMaterialInstanceDynamic>(OrganMesh->GetMaterial(0));
    if (DynMat)
    {
        DynMat->SetScalarParameterValue(TEXT("HighlightBoost"), bHighlighted ? 2.0f : 1.0f);
    }
}

FLinearColor AAegisOrganActor::StatusToLinearColor(const FString& VisualisationStatus)
{
    if (VisualisationStatus == TEXT("green"))  return FLinearColor(0.06f, 0.73f, 0.51f); // #10b981
    if (VisualisationStatus == TEXT("amber"))  return FLinearColor(0.96f, 0.62f, 0.04f); // #f59e0b
    if (VisualisationStatus == TEXT("red"))    return FLinearColor(0.94f, 0.27f, 0.27f); // #ef4444
    return FLinearColor(0.39f, 0.45f, 0.55f); // #64748b (Insufficient Data)
}
