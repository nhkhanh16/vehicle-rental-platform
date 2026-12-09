const LOCAL_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const LOCAL_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/;
export const DAY_MS = 86_400_000;
const VIETNAM_OFFSET_MS = 7 * 3_600_000;

export function rentalTime(value: string): number {
  if (LOCAL_TIME.test(value)) {
    const timestamp = Date.parse(`${value}:00+07:00`);
    return Number.isFinite(timestamp) && vietnamInputTime(timestamp) === value ? timestamp : NaN;
  }
  if (LOCAL_TIMESTAMP.test(value)) return Date.parse(`${value}+07:00`);
  return Date.parse(value);
}

export function vietnamInputTime(timestamp: number): string {
  return new Date(timestamp + VIETNAM_OFFSET_MS).toISOString().slice(0, 16);
}

export function defaultRentalTimes() {
  const tomorrow = vietnamInputTime(Date.now() + DAY_MS).slice(0, 10);
  const nextDay = vietnamInputTime(Date.now() + 2 * DAY_MS).slice(0, 10);
  return { pickup: `${tomorrow}T09:00`, return: `${nextDay}T09:00` };
}

export function rentalPeriodError(pickup: string, dropoff: string, now = Date.now()) {
  const start = rentalTime(pickup);
  const end = rentalTime(dropoff);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return "Vui lòng nhập đủ ngày giờ nhận và trả xe.";
  if (start <= now) return "Thời gian nhận xe phải ở tương lai.";
  if (end <= start) return "Thời gian trả xe phải sau thời gian nhận xe.";
  return null;
}
