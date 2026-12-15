#pragma once

#include "CoreMinimal.h"
#include "AegisDigitalTwinTypes.generated.h"

USTRUCT(BlueprintType)
struct FAegisVitals
{
    GENERATED_BODY()

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Vitals")
    float HeartRate = 74.0f;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Vitals")
    float Systolic = 122.0f;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Vitals")
    float Diastolic = 78.0f;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Vitals")
    float SpO2 = 98.4f;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Vitals")
    float Temperature = 36.8f;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Vitals")
    float RespRate = 16.0f;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Vitals")
    float Glucose = 118.0f;
};

USTRUCT(BlueprintType)
struct FAegisOrganState
{
    GENERATED_BODY()

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Organs")
    FString OrganId;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Organs")
    FString OrganName;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Organs")
    FString SystemName;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Organs")
    FString IndicatorName;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Organs")
    float IndicatorValue = 0.0f;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Organs")
    bool bHasValue = false;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Organs")
    FString Unit;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Organs")
    FString RiskLevel; // normal | warning | critical | insufficient_data

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Organs")
    FString VisualisationStatus; // green | amber | red | grey

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Organs")
    FString StateType; // observed | estimated | simulated
};

USTRUCT(BlueprintType)
struct FAegisSimulationPoint
{
    GENERATED_BODY()

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Simulation")
    int32 Minute = 0;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Simulation")
    float HeartRate = 0.0f;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Simulation")
    float Systolic = 0.0f;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Simulation")
    float Diastolic = 0.0f;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Simulation")
    float MeanArterialPressure = 0.0f;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Simulation")
    float CardiacOutput = 0.0f;

    UPROPERTY(BlueprintReadOnly, Category = "AEGIS|Simulation")
    float DrugPlasmaConc = 0.0f;
};
