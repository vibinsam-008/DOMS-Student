import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  STUDENT_COMMON_DISEASES,
  StudentAccount,
  StudentOutpass,
  StudentOutpassCategory,
} from '../../types/student';
import { studentApi } from '../../api/studentApi';
import {
  computeProposedDays,
  detectOutpassCategory,
  toDatetimeLocalValue,
  validateOutpassDraft,
} from '../../utils/studentRules';

interface OutpassApplyModalProps {
  student: StudentAccount;
  onClose: () => void;
  onCreated: (outpass: StudentOutpass) => void;
}

export const OutpassApplyModal: React.FC<OutpassApplyModalProps> = ({
  student,
  onClose,
  onCreated,
}) => {
  const defaults = useMemo(() => {
    const now = new Date();
    const dep = new Date(now.getTime() + 2 * 3600 * 1000);
    const ret = new Date(now.getTime() + (2 * 24 + 2) * 3600 * 1000);
    return {
      dep: toDatetimeLocalValue(dep),
      ret: toDatetimeLocalValue(ret),
    };
  }, []);

  const [category, setCategory] = useState<StudentOutpassCategory>('GENERAL');
  const [diseaseType, setDiseaseType] = useState<string>(STUDENT_COMMON_DISEASES[0]);
  const [customDisease, setCustomDisease] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [hospitalClinic, setHospitalClinic] = useState('MIT Health Centre');
  const [symptoms, setSymptoms] = useState('');

  const [destination, setDestination] = useState('');
  const [purpose, setPurpose] = useState('');
  const [visitAddress, setVisitAddress] = useState('');
  const [departureDateTime, setDepartureDateTime] = useState(defaults.dep);
  const [returnDateTime, setReturnDateTime] = useState(defaults.ret);
  const [parentPhone, setParentPhone] = useState(student.parentPhone || '');
  const [declaration, setDeclaration] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isMedicalLeave = category === 'MEDICAL';
  const durationDays = computeProposedDays(departureDateTime, returnDateTime);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validationError = validateOutpassDraft({
      destination,
      purpose,
      visitAddress,
      departureDateTime,
      returnDateTime,
      parentPhone,
      declaration,
      isMedicalLeave,
      diseaseType,
      customDisease,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    const effectiveDisease =
      diseaseType === 'Other Medical Illness' ? customDisease.trim() : diseaseType;

    const detected = detectOutpassCategory({
      isMedicalLeave,
      destination,
      purpose,
      visitAddress,
      explicitCategory: category === 'GENERAL' ? undefined : category,
    });

    setSubmitting(true);
    try {
      const created = await studentApi.createOutpass({
        destination: destination.trim(),
        purpose: purpose.trim(),
        visitAddress: visitAddress.trim(),
        category: detected.category,
        isMedicalLeave,
        diseaseType: isMedicalLeave ? effectiveDisease : undefined,
        medicalDetails: isMedicalLeave
          ? {
              diseaseType: effectiveDisease,
              doctorName: doctorName.trim() || undefined,
              hospitalClinic: hospitalClinic.trim() || undefined,
              symptoms: symptoms.trim() || undefined,
              bedRestDays: durationDays || 1,
            }
          : undefined,
        departureDateTime: new Date(departureDateTime).toISOString(),
        returnDateTime: new Date(returnDateTime).toISOString(),
        parentPhone: parentPhone.trim(),
      });
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit outpass request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="apply-outpass-title"
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-xl my-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="apply-outpass-title" className="text-lg font-semibold text-slate-900">
              New Outpass Application
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {student.name} · <span className="font-mono">{student.registerNumber}</span> · {student.hostelBlock} Room {student.roomNumber}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close application form"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          <div>
            <span className="block text-sm font-medium text-slate-700 mb-2">
              Leave Type
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-lg bg-slate-100">
              {(
                [
                  { id: 'GENERAL', label: 'General' },
                  { id: 'NATIVE', label: 'Native Place' },
                  { id: 'MEDICAL', label: 'Medical' },
                  { id: 'OFFICIAL_OD', label: 'Official OD' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCategory(item.id)}
                  className={`py-2 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    category === item.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {isMedicalLeave && (
            <div className="p-4 rounded-lg border border-amber-200 bg-amber-50/60 space-y-3">
              <p className="text-xs font-semibold text-amber-900">
                Medical Leave Details
              </p>
              <div>
                <label htmlFor="med-disease" className="block text-xs font-medium text-slate-700 mb-1">
                  Condition
                </label>
                <select
                  id="med-disease"
                  value={diseaseType}
                  onChange={(e) => setDiseaseType(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                >
                  {STUDENT_COMMON_DISEASES.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              {diseaseType === 'Other Medical Illness' && (
                <div>
                  <label htmlFor="med-custom" className="block text-xs font-medium text-slate-700 mb-1">
                    Specify Condition
                  </label>
                  <input
                    id="med-custom"
                    type="text"
                    value={customDisease}
                    onChange={(e) => setCustomDisease(e.target.value)}
                    placeholder="e.g., Acute sinusitis"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="med-doctor" className="block text-xs font-medium text-slate-700 mb-1">
                    Doctor Name
                  </label>
                  <input
                    id="med-doctor"
                    type="text"
                    value={doctorName}
                    onChange={(e) => setDoctorName(e.target.value)}
                    placeholder="Optional"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
                <div>
                  <label htmlFor="med-hospital" className="block text-xs font-medium text-slate-700 mb-1">
                    Hospital or Clinic
                  </label>
                  <input
                    id="med-hospital"
                    type="text"
                    value={hospitalClinic}
                    onChange={(e) => setHospitalClinic(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="med-symptoms" className="block text-xs font-medium text-slate-700 mb-1">
                  Symptoms or Recovery Notes
                </label>
                <input
                  id="med-symptoms"
                  type="text"
                  value={symptoms}
                  onChange={(e) => setSymptoms(e.target.value)}
                  placeholder="Optional brief note"
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="op-destination" className="block text-sm font-medium text-slate-700 mb-1">
              Destination
            </label>
            <input
              id="op-destination"
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="e.g., Madurai (Native Place)"
              className="w-full h-10 px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              required
            />
          </div>

          <div>
            <label htmlFor="op-purpose" className="block text-sm font-medium text-slate-700 mb-1">
              Purpose of Leave
            </label>
            <textarea
              id="op-purpose"
              rows={2}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Reason for leaving campus"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 resize-none"
              required
            />
          </div>

          <div>
            <label htmlFor="op-address" className="block text-sm font-medium text-slate-700 mb-1">
              Address During Visit
            </label>
            <input
              id="op-address"
              type="text"
              value={visitAddress}
              onChange={(e) => setVisitAddress(e.target.value)}
              placeholder="Street address, city, and PIN code"
              className="w-full h-10 px-3.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="op-departure" className="block text-sm font-medium text-slate-700 mb-1">
                Departure Date & Time
              </label>
              <input
                id="op-departure"
                type="datetime-local"
                value={departureDateTime}
                onChange={(e) => setDepartureDateTime(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                required
              />
            </div>
            <div>
              <label htmlFor="op-return" className="block text-sm font-medium text-slate-700 mb-1">
                Expected Return
              </label>
              <input
                id="op-return"
                type="datetime-local"
                value={returnDateTime}
                onChange={(e) => setReturnDateTime(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label htmlFor="op-parent-phone" className="block text-sm font-medium text-slate-700 mb-1">
                Parent / Guardian Phone
              </label>
              <input
                id="op-parent-phone"
                type="tel"
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                placeholder="9444198765"
                className="w-full h-10 px-3.5 rounded-lg border border-slate-300 bg-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                required
              />
            </div>
            <div className="text-sm text-slate-600 pb-2.5 tabular-nums">
              Calculated duration:{' '}
              <span className="font-mono font-semibold text-slate-900">
                {durationDays > 0 ? `${durationDays} day${durationDays === 1 ? '' : 's'}` : 'Invalid range'}
              </span>
            </div>
          </div>

          <label className="flex items-start gap-3 p-3.5 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
            <input
              type="checkbox"
              checked={declaration}
              onChange={(e) => setDeclaration(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-teal-800 focus:ring-teal-700"
            />
            <span className="text-xs leading-relaxed text-slate-700">
              I confirm that the travel details above are accurate, my parent or guardian is informed, and I will report back to campus before the approved return time.
            </span>
          </label>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-lg bg-teal-800 hover:bg-teal-900 text-white text-sm font-semibold transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Outpass'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
