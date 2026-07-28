import { useState, useEffect } from 'react';
import { Star, Minus, Plus } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { PICKER_ICON_MAP } from '@/components/common/AppearancePicker';
import { useIsMobile } from '@/hooks/use-mobile';

export function AwardStarsDialog({ open, onOpenChange, onAward, task = null, childName = '' }) {
  const [stars, setStars] = useState(task?.star_reward || 1);
  const [starsInput, setStarsInput] = useState(String(task?.star_reward || 1));
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (open) {
      const val = task?.star_reward || 1;
      setStars(val);
      setStarsInput(String(val));
      setNote('');
    }
  }, [open, task?.star_reward]);

  const handleOpenChange = (val) => {
    if (!val) {
      setStars(task?.star_reward || 1);
      setNote('');
    }
    onOpenChange(val);
  };

  const handleAward = async () => {
    setLoading(true);
    try {
      await onAward(stars, note || null);
      handleOpenChange(false);
    } finally {
      setLoading(false);
    }
  };

  const TaskIcon = task?.icon ? (PICKER_ICON_MAP[task.icon] || Star) : null;
  const title = task ? 'Award Stars for Task' : 'Award One-Time Stars';
  const description = task
    ? `Award stars to ${childName} for completing "${task.title}"`
    : `Award stars to ${childName} for something special`;

  const body = (
    <div className="space-y-4">
      {task && TaskIcon && (
        <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: task.color || '#52A5CE' }}
          >
            <TaskIcon className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="font-medium text-sm text-slate-800">{task.title}</p>
            {task.description && (
              <p className="text-xs text-slate-500">{task.description}</p>
            )}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <Label className="text-sm font-medium">Stars to award</Label>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-9 w-9"
            onClick={() => { const v = Math.max(1, stars - 1); setStars(v); setStarsInput(String(v)); }}
            disabled={stars <= 1}
          >
            <Minus className="w-4 h-4" />
          </Button>
          <div className="flex items-center gap-2">
            <Star className="w-5 h-5 fill-yellow-400 text-yellow-400 flex-shrink-0" />
            <Input
              type="number"
              min={1}
              max={500}
              value={starsInput}
              onChange={(e) => {
                setStarsInput(e.target.value);
                const val = parseInt(e.target.value, 10);
                if (!isNaN(val)) setStars(Math.min(500, Math.max(1, val)));
              }}
              onBlur={() => {
                const clamped = Math.min(500, Math.max(1, stars));
                setStars(clamped);
                setStarsInput(String(clamped));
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
            onClick={() => { const v = Math.min(500, stars + 1); setStars(v); setStarsInput(String(v)); }}
            disabled={stars >= 500}
          >
            <Plus className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-sm font-medium">
          {task ? 'Feedback (optional)' : 'What did they do? (optional)'}
        </Label>
        <Textarea
          placeholder={task ? 'Great job! Keep it up...' : 'Describe what they did to earn these stars...'}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          className="resize-none"
        />
      </div>
    </div>
  );

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={handleOpenChange}>
        <SheetContent side="bottom" className="rounded-t-2xl px-4 pb-8 pt-5 max-h-[90dvh] overflow-y-auto">
          <SheetHeader className="mb-4 text-left">
            <SheetTitle>{title}</SheetTitle>
            <SheetDescription>{description}</SheetDescription>
          </SheetHeader>

          {body}

          <div className="mt-6 space-y-2">
            <Button
              onClick={handleAward}
              disabled={loading}
              className="w-full bg-amber-500 hover:bg-amber-600 text-white font-semibold shadow-md shadow-amber-200 h-12 text-base"
            >
              <Star className="w-4 h-4 mr-2 fill-white" />
              Award {stars} {stars === 1 ? 'Star' : 'Stars'}
            </Button>
            <Button
              variant="outline"
              className="w-full h-12 text-base"
              onClick={() => handleOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-sm" onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="py-2">{body}</div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button
            onClick={handleAward}
            disabled={loading}
            className="bg-amber-500 hover:bg-amber-600 text-white font-semibold shadow-md shadow-amber-200"
          >
            <Star className="w-4 h-4 mr-2 fill-white" />
            Award {stars} {stars === 1 ? 'Star' : 'Stars'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
