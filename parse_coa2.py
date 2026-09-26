import json
import re

def extract_json(filepath):
    with open(filepath, 'r') as f:
        raw = f.read()
    outer = json.loads(raw)
    content = outer if isinstance(outer, str) else raw
    open_matches = list(re.finditer(r'<untrusted-data-[a-f0-9-]+>', content))
    if len(open_matches) >= 2:
        start = open_matches[1].end()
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

# Check for root-level tax lines (sub_order = null)
root_tax = [t for t in taxlines_data if t.get('sub_order') is None]
print(f"Root-level tax lines (sub_order=null): {len(root_tax)}")
for t in root_tax:
    print(f"  {t['account_number']}: sole={t.get('tax_line_sole_prop')}, s={t.get('tax_line_s_corp')}, part={t.get('tax_line_partnership')}, c={t.get('tax_line_c_corp')}, pers={t.get('tax_line_personal')}, ded={t.get('deductible_pct')}, review={t.get('needs_cpa_review')}")

# All non-null tax lines
non_null_tax = [t for t in taxlines_data if any(t.get(f'tax_line_{et}') is not None for et in ['sole_prop','s_corp','partnership','c_corp','personal'])]
print(f"\nAll tax lines with non-null mapping: {len(non_null_tax)}")
for t in non_null_tax:
    print(f"  {t['account_number']} sub={t.get('sub_order')}: sole={t.get('tax_line_sole_prop')}, s={t.get('tax_line_s_corp')}, part={t.get('tax_line_partnership')}, c={t.get('tax_line_c_corp')}, pers={t.get('tax_line_personal')}, ded={t.get('deductible_pct')}, review={t.get('needs_cpa_review')}")

# All non-null deductible
non_null_ded = [t for t in taxlines_data if t.get('deductible_pct') is not None]
print(f"\nAll tax lines with non-null deductible_pct: {len(non_null_ded)}")
for t in non_null_ded:
    print(f"  {t['account_number']} sub={t.get('sub_order')}: ded={t.get('deductible_pct')}")

# needs_cpa_review = true
cpa_review = [t for t in taxlines_data if t.get('needs_cpa_review') == True]
print(f"\nTax lines with needs_cpa_review=true: {len(cpa_review)}")
for t in cpa_review:
    print(f"  {t['account_number']} sub={t.get('sub_order')}")

# Check if any roots have sub_order in tax view (should be null for roots)
print(f"\n--- Tax line sub_order values ---")
sub_orders = set()
for t in taxlines_data:
    sub_orders.add(t.get('sub_order'))
print(f"Unique sub_orders: {sorted(sub_orders, key=lambda x: (x is not None, x))}")

# Count templates per root
from collections import Counter
template_counts = Counter(t['account_number'] for t in templates_data)
print(f"\n--- Templates per root account ---")
for acc_num in sorted(template_counts.keys()):
    print(f"  {acc_num}: {template_counts[acc_num]} templates")

# Count roots per section
root_section_counts = Counter(r['section'] for r in roots_data)
print(f"\n--- Roots per section ---")
for sec in sorted(root_section_counts.keys()):
    print(f"  {sec}: {root_section_counts[sec]}")

# Count templates per section (by joining with root)
root_section_map = {r['account_number']: r['section'] for r in roots_data}
template_section_counts = Counter()
for t in templates_data:
    sec = root_section_map.get(t['account_number'], 'unknown')
    template_section_counts[sec] += 1
print(f"\n--- Templates per section ---")
for sec in sorted(template_section_counts.keys()):
    print(f"  {sec}: {template_section_counts[sec]}")

# Check tax lines for accounts not in templates
template_keys = set((t['account_number'], t['sub_order']) for t in templates_data)
tax_keys = set((t['account_number'], t['sub_order']) for t in taxlines_data)
print(f"\n--- Tax lines not in templates: {len(tax_keys - template_keys)}")
for k in sorted(tax_keys - template_keys):
    print(f"  {k}")

# Check templates not in tax lines
print(f"\n--- Templates not in tax lines: {len(template_keys - tax_keys)}")
for k in sorted(template_keys - tax_keys):
    print(f"  {k}")

# Check root-level tax lines that match root account_numbers
root_acc_nums = set(r['account_number'] for r in roots_data)
print(f"\n--- Root account numbers in tax lines with sub_order=null: ---")
for t in taxlines_data:
    if t.get('sub_order') is None and t['account_number'] in root_acc_nums:
        print(f"  {t['account_number']}: {t.get('root_display_name')}")

# Check all root_display_names in tax lines
root_display_names = set(t.get('root_display_name') for t in taxlines_data)
print(f"\n--- Unique root_display_names in tax lines: {len(root_display_names)} ---")
for name in sorted(root_display_names, key=lambda x: (x is None, x)):
    print(f"  {name}")
