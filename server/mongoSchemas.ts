/**
 * MongoDB collection names, index specs, and Mongoose-ready schema descriptors
 * matching the Express runtime store (`server/studentStore.ts`) and FastAPI
 * Motor backend (`fastapi_backend/models.py`).
 *
 * When deploying against a live MongoDB instance (`MONGODB_URI`), install
 * `mongoose` and instantiate schemas directly from these definitions.
 */

export const MONGO_COLLECTIONS = {
  STUDENTS: 'students',
  OUTPASSES: 'outpasses',
  HOLIDAY_PERIODS: 'holiday_periods',
  HOLIDAY_DECLARATIONS: 'holiday_declarations',
} as const;

export const MONGO_INDEXES = {
  students: [
    { key: { registerNumber: 1 }, unique: true },
    { key: { email: 1 }, unique: true },
    { key: { hostelBlock: 1, roomNumber: 1 } },
  ],
  outpasses: [
    { key: { outpassId: 1 }, unique: true },
    { key: { studentId: 1, createdAt: -1 } },
    { key: { studentRegNo: 1, status: 1 } },
  ],
  holiday_periods: [
    { key: { id: 1 }, unique: true },
    { key: { startDate: -1 } },
  ],
  holiday_declarations: [
    { key: { studentId: 1, periodId: 1 }, unique: true },
  ],
} as const;

export const STUDENT_SCHEMA_SPEC = {
  id: { type: 'String', required: true, unique: true },
  registerNumber: { type: 'String', required: true, unique: true, uppercase: true, trim: true },
  name: { type: 'String', required: true, maxlength: 120 },
  email: { type: 'String', required: true, unique: true, lowercase: true },
  phone: { type: 'String', required: true },
  hostelBlock: { type: 'String', required: true },
  roomNumber: { type: 'String', required: true },
  branch: { type: 'String', required: true },
  year: { type: 'String', required: true },
  parentPhone: { type: 'String', required: true },
  guardianName: { type: 'String', required: false },
  passwordSalt: { type: 'String', required: true, select: false },
  passwordHash: { type: 'String', required: true, select: false },
} as const;

export const OUTPASS_SCHEMA_SPEC = {
  outpassId: { type: 'String', required: true, unique: true },
  studentId: { type: 'String', required: true, index: true },
  studentRegNo: { type: 'String', required: true, index: true },
  destination: { type: 'String', required: true, maxlength: 160 },
  visitAddress: { type: 'String', required: true, maxlength: 320 },
  purpose: { type: 'String', required: true, maxlength: 500 },
  category: { type: 'String', enum: ['NATIVE', 'GENERAL', 'MEDICAL', 'OFFICIAL_OD', 'EMERGENCY'] },
  isMedicalLeave: { type: 'Boolean', default: false },
  isNativePlace: { type: 'Boolean', default: false },
  departureDateTime: { type: 'String', required: true },
  returnDateTime: { type: 'String', required: true },
  status: {
    type: 'String',
    enum: ['PENDING_RC', 'APPROVED', 'REJECTED', 'OUT_OF_CAMPUS', 'RETURNED_TO_CAMPUS', 'CANCELLED', 'EXPIRED'],
    default: 'PENDING_RC',
  },
  verificationToken: { type: 'String', required: true },
} as const;
