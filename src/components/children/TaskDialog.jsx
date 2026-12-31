import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/contexts/ProfileContext';
import { tasksAPI } from '@/api/tasks';
import { useHouseholdPeople } from '@/hooks/useHouseholdPeople';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import AppearancePicker, { PICKER_ICON_MAP } from '@/components/common/AppearancePicker';
import { Star, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import ChildAvatar from './ChildAvatar';

const SCHEDULE_OPTIONS = [
  { value: 'instant', label: 'Instant reset' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
];

const TIME_OF_DAY_OPTIONS = [
  { value: 'anytime', label: 'Anytime' },
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
  { value: 'evening', label: 'Evening' },
];

function getInitialResetMode(task) {
  if (!task) return 'instant';
  if (['daily', 'weekly', 'monthly'].includes(task.reset_mode)) return task.reset_mode;
  return 'instant';
}

const DEFAULT_FORM = { title: '', description: '', star_reward: 1, icon: 'Star', color: '#52A5CE' };

export function TaskDialog({
  isOpen,
  onClose,
  profileId,
  childProfiles = [],
  defaultChildIds = [],
  onSuccess,
  task = null,
}) {
  const { user } = useAuth();
  const { currentProfile } = useProfile();
  const { data: householdPeople } = useHouseholdPeople(profileId, { enabled: isOpen });
  const adults = (householdPeople?.owner ? [householdPeople.owner] : [])
    .concat(householdPeople?.member ? [householdPeople.member] : []);
  const [selectedAdultIds, setSelectedAdultIds] = useState([]);
  const [formData, setFormData] = useState({ ...DEFAULT_FORM, time_of_day: 'anytime', up_for_grabs: false });
  const [resetMode, setResetMode] = useState('instant');
  const [selectedChildIds, setSelectedChildIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (task) {
        setFormData({
          title: task.title || '',
          description: task.description || '',
          star_reward: task.star_reward || 1,
          icon: task.icon || 'Star',
          color: task.color || '#52A5CE',
          time_of_day: task.time_of_day || 'anytime',
          up_for_grabs: task.up_for_grabs || false,
        });
        setResetMode(getInitialResetMode(task));
        // When editing, pre-select currently assigned children + adults
        const assignedIds = (task.assignments || []).map(a => a.child_profile_id);
        setSelectedChildIds(assignedIds.length > 0 ? assignedIds : defaultChildIds);
        setSelectedAdultIds((task.adult_assignments || []).map(a => a.adult_user_id));
      } else {
        setFormData({ ...DEFAULT_FORM, time_of_day: 'anytime', up_for_grabs: false });
        setResetMode('instant');
        setSelectedChildIds(defaultChildIds);
        setSelectedAdultIds([]);
      }
      setErrors({});
    }
  }, [isOpen, task, defaultChildIds]);

  const toggleChild = (childId) => {
    setSelectedChildIds(prev =>
      prev.includes(childId) ? prev.filter(id => id !== childId) : [...prev, childId]
    );
  };

  const toggleAdult = (adultId) => {
    setSelectedAdultIds(prev =>
      prev.includes(adultId) ? prev.filter(id => id !== adultId) : [...prev, adultId]
    );
  };

  const stepStars = (delta) => {
    setFormData(prev => ({ ...prev, star_reward: Math.max(1, (parseInt(prev.star_reward) || 1) + delta) }));
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.title.trim()) newErrors.title = 'Title is required';
    else if (formData.title.length > 100) newErrors.title = 'Title must be 100 characters or less';
    if (!formData.star_reward || parseInt(formData.star_reward) < 1) newErrors.star_reward = 'Must be at least 1';
    const noUpForGrabs = !formData.up_for_grabs;
    if (
      (childProfiles.length > 0 || adults.length > 0) &&
      noUpForGrabs &&
      selectedChildIds.length === 0 &&
      selectedAdultIds.length === 0
    ) {
      newErrors.children = 'Assign to someone, or mark it Up for Grabs';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    setLoading(true);
    try {
      const parentProfileId = profileId || currentProfile?.id;
      if (!parentProfileId) { toast.error('Profile not found'); return; }

      const isInstant = resetMode === 'instant';
      const payload = {
        title: formData.title,
        description: formData.description || null,
        star_reward: parseInt(formData.star_reward),
        icon: formData.icon,
        color: formData.color,
        reset_mode: resetMode,
        repeatable: isInstant,
        frequency: isInstant ? 'always_available' : resetMode === 'daily' ? 'daily' : resetMode === 'weekly' ? 'weekly' : 'one_time',
        time_of_day: formData.time_of_day || 'anytime',
        up_for_grabs: formData.up_for_grabs,
      };

      if (task) {
        await tasksAPI.updateTask(task.id, payload);
        if (childProfiles.length > 0) {
          await tasksAPI.setTaskAssignments(task.id, selectedChildIds);
        }
        if (adults.length > 0 || (task.adult_assignments || []).length > 0) {
          await tasksAPI.setAdultAssignments(task.id, parentProfileId, selectedAdultIds);
        }
        toast.success(`Task "${formData.title}" updated`);
      } else {
        await tasksAPI.createTask(parentProfileId, {
          ...payload,
          childIds: selectedChildIds,
          requires_approval: true,
          created_by_user_id: user.id,
        });
        if (selectedAdultIds.length > 0) {
          const created = await tasksAPI.getAllTasks(parentProfileId);
          const match = created.find(t => t.title === formData.title);
          if (match) await tasksAPI.setAdultAssignments(match.id, parentProfileId, selectedAdultIds);
        }
        toast.success(`Task "${formData.title}" created`);
      }

      if (onSuccess) onSuccess();
      onClose();
    } catch (error) {
      console.error(`Error ${task ? 'updating' : 'creating'} task:`, error);
      toast.error(`Failed to ${task ? 'update' : 'create'} task`);
    } finally {
      setLoading(false);
    }
  };

  const IconComp = PICKER_ICON_MAP[formData.icon] || Star;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90dvh] flex flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>{task ? 'Edit Task' : 'New Task'}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 overflow-y-auto flex-1 px-1 pb-1">
          <div className="space-y-1.5">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="e.g., Clean your room"
              maxLength={100}
              autoFocus={!task}
            />
            {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="description">Description <span className="text-slate-400 font-normal">(optional)</span></Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Add details about the task..."
              rows={2}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Icon & Color</Label>
            <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg border border-input bg-background hover:bg-accent/50 transition-colors text-left"
                >
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: formData.color }}>
                    <IconComp className="w-4.5 h-4.5 text-white" style={{ width: 18, height: 18 }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">{formData.icon}</p>
                    <p className="text-xs text-muted-foreground">Click to change</p>
                  </div>
                  <div className="w-4 h-4 rounded-full border border-border flex-shrink-0" style={{ backgroundColor: formData.color }} />
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-[min(320px,calc(100vw-32px))] p-0" align="start" side="bottom" avoidCollisions>
                <AppearancePicker
                  inline
                  useTabs
                  color={formData.color}
                  icon={formData.icon}
                  onColorChange={(c) => setFormData(prev => ({ ...prev, color: c }))}
                  onIconChange={(i) => setFormData(prev => ({ ...prev, icon: i }))}
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-1.5">
            <Label>Stars</Label>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => stepStars(-1)}
                className="h-9 w-9 flex-shrink-0 text-lg"
              >
                −
              </Button>
              <div className="flex items-center gap-2 border border-input rounded-md px-3 py-2 flex-1 justify-center bg-background">
                <Star className="w-4 h-4 text-amber-500 fill-amber-500 flex-shrink-0" />
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={formData.star_reward}
                  onChange={(e) => setFormData({ ...formData, star_reward: e.target.value })}
                  onFocus={(e) => e.target.select()}
                  className="w-10 bg-transparent text-center text-base font-semibold outline-none text-foreground [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => stepStars(1)}
                className="h-9 w-9 flex-shrink-0 text-lg"
              >
                +
              </Button>
            </div>
            {errors.star_reward && <p className="text-xs text-destructive">{errors.star_reward}</p>}
          </div>

          <div className="space-y-1.5">
            <Label>Schedule</Label>
            <Select value={resetMode} onValueChange={setResetMode}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SCHEDULE_OPTIONS.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Time of day</Label>
            <div className="grid grid-cols-4 gap-1.5">
              {TIME_OF_DAY_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, time_of_day: opt.value }))}
                  className={cn(
                    'px-2 py-2 text-xs font-medium rounded-lg border transition-colors',
                    (formData.time_of_day || 'anytime') === opt.value
                      ? 'bg-slate-800 text-white border-slate-800'
                      : 'bg-white text-slate-600 border-input hover:bg-accent/40'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Groups daily chores into routines.</p>
          </div>

          <label className="flex items-center gap-3 p-3 rounded-lg border border-input hover:bg-accent/30 cursor-pointer transition-colors">
            <Checkbox
              checked={formData.up_for_grabs}
              onCheckedChange={(checked) => setFormData(prev => ({ ...prev, up_for_grabs: !!checked }))}
            />
            <div className="min-w-0">
              <span className="text-sm font-medium">Up for Grabs</span>
              <p className="text-xs text-muted-foreground">Anyone in the family can claim this one.</p>
            </div>
          </label>

          {childProfiles.length > 0 && (
            <div className="space-y-2">
              <Label>Assign to</Label>
              <div className="space-y-2">
                {childProfiles.map(child => (
                  <label
                    key={child.id}
                    className="flex items-center gap-3 p-2.5 rounded-lg border border-input hover:bg-accent/30 cursor-pointer transition-colors"
                  >
                    <Checkbox
                      checked={selectedChildIds.includes(child.id)}
                      onCheckedChange={() => toggleChild(child.id)}
                    />
                    <ChildAvatar child={child} size="sm" />
                    <span className="text-sm font-medium">{child.display_name || child.child_name}</span>
                  </label>
                ))}
                {adults.map(adult => (
                  <label
                    key={adult.userId}
                    className="flex items-center gap-3 p-2.5 rounded-lg border border-input hover:bg-accent/30 cursor-pointer transition-colors"
                  >
                    <Checkbox
                      checked={selectedAdultIds.includes(adult.userId)}
                      onCheckedChange={() => toggleAdult(adult.userId)}
                    />
                    <Users className="w-4 h-4 text-slate-400 ml-1" />
                    <span className="text-sm font-medium">{adult.name}</span>
                  </label>
                ))}
              </div>
              {errors.children && <p className="text-xs text-destructive">{errors.children}</p>}
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? (task ? 'Saving...' : 'Creating...') : (task ? 'Save Changes' : 'Create Task')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
