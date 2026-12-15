#include "AegisTransparentSkinComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Materials/MaterialInstanceDynamic.h"

void UAegisTransparentSkinComponent::ApplySkinToMesh(UStaticMeshComponent* SkinMesh)
{
    if (!SkinMesh) return;

    if (SkinMode == EAegisSkinMode::InternalAnatomy)
    {
        SkinMesh->SetVisibility(false, true);
        return;
    }

    SkinMesh->SetVisibility(true, true);
    UMaterialInstanceDynamic* DynMat = SkinMesh->CreateAndSetMaterialInstanceDynamic(0);
    if (DynMat)
    {
        const float EffectiveOpacity = (SkinMode == EAegisSkinMode::NormalSkin) ? 1.0f : FMath::Clamp(SkinOpacity, 0.05f, 0.95f);
        DynMat->SetScalarParameterValue(TEXT("SkinOpacity"), EffectiveOpacity);
    }
}
