import React, { useState } from 'react';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { studentApi } from '../../api/studentApi';
import {
  STUDENT_BRANCHES,
  STUDENT_HOSTEL_BLOCKS,
  StudentAccount,
} from '../../types/student';
import campusPhoto from '../../assets/images/mit_campus_courtyard_1797950837418.jpg';

interface StudentAuthViewProps {
  onAuthenticated: (student: StudentAccount) => void;
}

export const StudentAuthView: React.FC<StudentAuthViewProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Registration fields
  const [registerNumber, setRegisterNumber] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [hostelBlock, setHostelBlock] = useState<string>(STUDENT_HOSTEL_BLOCKS[1]);
  const [roomNumber, setRoomNumber] = useState('');
  const [branch, setBranch] = useState<string>(STUDENT_BRANCHES[1]);
  const [year, setYear] = useState('I');
  const [parentPhone, setParentPhone] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!identifier.trim() || !password) {
      setError('Enter your Register Number or Email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const { student } = await studentApi.login(identifier.trim(), password);
      onAuthenticated(student);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!registerNumber.trim() || !name.trim() || !email.trim() || !roomNumber.trim()) {
      setError('Complete all required fields to create your student account.');
      return;
    }
    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    setSubmitting(true);
    try {
      const { student } = await studentApi.register({
        registerNumber: registerNumber.trim(),
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        hostelBlock,
        roomNumber: roomNumber.trim(),
        branch,
        year,
        parentPhone: parentPhone.trim(),
        guardianName: guardianName.trim() || undefined,
        password: regPassword,
      });
      onAuthenticated(student);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoStudent = (regNo: string) => {
    setMode('login');
    setIdentifier(regNo);
    setPassword('mit2026');
    setError(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 grid grid-cols-1 lg:grid-cols-12">
      {/* Left Campus Visual Column */}
      <div className="relative hidden lg:flex lg:col-span-5 xl:col-span-6 overflow-hidden bg-slate-900">
        <img
          src={campusPhoto}
          alt="MIT Campus hostel courtyard in Chennai during morning sunlight"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-slate-950/60"
          aria-hidden="true"
        />
        <div className="relative z-10 flex flex-col justify-between p-12 text-white w-full">
          <div>
            <p className="text-sm font-semibold tracking-tight text-white/95">
              MIT Hostels
            </p>
            <p className="text-xs text-white/75 mt-1">
              Anna University · Chromepet, Chennai
            </p>
          </div>
          <div className="max-w-lg">
            <h1 className="text-4xl font-semibold tracking-tight leading-tight text-balance">
              Digital outpass and holiday mess portal for hostel residents.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-white/80">
              Submit leave requests, retrieve your printable gate QR certificate once approved, and declare vacation meal preferences from one dedicated student workspace.
            </p>
          </div>
        </div>
      </div>

      {/* Right Form Column */}
      <div className="lg:col-span-7 xl:col-span-6 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <p className="text-xs font-medium text-teal-800 mb-2">
              Student Resident Access
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 text-balance">
              {mode === 'login' ? 'Sign in to your account' : 'Create student account'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              {mode === 'login'
                ? 'Use your university register number or MIT email address.'
                : 'Register your hostel room details to apply for digital outpasses.'}
            </p>
          </div>

          {/* Segmented Mode Control */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 gap-1 p-1 mb-6 rounded-lg bg-slate-200/70"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`py-2 px-4 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Register
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 px-3.5 py-2.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="student-identifier"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Register Number or Email
                </label>
                <input
                  id="student-identifier"
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="2026503040"
                  className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="student-password"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="student-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full h-11 pl-3.5 pr-11 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    required
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 px-5 rounded-lg bg-teal-800 hover:bg-teal-900 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
              >
                <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
                {!submitting && <ArrowRight className="w-4 h-4" />}
              </button>

              <div className="pt-5 mt-5 border-t border-slate-200">
                <p className="text-xs text-slate-600 mb-2.5">
                  Demo student accounts (password: <span className="font-mono text-slate-900">mit2026</span>)
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fillDemoStudent('2026503040')}
                    className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-slate-800 transition-colors cursor-pointer"
                  >
                    Vibin · <span className="font-mono">2026503040</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemoStudent('2022506042')}
                    className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-slate-800 transition-colors cursor-pointer"
                  >
                    Vignesh · <span className="font-mono">2022506042</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemoStudent('2023504018')}
                    className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-slate-800 transition-colors cursor-pointer"
                  >
                    Ananya · <span className="font-mono">2023504018</span>
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-no" className="block text-xs font-medium text-slate-700 mb-1">
                    Register Number
                  </label>
                  <input
                    id="reg-no"
                    type="text"
                    value={registerNumber}
                    onChange={(e) => setRegisterNumber(e.target.value)}
                    placeholder="2026503099"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="reg-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Arjun Kumar"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 mb-1">
                    College Email
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="arjun@mitindia.edu"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-700 mb-1">
                    Student Phone
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9840123456"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-block" className="block text-xs font-medium text-slate-700 mb-1">
                    Hostel Block
                  </label>
                  <select
                    id="reg-block"
                    value={hostelBlock}
                    onChange={(e) => setHostelBlock(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  >
                    {STUDENT_HOSTEL_BLOCKS.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="reg-room" className="block text-xs font-medium text-slate-700 mb-1">
                    Room Number
                  </label>
                  <input
                    id="reg-room"
                    type="text"
                    value={roomNumber}
                    onChange={(e) => setRoomNumber(e.target.value)}
                    placeholder="204"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label htmlFor="reg-branch" className="block text-xs font-medium text-slate-700 mb-1">
                    Department
                  </label>
                  <select
                    id="reg-branch"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  >
                    {STUDENT_BRANCHES.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="reg-year" className="block text-xs font-medium text-slate-700 mb-1">
                    Year
                  </label>
                  <select
                    id="reg-year"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  >
                    <option value="I">I</option>
                    <option value="II">II</option>
                    <option value="III">III</option>
                    <option value="IV">IV</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-parent-phone" className="block text-xs font-medium text-slate-700 mb-1">
                    Parent Phone
                  </label>
                  <input
                    id="reg-parent-phone"
                    type="tel"
                    value={parentPhone}
                    onChange={(e) => setParentPhone(e.target.value)}
                    placeholder="9444198765"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="reg-guardian" className="block text-xs font-medium text-slate-700 mb-1">
                    Guardian Name
                  </label>
                  <input
                    id="reg-guardian"
                    type="text"
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    placeholder="Optional"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-xs font-medium text-slate-700 mb-1">
                  Password (minimum 6 characters)
                </label>
                <input
                  id="reg-password"
                  type="password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Create a password"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 px-5 rounded-lg bg-teal-800 hover:bg-teal-900 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Creating account...' : 'Create student account'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
