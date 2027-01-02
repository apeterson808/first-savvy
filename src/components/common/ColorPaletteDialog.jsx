/* eslint-disable react/prop-types */
import { useState } from 'react';
import { Copy, Check, Palette, Download } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

const CORE_COLORS = [
  { name: 'Sky Blue', hex: '#52A5CE', role: 'Primary — buttons, links, active states, focus rings', cssVar: '--sky-blue / --primary' },
  { name: 'Soft Green', hex: '#AACC96', role: 'Secondary / Accent — positive states, secondary buttons', cssVar: '--soft-green / --secondary' },
  { name: 'Forest Green', hex: '#25533F', role: 'Dark green — sidebar text, dark mode backgrounds, headings', cssVar: '--forest-green' },
  { name: 'Burgundy', hex: '#6D1F42', role: 'Destructive / Errors — delete confirmations, over-budget warnings', cssVar: '--burgundy / --destructive' },
];

const FULL_PALETTE = [
  { name: 'Soft Green', hex: '#AACC96', chart: 2, note: 'Light green for positive metrics' },
  { name: 'Forest Green', hex: '#25533F', chart: 12, note: 'Deep green for dark accents' },
  { name: 'Olive', hex: '#AFAB23', chart: 11, note: 'Muted yellow-green' },
  { name: 'Brown', hex: '#876029', chart: 10, note: 'Earthy brown for natural tones' },
  { name: 'Peach', hex: '#F4BEAE', chart: 6, note: 'Soft warm background' },
  { name: 'Pink', hex: '#FF7BAC', chart: 5, note: 'Bright accent pink' },
  { name: 'Burgundy', hex: '#6D1F42', chart: 9, note: 'Deep wine red' },
  { name: 'Yellow', hex: '#EFCE7B', chart: 4, note: 'Warm golden yellow' },
  { name: 'Orange', hex: '#EF6F3C', chart: 3, note: 'Vibrant orange for warnings' },
  { name: 'Sky Blue', hex: '#52A5CE', chart: 1, note: 'Primary brand blue' },
  { name: 'Light Blue', hex: '#B8CEE8', chart: 7, note: 'Soft pastel blue' },
  { name: 'Lavender', hex: '#D3B6D3', chart: 8, note: 'Muted soft purple' },
  { name: 'Soft Teal', hex: '#5B9EA6', chart: 13, note: 'Muted teal for info states' },
  { name: 'Terracotta', hex: '#E8857A', chart: 14, note: 'Warm earthy red' },
  { name: 'Plum', hex: '#5D3A5D', chart: 15, note: 'Deep muted purple' },
  { name: 'Sage', hex: '#8BA888', chart: 16, note: 'Greyish green for neutral states' },
  { name: 'Dusty Rose', hex: '#C08081', chart: 17, note: 'Muted pink-red' },
  { name: 'Slate', hex: '#7B8A8E', chart: 18, note: 'Neutral grey-blue for disabled states' },
  { name: 'Muted Gold', hex: '#C9A961', chart: 19, note: 'Subtle gold for premium accents' },
];

const SIDEBAR_COLORS = [
  { name: 'Navy', hex: '#2C4A6B', note: 'Side menu background — money and family modes' },
  { name: 'Lighter Navy', hex: '#3A5A7C', note: 'Selected menu item background / inner cards' },
  { name: 'Gold', hex: '#FFD666', note: 'Upgrade card accent on family side menu' },
];

const DARK_MODE = [
  { name: 'Background', hex: '#1a2e25', note: 'Page background' },
  { name: 'Card', hex: '#2d4a3e', note: 'Card background' },
  { name: 'Primary', hex: '#52A5CE', note: 'Same as light mode' },
  { name: 'Secondary', hex: '#25533F', note: 'Forest green' },
  { name: 'Destructive', hex: '#8E5470', note: 'Lighter burgundy' },
  { name: 'Border', hex: '#3d5a4e', note: 'Dark borders' },
];

function isLightColor(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.55;
}

function buildPrintableHTML() {
  const swatchCard = (c) => {
    const light = isLightColor(c.hex);
    return `
      <div class="swatch">
        <div class="swatch-color">
          <svg class="color-fill" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="40" fill="${c.hex}" /></svg>
          <span class="hex-badge" style="background:${light ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.2)'};color:${light ? '#1a1a1a' : '#fff'}">${c.hex}</span>
        </div>
        <div class="swatch-info">
          <div class="swatch-name">${c.name}</div>
          <div class="swatch-hex">${c.hex}</div>
          <div class="swatch-note">${c.note}</div>
        </div>
      </div>`;
  };

  const coreCard = (c) => {
    const light = isLightColor(c.hex);
    return `
      <div class="core-card">
        <svg class="core-swatch" viewBox="0 0 56 56" aria-hidden="true"><rect width="56" height="56" rx="8" fill="${c.hex}" /></svg>
        <div class="core-info">
          <div class="core-name">${c.name} <span class="core-hex">${c.hex}</span></div>
          <div class="core-role">${c.role}</div>
          <div class="core-var">CSS var: ${c.cssVar}</div>
        </div>
      </div>`;
  };

  const darkCard = (c) => `
    <div class="dark-card">
      <svg class="dark-swatch" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="6" fill="${c.hex}" /></svg>
      <div>
        <div class="dark-name">${c.name}</div>
        <div class="dark-hex">${c.hex}</div>
        <div class="dark-note">${c.note}</div>
      </div>
    </div>`;

  const sidebarCard = (c) => `
    <div class="sidebar-card">
      <svg class="sidebar-swatch" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="6" fill="${c.hex}" /></svg>
      <div>
        <div class="dark-name">${c.name}</div>
        <div class="dark-hex">${c.hex}</div>
        <div class="dark-note">${c.note}</div>
      </div>
    </div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>First Savvy - Color Palette</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; background: #fff; color: #1a1a1a; padding: 40px; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  h1 { font-size: 1.8rem; color: #25533F; margin-bottom: 4px; }
  .subtitle { font-size: 0.85rem; color: #6b7280; margin-bottom: 28px; }
  .section { margin-bottom: 32px; }
  .section-title { font-size: 1rem; font-weight: 700; color: #25533F; margin-bottom: 14px; padding-bottom: 6px; border-bottom: 2px solid #e5e7eb; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
  .core-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 12px; }
  .swatch { border-radius: 10px; overflow: hidden; border: 1px solid #e5e7eb; background: #fff; }
  .swatch-color { height: 80px; position: relative; display: flex; align-items: flex-end; justify-content: flex-end; padding: 8px; }
  .color-fill { position: absolute; inset: 0; width: 100%; height: 100%; }
  .hex-badge { padding: 3px 8px; border-radius: 5px; font-size: 11px; font-weight: 700; font-family: monospace; }
  .swatch-info { padding: 10px 12px; }
  .swatch-name { font-size: 13px; font-weight: 600; }
  .swatch-hex { font-size: 12px; color: #6b7280; font-family: monospace; }
  .swatch-note { font-size: 11px; color: #9ca3af; margin-top: 2px; }
  .core-card { display: flex; align-items: center; gap: 12px; border: 1px solid #e5e7eb; border-radius: 10px; padding: 12px; background: #fff; }
  .core-swatch { width: 56px; height: 56px; border-radius: 8px; flex-shrink: 0; }
  .core-name { font-size: 14px; font-weight: 600; }
  .core-hex { font-family: monospace; font-size: 12px; color: #6b7280; margin-left: 6px; }
  .core-role { font-size: 12px; color: #6b7280; margin-top: 2px; }
  .core-var { font-size: 11px; color: #9ca3af; margin-top: 2px; }
  .dark-section { background: #1a2e25; border-radius: 10px; padding: 20px; }
  .dark-section .section-title { color: #AACC96; border-bottom-color: #2d4a3e; }
  .dark-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; }
  .sidebar-section { background: #2c4a6b; border-radius: 10px; padding: 20px; }
  .sidebar-section .section-title { color: #dce6f0; border-bottom-color: #3a5a7c; }
  .sidebar-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; }
  .sidebar-card { display: flex; align-items: center; gap: 10px; border: 1px solid #3a5a7c; border-radius: 8px; padding: 10px; background: #3a5a7c; }
  .sidebar-swatch { width: 40px; height: 40px; border-radius: 6px; flex-shrink: 0; border: 1px solid rgba(255,255,255,0.25); }
  .dark-card { display: flex; align-items: center; gap: 10px; border: 1px solid #334a3e; border-radius: 8px; padding: 10px; background: #1e3329; }
  .dark-swatch { width: 40px; height: 40px; border-radius: 6px; flex-shrink: 0; }
  .dark-name { font-size: 13px; font-weight: 600; color: #e2e8f0; }
  .dark-hex { font-size: 11px; color: #94a3b8; font-family: monospace; }
  .dark-note { font-size: 11px; color: #64748b; }
  .notes { border: 1px solid #e5e7eb; border-radius: 10px; padding: 16px; background: #f8fafc; font-size: 12px; line-height: 1.6; color: #374151; }
  .notes strong { color: #1e293b; }
  .notes code { background: #e2e8f0; padding: 1px 5px; border-radius: 3px; font-family: monospace; font-size: 11px; }
  .footer { margin-top: 24px; padding-top: 16px; border-top: 1px solid #e5e7eb; font-size: 11px; color: #9ca3af; }
  @media print { body { padding: 20px; } .swatch, .core-card, .dark-card { break-inside: avoid; } }
</style>
</head>
<body>
  <h1>First Savvy - Color Palette</h1>
  <p class="subtitle">Reference for developers. All colors are defined as CSS variables in src/index.css and mapped in tailwind.config.js.</p>

  <div class="section">
    <div class="section-title">Core Theme Colors (Semantic Roles)</div>
    <div class="core-grid">
      ${CORE_COLORS.map(coreCard).join('')}
    </div>
  </div>

  <div class="section">
    <div class="section-title">Full Palette - 19 Colors</div>
    <div class="grid">
      ${FULL_PALETTE.map(swatchCard).join('')}
    </div>
  </div>

  <div class="section sidebar-section">
    <div class="section-title">Side Navigation Colors</div>
    <div class="sidebar-grid">
      ${SIDEBAR_COLORS.map(sidebarCard).join('')}
    </div>
  </div>

  <div class="section dark-section">
    <div class="section-title">Dark Mode Variants</div>
    <div class="dark-grid">
      ${DARK_MODE.map(darkCard).join('')}
    </div>
  </div>

  <div class="section">
    <div class="section-title">Developer Notes</div>
    <div class="notes">
      <p><strong>CSS Variables:</strong> HSL values in <code>:root</code> inside <code>src/index.css</code>. Hex fallbacks in <code>--clr-*</code> vars.</p>
      <p style="margin-top:6px"><strong>Tailwind:</strong> Use <code>bg-sky-blue</code>, <code>text-soft-green</code>, <code>border-burgundy</code>, or semantic <code>bg-primary</code>, <code>text-destructive</code>.</p>
      <p style="margin-top:6px"><strong>Charts:</strong> Use <code>chart-1</code> through <code>chart-19</code> or the <code>DEFAULT_COLORS</code> array.</p>
      <p style="margin-top:6px"><strong>Dark Mode:</strong> Toggle via <code>.dark</code> class on root. All custom colors have adjusted HSL values.</p>
    </div>
  </div>

  <div class="footer">First Savvy Color Palette Reference - Generated from tailwind.config.js and src/index.css</div>

  <script>
    window.onload = function() { window.print(); };
  </script>
</body>
</html>`;
}

function SwatchCard({ color, onCopy, copiedHex }) {
  const light = isLightColor(color.hex);
  return (
    <button
      onClick={() => onCopy(color.hex)}
      className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white text-left transition-all hover:shadow-md hover:border-slate-300"
    >
      <div
        className="flex h-20 items-end justify-end p-2"
        style={{ backgroundColor: color.hex }}
      >
        <span
          className="rounded-md px-2 py-1 font-mono text-[11px] font-bold"
          style={{
            backgroundColor: light ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.2)',
            color: light ? '#1a1a1a' : '#ffffff',
          }}
        >
          {color.hex}
        </span>
      </div>
      <div className="px-3 py-2.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-800">{color.name}</span>
          {copiedHex === color.hex ? (
            <Check className="h-3.5 w-3.5 text-green-600" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-slate-300 group-hover:text-slate-500" />
          )}
        </div>
        <p className="mt-0.5 text-xs text-slate-500">{color.note}</p>
      </div>
    </button>
  );
}

export default function ColorPaletteDialog({ open, onOpenChange }) {
  const [copiedHex, setCopiedHex] = useState('');

  const handleCopy = async (hex) => {
    try {
      await navigator.clipboard.writeText(hex);
      setCopiedHex(hex);
      toast.success(`Copied ${hex}`);
      setTimeout(() => setCopiedHex(''), 1500);
    } catch {
      toast.error('Could not copy to clipboard');
    }
  };

  const handleDownloadPDF = () => {
    const html = buildPrintableHTML();
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank');
    if (!win) {
      toast.error('Please allow popups to download the PDF');
      return;
    }
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl rounded-2xl p-6 sm:p-8">
        <DialogHeader className="flex-row items-center gap-3 space-y-0 text-left">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: '#52A5CE' }}>
            <Palette className="h-5 w-5 text-white" strokeWidth={2.2} />
          </div>
          <div className="flex-1">
            <DialogTitle className="text-lg font-semibold text-slate-900">
              Color Palette
            </DialogTitle>
            <DialogDescription className="mt-1 text-sm text-slate-500">
              Click any swatch to copy its hex code. All colors are defined in the theme files.
            </DialogDescription>
          </div>
          <Button
            onClick={handleDownloadPDF}
            className="shrink-0 gap-1.5 rounded-xl bg-[#2b8179] px-3.5 py-2 text-sm font-semibold hover:bg-[#236e67] shadow-none"
          >
            <Download className="h-4 w-4" />
            PDF
          </Button>
        </DialogHeader>

        {/* Core Theme Colors */}
        <div className="mt-4">
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-600">
            Core Theme Colors
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {CORE_COLORS.map((color) => {
              const light = isLightColor(color.hex);
              return (
                <button
                  key={color.name}
                  onClick={() => handleCopy(color.hex)}
                  className="group flex items-center gap-3 overflow-hidden rounded-xl border border-slate-200 bg-white p-3 text-left transition-all hover:shadow-md hover:border-slate-300"
                >
                  <div
                    className="h-14 w-14 shrink-0 rounded-lg"
                    style={{ backgroundColor: color.hex }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-800">{color.name}</span>
                      <span className="font-mono text-xs text-slate-500">{color.hex}</span>
                      {copiedHex === color.hex ? (
                        <Check className="h-3.5 w-3.5 text-green-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-slate-300 group-hover:text-slate-500" />
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{color.role}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">CSS var: {color.cssVar}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Full Palette */}
        <div className="mt-6">
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-600">
            Full Palette — 19 Colors
          </h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {FULL_PALETTE.map((color) => (
              <SwatchCard key={color.name} color={color} onCopy={handleCopy} copiedHex={copiedHex} />
            ))}
          </div>
        </div>

        {/* Side Navigation */}
        <div className="mt-6 rounded-xl p-5" style={{ backgroundColor: '#2c4a6b' }}>
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide" style={{ color: '#dce6f0' }}>
            Side Navigation
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {SIDEBAR_COLORS.map((item) => {
              const light = isLightColor(item.hex);
              return (
                <button
                  key={item.name}
                  onClick={() => handleCopy(item.hex)}
                  className="group flex items-center gap-3 rounded-lg p-3 text-left transition-all"
                  style={{ backgroundColor: '#3a5a7c', border: '1px solid #4a6a8c' }}
                >
                  <div
                    className="h-10 w-10 shrink-0 rounded-md"
                    style={{ backgroundColor: item.hex, border: '1px solid rgba(255,255,255,0.25)' }}
                  />
                  <div className="min-w-0">
                    <span className="flex items-center gap-1.5 text-sm font-semibold" style={{ color: '#e8eef5' }}>
                      {item.name}
                      {copiedHex === item.hex ? (
                        <Check className="h-3.5 w-3.5 text-green-300" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 opacity-40 group-hover:opacity-80" style={{ color: '#dce6f0' }} />
                      )}
                    </span>
                    <span className="block font-mono text-[11px]" style={{ color: '#b8c9dc' }}>{item.hex}</span>
                    <span className="block text-[11px]" style={{ color: '#9db4cc' }}>{item.note}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dark Mode */}
        <div className="mt-6 rounded-xl bg-slate-900 p-5">
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-300">
            Dark Mode Variants
          </h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {DARK_MODE.map((item) => (
              <button
                key={item.name}
                onClick={() => handleCopy(item.hex)}
                className="group flex items-center gap-3 rounded-lg border border-slate-700 bg-slate-800 p-3 text-left transition-all hover:border-slate-600"
              >
                <div
                  className="h-10 w-10 shrink-0 rounded-md"
                  style={{ backgroundColor: item.hex }}
                />
                <div className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-200">{item.name}</span>
                  <span className="block font-mono text-[11px] text-slate-400">{item.hex}</span>
                  <span className="block text-[11px] text-slate-500">{item.note}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Developer Notes */}
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h3 className="mb-2 text-sm font-bold text-slate-700">Developer Notes</h3>
          <ul className="space-y-1.5 text-xs leading-relaxed text-slate-600">
            <li><strong className="text-slate-700">CSS Variables:</strong> HSL values in <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono">:root</code> inside <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono">src/index.css</code>. Hex fallbacks in <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono">--clr-*</code> vars.</li>
            <li><strong className="text-slate-700">Tailwind:</strong> Use <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono">bg-sky-blue</code>, <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono">text-soft-green</code>, <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono">border-burgundy</code>, or semantic <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono">bg-primary</code>, <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono">text-destructive</code>.</li>
            <li><strong className="text-slate-700">Charts:</strong> Use <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono">chart-1</code> through <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono">chart-19</code> or the <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono">DEFAULT_COLORS</code> array.</li>
            <li><strong className="text-slate-700">Dark Mode:</strong> Toggle via <code className="rounded bg-slate-200 px-1.5 py-0.5 font-mono">.dark</code> class on root. All custom colors have adjusted HSL values.</li>
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
}
