with open('scripts/mendeley_sample.html', 'r', encoding='utf-8') as f:
    html = f.read()

idx = html.find('window.INITIAL_STATE = ')
if idx != -1:
    end_idx = html.find('</script>', idx)
    content = html[idx:end_idx]
    import json
    # Use raw_decode
    decoder = json.JSONDecoder()
    start_pos = len('window.INITIAL_STATE = ')
    obj, end_pos = decoder.raw_decode(content, start_pos)
    print("Decoded object successfully!")
    print("Files keys in state:", obj.get("files"))
    print("Dataset in state:", obj.get("dataset"))
