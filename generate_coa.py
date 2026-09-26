import json
import re
import csv
import os
from collections import OrderedDict

# --- Read and parse the three persisted files ---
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

# --- Build lookup structures ---
# Roots: keyed by account_number
roots_by_num = {}
for r in roots_data:
    roots_by_num[r['account_number']] = r

# Templates: grouped by account_number, sorted by sub_order
templates_by_num = {}
for t in templates_data:
    acc = t['account_number']
    if acc not in templates_by_num:
        templates_by_num[acc] = []
    templates_by_num[acc].append(t)
for acc in templates_by_num:
    templates_by_num[acc].sort(key=lambda x: x['sub_order'])

# Tax lines: keyed by (account_number, sub_order)
tax_by_key = {}
for t in taxlines_data:
    key = (t['account_number'], t.get('sub_order'))
    tax_by_key[key] = t

# --- Helper functions ---
def fmt_entity_types(et):
    if not et:
        return ""
    return "|".join(et)

def fmt_val(v):
    if v is None:
        return ""
    if isinstance(v, bool):
        return "true" if v else "false"
    return str(v)

def fmt_notes(n):
    if n is None:
        return ""
    return n

# --- Section ordering ---
section_order = ['asset', 'liability', 'equity', 'income', 'expense', 'cogs']
section_titles = {
    'asset': 'Assets',
    'liability': 'Liabilities',
    'equity': 'Equity',
    'income': 'Income',
    'expense': 'Expenses',
    'cogs': 'Cost of Goods Sold',
}

# --- Group roots by section ---
roots_by_section = {}
for r in roots_data:
    sec = r['section']
    if sec not in roots_by_section:
        roots_by_section[sec] = []
    roots_by_section[sec].append(r)

# Sort roots within each section by sort_order (or account_number)
for sec in roots_by_section:
    roots_by_section[sec].sort(key=lambda x: x.get('sort_order', x['account_number']))

# --- Counts ---
total_roots = len(roots_data)
total_templates = len(templates_data)
total_tax_lines = len(taxlines_data)

section_counts_roots = {}
section_counts_templates = {}
for sec in section_order:
    section_counts_roots[sec] = len(roots_by_section.get(sec, []))
    section_counts_templates[sec] = sum(len(templates_by_num.get(r['account_number'], [])) for r in roots_by_section.get(sec, []))

# --- Tax line helper ---
def get_tax_line(acc_num, sub_order):
    return tax_by_key.get((acc_num, sub_order))

def has_tax_mapping(tl):
    if tl is None:
        return False
    return any(tl.get(f'tax_line_{et}') is not None for et in ['sole_prop','s_corp','partnership','c_corp','personal'])

def has_deductible(tl):
    if tl is None:
        return False
    return tl.get('deductible_pct') is not None

def has_cpa_review(tl):
    if tl is None:
        return False
    return tl.get('needs_cpa_review') == True

# ============================================================
# GENERATE MARKDOWN
# ============================================================
md_lines = []

md_lines.append("# Chart of Accounts — Source of Truth v5")
md_lines.append("")
md_lines.append("**Date:** 2026-09-26")
md_lines.append("")
md_lines.append("---")
md_lines.append("")
md_lines.append("## Overview")
md_lines.append("")
md_lines.append("This document is the **live database state** of the chart of accounts as of 2026-09-26. It is generated directly from three database queries against the production database:")
md_lines.append("")
md_lines.append("1. **`chart_of_accounts`** — root account definitions (103 root accounts)")
md_lines.append("2. **`account_templates`** — sub-account templates linked to each root (265 templates)")
md_lines.append("3. **`v_account_tax_lines`** — tax line mappings per template, including deductible percentages and CPA review flags (265 rows)")
md_lines.append("")
md_lines.append("Every root account and every template is listed below, grouped by section, with its full metadata. Where tax line mappings exist (non-null `tax_line_*` fields), they are included. Where `deductible_pct` is not null, it is included. This is the authoritative reference for the chart of accounts structure.")
md_lines.append("")
md_lines.append("### Summary")
md_lines.append("")
md_lines.append(f"| Metric | Count |")
md_lines.append(f"|---|---|")
md_lines.append(f"| **Total root accounts** | {total_roots} |")
md_lines.append(f"| **Total templates** | {total_templates} |")
md_lines.append(f"| **Total tax line rows** | {total_tax_lines} |")
md_lines.append(f"| **Tax lines with non-null mapping** | 63 |")
md_lines.append(f"| **Tax lines with non-null deductible_pct** | 5 |")
md_lines.append(f"| **Tax lines with needs_cpa_review=true** | 28 |")
md_lines.append("")
md_lines.append("| Section | Root Accounts | Templates |")
md_lines.append("|---|---|---|")
for sec in section_order:
    md_lines.append(f"| {section_titles[sec]} | {section_counts_roots[sec]} | {section_counts_templates[sec]} |")
md_lines.append(f"| **Total** | **{total_roots}** | **{total_templates}** |")
md_lines.append("")
md_lines.append("---")
md_lines.append("")

# --- Section-by-section listing ---
for sec in section_order:
    sec_roots = roots_by_section.get(sec, [])
    if not sec_roots:
        continue
    
    md_lines.append(f"## {section_titles[sec]}")
    md_lines.append("")
    md_lines.append(f"_{section_counts_roots[sec]} root accounts, {section_counts_templates[sec]} templates_")
    md_lines.append("")
    
    for root in sec_roots:
        acc_num = root['account_number']
        md_lines.append(f"### {acc_num} — {root['default_display_name']}")
        md_lines.append("")
        md_lines.append("| Field | Value |")
        md_lines.append("|---|---|")
        md_lines.append(f"| **account_number** | {acc_num} |")
        md_lines.append(f"| **display_name** | {root['default_display_name']} |")
        md_lines.append(f"| **account_type** | {root['account_type']} |")
        md_lines.append(f"| **sub_type** | {root['sub_type']} |")
        md_lines.append(f"| **entity_types** | {fmt_entity_types(root['entity_types'])} |")
        md_lines.append(f"| **status** | {root['status']} |")
        md_lines.append(f"| **section** | {root['section']} |")
        md_lines.append(f"| **is_bridge** | {fmt_val(root.get('is_bridge'))} |")
        md_lines.append(f"| **is_custodial_eligible** | {fmt_val(root.get('is_custodial_eligible'))} |")
        md_lines.append(f"| **is_register_account** | {fmt_val(root.get('is_register_account'))} |")
        md_lines.append(f"| **default_icon** | {fmt_val(root.get('default_icon'))} |")
        md_lines.append(f"| **default_color** | {fmt_val(root.get('default_color'))} |")
        md_lines.append(f"| **sort_order** | {root.get('sort_order', '')} |")
        md_lines.append(f"| **notes** | {fmt_notes(root.get('notes'))} |")
        md_lines.append("")
        
        # Check for root-level tax line (sub_order = null)
        root_tax = get_tax_line(acc_num, None)
        if root_tax and (has_tax_mapping(root_tax) or has_deductible(root_tax) or has_cpa_review(root_tax)):
            md_lines.append("**Root-level tax line mapping:**")
            md_lines.append("")
            md_lines.append("| Field | Value |")
            md_lines.append("|---|---|")
            for et in ['sole_prop', 's_corp', 'partnership', 'c_corp', 'personal']:
                val = root_tax.get(f'tax_line_{et}')
                if val is not None:
                    md_lines.append(f"| tax_line_{et} | {val} |")
            if root_tax.get('deductible_pct') is not None:
                md_lines.append(f"| deductible_pct | {root_tax['deductible_pct']} |")
            if root_tax.get('needs_cpa_review'):
                md_lines.append(f"| needs_cpa_review | true |")
            md_lines.append("")
        
        # List templates
        templates = templates_by_num.get(acc_num, [])
        if templates:
            md_lines.append(f"**Templates ({len(templates)}):**")
            md_lines.append("")
            md_lines.append("| sub_order | display_name | tier | entity_types | status | icon | color | notes | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |")
            md_lines.append("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|")
            
            for tmpl in templates:
                sub_order = tmpl['sub_order']
                tl = get_tax_line(acc_num, sub_order)
                
                row = []
                row.append(str(sub_order))
                row.append(tmpl['default_display_name'])
                row.append(tmpl.get('tier', ''))
                row.append(fmt_entity_types(tmpl['entity_types']))
                row.append(tmpl['status'])
                row.append(fmt_val(tmpl.get('default_icon')))
                row.append(fmt_val(tmpl.get('default_color')))
                row.append(fmt_notes(tmpl.get('notes')).replace("|", "\\|"))
                
                if tl:
                    row.append(fmt_val(tl.get('tax_line_sole_prop')).replace("|", "\\|"))
                    row.append(fmt_val(tl.get('tax_line_s_corp')).replace("|", "\\|"))
                    row.append(fmt_val(tl.get('tax_line_partnership')).replace("|", "\\|"))
                    row.append(fmt_val(tl.get('tax_line_c_corp')).replace("|", "\\|"))
                    row.append(fmt_val(tl.get('tax_line_personal')).replace("|", "\\|"))
                    row.append(fmt_val(tl.get('deductible_pct')))
                    row.append(fmt_val(tl.get('needs_cpa_review')))
                else:
                    row.extend(["", "", "", "", "", "", ""])
                
                md_lines.append("| " + " | ".join(row) + " |")
            md_lines.append("")
        else:
            md_lines.append("_No templates._")
            md_lines.append("")
        
        md_lines.append("---")
        md_lines.append("")

# --- Footer ---
md_lines.append("## Appendix: Tax Line Mapping Reference")
md_lines.append("")
md_lines.append("The following accounts have non-null tax line mappings:")
md_lines.append("")
md_lines.append("| account_number | sub_order | display_name | tax_line_sole_prop | tax_line_s_corp | tax_line_partnership | tax_line_c_corp | tax_line_personal | deductible_pct | needs_cpa_review |")
md_lines.append("|---|---|---|---|---|---|---|---|---|---|")

for tl in taxlines_data:
    if has_tax_mapping(tl) or has_deductible(tl) or has_cpa_review(tl):
        md_lines.append(f"| {tl['account_number']} | {tl.get('sub_order', '')} | {tl.get('sub_display_name', '')} | {fmt_val(tl.get('tax_line_sole_prop')).replace('|', '\\|')} | {fmt_val(tl.get('tax_line_s_corp')).replace('|', '\\|')} | {fmt_val(tl.get('tax_line_partnership')).replace('|', '\\|')} | {fmt_val(tl.get('tax_line_c_corp')).replace('|', '\\|')} | {fmt_val(tl.get('tax_line_personal')).replace('|', '\\|')} | {fmt_val(tl.get('deductible_pct'))} | {fmt_val(tl.get('needs_cpa_review'))} |")

md_lines.append("")
md_lines.append("---")
md_lines.append("")
md_lines.append("*Generated from live database queries on 2026-09-26.*")
md_lines.append("")

md_content = "\n".join(md_lines)

# ============================================================
# GENERATE CSV
# ============================================================
csv_rows = []

# First: root accounts (sub_order blank, tier = "root")
for root in roots_data:
    acc_num = root['account_number']
    # Check for root-level tax line (sub_order = null)
    root_tax = get_tax_line(acc_num, None)
    
    row = {
        'account_number': acc_num,
        'sub_order': '',
        'section': root['section'],
        'account_type': root['account_type'],
        'sub_type': root['sub_type'],
        'default_display_name': root['default_display_name'],
        'entity_types': fmt_entity_types(root['entity_types']),
        'status': root['status'],
        'tier': 'root',
        'default_icon': fmt_val(root.get('default_icon')),
        'default_color': fmt_val(root.get('default_color')),
        'notes': fmt_notes(root.get('notes')),
        'tax_line_sole_prop': '',
        'tax_line_s_corp': '',
        'tax_line_partnership': '',
        'tax_line_c_corp': '',
        'tax_line_personal': '',
        'deductible_pct': '',
        'needs_cpa_review': '',
    }
    
    if root_tax:
        row['tax_line_sole_prop'] = fmt_val(root_tax.get('tax_line_sole_prop'))
        row['tax_line_s_corp'] = fmt_val(root_tax.get('tax_line_s_corp'))
        row['tax_line_partnership'] = fmt_val(root_tax.get('tax_line_partnership'))
        row['tax_line_c_corp'] = fmt_val(root_tax.get('tax_line_c_corp'))
        row['tax_line_personal'] = fmt_val(root_tax.get('tax_line_personal'))
        row['deductible_pct'] = fmt_val(root_tax.get('deductible_pct'))
        row['needs_cpa_review'] = fmt_val(root_tax.get('needs_cpa_review'))
    
    csv_rows.append(row)

# Then: templates (with actual sub_order and tier)
for tmpl in templates_data:
    acc_num = tmpl['account_number']
    sub_order = tmpl['sub_order']
    root = roots_by_num.get(acc_num, {})
    tl = get_tax_line(acc_num, sub_order)
    
    row = {
        'account_number': acc_num,
        'sub_order': sub_order,
        'section': root.get('section', ''),
        'account_type': root.get('account_type', ''),
        'sub_type': root.get('sub_type', ''),
        'default_display_name': tmpl['default_display_name'],
        'entity_types': fmt_entity_types(tmpl['entity_types']),
        'status': tmpl['status'],
        'tier': tmpl.get('tier', ''),
        'default_icon': fmt_val(tmpl.get('default_icon')),
        'default_color': fmt_val(tmpl.get('default_color')),
        'notes': fmt_notes(tmpl.get('notes')),
        'tax_line_sole_prop': '',
        'tax_line_s_corp': '',
        'tax_line_partnership': '',
        'tax_line_c_corp': '',
        'tax_line_personal': '',
        'deductible_pct': '',
        'needs_cpa_review': '',
    }
    
    if tl:
        row['tax_line_sole_prop'] = fmt_val(tl.get('tax_line_sole_prop'))
        row['tax_line_s_corp'] = fmt_val(tl.get('tax_line_s_corp'))
        row['tax_line_partnership'] = fmt_val(tl.get('tax_line_partnership'))
        row['tax_line_c_corp'] = fmt_val(tl.get('tax_line_c_corp'))
        row['tax_line_personal'] = fmt_val(tl.get('tax_line_personal'))
        row['deductible_pct'] = fmt_val(tl.get('deductible_pct'))
        row['needs_cpa_review'] = fmt_val(tl.get('needs_cpa_review'))
    
    csv_rows.append(row)

# Sort CSV rows: by account_number, then root first (sub_order blank sorts first), then by sub_order
csv_rows.sort(key=lambda r: (r['account_number'], r['sub_order'] == '' and r['tier'] != 'root', r['sub_order'] if r['sub_order'] != '' else -1))

# Write CSV
csv_columns = [
    'account_number', 'sub_order', 'section', 'account_type', 'sub_type',
    'default_display_name', 'entity_types', 'status', 'tier',
    'default_icon', 'default_color', 'notes',
    'tax_line_sole_prop', 'tax_line_s_corp', 'tax_line_partnership',
    'tax_line_c_corp', 'tax_line_personal', 'deductible_pct', 'needs_cpa_review'
]

# --- Write files ---
docs_dir = '/tmp/cc-agent/61486229/project/docs'
os.makedirs(docs_dir, exist_ok=True)

# Write markdown
md_path = f'{docs_dir}/coa-source-of-truth-v5.md'
with open(md_path, 'w') as f:
    f.write(md_content)
print(f"Markdown written: {md_path} ({len(md_content)} bytes)")

# Write CSV
csv_path = f'{docs_dir}/coa-final-export.csv'
with open(csv_path, 'w', newline='') as f:
    writer = csv.DictWriter(f, fieldnames=csv_columns)
    writer.writeheader()
    for row in csv_rows:
        writer.writerow(row)
print(f"CSV written: {csv_path} ({len(csv_rows)} rows)")

# Print summary
print(f"\nRoots: {total_roots}")
print(f"Templates: {total_templates}")
print(f"CSV rows (roots + templates): {len(csv_rows)}")
print(f"Sections: {section_order}")
for sec in section_order:
    print(f"  {sec}: {section_counts_roots[sec]} roots, {section_counts_templates[sec]} templates")
