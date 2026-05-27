import { useState, useEffect } from 'react';
import { ShoppingBag, Star, Minus, Plus } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

export function SpendStarsDialog({ open, onOpenChange, onSpend, childName = '', starBalance = 0 }) {
  const [stars, setStars] = useState(1);
  const [itemName, setItemName] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setStars(1);
      setItemName('');
      setNote('');
    }
  }, [open]);

  const handleOpenChange = (val) => {
    if (!val) {
      setStars(1);
      setItemName('');
      setNote('');
    }
    onOpenChange(val);
  };

  const handleSpend = async () => {
    if (!itemName.trim()) return;
    setLoading(true);
    try {
      await onSpend(stars, itemName.trim(), note.trim() || null);
      handleOpenChange(false);
    } catch (err) {
      toast.error(err.message || 'Failed to spend stars');
    } finally {
      setLoading(false);
    }
  };

  const balanceAfter = starBalance - stars;
  const canAfford = stars <= starBalance;
  const canSubmit = itemName.trim().length > 0 && canAfford && stars >= 1;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-sm" onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-rose-500" />
            Spend Stars at a Store
          </DialogTitle>
          <DialogDescription>
            Instantly deduct stars from {childName}'s balance for something bought right now.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Current balance */}
          <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-yellow-50 border border-yellow-200">
            <span className="text-sm text-yellow-700 font-medium">Current balance</span>
            <div className="flex items-center gap-1">
              <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
              <span className="text-sm font-bold text-yellow-800">{starBalance} stars</span>
            </div>
          </div>

          {/* Item name */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">What did they get? <span className="text-red-500">*</span></Label>
            <Input
              placeholder="e.g. LEGO set at Target"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              className="text-sm"
              autoComplete="off"
            />
          </div>

          {/* Star amount stepper */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Stars to spend</Label>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-9 w-9"
                onClick={() => setStars(Math.max(1, stars - 1))}
                disabled={stars <= 1}
              >
                <Minus className="w-4 h-4" />
              </Button>
              <div className="flex items-center gap-2">
                <Star className="w-5 h-5 fill-yellow-400 text-yellow-400 flex-shrink-0" />
                <Input
                  type="number"
                  min={1}
                  max={starBalance}
                  value={stars}
                  onChange={(e) => {
                    const val = parseInt(e.target.value, 10);
                    if (!isNaN(val)) setStars(Math.min(starBalance, Math.max(1, val)));
                  }}
                  onFocus={(e) => e.target.select()}
                  className="w-16 text-center text-xl font-bold text-slate-800 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-9 w-9"
                onClick={() => setStars(Math.min(starBalance, stars + 1))}
                disabled={stars >= starBalance}
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>

            {/* Balance after preview */}
            <div className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm ${canAfford ? 'bg-slate-50 border border-slate-200' : 'bg-red-50 border border-red-200'}`}>
              <span className={canAfford ? 'text-slate-500' : 'text-red-600'}>Balance after</span>
              <div className="flex items-center gap-1">
                <Star className={`h-3.5 w-3.5 ${canAfford ? 'fill-slate-400 text-slate-400' : 'fill-red-400 text-red-400'}`} />
                <span className={`font-semibold ${canAfford ? 'text-slate-700' : 'text-red-600'}`}>
                  {balanceAfter} stars
                </span>
              </div>
            </div>
          </div>

          {/* Optional note */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Note (optional)</Label>
            <Textarea
              placeholder="Any extra details..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              className="resize-none text-sm"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button
            onClick={handleSpend}
            disabled={!canSubmit || loading}
            className="bg-rose-500 hover:bg-rose-600 text-white font-semibold shadow-md shadow-rose-200"
          >
            <ShoppingBag className="w-4 h-4 mr-2" />
            Spend {stars} {stars === 1 ? 'Star' : 'Stars'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
