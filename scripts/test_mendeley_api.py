import urllib.request, json

test_urls = [
    'https://data.mendeley.com/api/datasets/cy8b8kvfdf/files',
    'https://data.mendeley.com/api/datasets/cy8b8kvfdf/2/files',
    'https://data.mendeley.com/public-files/datasets/cy8b8kvfdf/files',
    'https://data.mendeley.com/archived-files/datasets/cy8b8kvfdf/2',
]
for u in test_urls:
    try:
        req = urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json'})
        with urllib.request.urlopen(req) as resp:
            data = resp.read()
            print(f"Success {u}: length {len(data)}, type: {resp.headers.get_content_type()}")
            if 'json' in resp.headers.get_content_type():
                print(data[:300])
    except Exception as e:
        print(f"Failed {u}: {e}")

