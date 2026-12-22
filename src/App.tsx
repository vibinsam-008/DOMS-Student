import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FileText,
  History,
  LogOut,
  Menu,
  Plus,
  QrCode,
  User,
  Utensils,
  X,
} from 'lucide-react';
import { getStoredToken, studentApi } from './api/studentApi';
import {
  STATUS_LABELS,
  StudentAccount,
  StudentHolidayDeclaration,
  StudentHolidayPeriod,
  StudentOutpass,
} from './types/student';
import {
  buildHolidaySummaryText,
  computeStudentSummary,
  formatDateTimeShort,
} from './utils/studentRules';
import { StudentAuthView } from './components/student/StudentAuthView';
import { OutpassApplyModal } from './components/student/OutpassApplyModal';
import { OutpassPassModal } from './components/student/OutpassPassModal';
import { StudentHolidayMessView } from './components/student/StudentHolidayMessView';
import { StudentHistoryView } from './components/student/StudentHistoryView';
import { StudentProfileView } from './components/student/StudentProfileView';

type StudentSection = 'overview' | 'history' | 'mess' | 'profile';

const SECTION_LABELS: Record<StudentSection, string> = {
  overview: 'Outpasses',
  history: 'History',
  mess: 'Holiday Mess',
  profile: 'Profile',
};

export default function App() {
  const [student, setStudent] = useState<StudentAccount | null>(null);
  const [booting, setBooting] = useState(true);
  const [section, setSection] = useState<StudentSection>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [outpasses, setOutpasses] = useState<StudentOutpass[]>([]);
  const [periods, setPeriods] = useState<StudentHolidayPeriod[]>([]);
  const [declarations, setDeclarations] = useState<StudentHolidayDeclaration[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [showApplyModal, setShowApplyModal] = useState(false);
  const [selectedPass, setSelectedPass] = useState<StudentOutpass | null>(null);

  const loadStudentData = useCallback(async () => {
    setLoadingData(true);
    try {
      const [opList, periodList, decList] = await Promise.all([
        studentApi.listOutpasses(),
        studentApi.listHolidayPeriods(),
        studentApi.listHolidayDeclarations(),
      ]);
      setOutpasses(opList);
      setPeriods(periodList);
      setDeclarations(decList);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load your student records.',
      });
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setBooting(false);
      return;
    }
    studentApi
      .getMe()
      .then((me) => setStudent(me))
      .catch(() => {
        studentApi.logout();
        setStudent(null);
      })
      .finally(() => setBooting(false));
  }, []);

  useEffect(() => {
    if (student) {
      loadStudentData();
    } else {
      setOutpasses([]);
      setDeclarations([]);
    }
  }, [student, loadStudentData]);

  const summary = useMemo(() => computeStudentSummary(outpasses), [outpasses]);
  const activeOutpasses = useMemo(
    () => outpasses.filter((o) => ['PENDING_RC', 'APPROVED', 'OUT_OF_CAMPUS'].includes(o.status)),
    [outpasses]
  );
  const nextHolidayPeriod = useMemo(
    () => periods.find((p) => p.isActive) || periods[0] || null,
    [periods]
  );
  const nextHolidayDec = useMemo(
    () => declarations.find((d) => d.periodId === nextHolidayPeriod?.id) || null,
    [declarations, nextHolidayPeriod]
  );

  const handleAuthenticated = (acct: StudentAccount) => {
    setStudent(acct);
    setSection('overview');
    setBanner(null);
  };

  const handleLogout = () => {
    studentApi.logout();
    setStudent(null);
    setSection('overview');
    setMobileNavOpen(false);
    setBanner(null);
  };

  const handleOutpassCreated = (created: StudentOutpass) => {
    setOutpasses((prev) => [created, ...prev]);
    setShowApplyModal(false);
    setSection('overview');
    setBanner({
      type: 'success',
      text: `Outpass ${created.outpassId} submitted for Resident Counsellor review.`,
    });
  };

  const handleCancelOutpass = async (outpassId: string) => {
    setBanner(null);
    try {
      const updated = await studentApi.cancelOutpass(outpassId);
      setOutpasses((prev) => prev.map((o) => (o.outpassId === outpassId ? updated : o)));
      setBanner({ type: 'success', text: `Outpass ${outpassId} cancelled.` });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to cancel outpass.',
      });
    }
  };

  const handleDeclarationSaved = (dec: StudentHolidayDeclaration) => {
    setDeclarations((prev) => {
      const rest = prev.filter((d) => d.id !== dec.id);
      return [dec, ...rest];
    });
  };

  const navigate = (next: StudentSection) => {
    setSection(next);
    setMobileNavOpen(false);
    setBanner(null);
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-sm text-slate-600">Loading student portal...</p>
      </div>
    );
  }

  if (!student) {
    return <StudentAuthView onAuthenticated={handleAuthenticated} />;
  }

  const navItems: Array<{ id: StudentSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Outpasses', icon: FileText },
    { id: 'history', label: 'History', icon: History },
    { id: 'mess', label: 'Holiday Mess', icon: Utensils },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const statusColor = (status: StudentOutpass['status']) => {
    switch (status) {
      case 'APPROVED':
        return 'text-emerald-700';
      case 'PENDING_RC':
        return 'text-amber-700';
      case 'OUT_OF_CAMPUS':
        return 'text-sky-700';
      default:
        return 'text-slate-600';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 bg-white">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <span className="text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap">
            MIT Student Portal
          </span>
        </div>

        <nav aria-label="Student portal navigation" className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-teal-50 text-teal-900'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="px-2">
            <p className="text-sm font-medium text-slate-900 truncate">{student.name}</p>
            <p className="text-xs font-mono text-slate-500 truncate">
              {student.registerNumber} · {student.roomNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw] bg-white border-r border-slate-200 flex flex-col">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="text-base font-semibold tracking-tight text-slate-900">
                MIT Student Portal
              </span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileNavOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav aria-label="Mobile navigation" className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                      active
                        ? 'bg-teal-50 text-teal-900'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <p className="text-sm font-medium text-slate-900 px-2 truncate">{student.name}</p>
              <p className="text-xs font-mono text-slate-500 px-2 mb-3">
                {student.registerNumber}
              </p>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 sm:px-6 lg:px-8 bg-white border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-500 hidden sm:inline">Student</span>
              <span className="text-slate-400 hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {SECTION_LABELS[section]}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowApplyModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-800 hover:bg-teal-900 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Outpass</span>
          </button>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          {banner && (
            <div
              role="alert"
              className={`flex items-center justify-between gap-4 px-4 py-3 rounded-lg border text-sm ${
                banner.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-800'
              }`}
            >
              <span>{banner.text}</span>
              <button
                type="button"
                aria-label="Dismiss message"
                onClick={() => setBanner(null)}
                className="p-1 text-current opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {section === 'overview' && (
            <div className="space-y-8">
              <div>
                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
                  {student.name}
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  {student.hostelBlock} Block · Room <span className="font-mono">{student.roomNumber}</span> · {student.branch} ({student.year} Year)
                </p>
              </div>

              {/* Clean Single-Elevation Summary Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-5 border-b border-r lg:border-b-0 border-slate-200">
                  <p className="text-xs text-slate-500">Active Outpasses</p>
                  <p className="text-2xl font-semibold font-mono text-slate-900 mt-1 tabular-nums">
                    {summary.activeCount}
                  </p>
                </div>
                <div className="p-5 border-b lg:border-b-0 lg:border-r border-slate-200">
                  <p className="text-xs text-slate-500">Pending Review</p>
                  <p className="text-2xl font-semibold font-mono text-slate-900 mt-1 tabular-nums">
                    {summary.pendingCount}
                  </p>
                </div>
                <div className="p-5 border-r border-slate-200">
                  <p className="text-xs text-slate-500">Approved & Ready</p>
                  <p className="text-2xl font-semibold font-mono text-slate-900 mt-1 tabular-nums">
                    {summary.approvedCount}
                  </p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-slate-500">Completed Trips</p>
                  <p className="text-2xl font-semibold font-mono text-slate-900 mt-1 tabular-nums">
                    {summary.completedCount}
                  </p>
                </div>
              </div>

              {/* Active Applications */}
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-lg font-semibold text-slate-900">
                    Active Applications
                  </h2>
                  {outpasses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => navigate('history')}
                      className="text-sm font-medium text-teal-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      View all history
                    </button>
                  )}
                </div>

                {loadingData ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[1, 2].map((n) => (
                      <div
                        key={n}
                        className="h-44 rounded-xl border border-slate-200 bg-white p-6 animate-pulse"
                      />
                    ))}
                  </div>
                ) : activeOutpasses.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
                    <p className="text-sm font-semibold text-slate-900">
                      No active outpasses
                    </p>
                    <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
                      Apply whenever you need leave to travel home, attend an official event, or take medical recovery time.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowApplyModal(true)}
                      className="mt-5 px-4 py-2 rounded-lg bg-teal-800 hover:bg-teal-900 text-white text-sm font-semibold cursor-pointer"
                    >
                      Apply for Outpass
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {activeOutpasses.map((op) => (
                      <article
                        key={op.outpassId}
                        className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-xs text-slate-500 font-mono tabular-nums">
                              {op.outpassId}
                              <span className="mx-1.5" aria-hidden="true">·</span>
                              {op.category === 'OFFICIAL_OD'
                                ? 'Official OD'
                                : op.category === 'NATIVE'
                                ? 'Native Place'
                                : op.category === 'MEDICAL'
                                ? 'Medical'
                                : 'General'}
                              <span className="mx-1.5" aria-hidden="true">·</span>
                              {op.proposedDays}d
                            </p>
                            <span className={`text-xs font-semibold whitespace-nowrap ${statusColor(op.status)}`}>
                              {STATUS_LABELS[op.status]}
                            </span>
                          </div>

                          <div>
                            <h3 className="text-base font-semibold text-slate-900">
                              {op.destination}
                            </h3>
                            <p className="text-sm text-slate-600 mt-0.5 line-clamp-2">
                              {op.purpose}
                            </p>
                          </div>

                          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
                            <div>
                              <p className="text-slate-500">Departure</p>
                              <p className="font-mono text-slate-900 mt-0.5 tabular-nums">
                                {formatDateTimeShort(op.departureDateTime)}
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-500">Return</p>
                              <p className="font-mono text-slate-900 mt-0.5 tabular-nums">
                                {formatDateTimeShort(op.returnDateTime)}
                              </p>
                            </div>
                          </div>

                          {op.rcDecision?.remarks && (
                            <p className="text-xs text-slate-600 pt-1">
                              RC note: {op.rcDecision.remarks}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200">
                          <button
                            type="button"
                            onClick={() => setSelectedPass(op)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                              op.status === 'APPROVED' || op.status === 'OUT_OF_CAMPUS'
                                ? 'bg-teal-800 hover:bg-teal-900 text-white'
                                : 'border border-slate-300 bg-white hover:bg-slate-50 text-slate-900'
                            }`}
                          >
                            <QrCode className="w-3.5 h-3.5" />
                            <span>
                              {op.status === 'APPROVED' || op.status === 'OUT_OF_CAMPUS'
                                ? 'View Gate QR'
                                : 'View Pass'}
                            </span>
                          </button>

                          {(op.status === 'PENDING_RC' || op.status === 'APPROVED') && (
                            <button
                              type="button"
                              onClick={() => handleCancelOutpass(op.outpassId)}
                              className="px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              {/* Upcoming Holiday Mess Callout */}
              {nextHolidayPeriod && (
                <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-500">Upcoming Holiday Mess Declaration</p>
                    <h2 className="text-base font-semibold text-slate-900 mt-0.5">
                      {nextHolidayPeriod.name}
                    </h2>
                    <p className="text-sm text-slate-600 mt-0.5">
                      {buildHolidaySummaryText(nextHolidayDec)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('mess')}
                    className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {nextHolidayDec ? 'Review Declaration' : 'Declare Meals'}
                  </button>
                </section>
              )}
            </div>
          )}

          {section === 'history' && (
            <StudentHistoryView
              outpasses={outpasses}
              onViewPass={setSelectedPass}
              onCancelPass={handleCancelOutpass}
              onNewOutpass={() => setShowApplyModal(true)}
            />
          )}

          {section === 'mess' && (
            <StudentHolidayMessView
              periods={periods}
              declarations={declarations}
              onSaved={handleDeclarationSaved}
            />
          )}

          {section === 'profile' && (
            <StudentProfileView student={student} onUpdated={setStudent} />
          )}
        </main>

        <footer className="border-t border-slate-200 py-5 px-4 sm:px-6 lg:px-8 text-xs text-slate-500 no-print">
          <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <p>© 2026 MIT Hostels, Anna University. Student Outpass Portal.</p>
            <p className="font-mono">Chromepet, Chennai</p>
          </div>
        </footer>
      </div>

      {showApplyModal && (
        <OutpassApplyModal
          student={student}
          onClose={() => setShowApplyModal(false)}
          onCreated={handleOutpassCreated}
        />
      )}

      {selectedPass && (
        <OutpassPassModal
          outpass={selectedPass}
          onClose={() => setSelectedPass(null)}
        />
      )}
    </div>
  );
}
