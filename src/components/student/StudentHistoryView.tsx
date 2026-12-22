import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { STATUS_LABELS, StudentOutpass } from '../../types/student';
import { filterHistoryOutpasses, formatDateTimeShort } from '../../utils/studentRules';

interface StudentHistoryViewProps {
  outpasses: StudentOutpass[];
  onViewPass: (outpass: StudentOutpass) => void;
  onCancelPass: (outpassId: string) => void;
  onNewOutpass: () => void;
}

const STATUS_TABS = [
  { id: 'ALL', label: 'All' },
  { id: 'APPROVED', label: 'Approved' },
  { id: 'PENDING_RC', label: 'Pending' },
  { id: 'RETURNED_TO_CAMPUS', label: 'Returned' },
  { id: 'CANCELLED', label: 'Cancelled' },
] as const;

export const StudentHistoryView: React.FC<StudentHistoryViewProps> = ({
  outpasses,
  onViewPass,
  onCancelPass,
  onNewOutpass,
}) => {
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(
    () => filterHistoryOutpasses(outpasses, statusFilter, searchQuery),
    [outpasses, statusFilter, searchQuery]
  );

  const statusTextColor = (status: StudentOutpass['status']) => {
    switch (status) {
      case 'APPROVED':
        return 'text-emerald-700';
      case 'PENDING_RC':
        return 'text-amber-700';
      case 'OUT_OF_CAMPUS':
        return 'text-sky-700';
      case 'REJECTED':
        return 'text-red-700';
      default:
        return 'text-slate-600';
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Outpass History
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Search and inspect every outpass application filed under your register number.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 border-b border-slate-200">
          <div
            role="tablist"
            aria-label="Filter outpass history by status"
            className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100"
          >
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={statusFilter === tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search outpasses by ID, destination, or purpose"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search destination or ID"
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              {outpasses.length === 0 ? 'No outpasses recorded yet' : 'No matching outpasses'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {outpasses.length === 0
                ? 'Submit your first digital outpass to track approvals and gate records here.'
                : 'Try adjusting the status filter or search query.'}
            </p>
            {outpasses.length === 0 && (
              <button
                type="button"
                onClick={onNewOutpass}
                className="mt-4 px-4 py-2 rounded-lg bg-teal-800 hover:bg-teal-900 text-white text-sm font-medium cursor-pointer"
              >
                New Outpass
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-3 px-4 font-medium">Pass ID</th>
                  <th className="py-3 px-4 font-medium">Destination</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Departure</th>
                  <th className="py-3 px-4 font-medium">Return</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((op) => (
                  <tr key={op.outpassId} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                      {op.outpassId}
                    </td>
                    <td className="py-3 px-4 text-slate-900">
                      <p className="font-medium truncate max-w-[220px]">{op.destination}</p>
                      <p className="text-xs text-slate-500 truncate max-w-[220px]">{op.purpose}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {op.category === 'OFFICIAL_OD'
                        ? 'Official OD'
                        : op.category === 'NATIVE'
                        ? 'Native Place'
                        : op.category === 'MEDICAL'
                        ? 'Medical'
                        : 'General'}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                      {formatDateTimeShort(op.departureDateTime)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                      {formatDateTimeShort(op.returnDateTime)}
                    </td>
                    <td className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${statusTextColor(op.status)}`}>
                      {STATUS_LABELS[op.status]}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onViewPass(op)}
                          className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium text-slate-800 cursor-pointer"
                        >
                          View Pass
                        </button>
                        {(op.status === 'PENDING_RC' || op.status === 'APPROVED') && (
                          <button
                            type="button"
                            onClick={() => onCancelPass(op.outpassId)}
                            className="px-2.5 py-1.5 rounded-md border border-red-200 bg-white hover:bg-red-50 text-xs font-medium text-red-700 cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
