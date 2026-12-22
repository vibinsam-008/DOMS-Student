import {
  DailyMealPlan,
  StudentHolidayDeclaration,
  StudentHolidayPeriod,
  StudentOutpass,
  StudentOutpassCategory,
  StudentSummaryStats,
} from '../types/student';

export function normalizeRegisterNumber(raw: string): string {
  return (raw || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export function getAcademicYear(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = now.getMonth();
  return month >= 5 ? `${year}-${year + 1}` : `${year - 1}-${year}`;
}

export function detectOutpassCategory(params: {
  isMedicalLeave: boolean;
  destination: string;
  purpose: string;
  visitAddress: string;
  explicitCategory?: StudentOutpassCategory;
}): { category: StudentOutpassCategory; isNativePlace: boolean } {
  if (params.isMedicalLeave) {
    return { category: 'MEDICAL', isNativePlace: false };
  }
  if (params.explicitCategory && params.explicitCategory !== 'MEDICAL') {
    return {
      category: params.explicitCategory,
      isNativePlace: params.explicitCategory === 'NATIVE',
    };
  }
  const combined = `${params.destination} ${params.purpose} ${params.visitAddress}`;
  const isNative = /native|home|parents|family|village|hometown/i.test(combined);
  return {
    category: isNative ? 'NATIVE' : 'GENERAL',
    isNativePlace: isNative,
  };
}

export function computeProposedDays(departureIso: string, returnIso: string): number {
  const dep = new Date(departureIso).getTime();
  const ret = new Date(returnIso).getTime();
  if (!Number.isFinite(dep) || !Number.isFinite(ret) || ret <= dep) return 0;
  return Math.max(1, Math.ceil((ret - dep) / (24 * 60 * 60 * 1000)));
}

export function validateOutpassDraft(input: {
  destination: string;
  purpose: string;
  visitAddress: string;
  departureDateTime: string;
  returnDateTime: string;
  parentPhone: string;
  declaration: boolean;
  isMedicalLeave: boolean;
  diseaseType?: string;
  customDisease?: string;
}): string | null {
  if (!input.destination.trim()) return 'Enter your destination.';
  if (!input.purpose.trim()) return 'Enter the purpose of leave.';
  if (!input.visitAddress.trim()) return 'Enter the stay address during your visit.';
  if (!input.departureDateTime || !input.returnDateTime) {
    return 'Select both departure and expected return date and time.';
  }

  const dep = new Date(input.departureDateTime).getTime();
  const ret = new Date(input.returnDateTime).getTime();
  if (!Number.isFinite(dep) || !Number.isFinite(ret)) {
    return 'Provide valid departure and return timestamps.';
  }
  if (ret <= dep) {
    return 'Return date and time must be later than departure.';
  }

  const phoneDigits = input.parentPhone.replace(/\D/g, '');
  if (phoneDigits.length < 10) {
    return 'Enter a valid 10-digit parent or guardian phone number.';
  }

  if (input.isMedicalLeave && input.diseaseType === 'Other Medical Illness' && !input.customDisease?.trim()) {
    return 'Specify the medical condition name.';
  }

  if (!input.declaration) {
    return 'Confirm parental notification and hostel bylaws declaration.';
  }

  return null;
}

export function computeStudentSummary(outpasses: StudentOutpass[]): StudentSummaryStats {
  const activeStatuses = new Set(['PENDING_RC', 'APPROVED', 'OUT_OF_CAMPUS']);
  let activeCount = 0;
  let pendingCount = 0;
  let approvedCount = 0;
  let outOfCampusCount = 0;
  let completedCount = 0;

  for (const op of outpasses) {
    if (activeStatuses.has(op.status)) activeCount++;
    if (op.status === 'PENDING_RC') pendingCount++;
    if (op.status === 'APPROVED') approvedCount++;
    if (op.status === 'OUT_OF_CAMPUS') outOfCampusCount++;
    if (op.status === 'RETURNED_TO_CAMPUS') completedCount++;
  }

  return {
    activeCount,
    pendingCount,
    approvedCount,
    outOfCampusCount,
    completedCount,
    totalCount: outpasses.length,
  };
}

export function filterHistoryOutpasses(
  outpasses: StudentOutpass[],
  statusFilter: string,
  searchQuery: string
): StudentOutpass[] {
  const q = searchQuery.trim().toLowerCase();
  return outpasses.filter((op) => {
    const matchesStatus = statusFilter === 'ALL' || op.status === statusFilter;
    if (!matchesStatus) return false;
    if (!q) return true;
    return (
      op.outpassId.toLowerCase().includes(q) ||
      op.destination.toLowerCase().includes(q) ||
      op.purpose.toLowerCase().includes(q) ||
      op.category.toLowerCase().includes(q)
    );
  });
}

export function generateDateRangeList(startDateStr: string, endDateStr: string): string[] {
  const dates: string[] = [];
  const start = new Date(`${startDateStr}T00:00:00Z`);
  const end = new Date(`${endDateStr}T00:00:00Z`);
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) return dates;

  const cursor = new Date(start.getTime());
  let guard = 0;
  while (cursor <= end && guard < 120) {
    dates.push(cursor.toISOString().split('T')[0]);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    guard++;
  }
  return dates;
}

export function countPlannedMeals(
  stayingInHostel: boolean,
  presenceDates: string[],
  mealsByDate: Record<string, DailyMealPlan>
): { days: number; breakfast: number; lunch: number; dinner: number; totalMeals: number } {
  if (!stayingInHostel) {
    return { days: 0, breakfast: 0, lunch: 0, dinner: 0, totalMeals: 0 };
  }
  let breakfast = 0;
  let lunch = 0;
  let dinner = 0;
  for (const d of presenceDates) {
    const m = mealsByDate[d];
    if (!m) continue;
    if (m.breakfast) breakfast++;
    if (m.lunch) lunch++;
    if (m.dinner) dinner++;
  }
  return {
    days: presenceDates.length,
    breakfast,
    lunch,
    dinner,
    totalMeals: breakfast + lunch + dinner,
  };
}

export function isDeclarationClosed(period: StudentHolidayPeriod, nowMs: number = Date.now()): boolean {
  const deadline = new Date(period.submissionDeadline).getTime();
  return Number.isFinite(deadline) && nowMs > deadline;
}

export function formatDateTimeShort(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function formatDateLabel(dateStr: string): string {
  try {
    return new Date(`${dateStr}T00:00:00Z`).toLocaleDateString('en-IN', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      timeZone: 'UTC',
    });
  } catch {
    return dateStr;
  }
}

export function formatFullDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function toDatetimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function buildHolidaySummaryText(dec: StudentHolidayDeclaration | null): string {
  if (!dec) return 'Not submitted';
  if (!dec.stayingInHostel) return 'Leaving hostel during vacation';
  const meals = countPlannedMeals(dec.stayingInHostel, dec.presenceDates, dec.mealsByDate);
  return `Staying ${meals.days} day${meals.days === 1 ? '' : 's'} · ${meals.totalMeals} meal${meals.totalMeals === 1 ? '' : 's'}`;
}
