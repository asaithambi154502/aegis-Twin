import os
import zipfile
import urllib.request

dest_dir = 'data/raw/covid_mendeley'
os.makedirs(dest_dir, exist_ok=True)
dest_zip = os.path.join(dest_dir, 'COVID-19_Database.zip')

download_url = 'https://data.mendeley.com/public-files/datasets/cy8b8kvfdf/files/97047acc-daaa-45b9-81e5-1b7d81b498d5/file_downloaded'

print(f"Downloading from {download_url} to {dest_zip}...")
req = urllib.request.Request(download_url, headers={'User-Agent': 'Mozilla/5.0'})
with urllib.request.urlopen(req) as resp, open(dest_zip, 'wb') as f_out:
    data = resp.read()
    f_out.write(data)
    print(f"Downloaded {len(data)} bytes.")

if zipfile.is_zipfile(dest_zip):
    print("Extracting ZIP...")
    with zipfile.ZipFile(dest_zip, 'r') as z:
        z.extractall(dest_dir)
    print("Extracted successfully!")
    for root, dirs, files in os.walk(dest_dir):
        for f in files:
            print(os.path.join(root, f))

