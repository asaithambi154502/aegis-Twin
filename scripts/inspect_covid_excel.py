import pandas as pd

df = pd.read_excel('data/raw/covid_mendeley/COVID-19 Database/COVID-19 Patients Inforamtion.xlsx', header=None)
print("Shape:", df.shape)
for r in range(min(5, len(df))):
    print(f"Row {r}:", df.iloc[r].dropna().tolist()[:10])

