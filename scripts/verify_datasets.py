import os
import pandas as pd
import numpy as np

print("=== 1. UCI Heart Disease ===")
heart_cols = ['age', 'sex', 'cp', 'trestbps', 'chol', 'fbs', 'restecg', 'thalach', 'exang', 'oldpeak', 'slope', 'ca', 'thal', 'num']
df_heart = pd.read_csv('data/raw/processed.cleveland.data', names=heart_cols, na_values='?')
print("Cleveland shape:", df_heart.shape)
print("Target distribution (0 to 4):", df_heart['num'].value_counts().to_dict())
# Binary target: 0 vs >0
df_heart['target'] = (df_heart['num'] > 0).astype(int)
print("Binary target distribution:", df_heart['target'].value_counts().to_dict())
print("Missing values per column:\n", df_heart.isnull().sum()[df_heart.isnull().sum() > 0])

print("\n=== 2. Mendeley COVID-19 Clinical Severity ===")
covid_path = 'data/raw/covid_mendeley/COVID-19 Database/COVID-19 Patients Inforamtion.xlsx'
if os.path.exists(covid_path):
    df_covid = pd.read_excel(covid_path)
    print("COVID shape:", df_covid.shape)
    print("COVID columns:", list(df_covid.columns[:15]))
    # Check severity column
    severity_cols = [c for c in df_covid.columns if 'severity' in c.lower() or 'level' in c.lower() or 'covid' in c.lower()]
    print("Candidate target columns:", severity_cols)
    if severity_cols:
        print("Target values:", df_covid[severity_cols[0]].value_counts(dropna=False).to_dict())
else:
    print("COVID path not found:", covid_path)

print("\n=== 3. UCI Diabetes 130-US Hospitals ===")
diab_path = 'data/raw/diabetes_130_us/dataset_diabetes/diabetic_data.csv'
if os.path.exists(diab_path):
    # Preview first 1000 rows
    df_diab = pd.read_csv(diab_path, nrows=5000)
    print("Diabetes shape (subset):", df_diab.shape)
    print("Readmitted values:", df_diab['readmitted'].value_counts().to_dict())
    print("Identifiers:", ['encounter_id', 'patient_nbr'])
else:
    print("Diabetes path not found:", diab_path)

