/* eslint-disable react/prop-types */
import { useState } from 'react';
import { Copy, Check, Palette } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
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

function isLightColor(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.55;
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl rounded-2xl p-6 sm:p-8">
        <DialogHeader className="flex-row items-center gap-3 space-y-0 text-left">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: '#52A5CE' }}>
            <Palette className="h-5 w-5 text-white" strokeWidth={2.2} />
          </div>
          <div>
            <DialogTitle className="text-lg font-semibold text-slate-900">
              Color Palette
            </DialogTitle>
            <DialogDescription className="mt-1 text-sm text-slate-500">
              Click any swatch to copy its hex code. All colors are defined in the theme files.
            </DialogDescription>
          </div>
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

        {/* Dark Mode */}
        <div className="mt-6 rounded-xl bg-slate-900 p-5">
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-300">
            Dark Mode Variants
          </h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              { name: 'Background', hsl: 'hsl(152 37% 10%)', hex: '#1a2e25', note: 'Page background' },
              { name: 'Card', hsl: 'hsl(152 37% 15%)', hex: '#2d4a3e', note: 'Card background' },
              { name: 'Primary', hsl: 'hsl(201 52% 56%)', hex: '#52A5CE', note: 'Same as light mode' },
              { name: 'Secondary', hsl: 'hsl(152 37% 23%)', hex: '#25533F', note: 'Forest green' },
              { name: 'Destructive', hsl: 'hsl(330 55% 40%)', hex: '#8E5470', note: 'Lighter burgundy' },
              { name: 'Border', hsl: 'hsl(152 20% 25%)', hex: '#3d5a4e', note: 'Dark borders' },
            ].map((item) => (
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
