import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, X } from 'lucide-react';
import { STATUS_LABELS, StudentOutpass } from '../../types/student';
import { formatDateTimeShort } from '../../utils/studentRules';

interface OutpassPassModalProps {
  outpass: StudentOutpass;
  onClose: () => void;
}

export const OutpassPassModal: React.FC<OutpassPassModalProps> = ({ outpass, onClose }) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    const payload = JSON.stringify({
      outpassId: outpass.outpassId,
      studentRegNo: outpass.studentRegNo,
      studentName: outpass.studentName,
      status: outpass.status,
      departure: outpass.departureDateTime,
      return: outpass.returnDateTime,
      token: outpass.verificationToken,
    });

    QRCode.toDataURL(payload, {
      width: 240,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [outpass]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pass-modal-title"
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-slate-200 bg-slate-50 no-print">
          <div className="flex items-center gap-2 text-sm">
            <span id="pass-modal-title" className="font-mono font-semibold text-slate-900">
              {outpass.outpassId}
            </span>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <span className="text-slate-600">{STATUS_LABELS[outpass.status]}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-800 hover:bg-teal-900 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Pass</span>
            </button>
            <button
              type="button"
              aria-label="Close pass certificate"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div id="printable-outpass-pass" className="p-6 sm:p-8 bg-white text-slate-900">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-900">
            <div>
              <h3 className="text-xl font-semibold tracking-tight text-slate-900">
                Hostel Digital Outpass
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Madras Institute of Technology, Anna University · Chromepet, Chennai
              </p>
            </div>
            <div className="sm:text-right text-xs font-mono text-slate-700">
              <p>AY {outpass.academicYear}</p>
              <p className="font-semibold text-slate-900">{outpass.verificationToken}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-6 border-b border-slate-200">
            <div className="sm:col-span-2 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div>
                <p className="text-xs text-slate-500">Student</p>
                <p className="font-semibold text-slate-900">{outpass.studentName}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Register Number</p>
                <p className="font-mono font-medium text-slate-900">{outpass.studentRegNo}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Hostel & Room</p>
                <p className="text-slate-900">{outpass.hostelBlock} · {outpass.roomNumber}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Parent Phone</p>
                <p className="font-mono text-slate-900">{outpass.parentPhone}</p>
              </div>
              <div className="col-span-2 pt-2 border-t border-slate-100">
                <p className="text-xs text-slate-500">Destination</p>
                <p className="font-medium text-slate-900">{outpass.destination}</p>
              </div>
              <div className="col-span-2">
                <p className="text-xs text-slate-500">Purpose</p>
                <p className="text-slate-700">{outpass.purpose}</p>
              </div>
              <div className="col-span-2">
                <p className="text-xs text-slate-500">Visit Address</p>
                <p className="text-slate-700">{outpass.visitAddress}</p>
              </div>
            </div>

            <div className="flex flex-col items-center justify-center p-4 rounded-lg border border-slate-200 bg-slate-50">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR verification code for ${outpass.outpassId}`}
                  className="w-36 h-36 rounded bg-white p-1.5 border border-slate-200"
                />
              ) : (
                <div className="w-36 h-36 rounded bg-slate-200 flex items-center justify-center text-xs text-slate-500">
                  Loading QR
                </div>
              )}
              <p className="mt-2.5 text-xs font-mono text-slate-600 text-center">
                Scan at Campus Gate
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-5 text-sm border-b border-slate-200">
            <div>
              <p className="text-xs text-slate-500">Departure</p>
              <p className="font-mono font-medium text-slate-900 mt-0.5">
                {formatDateTimeShort(outpass.departureDateTime)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Expected Return</p>
              <p className="font-mono font-medium text-slate-900 mt-0.5">
                {formatDateTimeShort(outpass.returnDateTime)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Status</p>
              <p className="font-medium text-slate-900 mt-0.5">
                {STATUS_LABELS[outpass.status]}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-5 text-xs text-slate-600">
            <div>
              <p className="font-medium text-slate-900">Resident Counsellor</p>
              {outpass.rcDecision ? (
                <p className="mt-1">
                  {outpass.rcDecision.rcName} · {outpass.rcDecision.decision === 'APPROVED' ? 'Approved' : 'Declined'}
                  {outpass.rcDecision.remarks ? ` · "${outpass.rcDecision.remarks}"` : ''}
                </p>
              ) : (
                <p className="mt-1 text-slate-500">Awaiting review</p>
              )}
            </div>
            <div>
              <p className="font-medium text-slate-900">Gate Record</p>
              {outpass.gateLogs?.departedAt ? (
                <p className="mt-1 font-mono">
                  Out: {formatDateTimeShort(outpass.gateLogs.departedAt)}
                  {outpass.gateLogs.returnedAt ? ` · In: ${formatDateTimeShort(outpass.gateLogs.returnedAt)}` : ''}
                </p>
              ) : (
                <p className="mt-1 text-slate-500">No gate scan recorded yet</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
