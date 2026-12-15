# 05. Dataset Provenance

| Task | Dataset & Citation / URL | Local Path | Raw Count | Exclusions & Final Count | Features |
|---|---|---|---|---|---|
| **P001** | UCI Heart Disease (Cleveland, Detrano et al. 1989) `archive.ics.uci.edu/dataset/45` | `dataset/p001_cardiovascular_uci/processed.cleveland.data` | 303 | None (`N=303`: `139` pos / `164` neg) | 13 clinical/ECG features |
| **P002** | Mendeley COVID-19 Clinical Severity (`DOI: 10.17632/cy8b8kvfdf.2`) | `dataset/raw/covid_mendeley/COVID-19 Database/COVID-19 Patients Inforamtion.xlsx` | 51 rows | Drop 1 note row -> `N=50` (`33` severe `>=3.0` / `17` non-severe) | 17 admission features |
| **P003** | UCI Diabetes 130-US Hospitals (1999–2008, Strack et al. 2014) `archive.ics.uci.edu/dataset/296` | `dataset/p003_diabetes_uci/diabetic_data.csv` | 101,766 (71,518 pts) | Exclude terminal/hospice `[11,19,20,21]` (`100,114`), sample `20,000` pts (`seed=42`) -> `28,445` (`3,130` `<30` pos `11.00%`) | 8 numeric + 7 categorical |
| **P004** | VitalDB Intraoperative Telemetry (`vitaldb.net`, Lee et al. 2022) | `dataset/vitaldb_hypotension.csv` | 7,793 rows (20 pts) | No additional exclusions (`5,884` train / `1,909` test) | 8 vital-derived features |
| **Mode B** | VitalDB Case 1069 Playback | `engine/dataModes.ts` L252–283 | 30 points | Embedded 5s-interval array (`t=0..145s`) | 7 vitals |
