import React, { useEffect, useMemo, useState } from 'react';
import {
  DailyMealPlan,
  StudentHolidayDeclaration,
  StudentHolidayPeriod,
} from '../../types/student';
import { studentApi } from '../../api/studentApi';
import {
  buildHolidaySummaryText,
  countPlannedMeals,
  formatDateLabel,
  formatFullDate,
  generateDateRangeList,
  isDeclarationClosed,
} from '../../utils/studentRules';

interface StudentHolidayMessViewProps {
  periods: StudentHolidayPeriod[];
  declarations: StudentHolidayDeclaration[];
  onSaved: (dec: StudentHolidayDeclaration) => void;
}

export const StudentHolidayMessView: React.FC<StudentHolidayMessViewProps> = ({
  periods,
  declarations,
  onSaved,
}) => {
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>(
    periods[0]?.id || ''
  );

  useEffect(() => {
    if (!selectedPeriodId && periods.length > 0) {
      setSelectedPeriodId(periods[0].id);
    }
  }, [periods, selectedPeriodId]);

  const currentPeriod = useMemo(
    () => periods.find((p) => p.id === selectedPeriodId) || periods[0] || null,
    [periods, selectedPeriodId]
  );

  const existingDec = useMemo(
    () => declarations.find((d) => d.periodId === currentPeriod?.id) || null,
    [declarations, currentPeriod]
  );

  const periodDates = useMemo(
    () =>
      currentPeriod
        ? generateDateRangeList(currentPeriod.startDate, currentPeriod.endDate)
        : [],
    [currentPeriod]
  );

  const closed = currentPeriod ? isDeclarationClosed(currentPeriod) : false;

  const [stayingInHostel, setStayingInHostel] = useState(false);
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [mealsByDate, setMealsByDate] = useState<Record<string, DailyMealPlan>>({});
  const [notes, setNotes] = useState('');
  const [isEditing, setIsEditing] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!currentPeriod) return;
    if (existingDec) {
      setStayingInHostel(existingDec.stayingInHostel);
      setSelectedDates(existingDec.presenceDates || []);
      setMealsByDate(existingDec.mealsByDate || {});
      setNotes(existingDec.operationalNotes || '');
      setIsEditing(false);
    } else {
      setStayingInHostel(false);
      setSelectedDates([]);
      setMealsByDate({});
      setNotes('');
      setIsEditing(!closed);
    }
    setFeedback(null);
  }, [currentPeriod?.id, existingDec?.updatedAt, closed]);

  const totals = countPlannedMeals(stayingInHostel, selectedDates, mealsByDate);

  const toggleDate = (dateStr: string) => {
    if (selectedDates.includes(dateStr)) {
      setSelectedDates((prev) => prev.filter((d) => d !== dateStr));
      setMealsByDate((prev) => {
        const copy = { ...prev };
        delete copy[dateStr];
        return copy;
      });
    } else {
      setSelectedDates((prev) => [...prev, dateStr].sort());
      setMealsByDate((prev) => ({
        ...prev,
        [dateStr]: { breakfast: true, lunch: true, dinner: true },
      }));
    }
  };

  const toggleMeal = (dateStr: string, meal: keyof DailyMealPlan) => {
    setMealsByDate((prev) => {
      const current = prev[dateStr] || { breakfast: true, lunch: true, dinner: true };
      return {
        ...prev,
        [dateStr]: { ...current, [meal]: !current[meal] },
      };
    });
  };

  const selectAllDatesWithMeals = () => {
    const map: Record<string, DailyMealPlan> = {};
    for (const d of periodDates) {
      map[d] = { breakfast: true, lunch: true, dinner: true };
    }
    setSelectedDates([...periodDates]);
    setMealsByDate(map);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPeriod) return;
    setFeedback(null);

    if (stayingInHostel && selectedDates.length === 0) {
      setFeedback({ type: 'error', text: 'Select at least one date you will stay in the hostel.' });
      return;
    }

    setSaving(true);
    try {
      const { declaration, isUpdate } = await studentApi.saveHolidayDeclaration(currentPeriod.id, {
        stayingInHostel,
        presenceDates: selectedDates,
        mealsByDate,
        operationalNotes: notes.trim(),
      });
      onSaved(declaration);
      setIsEditing(false);
      setFeedback({
        type: 'success',
        text: isUpdate ? 'Holiday mess plan updated.' : 'Holiday mess plan saved.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save declaration.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (periods.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <p className="text-sm font-medium text-slate-900">No holiday periods published</p>
        <p className="text-xs text-slate-500 mt-1">
          Check back when the hostel office announces an upcoming vacation window.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Holiday Mess Declaration
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Confirm whether you will stay on campus during vacation breaks so the hostel kitchen plans meals accurately.
          </p>
        </div>
        <div className="shrink-0">
          <label htmlFor="holiday-period-select" className="sr-only">
            Select holiday period
          </label>
          <select
            id="holiday-period-select"
            value={selectedPeriodId}
            onChange={(e) => setSelectedPeriodId(e.target.value)}
            className="h-10 pl-3.5 pr-9 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 cursor-pointer"
          >
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {currentPeriod && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* Period Metadata Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-slate-50 border-b border-slate-200">
            <div className="p-4">
              <p className="text-xs text-slate-500">Vacation Window</p>
              <p className="text-sm font-mono font-medium text-slate-900 mt-0.5 tabular-nums">
                {formatFullDate(currentPeriod.startDate)} – {formatFullDate(currentPeriod.endDate)}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-slate-500">Submission Deadline</p>
              <p className="text-sm font-mono font-medium text-slate-900 mt-0.5 tabular-nums">
                {formatFullDate(currentPeriod.submissionDeadline)} · {closed ? 'Closed' : 'Open'}
              </p>
            </div>
            <div className="p-4">
              <p className="text-xs text-slate-500">Your Status</p>
              <p className="text-sm font-medium text-slate-900 mt-0.5">
                {buildHolidaySummaryText(existingDec)}
              </p>
            </div>
          </div>

          <div className="p-6">
            {feedback && (
              <div
                role="alert"
                className={`mb-5 px-3.5 py-2.5 rounded-lg border text-sm ${
                  feedback.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-red-200 bg-red-50 text-red-800'
                }`}
              >
                {feedback.text}
              </div>
            )}

            {!isEditing && existingDec ? (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      {existingDec.stayingInHostel
                        ? 'Staying in hostel with planned meals'
                        : 'Leaving hostel during this holiday'}
                    </h2>
                    <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                      Last updated {formatFullDate(existingDec.updatedAt)}
                      {existingDec.operationalNotes ? ` · ${existingDec.operationalNotes}` : ''}
                    </p>
                  </div>
                  {!closed && (
                    <button
                      type="button"
                      onClick={() => setIsEditing(true)}
                      className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Edit Declaration
                    </button>
                  )}
                </div>

                {existingDec.stayingInHostel && existingDec.presenceDates.length > 0 && (
                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                        <tr>
                          <th className="py-2.5 px-4 font-medium">Date</th>
                          <th className="py-2.5 px-4 font-medium">Breakfast</th>
                          <th className="py-2.5 px-4 font-medium">Lunch</th>
                          <th className="py-2.5 px-4 font-medium">Dinner</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {existingDec.presenceDates.map((d) => {
                          const m = existingDec.mealsByDate[d];
                          return (
                            <tr key={d}>
                              <td className="py-2.5 px-4 font-mono text-xs text-slate-900">
                                {formatDateLabel(d)}
                              </td>
                              <td className="py-2.5 px-4 text-xs text-slate-700">
                                {m?.breakfast ? 'Yes' : 'No'}
                              </td>
                              <td className="py-2.5 px-4 text-xs text-slate-700">
                                {m?.lunch ? 'Yes' : 'No'}
                              </td>
                              <td className="py-2.5 px-4 text-xs text-slate-700">
                                {m?.dinner ? 'Yes' : 'No'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : closed ? (
              <p className="text-sm text-slate-600">
                The submission deadline for this holiday period has passed. Contact your hostel office if you need a late accommodation entry.
              </p>
            ) : (
              <form onSubmit={handleSave} className="space-y-6">
                <div>
                  <span className="block text-sm font-medium text-slate-700 mb-2">
                    Vacation Attendance
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 max-w-md">
                    <button
                      type="button"
                      onClick={() => setStayingInHostel(false)}
                      className={`py-2 px-4 rounded-md text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        !stayingInHostel
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Leaving hostel
                    </button>
                    <button
                      type="button"
                      onClick={() => setStayingInHostel(true)}
                      className={`py-2 px-4 rounded-md text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        stayingInHostel
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Staying in hostel
                    </button>
                  </div>
                </div>

                {stayingInHostel && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-slate-900">
                          Select dates and daily meals
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          {totals.days} day{totals.days === 1 ? '' : 's'} selected · {totals.breakfast} breakfast · {totals.lunch} lunch · {totals.dinner} dinner
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={selectAllDatesWithMeals}
                        className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Select all dates
                      </button>
                    </div>

                    <div className="overflow-x-auto border border-slate-200 rounded-lg">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                          <tr>
                            <th className="py-2.5 px-4 font-medium">Staying</th>
                            <th className="py-2.5 px-4 font-medium">Date</th>
                            <th className="py-2.5 px-4 font-medium">Breakfast</th>
                            <th className="py-2.5 px-4 font-medium">Lunch</th>
                            <th className="py-2.5 px-4 font-medium">Dinner</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {periodDates.map((d) => {
                            const isPresent = selectedDates.includes(d);
                            const m = mealsByDate[d] || { breakfast: false, lunch: false, dinner: false };
                            return (
                              <tr key={d} className={isPresent ? 'bg-teal-50/35' : ''}>
                                <td className="py-2.5 px-4">
                                  <input
                                    type="checkbox"
                                    aria-label={`Stay on ${formatDateLabel(d)}`}
                                    checked={isPresent}
                                    onChange={() => toggleDate(d)}
                                    className="h-4 w-4 rounded border-slate-300 text-teal-800 focus:ring-teal-700 cursor-pointer"
                                  />
                                </td>
                                <td className="py-2.5 px-4 font-mono text-xs text-slate-900 whitespace-nowrap">
                                  {formatDateLabel(d)}
                                </td>
                                {(['breakfast', 'lunch', 'dinner'] as const).map((meal) => (
                                  <td key={meal} className="py-2.5 px-4">
                                    <button
                                      type="button"
                                      disabled={!isPresent}
                                      onClick={() => toggleMeal(d, meal)}
                                      className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                                        isPresent && m[meal]
                                          ? 'bg-teal-800 border-teal-800 text-white'
                                          : 'bg-white border-slate-300 text-slate-600 hover:text-slate-900'
                                      }`}
                                    >
                                      {isPresent && m[meal] ? 'Included' : 'Skip'}
                                    </button>
                                  </td>
                                ))}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                <div>
                  <label htmlFor="holiday-notes" className="block text-sm font-medium text-slate-700 mb-1">
                    Notes for Hostel Office (Optional)
                  </label>
                  <input
                    id="holiday-notes"
                    type="text"
                    maxLength={300}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g., Staying for project lab work or traveling home"
                    className="w-full h-10 px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
                  {existingDec && (
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-lg bg-teal-800 hover:bg-teal-900 text-white text-sm font-semibold transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {saving ? 'Saving...' : 'Save Declaration'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
