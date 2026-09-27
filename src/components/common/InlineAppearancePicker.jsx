import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { X, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Home, ShoppingCart, Coffee, Utensils, Car, Plane, Hotel,
  Smartphone, Laptop, Tv, Music, Gamepad, Book, GraduationCap,
  Briefcase, DollarSign, CreditCard, Wallet, PiggyBank, TrendingUp,
  Heart, Activity, Pill, Stethoscope, Dumbbell, Apple,
  Shirt, Watch, Scissors, Paintbrush, Palette,
  Gift, PartyPopper, Beer, Pizza, IceCream, Cake,
  Bus, Train, Bike, Fuel, Wrench, Hammer,
  Lightbulb, Zap, Droplet, Wifi, Phone, Mail,
  ShoppingBag, Package, Tag, Store, Building, Factory,
  Trees, Flower2, Leaf, Umbrella, CloudRain, Sun,
  Moon, Star, Sparkles, Crown, Trophy, Award,
  Film, Camera, Video, Headphones, Mic, Radio,
  Dog, Cat, Fish, Bird, Bone, PawPrint, Circle, Baby,
  Sandwich, Salad, Soup, Wine, CupSoda, Cherry, Carrot, Croissant, Milk,
  ChefHat, UtensilsCrossed, CookingPot, ConciergeBell,
  Truck, Ship, Sailboat, Rocket, Ambulance,
  Navigation, MapPin, Compass,
  Sofa, Bed, Bath, Refrigerator, WashingMachine, AirVent, Heater, Fan,
  Drill, PaintRoller, Ruler, Shovel, Key,
  Flame, Thermometer, BatteryCharging,
  ShoppingBasket, Ticket, Receipt, Banknote, Coins, HandCoins,
  Barcode, QrCode, Percent, BadgeDollarSign,
  Syringe, Glasses, Bandage,
  Droplets, Wind, TreePine,
  Popcorn, Guitar, Piano,
  Mountain, Tent, Footprints,
  TrendingDown, Calculator, FileText, ChartBar, ChartLine, ChartPie,
  Globe, Handshake, Users, UserPlus, Building2,
  Smile, Flower,
  School, BookOpen, Bookmark, Library, Pencil, PenTool, NotebookPen,
  Repeat, RefreshCw, Calendar, Bell, Newspaper,
  MessageCircle, Send, Monitor,
  Rabbit, Squirrel,
  AlertCircle, CheckCircle, XCircle, HelpCircle, Info, Settings, Archive, Folder,
  Cigarette,
  Brush, ShowerHead, Toilet, Trash2, Recycle,
  BedDouble, BedSingle, AlarmClock, Timer, Hourglass,
  Backpack, BookOpenCheck, ClipboardCheck, PenLine, ListChecks,
  Sunrise, Sunset, BellRing,
  Cookie, Banana, Grape, CakeSlice, Drumstick,
  BicepsFlexed, PersonStanding, UserCheck, HeartHandshake,
  Sprout, TreeDeciduous, Medal, CheckCheck, CircleCheck, Ham,
} from 'lucide-react';
import { Toothbrush, Tooth } from '@/components/utils/customIcons';

const ICON_MAP = {
  Home, ShoppingCart, Coffee, Utensils, Car, Plane, Hotel,
  Smartphone, Laptop, Tv, Music, Gamepad, Book, GraduationCap,
  Briefcase, DollarSign, CreditCard, Wallet, PiggyBank, TrendingUp,
  Heart, Activity, Pill, Stethoscope, Dumbbell, Apple,
  Shirt, Watch, Scissors, Paintbrush, Palette,
  Gift, PartyPopper, Beer, Pizza, IceCream, Cake,
  Bus, Train, Bike, Fuel, Wrench, Hammer,
  Lightbulb, Zap, Droplet, Wifi, Phone, Mail,
  ShoppingBag, Package, Tag, Store, Building, Factory,
  Trees, Flower2, Leaf, Umbrella, CloudRain, Sun,
  Moon, Star, Sparkles, Crown, Trophy, Award,
  Film, Camera, Video, Headphones, Mic, Radio,
  Dog, Cat, Fish, Bird, Bone, PawPrint, Circle, Baby,
  Sandwich, Salad, Soup, Wine, CupSoda, Cherry, Carrot, Croissant, Milk,
  ChefHat, UtensilsCrossed, CookingPot, ConciergeBell,
  Truck, Ship, Sailboat, Rocket, Ambulance,
  Navigation, MapPin, Compass,
  Sofa, Bed, Bath, Refrigerator, WashingMachine, AirVent, Heater, Fan,
  Drill, PaintRoller, Ruler, Shovel, Key,
  Flame, Thermometer, BatteryCharging,
  ShoppingBasket, Ticket, Receipt, Banknote, Coins, HandCoins,
  Barcode, QrCode, Percent, BadgeDollarSign,
  Syringe, Glasses, Bandage,
  Droplets, Wind, TreePine,
  Popcorn, Guitar, Piano,
  Mountain, Tent, Footprints,
  TrendingDown, Calculator, FileText, ChartBar, ChartLine, ChartPie,
  Globe, Handshake, Users, UserPlus, Building2,
  Smile, Flower,
  School, BookOpen, Bookmark, Library, Pencil, PenTool, NotebookPen,
  Repeat, RefreshCw, Calendar, Bell, Newspaper,
  MessageCircle, Send, Monitor,
  Rabbit, Squirrel,
  AlertCircle, CheckCircle, XCircle, HelpCircle, Info, Settings, Archive, Folder,
  Cigarette,
  Brush, ShowerHead, Toilet, Trash2, Recycle,
  BedDouble, BedSingle, AlarmClock, Timer, Hourglass,
  Backpack, BookOpenCheck, ClipboardCheck, PenLine, ListChecks,
  Sunrise, Sunset, BellRing,
  Cookie, Banana, Grape, CakeSlice, Drumstick,
  BicepsFlexed, PersonStanding, UserCheck, HeartHandshake,
  Sprout, TreeDeciduous, Medal, CheckCheck, CircleCheck, Ham,
  Toothbrush, Tooth,
};

const ICON_NAMES = Object.keys(ICON_MAP);

const CUSTOM_COLOR_PALETTE = [
  { name: 'Tea Green', hex: '#AACC96' },
  { name: 'Forest', hex: '#25533F' },
  { name: 'Peach Frost', hex: '#F4BEAE' },
  { name: 'Blueberry', hex: '#52A5CE' },
  { name: 'Bubblegum', hex: '#FF7BAC' },
  { name: 'Dry Earth', hex: '#876029' },
  { name: 'Grape Juice', hex: '#6D1F42' },
  { name: 'Lilacs', hex: '#D3B6D3' },
  { name: 'Butter Yellow', hex: '#EFCE7B' },
  { name: 'Iced Blue', hex: '#B8CEE8' },
  { name: 'Blood Orange', hex: '#EF6F3C' },
  { name: 'Olive Green', hex: '#AFAB23' },
  { name: 'Coral', hex: '#FF9B82' },
  { name: 'Teal', hex: '#4DB8A8' },
  { name: 'Soft Lavender', hex: '#C8B6E2' },
  { name: 'Terracotta', hex: '#D67F5E' },
  { name: 'Sage', hex: '#88B69D' },
  { name: 'Dusty Rose', hex: '#D4A5A5' },
];

const DEFAULT_COLOR = '#52A5CE';

export default function InlineAppearancePicker({ color, icon, onColorChange, onIconChange, buttonClassName, iconClassName }) {
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState('color');
  const [search, setSearch] = useState('');
  const searchRef = useRef(null);

  const selectedColor = color || DEFAULT_COLOR;
  const SelectedIcon = icon && ICON_MAP[icon] ? ICON_MAP[icon] : Circle;

  const filteredIcons = useMemo(() =>
    ICON_NAMES.filter(iconName =>
      iconName.toLowerCase().includes(search.toLowerCase())
    ),
  [search]);

  useEffect(() => {
    if (!open) {
      setStage('color');
      setSearch('');
    }
  }, [open]);

  useEffect(() => {
    if (open && stage === 'icon' && searchRef.current) {
      setTimeout(() => searchRef.current?.focus(), 0);
    }
  }, [open, stage]);

  const handleColorSelect = (newColor) => {
    onColorChange?.(newColor);
    setStage('icon');
  };

  const handleIconSelect = (newIcon) => {
    onIconChange?.(newIcon);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 hover:opacity-80 transition-opacity ring-2 ring-transparent hover:ring-slate-200",
            buttonClassName
          )}
          style={{ backgroundColor: selectedColor }}
        >
          <SelectedIcon className={cn("w-5 h-5 text-white", iconClassName)} />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3" align="start" onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false);
      }}>
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="absolute -top-1 -right-1 text-muted-foreground hover:text-foreground p-1 rounded-sm hover:bg-accent"
          >
            <X className="w-3.5 h-3.5" />
          </button>

          {stage === 'color' ? (
            <div>
              <div className="text-xs font-medium text-muted-foreground mb-2">Choose a color</div>
              <div className="grid grid-cols-6 gap-2">
                {CUSTOM_COLOR_PALETTE.map((colorOption) => (
                  <button
                    key={colorOption.hex}
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleColorSelect(colorOption.hex);
                    }}
                    onMouseDown={(e) => e.preventDefault()}
                    className={`w-8 h-8 rounded-full border-2 transition-all ${
                      selectedColor === colorOption.hex
                        ? 'border-slate-800 scale-110'
                        : 'border-slate-300 hover:scale-105 hover:border-slate-400'
                    }`}
                    style={{ backgroundColor: colorOption.hex }}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div>
              <div className="text-xs font-medium text-muted-foreground mb-2">Choose an icon</div>
              <div className="relative mb-2">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input
                  ref={searchRef}
                  placeholder="Search icons..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-8 text-sm pl-7"
                />
              </div>
              <div className="grid grid-cols-6 gap-1 max-h-44 overflow-y-auto overflow-x-hidden pr-1 touch-pan-y" onWheel={(e) => e.stopPropagation()}>
                {filteredIcons.map((iconName) => {
                  const Icon = ICON_MAP[iconName];
                  if (!Icon) return null;
                  return (
                    <button
                      key={iconName}
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleIconSelect(iconName);
                      }}
                      onMouseDown={(e) => e.preventDefault()}
                      className={`w-8 h-8 flex items-center justify-center rounded hover:bg-slate-100 transition-all ${
                        icon === iconName ? 'bg-slate-800 text-white' : 'text-slate-600'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
