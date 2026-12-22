import React, { useState } from 'react';
import {
  STUDENT_BRANCHES,
  STUDENT_HOSTEL_BLOCKS,
  StudentAccount,
} from '../../types/student';
import { studentApi } from '../../api/studentApi';

interface StudentProfileViewProps {
  student: StudentAccount;
  onUpdated: (student: StudentAccount) => void;
}

export const StudentProfileView: React.FC<StudentProfileViewProps> = ({
  student,
  onUpdated,
}) => {
  const [name, setName] = useState(student.name);
  const [phone, setPhone] = useState(student.phone);
  const [hostelBlock, setHostelBlock] = useState(student.hostelBlock);
  const [roomNumber, setRoomNumber] = useState(student.roomNumber);
  const [branch, setBranch] = useState(student.branch);
  const [year, setYear] = useState(student.year);
  const [parentPhone, setParentPhone] = useState(student.parentPhone);
  const [guardianName, setGuardianName] = useState(student.guardianName || '');

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setSavingProfile(true);
    try {
      const updated = await studentApi.updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        hostelBlock,
        roomNumber: roomNumber.trim(),
        branch,
        year,
        parentPhone: parentPhone.trim(),
        guardianName: guardianName.trim(),
      });
      onUpdated(updated);
      setProfileMsg({ type: 'success', text: 'Profile updated.' });
    } catch (err) {
      setProfileMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    setSavingPassword(true);
    try {
      await studentApi.updatePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setPasswordMsg({ type: 'success', text: 'Password updated.' });
    } catch (err) {
      setPasswordMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update password.',
      });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Student Profile
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Keep your hostel room and parent contact details current for outpass verification.
        </p>
      </div>

      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
          <div>
            <p className="text-sm font-semibold text-slate-900">Hostel & Academic Details</p>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">
              Register No: {student.registerNumber} · {student.email}
            </p>
          </div>
        </div>

        {profileMsg && (
          <div
            role="alert"
            className={`px-3.5 py-2.5 rounded-lg border text-sm ${
              profileMsg.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {profileMsg.text}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="prof-name" className="block text-sm font-medium text-slate-700 mb-1">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-10 px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              required
            />
          </div>
          <div>
            <label htmlFor="prof-phone" className="block text-sm font-medium text-slate-700 mb-1">
              Student Phone
            </label>
            <input
              id="prof-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full h-10 px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              required
            />
          </div>
          <div>
            <label htmlFor="prof-block" className="block text-sm font-medium text-slate-700 mb-1">
              Hostel Block
            </label>
            <select
              id="prof-block"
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
            <label htmlFor="prof-room" className="block text-sm font-medium text-slate-700 mb-1">
              Room Number
            </label>
            <input
              id="prof-room"
              type="text"
              value={roomNumber}
              onChange={(e) => setRoomNumber(e.target.value)}
              className="w-full h-10 px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              required
            />
          </div>
          <div>
            <label htmlFor="prof-branch" className="block text-sm font-medium text-slate-700 mb-1">
              Department
            </label>
            <select
              id="prof-branch"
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
            <label htmlFor="prof-year" className="block text-sm font-medium text-slate-700 mb-1">
              Year of Study
            </label>
            <select
              id="prof-year"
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
          <div>
            <label htmlFor="prof-parent" className="block text-sm font-medium text-slate-700 mb-1">
              Parent Phone
            </label>
            <input
              id="prof-parent"
              type="tel"
              value={parentPhone}
              onChange={(e) => setParentPhone(e.target.value)}
              className="w-full h-10 px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              required
            />
          </div>
          <div>
            <label htmlFor="prof-guardian" className="block text-sm font-medium text-slate-700 mb-1">
              Guardian Name
            </label>
            <input
              id="prof-guardian"
              type="text"
              value={guardianName}
              onChange={(e) => setGuardianName(e.target.value)}
              className="w-full h-10 px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-200">
          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2 rounded-lg bg-teal-800 hover:bg-teal-900 text-white text-sm font-semibold disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {savingProfile ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      <form
        onSubmit={handleSavePassword}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="pb-3 border-b border-slate-200">
          <p className="text-sm font-semibold text-slate-900">Change Password</p>
        </div>

        {passwordMsg && (
          <div
            role="alert"
            className={`px-3.5 py-2.5 rounded-lg border text-sm ${
              passwordMsg.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {passwordMsg.text}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pw-current" className="block text-sm font-medium text-slate-700 mb-1">
              Current Password
            </label>
            <input
              id="pw-current"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full h-10 px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              required
            />
          </div>
          <div>
            <label htmlFor="pw-new" className="block text-sm font-medium text-slate-700 mb-1">
              New Password
            </label>
            <input
              id="pw-new"
              type="password"
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full h-10 px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              required
            />
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-slate-200">
          <button
            type="submit"
            disabled={savingPassword}
            className="px-5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-sm font-medium disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {savingPassword ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>
    </div>
  );
};
