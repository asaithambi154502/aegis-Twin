import pandas as pd

df = pd.read_excel('data/raw/covid_mendeley/COVID-19 Database/COVID-19 Patients Inforamtion.xlsx', header=1)
print("Columns in COVID dataset:")
for i, c in enumerate(df.columns):
    print(f"{i}: {c}")

print("\nCOVID Severity distribution:")
print(df['COVID-19 Severity level'].value_counts().sort_index())

