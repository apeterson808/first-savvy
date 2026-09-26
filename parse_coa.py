import json
import csv
import re
import os
from collections import OrderedDict

# --- Read and parse the three persisted files ---
def extract_json(filepath):
    with open(filepath, 'r') as f:
        raw = f.read()
    outer = json.loads(raw)  # This is a JSON string
    content = outer if isinstance(outer, str) else raw
    # Find all opening tag positions
    open_matches = list(re.finditer(r'<untrusted-data-[a-f0-9-]+>', content))
    if len(open_matches) >= 2:
        # The second occurrence is the actual opening tag
        start = open_matches[1].end()
        # Find closing tag after start
        close = re.search(r'</untrusted-data-[a-f0-9-]+>', content[start:])
        if close:
            end = start + close.start()
            json_str = content[start:end].strip()
        else:
            json_str = content[start:].strip()
    else:
        json_str = content.strip()
    return json.loads(json_str)

base = '/tmp/cc-agent/61486229/.v3/persisted-tool-results/v3-session'
roots_data = extract_json(f'{base}/call_0346ca161ced43a988800ba7.txt')
templates_data = extract_json(f'{base}/call_445ba8f1b73942ac9871a42b.txt')
taxlines_data = extract_json(f'{base}/call_431ac99d1a78498593555a23.txt')

print(f"Roots: {len(roots_data)}")
print(f"Templates: {len(templates_data)}")
print(f"Tax lines: {len(taxlines_data)}")

# Show sample structures
print("\n--- Root sample (first) ---")
print(json.dumps(roots_data[0], indent=2))
print("\n--- Template sample (first) ---")
print(json.dumps(templates_data[0], indent=2))
print("\n--- Tax line sample (first) ---")
print(json.dumps(taxlines_data[0], indent=2))

# Show all root account_numbers and sections
print("\n--- All roots ---")
for r in roots_data:
    print(f"  {r['account_number']}: {r.get('section','?')} / {r.get('default_display_name','?')} / type={r.get('account_type','?')} / sub={r.get('sub_type','?')}")

# Show all unique sections
sections = sorted(set(r.get('section','') for r in roots_data))
print(f"\n--- Sections: {sections}")

# Show template keys
print(f"\n--- Template keys: {list(templates_data[0].keys())}")
print(f"--- Root keys: {list(roots_data[0].keys())}")
print(f"--- Tax line keys: {list(taxlines_data[0].keys())}")

# Check which tax lines have non-null values
non_null_tax = [t for t in taxlines_data if any(t.get(f'tax_line_{et}') is not None for et in ['sole_prop','s_corp','partnership','c_corp','personal'])]
print(f"\n--- Tax lines with non-null mapping: {len(non_null_tax)}")
for t in non_null_tax[:20]:
    print(f"  {t['account_number']} sub={t.get('sub_order')}: sole={t.get('tax_line_sole_prop')}, s={t.get('tax_line_s_corp')}, part={t.get('tax_line_partnership')}, c={t.get('tax_line_c_corp')}, pers={t.get('tax_line_personal')}, ded={t.get('deductible_pct')}")

non_null_deductible = [t for t in taxlines_data if t.get('deductible_pct') is not None]
print(f"\n--- Tax lines with non-null deductible_pct: {len(non_null_deductible)}")
for t in non_null_deductible[:20]:
    print(f"  {t['account_number']} sub={t.get('sub_order')}: ded={t.get('deductible_pct')}")
