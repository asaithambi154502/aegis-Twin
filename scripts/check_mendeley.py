import re

with open('scripts/mendeley_sample.html', 'w', encoding='utf-8') as f_out:
    import urllib.request
    req = urllib.request.Request('https://data.mendeley.com/datasets/cy8b8kvfdf/2', headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req) as resp:
        content = resp.read().decode('utf-8', errors='ignore')
        f_out.write(content)

with open('scripts/mendeley_sample.html', 'r', encoding='utf-8') as f:
    html = f.read()

scripts = re.findall(r'<script[^>]*>(.*?)</script>', html, re.DOTALL)
print("Total scripts:", len(scripts))
for i, s in enumerate(scripts):
    if 'cy8b8kvfdf' in s or 'files' in s:
        print(f"Script {i} matches: length {len(s)}")
        # Look for file URLs or IDs
        file_ids = re.findall(r'[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}', s)
        if file_ids:
            print(f"UUIDs in script {i}:", set(file_ids))
