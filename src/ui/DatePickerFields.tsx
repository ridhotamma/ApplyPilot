import dayjs, { type Dayjs } from 'dayjs';
import type { ReactNode } from 'react';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';

const MONTH_YEAR_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const YEAR_PATTERN = /^\d{4}$/;

function parseMonthYear(value: string): Dayjs | null {
  const trimmed = value.trim();
  if (!MONTH_YEAR_PATTERN.test(trimmed)) return null;
  const parsed = dayjs(`${trimmed}-01`);
  return parsed.isValid() ? parsed : null;
}

function parseYearOrMonth(value: string): Dayjs | null {
  const trimmed = value.trim();
  if (YEAR_PATTERN.test(trimmed)) {
    const parsed = dayjs(`${trimmed}-01-01`);
    return parsed.isValid() ? parsed : null;
  }
  return parseMonthYear(trimmed);
}

function parseYear(value: string): Dayjs | null {
  const trimmed = value.trim();
  if (!YEAR_PATTERN.test(trimmed)) return null;
  const parsed = dayjs(`${trimmed}-01-01`);
  return parsed.isValid() ? parsed : null;
}

interface DatePickerFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  error?: boolean;
  helperText?: ReactNode;
  required?: boolean;
  disabled?: boolean;
}

function pickerSlotProps({
  required,
  error,
  helperText,
  onBlur,
}: Pick<
  DatePickerFieldProps,
  'required' | 'error' | 'helperText' | 'onBlur'
>) {
  return {
    textField: {
      required,
      error: Boolean(error),
      helperText: helperText ?? undefined,
      onBlur,
      fullWidth: true,
      size: 'small' as const,
    },
  };
}

export function MonthYearPicker({
  allowYearOnly = false,
  ...props
}: DatePickerFieldProps & { allowYearOnly?: boolean }) {
  const { label, value, onChange, disabled = false } = props;
  return (
    <DatePicker
      label={label}
      value={allowYearOnly ? parseYearOrMonth(value) : parseMonthYear(value)}
      onChange={(next: Dayjs | null) =>
        onChange(next ? next.format('YYYY-MM') : '')
      }
      views={['year', 'month']}
      openTo="year"
      format="YYYY-MM"
      disabled={disabled}
      sx={{ width: '100%' }}
      slotProps={pickerSlotProps(props)}
    />
  );
}

export function YearPicker(props: DatePickerFieldProps) {
  const { label, value, onChange, disabled = false } = props;
  return (
    <DatePicker
      label={label}
      value={parseYear(value)}
      onChange={(next: Dayjs | null) =>
        onChange(next ? next.format('YYYY') : '')
      }
      views={['year']}
      openTo="year"
      format="YYYY"
      disabled={disabled}
      sx={{ width: '100%' }}
      slotProps={pickerSlotProps(props)}
    />
  );
}
