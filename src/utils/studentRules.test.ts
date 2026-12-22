import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeProposedDays,
  computeStudentSummary,
  countPlannedMeals,
  detectOutpassCategory,
  filterHistoryOutpasses,
  generateDateRangeList,
  isDeclarationClosed,
  normalizeRegisterNumber,
  validateOutpassDraft,
} from './studentRules';
import { StudentOutpass } from '../types/student';

const sampleOutpass = (overrides: Partial<StudentOutpass>): StudentOutpass => ({
  outpassId: 'OP-2026-1001',
  studentId: 'STU_2026503040',
  studentRegNo: '2026503040',
  studentName: 'Vibin Appachi',
  hostelBlock: 'Thamirabarani',
  roomNumber: '6206',
  branch: 'CSE',
  year: 'I',
  studentPhone: '9363622865',
  parentPhone: '9363622865',
  destination: 'Madurai',
  visitAddress: 'Koodal Nagar',
  purpose: 'Family visit',
  category: 'NATIVE',
  isMedicalLeave: false,
  isNativePlace: true,
  proposedDays: 2,
  departureDateTime: '2026-12-26T10:00:00.000Z',
  returnDateTime: '2026-12-28T10:00:00.000Z',
  status: 'PENDING_RC',
  verificationToken: 'TOKEN-1',
  academicYear: '2026-2027',
  createdAt: '2026-12-20T10:00:00.000Z',
  updatedAt: '2026-12-20T10:00:00.000Z',
  ...overrides,
});

test('normalizeRegisterNumber trims and strips unsafe characters', () => {
  assert.equal(normalizeRegisterNumber(' 2026503040/mit '), '2026503040MIT');
  assert.equal(normalizeRegisterNumber('stu-01_a'), 'STU-01_A');
});

test('detectOutpassCategory prioritizes medical then explicit then native keywords', () => {
  assert.deepEqual(
    detectOutpassCategory({
      isMedicalLeave: true,
      destination: 'Home',
      purpose: 'Fever',
      visitAddress: 'Native',
    }),
    { category: 'MEDICAL', isNativePlace: false }
  );

  assert.deepEqual(
    detectOutpassCategory({
      isMedicalLeave: false,
      destination: 'Madurai',
      purpose: 'Visiting parents at hometown',
      visitAddress: 'Main Road',
    }),
    { category: 'NATIVE', isNativePlace: true }
  );

  assert.deepEqual(
    detectOutpassCategory({
      isMedicalLeave: false,
      destination: 'Guindy Tech Park',
      purpose: 'Workshop',
      visitAddress: 'Chennai',
    }),
    { category: 'GENERAL', isNativePlace: false }
  );
});

test('computeProposedDays rounds up positive spans and returns 0 for invalid ranges', () => {
  assert.equal(computeProposedDays('2026-12-26T10:00:00Z', '2026-12-28T11:00:00Z'), 3);
  assert.equal(computeProposedDays('2026-12-28T10:00:00Z', '2026-12-26T10:00:00Z'), 0);
});

test('validateOutpassDraft enforces required fields, date order, phone digits, and declaration', () => {
  const base = {
    destination: 'Madurai',
    purpose: 'Weekend visit',
    visitAddress: '24 Koodal Nagar',
    departureDateTime: '2026-12-26T10:00',
    returnDateTime: '2026-12-28T10:00',
    parentPhone: '9363622865',
    declaration: true,
    isMedicalLeave: false,
  };
  assert.equal(validateOutpassDraft(base), null);
  assert.match(validateOutpassDraft({ ...base, destination: '  ' }) || '', /destination/i);
  assert.match(
    validateOutpassDraft({ ...base, returnDateTime: '2026-12-25T10:00' }) || '',
    /later than departure/i
  );
  assert.match(validateOutpassDraft({ ...base, parentPhone: '12345' }) || '', /10-digit/i);
  assert.match(validateOutpassDraft({ ...base, declaration: false }) || '', /declaration/i);
  assert.match(
    validateOutpassDraft({
      ...base,
      isMedicalLeave: true,
      diseaseType: 'Other Medical Illness',
      customDisease: '',
    }) || '',
    /medical condition/i
  );
});

test('computeStudentSummary tallies active and past statuses accurately', () => {
  const stats = computeStudentSummary([
    sampleOutpass({ outpassId: '1', status: 'PENDING_RC' }),
    sampleOutpass({ outpassId: '2', status: 'APPROVED' }),
    sampleOutpass({ outpassId: '3', status: 'OUT_OF_CAMPUS' }),
    sampleOutpass({ outpassId: '4', status: 'RETURNED_TO_CAMPUS' }),
    sampleOutpass({ outpassId: '5', status: 'CANCELLED' }),
  ]);
  assert.equal(stats.activeCount, 3);
  assert.equal(stats.pendingCount, 1);
  assert.equal(stats.approvedCount, 1);
  assert.equal(stats.outOfCampusCount, 1);
  assert.equal(stats.completedCount, 1);
  assert.equal(stats.totalCount, 5);
});

test('filterHistoryOutpasses filters by status and search term', () => {
  const list = [
    sampleOutpass({ outpassId: 'OP-1', status: 'RETURNED_TO_CAMPUS', destination: 'Madurai' }),
    sampleOutpass({ outpassId: 'OP-2', status: 'RETURNED_TO_CAMPUS', destination: 'Coimbatore' }),
    sampleOutpass({ outpassId: 'OP-3', status: 'CANCELLED', destination: 'Salem' }),
  ];
  assert.equal(filterHistoryOutpasses(list, 'RETURNED_TO_CAMPUS', '').length, 2);
  assert.equal(filterHistoryOutpasses(list, 'ALL', 'coimbatore').length, 1);
  assert.equal(filterHistoryOutpasses(list, 'CANCELLED', 'madurai').length, 0);
});

test('generateDateRangeList and countPlannedMeals compute inclusive vacation totals', () => {
  const dates = generateDateRangeList('2027-01-13', '2027-01-15');
  assert.deepEqual(dates, ['2027-01-13', '2027-01-14', '2027-01-15']);

  const meals = countPlannedMeals(true, dates, {
    '2027-01-13': { breakfast: true, lunch: true, dinner: true },
    '2027-01-14': { breakfast: false, lunch: true, dinner: true },
    '2027-01-15': { breakfast: true, lunch: false, dinner: false },
  });
  assert.deepEqual(meals, { days: 3, breakfast: 2, lunch: 2, dinner: 2, totalMeals: 6 });
  assert.deepEqual(countPlannedMeals(false, dates, {}), {
    days: 0,
    breakfast: 0,
    lunch: 0,
    dinner: 0,
    totalMeals: 0,
  });
});

test('isDeclarationClosed compares deadline timestamp', () => {
  const period = {
    id: 'p1',
    name: 'Pongal',
    startDate: '2027-01-13',
    endDate: '2027-01-19',
    submissionDeadline: '2027-01-11T18:00:00.000Z',
    academicYear: '2026-2027',
    description: '',
    isActive: true,
  };
  assert.equal(isDeclarationClosed(period, Date.parse('2027-01-10T00:00:00.000Z')), false);
  assert.equal(isDeclarationClosed(period, Date.parse('2027-01-12T00:00:00.000Z')), true);
});
