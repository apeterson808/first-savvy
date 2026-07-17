import { useState, useEffect } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function daysInMonth(month, year) {
  if (!month) return 31;
  return new Date(year || 2000, month, 0).getDate();
}

function parseValue(value) {
  if (!value) return ['', '', ''];
  const parts = value.split('-');
  return [
    parts[0] || '',
    parts[1] ? String(parseInt(parts[1], 10)) : '',
    parts[2] ? String(parseInt(parts[2], 10)) : '',
  ];
}

// value: "YYYY-MM-DD" string or ""
// onChange: called with "YYYY-MM-DD" or "" when all three parts are set
export function BirthdatePicker({ value, onChange, maxYear, minYear }) {
  const currentYear = new Date().getFullYear();
  const max = maxYear ?? currentYear;
  const min = minYear ?? 1920;

  const [year, setYear] = useState('');
  const [month, setMonth] = useState('');
  const [day, setDay] = useState('');

  // Sync from controlled value on mount / external change
  useEffect(() => {
    const [y, m, d] = parseValue(value);
    setYear(y);
    setMonth(m);
    setDay(d);
  }, [value]);

  const maxDay = daysInMonth(month ? parseInt(month, 10) : 0, year ? parseInt(year, 10) : 0);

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
    const newMax = daysInMonth(parseInt(m, 10), year ? parseInt(year, 10) : 0);
    const clampedDay = day && parseInt(day, 10) > newMax ? String(newMax) : day;
    setMonth(m);
    setDay(clampedDay);
    emit(year, m, clampedDay);
  };

  const handleDay = (d) => {
    setDay(d);
    emit(year, month, d);
  };

  const handleYear = (y) => {
    const newMax = daysInMonth(month ? parseInt(month, 10) : 0, parseInt(y, 10));
    const clampedDay = day && parseInt(day, 10) > newMax ? String(newMax) : day;
    setYear(y);
    setDay(clampedDay);
    emit(y, month, clampedDay);
  };

  const years = [];
  for (let y = max; y >= min; y--) years.push(y);

  const days = [];
  for (let d = 1; d <= maxDay; d++) days.push(d);

  return (
    <div className="flex gap-2">
      <Select value={month} onValueChange={handleMonth}>
        <SelectTrigger className="flex-1 min-w-0">
          <SelectValue placeholder="Month" />
        </SelectTrigger>
        <SelectContent>
          {MONTHS.map((name, i) => (
            <SelectItem key={i + 1} value={String(i + 1)}>{name}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={day} onValueChange={handleDay}>
        <SelectTrigger className="w-[72px]">
          <SelectValue placeholder="Day" />
        </SelectTrigger>
        <SelectContent>
          {days.map((d) => (
            <SelectItem key={d} value={String(d)}>{d}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={year} onValueChange={handleYear}>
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
