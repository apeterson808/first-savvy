import { useMemo } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function daysInMonth(month, year) {
  if (!month) return 31;
  return new Date(year || 2000, month, 0).getDate();
}

// value: "YYYY-MM-DD" string or ""
// onChange: called with "YYYY-MM-DD" or "" when any part changes
export function BirthdatePicker({ value, onChange, maxYear, minYear }) {
  const currentYear = new Date().getFullYear();
  const max = maxYear ?? currentYear;
  const min = minYear ?? 1920;

  const [selYear, selMonth, selDay] = useMemo(() => {
    if (!value) return ['', '', ''];
    const parts = value.split('-');
    return [parts[0] || '', parts[1] ? String(parseInt(parts[1], 10)) : '', parts[2] ? String(parseInt(parts[2], 10)) : ''];
  }, [value]);

  const maxDay = daysInMonth(selMonth ? parseInt(selMonth, 10) : 0, selYear ? parseInt(selYear, 10) : 0);

  const emit = (y, m, d) => {
    if (y && m && d) {
      const mm = String(m).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      onChange(`${y}-${mm}-${dd}`);
    } else {
      onChange('');
    }
  };

  const handleMonth = (m) => {
    const newMax = daysInMonth(parseInt(m, 10), selYear ? parseInt(selYear, 10) : 0);
    const clampedDay = selDay && parseInt(selDay, 10) > newMax ? String(newMax) : selDay;
    emit(selYear, m, clampedDay);
  };

  const handleDay = (d) => emit(selYear, selMonth, d);

  const handleYear = (y) => {
    const newMax = daysInMonth(selMonth ? parseInt(selMonth, 10) : 0, parseInt(y, 10));
    const clampedDay = selDay && parseInt(selDay, 10) > newMax ? String(newMax) : selDay;
    emit(y, selMonth, clampedDay);
  };

  const years = useMemo(() => {
    const arr = [];
    for (let y = max; y >= min; y--) arr.push(y);
    return arr;
  }, [max, min]);

  const days = useMemo(() => {
    const arr = [];
    for (let d = 1; d <= maxDay; d++) arr.push(d);
    return arr;
  }, [maxDay]);

  return (
    <div className="flex gap-2">
      <Select value={selMonth} onValueChange={handleMonth}>
        <SelectTrigger className="flex-1 min-w-0">
          <SelectValue placeholder="Month" />
        </SelectTrigger>
        <SelectContent>
          {MONTHS.map((name, i) => (
            <SelectItem key={i + 1} value={String(i + 1)}>{name}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={selDay} onValueChange={handleDay}>
        <SelectTrigger className="w-[72px]">
          <SelectValue placeholder="Day" />
        </SelectTrigger>
        <SelectContent>
          {days.map((d) => (
            <SelectItem key={d} value={String(d)}>{d}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={selYear} onValueChange={handleYear}>
        <SelectTrigger className="w-[90px]">
          <SelectValue placeholder="Year" />
        </SelectTrigger>
        <SelectContent>
          {years.map((y) => (
            <SelectItem key={y} value={String(y)}>{y}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
