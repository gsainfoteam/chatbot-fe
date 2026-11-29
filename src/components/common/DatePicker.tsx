import { useState } from "react";
import { CalendarIcon, ChevronDownIcon } from "lucide-react";
import { ko } from "react-day-picker/locale";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export interface DatePickerProps {
  id?: string;
  value?: string;
  onChange: (value: string) => void;
  min?: string;
  disabled?: boolean;
  placeholder?: string;
  ariaLabel?: string;
}

function parseDateValue(value?: string): Date | undefined {
  if (!value) return undefined;

  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return undefined;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month ||
    date.getDate() !== day
  ) {
    return undefined;
  }

  return date;
}

function toDateValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatDisplayDate(date: Date): string {
  return `${date.getFullYear()}. ${date.getMonth() + 1}. ${date.getDate()}.`;
}

/**
 * `YYYY-MM-DD` 문자열을 주고받는 날짜 선택기. shadcn Popover + Calendar(Base UI, react-day-picker) 기반.
 */
export default function DatePicker({
  id,
  value,
  onChange,
  min,
  disabled = false,
  placeholder = "날짜를 선택해주세요",
  ariaLabel = "날짜 선택",
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const selectedDate = parseDateValue(value);
  const minDate = parseDateValue(min);
  const defaultMonth = selectedDate ?? minDate ?? new Date();

  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger
        render={
          <button
            id={id}
            type="button"
            aria-label={ariaLabel}
            disabled={disabled}
            className="group flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-chat-md border border-chat-border bg-chat-surface px-3 text-left text-sm text-chat-ink transition-colors hover:border-chat-subtle focus:border-chat-brand focus:ring-2 focus:ring-chat-brand/20 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 data-[popup-open]:border-chat-brand data-[popup-open]:ring-2 data-[popup-open]:ring-chat-brand/20"
          />
        }
      >
        <CalendarIcon className="size-4 shrink-0 text-chat-brand-strong" />
        <span
          className={`min-w-0 flex-1 truncate ${
            selectedDate ? "text-chat-ink" : "text-chat-subtle"
          }`}
        >
          {selectedDate ? formatDisplayDate(selectedDate) : placeholder}
        </span>
        <ChevronDownIcon className="size-4 shrink-0 text-chat-subtle transition-transform group-data-[popup-open]:rotate-180" />
      </PopoverTrigger>

      <PopoverContent
        align="start"
        sideOffset={6}
        className="font-chat w-auto rounded-chat-md border border-chat-border bg-chat-surface p-3 shadow-chat-menu ring-0"
      >
        <Calendar
          mode="single"
          locale={ko}
          showOutsideDays
          defaultMonth={defaultMonth}
          startMonth={minDate}
          selected={selectedDate}
          disabled={minDate ? { before: minDate } : undefined}
          onSelect={(date) => {
            if (!date) return;
            onChange(toDateValue(date));
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
