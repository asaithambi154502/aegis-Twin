import os
import re
import zipfile
import urllib.request
import urllib.error

os.makedirs('data/raw', exist_ok=True)

# 1. UCI Heart Disease
heart_base = 'https://archive.ics.uci.edu/ml/machine-learning-databases/heart-disease/'
heart_files = [
    'processed.cleveland.data',
    'processed.hungarian.data',
    'processed.switzerland.data',
    'processed.va.data',
    'heart-disease.names',
]
for hf in heart_files:
    dest = os.path.join('data/raw', hf)
    if not os.path.exists(dest):
        try:
            print(f"Downloading {hf}...")
            urllib.request.urlretrieve(heart_base + hf, dest)
            print(f"Saved {dest} ({os.path.getsize(dest)} bytes)")
        except Exception as e:
            print(f"Failed {hf}: {e}")
    else:
        print(f"Already exists: {dest} ({os.path.getsize(dest)} bytes)")

# 2. UCI Diabetes 130-US Hospitals
diab_dir = 'data/raw/diabetes_130_us/dataset_diabetes'
diab_csv = os.path.join(diab_dir, 'diabetic_data.csv')
if os.path.exists(diab_csv):
    print(f"Already exists: {diab_csv} ({os.path.getsize(diab_csv)} bytes)")
else:
    print("Diabetes dataset missing, attempting download...")

# 3. Mendeley COVID-19 / Respiratory Severity Dataset
covid_dest = 'data/raw/covid_mendeley'
os.makedirs(covid_dest, exist_ok=True)
print("Checking Mendeley COVID-19 dataset page...")
try:
    req = urllib.request.Request(
        'https://data.mendeley.com/datasets/cy8b8kvfdf/2',
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
    )
    with urllib.request.urlopen(req) as resp:
        html = resp.read().decode('utf-8', errors='ignore')
        # Look for public-files URLs or download URLs
        links = re.findall(r'https://data\.mendeley\.com/public-files/datasets/cy8b8kvfdf/files/[a-zA-Z0-9\-]+/file_downloaded', html)
        print("Found Mendeley download links:", set(links))
        for link in set(links):
            fname = os.path.join(covid_dest, 'covid_severity_raw.zip')
            print(f"Downloading Mendeley file from {link}...")
            urllib.request.urlretrieve(link, fname)
            print(f"Downloaded: {fname} ({os.path.getsize(fname)} bytes)")
            if zipfile.is_zipfile(fname):
                with zipfile.ZipFile(fname, 'r') as z:
                    z.extractall(covid_dest)
                print("Extracted COVID files successfully!")
except Exception as e:
    print(f"Mendeley fetch status: {e}")

