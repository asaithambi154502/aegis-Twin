#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "AegisTransparentSkinComponent.generated.h"

UENUM(BlueprintType)
enum class EAegisSkinMode : uint8
{
    NormalSkin          UMETA(DisplayName = "Mode A - Normal Skin"),
    SemiTransparentSkin UMETA(DisplayName = "Mode B - Semi-Transparent Skin"),
    InternalAnatomy     UMETA(DisplayName = "Mode C - Internal Anatomy")
};

/**
 * Controls outer skin visibility and dynamic material opacity for Unreal Engine 5.
 * Serves as C++ base for BP_TransparentSkinController.
 */
UCLASS(ClassGroup=(AEGIS), meta=(BlueprintSpawnableComponent))
class AEGIS_API UAegisTransparentSkinComponent : public UActorComponent
{
    GENERATED_BODY()

public:
    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "AEGIS|Skin")
    EAegisSkinMode SkinMode = EAegisSkinMode::SemiTransparentSkin;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category = "AEGIS|Skin", meta=(ClampMin="0.05", ClampMax="0.95"))
    float SkinOpacity = 0.32f;

    UFUNCTION(BlueprintCallable, Category = "AEGIS|Skin")
    void ApplySkinToMesh(UStaticMeshComponent* SkinMesh);
};
