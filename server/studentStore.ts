import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', '.data');
const DB_FILE = path.join(DATA_DIR, 'student_portal_db.json');

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getTokenSecret(): string {
  return process.env.SESSION_SECRET || EPHEMERAL_SECRET;
}

export interface StoredStudent {
  id: string;
  registerNumber: string;
  name: string;
  email: string;
  phone: string;
  hostelBlock: string;
  roomNumber: string;
  branch: string;
  year: string;
  parentPhone: string;
  guardianName?: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicStudent {
  id: string;
  registerNumber: string;
  name: string;
  email: string;
  phone: string;
  hostelBlock: string;
  roomNumber: string;
  branch: string;
  year: string;
  parentPhone: string;
  guardianName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredOutpass {
  outpassId: string;
  studentId: string;
  studentRegNo: string;
  studentName: string;
  hostelBlock: string;
  roomNumber: string;
  branch: string;
  year: string;
  studentPhone: string;
  parentPhone: string;
  destination: string;
  visitAddress: string;
  purpose: string;
  category: 'NATIVE' | 'GENERAL' | 'MEDICAL' | 'OFFICIAL_OD' | 'EMERGENCY';
  isMedicalLeave: boolean;
  isNativePlace: boolean;
  diseaseType?: string;
  medicalDetails?: {
    diseaseType: string;
    doctorName?: string;
    hospitalClinic?: string;
    symptoms?: string;
    bedRestDays?: number;
  };
  proposedDays: number;
  departureDateTime: string;
  returnDateTime: string;
  status: 'PENDING_RC' | 'APPROVED' | 'REJECTED' | 'OUT_OF_CAMPUS' | 'RETURNED_TO_CAMPUS' | 'CANCELLED' | 'EXPIRED';
  rcDecision?: {
    decision: 'APPROVED' | 'REJECTED';
    rcId: string;
    rcName: string;
    remarks: string;
    parentCallVerified: boolean;
    decidedAt: string;
  };
  gateLogs?: {
    departedAt?: string;
    departedGatePost?: string;
    returnedAt?: string;
    returnedGatePost?: string;
    isLate?: boolean;
    securityNote?: string;
  };
  verificationToken: string;
  academicYear: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredHolidayPeriod {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  submissionDeadline: string;
  academicYear: string;
  description: string;
  isActive: boolean;
}

export interface StoredHolidayDeclaration {
  id: string;
  studentId: string;
  studentRegNo: string;
  studentName: string;
  hostelBlock: string;
  roomNumber: string;
  periodId: string;
  stayingInHostel: boolean;
  presenceDates: string[];
  mealsByDate: Record<string, { breakfast: boolean; lunch: boolean; dinner: boolean }>;
  operationalNotes: string;
  submittedAt: string;
  updatedAt: string;
  academicYear: string;
}

interface StudentDatabase {
  students: StoredStudent[];
  outpasses: StoredOutpass[];
  holidayPeriods: StoredHolidayPeriod[];
  holidayDeclarations: StoredHolidayDeclaration[];
}

export function normalizeRegNo(raw: string): string {
  return (raw || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const computed = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (computed.length !== expected.length) return false;
  return crypto.timingSafeEqual(computed, expected);
}

export function createSessionToken(student: PublicStudent): string {
  const payload = {
    sub: student.id,
    reg: student.registerNumber,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getTokenSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string): { sub: string; reg: string } | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getTokenSecret())
    .update(encoded)
    .digest('base64url');
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      sub?: string;
      reg?: string;
      exp?: number;
    };
    if (!payload.sub || !payload.reg || !payload.exp || Date.now() > payload.exp) {
      return null;
    }
    return { sub: payload.sub, reg: payload.reg };
  } catch {
    return null;
  }
}

export function toPublicStudent(student: StoredStudent): PublicStudent {
  const { passwordHash: _h, passwordSalt: _s, ...pub } = student;
  return pub;
}

function buildSeedDatabase(): StudentDatabase {
  const vibinPass = hashPassword('mit2026');
  const vigneshPass = hashPassword('mit2026');
  const ananyaPass = hashPassword('mit2026');

  const students: StoredStudent[] = [
    {
      id: 'STU_2026503040',
      registerNumber: '2026503040',
      name: 'Vibin Appachi',
      email: 'vibin.2026503040@mitindia.edu',
      phone: '9363622865',
      hostelBlock: 'Thamirabarani',
      roomNumber: '6206',
      branch: 'Computer Science & Engineering (CSE)',
      year: 'I',
      parentPhone: '9363622865',
      guardianName: 'S. Appachi',
      passwordSalt: vibinPass.salt,
      passwordHash: vibinPass.hash,
      createdAt: '2026-08-01T09:00:00.000Z',
      updatedAt: '2026-10-26T14:30:00.000Z',
    },
    {
      id: 'STU_2022506042',
      registerNumber: '2022506042',
      name: 'K. Vigneshwaran',
      email: 'vignesh.2022506042@mitindia.edu',
      phone: '9840123456',
      hostelBlock: 'Marutham',
      roomNumber: '204',
      branch: 'Artificial Intelligence & Data Science (AI&DS)',
      year: 'III',
      parentPhone: '9444198765',
      guardianName: 'R. Karthik',
      passwordSalt: vigneshPass.salt,
      passwordHash: vigneshPass.hash,
      createdAt: '2024-08-01T09:00:00.000Z',
      updatedAt: '2026-10-27T08:30:00.000Z',
    },
    {
      id: 'STU_2023504018',
      registerNumber: '2023504018',
      name: 'Ananya R.',
      email: 'ananya.2023504018@mitindia.edu',
      phone: '9791054321',
      hostelBlock: 'Thamirabarani',
      roomNumber: '312',
      branch: 'Computer Science & Engineering (CSE)',
      year: 'II',
      parentPhone: '9884087654',
      guardianName: 'M. Rajendran',
      passwordSalt: ananyaPass.salt,
      passwordHash: ananyaPass.hash,
      createdAt: '2025-08-01T09:00:00.000Z',
      updatedAt: '2026-10-24T12:45:00.000Z',
    },
  ];

  const outpasses: StoredOutpass[] = [
    {
      outpassId: 'OP-2026-1042',
      studentId: 'STU_2026503040',
      studentRegNo: '2026503040',
      studentName: 'Vibin Appachi',
      hostelBlock: 'Thamirabarani',
      roomNumber: '6206',
      branch: 'Computer Science & Engineering (CSE)',
      year: 'I',
      studentPhone: '9363622865',
      parentPhone: '9363622865',
      destination: 'Madurai (Native Place)',
      visitAddress: '24 Koodal Nagar Main Road, Madurai - 625018',
      purpose: 'Weekend hometown visit with parents',
      category: 'NATIVE',
      isMedicalLeave: false,
      isNativePlace: true,
      proposedDays: 3,
      departureDateTime: '2026-12-26T17:00:00.000Z',
      returnDateTime: '2026-12-29T18:00:00.000Z',
      status: 'APPROVED',
      rcDecision: {
        decision: 'APPROVED',
        rcId: 'RC-983',
        rcName: 'Dr. R. Manickam',
        remarks: 'Parent call verified. Report back before curfew.',
        parentCallVerified: true,
        decidedAt: '2026-12-21T16:15:00.000Z',
      },
      verificationToken: 'TOKEN-NAT-1042',
      academicYear: '2026-2027',
      createdAt: '2026-12-20T14:00:00.000Z',
      updatedAt: '2026-12-21T16:15:00.000Z',
    },
    {
      outpassId: 'OP-2026-2180',
      studentId: 'STU_2026503040',
      studentRegNo: '2026503040',
      studentName: 'Vibin Appachi',
      hostelBlock: 'Thamirabarani',
      roomNumber: '6206',
      branch: 'Computer Science & Engineering (CSE)',
      year: 'I',
      studentPhone: '9363622865',
      parentPhone: '9363622865',
      destination: 'Madurai',
      visitAddress: '24 Koodal Nagar Main Road, Madurai - 625018',
      purpose: 'Viral fever recovery at home',
      category: 'MEDICAL',
      isMedicalLeave: true,
      isNativePlace: false,
      diseaseType: 'Viral Fever / High Temperature',
      medicalDetails: {
        diseaseType: 'Viral Fever / High Temperature',
        doctorName: 'Dr. S. Revathi',
        hospitalClinic: 'MIT Health Centre',
        symptoms: 'Fever and fatigue',
        bedRestDays: 3,
      },
      proposedDays: 3,
      departureDateTime: '2026-10-18T10:00:00.000Z',
      returnDateTime: '2026-10-21T18:00:00.000Z',
      status: 'RETURNED_TO_CAMPUS',
      rcDecision: {
        decision: 'APPROVED',
        rcId: 'RC-983',
        rcName: 'Dr. R. Manickam',
        remarks: 'Medical slip verified.',
        parentCallVerified: true,
        decidedAt: '2026-10-18T09:10:00.000Z',
      },
      gateLogs: {
        departedAt: '2026-10-18T10:30:00.000Z',
        departedGatePost: 'Main Gate (GST Road)',
        returnedAt: '2026-10-21T17:40:00.000Z',
        returnedGatePost: 'Main Gate (GST Road)',
        isLate: false,
        securityNote: 'Returned on time',
      },
      verificationToken: 'TOKEN-MED-2180',
      academicYear: '2026-2027',
      createdAt: '2026-10-18T08:00:00.000Z',
      updatedAt: '2026-10-21T17:40:00.000Z',
    },
    {
      outpassId: 'OP-2026-0891',
      studentId: 'STU_2026503040',
      studentRegNo: '2026503040',
      studentName: 'Vibin Appachi',
      hostelBlock: 'Thamirabarani',
      roomNumber: '6206',
      branch: 'Computer Science & Engineering (CSE)',
      year: 'I',
      studentPhone: '9363622865',
      parentPhone: '9363622865',
      destination: 'Coimbatore Tech Symposium',
      visitAddress: 'PSG College Campus Guest House, Peelamedu',
      purpose: 'Inter-college hackathon participation',
      category: 'OFFICIAL_OD',
      isMedicalLeave: false,
      isNativePlace: false,
      proposedDays: 2,
      departureDateTime: '2026-09-14T06:30:00.000Z',
      returnDateTime: '2026-09-16T21:00:00.000Z',
      status: 'RETURNED_TO_CAMPUS',
      rcDecision: {
        decision: 'APPROVED',
        rcId: 'RC-983',
        rcName: 'Dr. R. Manickam',
        remarks: 'Department OD letter confirmed.',
        parentCallVerified: true,
        decidedAt: '2026-09-13T17:00:00.000Z',
      },
      gateLogs: {
        departedAt: '2026-09-14T06:45:00.000Z',
        departedGatePost: 'Main Gate (GST Road)',
        returnedAt: '2026-09-16T20:20:00.000Z',
        returnedGatePost: 'East Gate (MIT Bridge)',
        isLate: false,
      },
      verificationToken: 'TOKEN-OD-0891',
      academicYear: '2026-2027',
      createdAt: '2026-09-12T12:00:00.000Z',
      updatedAt: '2026-09-16T20:20:00.000Z',
    },
    {
      outpassId: 'OP-2026-1088',
      studentId: 'STU_2022506042',
      studentRegNo: '2022506042',
      studentName: 'K. Vigneshwaran',
      hostelBlock: 'Marutham',
      roomNumber: '204',
      branch: 'Artificial Intelligence & Data Science (AI&DS)',
      year: 'III',
      studentPhone: '9840123456',
      parentPhone: '9444198765',
      destination: 'Coimbatore (Hometown)',
      visitAddress: '45 Gandhipuram, Coimbatore',
      purpose: 'Visiting parents at native hometown',
      category: 'NATIVE',
      isMedicalLeave: false,
      isNativePlace: true,
      proposedDays: 4,
      departureDateTime: '2026-12-28T06:00:00.000Z',
      returnDateTime: '2027-01-01T20:00:00.000Z',
      status: 'APPROVED',
      rcDecision: {
        decision: 'APPROVED',
        rcId: 'RC-MANICKAM',
        rcName: 'Dr. R. Manickam',
        remarks: 'Approved for native travel',
        parentCallVerified: true,
        decidedAt: '2026-12-21T08:30:00.000Z',
      },
      verificationToken: 'TOKEN-NAT-1088',
      academicYear: '2026-2027',
      createdAt: '2026-12-20T19:00:00.000Z',
      updatedAt: '2026-12-21T08:30:00.000Z',
    },
    {
      outpassId: 'OP-2026-2201',
      studentId: 'STU_2023504018',
      studentRegNo: '2023504018',
      studentName: 'Ananya R.',
      hostelBlock: 'Thamirabarani',
      roomNumber: '312',
      branch: 'Computer Science & Engineering (CSE)',
      year: 'II',
      studentPhone: '9791054321',
      parentPhone: '9884087654',
      destination: 'Tiruchirappalli',
      visitAddress: 'Thillai Nagar, Trichy',
      purpose: 'Medical home rest as advised by physician',
      category: 'MEDICAL',
      isMedicalLeave: true,
      isNativePlace: false,
      diseaseType: 'Viral Fever / High Temperature',
      medicalDetails: {
        diseaseType: 'Viral Fever / High Temperature',
        hospitalClinic: 'MIT Health Centre',
        doctorName: 'Dr. S. Revathi',
        bedRestDays: 5,
        symptoms: 'Fever and chills',
      },
      proposedDays: 5,
      departureDateTime: '2026-12-19T12:00:00.000Z',
      returnDateTime: '2026-12-24T18:00:00.000Z',
      status: 'OUT_OF_CAMPUS',
      gateLogs: {
        departedAt: '2026-12-19T12:45:00.000Z',
        departedGatePost: 'Main Gate (GST Road)',
        securityNote: 'Medical escort provided by guardian',
      },
      rcDecision: {
        decision: 'APPROVED',
        rcId: 'RC-983',
        rcName: 'Dr. R. Manickam',
        remarks: 'Medical certificate verified',
        parentCallVerified: true,
        decidedAt: '2026-12-19T11:00:00.000Z',
      },
      verificationToken: 'TOKEN-MED-2201',
      academicYear: '2026-2027',
      createdAt: '2026-12-19T09:00:00.000Z',
      updatedAt: '2026-12-19T12:45:00.000Z',
    },
  ];

  const holidayPeriods: StoredHolidayPeriod[] = [
    {
      id: 'pongal-2027',
      name: 'Pongal Festival Holidays 2027',
      startDate: '2027-01-13',
      endDate: '2027-01-19',
      submissionDeadline: '2027-01-11T18:00:00.000Z',
      academicYear: '2026-2027',
      description: 'Submit your hostel stay intent and daily mess meal plan for the Pongal harvest festival break.',
      isActive: true,
    },
    {
      id: 'winter-break-2026',
      name: 'Semester Winter Vacation 2026',
      startDate: '2026-12-24',
      endDate: '2027-01-03',
      submissionDeadline: '2026-12-23T18:00:00.000Z',
      academicYear: '2026-2027',
      description: 'End-semester winter vacation hostel occupancy and kitchen headcount declaration.',
      isActive: true,
    },
    {
      id: 'deepavali-2026',
      name: 'Deepavali Festival Vacation 2026',
      startDate: '2026-11-06',
      endDate: '2026-11-12',
      submissionDeadline: '2026-11-04T18:00:00.000Z',
      academicYear: '2026-2027',
      description: 'Completed Deepavali festival holiday window (submission closed).',
      isActive: false,
    },
  ];

  const holidayDeclarations: StoredHolidayDeclaration[] = [
    {
      id: 'DEC_deepavali-2026_2026503040',
      studentId: 'STU_2026503040',
      studentRegNo: '2026503040',
      studentName: 'Vibin Appachi',
      hostelBlock: 'Thamirabarani',
      roomNumber: '6206',
      periodId: 'deepavali-2026',
      stayingInHostel: false,
      presenceDates: [],
      mealsByDate: {},
      operationalNotes: 'Traveling home to Madurai for Deepavali.',
      submittedAt: '2026-10-26T14:30:00.000Z',
      updatedAt: '2026-10-26T14:30:00.000Z',
      academicYear: '2026-2027',
    },
    {
      id: 'DEC_pongal-2027_2022506042',
      studentId: 'STU_2022506042',
      studentRegNo: '2022506042',
      studentName: 'K. Vigneshwaran',
      hostelBlock: 'Marutham',
      roomNumber: '204',
      periodId: 'pongal-2027',
      stayingInHostel: true,
      presenceDates: ['2027-01-13', '2027-01-14', '2027-01-15'],
      mealsByDate: {
        '2027-01-13': { breakfast: true, lunch: true, dinner: true },
        '2027-01-14': { breakfast: true, lunch: true, dinner: true },
        '2027-01-15': { breakfast: true, lunch: false, dinner: true },
      },
      operationalNotes: 'Preparing for GATE mock exams.',
      submittedAt: '2026-12-20T10:00:00.000Z',
      updatedAt: '2026-12-20T10:00:00.000Z',
      academicYear: '2026-2027',
    },
  ];

  return { students, outpasses, holidayPeriods, holidayDeclarations };
}

class StudentStore {
  private db: StudentDatabase;

  constructor() {
    this.db = this.load();
  }

  private load(): StudentDatabase {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as StudentDatabase;
        if (parsed && Array.isArray(parsed.students) && Array.isArray(parsed.outpasses)) {
          return parsed;
        }
      }
    } catch {
      // Rebuild seed DB if corrupted
    }
    const seed = buildSeedDatabase();
    this.save(seed);
    return seed;
  }

  private save(next: StudentDatabase = this.db): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(next, null, 2), 'utf-8');
    } catch (err) {
      console.warn('Could not persist student database to disk:', err);
    }
  }

  findStudentById(id: string): StoredStudent | undefined {
    return this.db.students.find((s) => s.id === id);
  }

  findStudentByIdentifier(identifier: string): StoredStudent | undefined {
    const reg = normalizeRegNo(identifier);
    const email = identifier.trim().toLowerCase();
    return this.db.students.find(
      (s) => normalizeRegNo(s.registerNumber) === reg || s.email.toLowerCase() === email
    );
  }

  createStudent(data: {
    registerNumber: string;
    name: string;
    email: string;
    phone: string;
    hostelBlock: string;
    roomNumber: string;
    branch: string;
    year: string;
    parentPhone: string;
    guardianName?: string;
    password: string;
  }): { error?: string; student?: PublicStudent } {
    const cleanReg = normalizeRegNo(data.registerNumber);
    if (!cleanReg || cleanReg.length < 4) {
      return { error: 'Enter a valid Register Number (at least 4 alphanumeric characters).' };
    }
    const cleanEmail = data.email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { error: 'Enter a valid email address.' };
    }
    if (!data.password || data.password.length < 6) {
      return { error: 'Password must be at least 6 characters long.' };
    }

    const exists = this.db.students.some(
      (s) => normalizeRegNo(s.registerNumber) === cleanReg || s.email.toLowerCase() === cleanEmail
    );
    if (exists) {
      return { error: `An account with Register Number "${cleanReg}" or email already exists.` };
    }

    const now = new Date().toISOString();
    const { salt, hash } = hashPassword(data.password);
    const stored: StoredStudent = {
      id: `STU_${cleanReg}`,
      registerNumber: cleanReg,
      name: data.name.trim(),
      email: cleanEmail,
      phone: data.phone.trim(),
      hostelBlock: data.hostelBlock.trim(),
      roomNumber: data.roomNumber.trim(),
      branch: data.branch.trim(),
      year: data.year.trim(),
      parentPhone: data.parentPhone.trim(),
      guardianName: data.guardianName?.trim() || undefined,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: now,
      updatedAt: now,
    };

    this.db.students.push(stored);
    this.save();
    return { student: toPublicStudent(stored) };
  }

  updateStudentProfile(
    studentId: string,
    patch: Partial<Pick<StoredStudent, 'name' | 'phone' | 'hostelBlock' | 'roomNumber' | 'branch' | 'year' | 'parentPhone' | 'guardianName'>>
  ): PublicStudent | null {
    const idx = this.db.students.findIndex((s) => s.id === studentId);
    if (idx === -1) return null;

    const current = this.db.students[idx];
    const updated: StoredStudent = {
      ...current,
      name: patch.name?.trim() || current.name,
      phone: patch.phone?.trim() || current.phone,
      hostelBlock: patch.hostelBlock?.trim() || current.hostelBlock,
      roomNumber: patch.roomNumber?.trim() || current.roomNumber,
      branch: patch.branch?.trim() || current.branch,
      year: patch.year?.trim() || current.year,
      parentPhone: patch.parentPhone?.trim() || current.parentPhone,
      guardianName: patch.guardianName !== undefined ? patch.guardianName.trim() : current.guardianName,
      updatedAt: new Date().toISOString(),
    };
    this.db.students[idx] = updated;
    this.save();
    return toPublicStudent(updated);
  }

  updateStudentPassword(studentId: string, currentPassword: string, newPassword: string): { error?: string; ok?: boolean } {
    const student = this.db.students.find((s) => s.id === studentId);
    if (!student) return { error: 'Account not found.' };
    if (!verifyPassword(currentPassword, student.passwordSalt, student.passwordHash)) {
      return { error: 'Current password is incorrect.' };
    }
    if (!newPassword || newPassword.length < 6) {
      return { error: 'New password must be at least 6 characters.' };
    }
    const { salt, hash } = hashPassword(newPassword);
    student.passwordSalt = salt;
    student.passwordHash = hash;
    student.updatedAt = new Date().toISOString();
    this.save();
    return { ok: true };
  }

  listOutpassesForStudent(studentId: string): StoredOutpass[] {
    return this.db.outpasses
      .filter((o) => o.studentId === studentId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  getOutpassForStudent(studentId: string, outpassId: string): StoredOutpass | undefined {
    return this.db.outpasses.find((o) => o.studentId === studentId && o.outpassId === outpassId);
  }

  createOutpass(student: StoredStudent, payload: {
    destination: string;
    visitAddress: string;
    purpose: string;
    category: StoredOutpass['category'];
    isMedicalLeave: boolean;
    isNativePlace: boolean;
    diseaseType?: string;
    medicalDetails?: StoredOutpass['medicalDetails'];
    proposedDays: number;
    departureDateTime: string;
    returnDateTime: string;
    parentPhone: string;
  }): StoredOutpass {
    const year = new Date().getFullYear();
    let outpassId = '';
    do {
      const rand = Math.floor(1000 + Math.random() * 9000);
      outpassId = `OP-${year}-${rand}`;
    } while (this.db.outpasses.some((o) => o.outpassId === outpassId));

    const month = new Date().getMonth();
    const academicYear = month >= 5 ? `${year}-${year + 1}` : `${year - 1}-${year}`;
    const now = new Date().toISOString();
    const token = `TOKEN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const record: StoredOutpass = {
      outpassId,
      studentId: student.id,
      studentRegNo: student.registerNumber,
      studentName: student.name,
      hostelBlock: student.hostelBlock,
      roomNumber: student.roomNumber,
      branch: student.branch,
      year: student.year,
      studentPhone: student.phone,
      parentPhone: payload.parentPhone.trim() || student.parentPhone,
      destination: payload.destination.trim(),
      visitAddress: payload.visitAddress.trim(),
      purpose: payload.purpose.trim(),
      category: payload.category,
      isMedicalLeave: payload.isMedicalLeave,
      isNativePlace: payload.isNativePlace,
      diseaseType: payload.isMedicalLeave ? payload.diseaseType : undefined,
      medicalDetails: payload.isMedicalLeave ? payload.medicalDetails : undefined,
      proposedDays: Math.max(1, Math.min(30, Number(payload.proposedDays) || 1)),
      departureDateTime: payload.departureDateTime,
      returnDateTime: payload.returnDateTime,
      status: 'PENDING_RC',
      verificationToken: token,
      academicYear,
      createdAt: now,
      updatedAt: now,
    };

    this.db.outpasses.unshift(record);
    this.save();
    return record;
  }

  cancelOutpass(studentId: string, outpassId: string): { error?: string; outpass?: StoredOutpass } {
    const record = this.db.outpasses.find((o) => o.studentId === studentId && o.outpassId === outpassId);
    if (!record) {
      return { error: 'Outpass not found.' };
    }
    if (record.status !== 'PENDING_RC' && record.status !== 'APPROVED') {
      return { error: 'Only pending or unused approved outpasses can be cancelled.' };
    }
    record.status = 'CANCELLED';
    record.updatedAt = new Date().toISOString();
    this.save();
    return { outpass: record };
  }

  getHolidayPeriods(): StoredHolidayPeriod[] {
    return this.db.holidayPeriods;
  }

  getDeclarationsForStudent(studentId: string): StoredHolidayDeclaration[] {
    return this.db.holidayDeclarations.filter((d) => d.studentId === studentId);
  }

  upsertHolidayDeclaration(
    student: StoredStudent,
    periodId: string,
    payload: {
      stayingInHostel: boolean;
      presenceDates: string[];
      mealsByDate: Record<string, { breakfast: boolean; lunch: boolean; dinner: boolean }>;
      operationalNotes?: string;
    }
  ): { error?: string; declaration?: StoredHolidayDeclaration; isUpdate?: boolean } {
    const period = this.db.holidayPeriods.find((p) => p.id === periodId);
    if (!period) return { error: 'Holiday period not found.' };
    if (Date.now() > new Date(period.submissionDeadline).getTime()) {
      return { error: 'The submission window for this holiday period is closed.' };
    }

    const cleanDates = payload.stayingInHostel
      ? Array.from(new Set(payload.presenceDates)).sort()
      : [];

    if (payload.stayingInHostel) {
      if (cleanDates.length === 0) {
        return { error: 'Select at least one date when staying in the hostel.' };
      }
      const start = new Date(`${period.startDate}T00:00:00Z`).getTime();
      const end = new Date(`${period.endDate}T23:59:59Z`).getTime();
      for (const dateStr of cleanDates) {
        const ts = new Date(`${dateStr}T12:00:00Z`).getTime();
        if (!Number.isFinite(ts) || ts < start || ts > end) {
          return { error: `Date ${dateStr} is outside this holiday window.` };
        }
      }
    }

    const decId = `DEC_${period.id}_${student.registerNumber}`;
    const existingIdx = this.db.holidayDeclarations.findIndex((d) => d.id === decId);
    const now = new Date().toISOString();

    const filteredMeals: Record<string, { breakfast: boolean; lunch: boolean; dinner: boolean }> = {};
    if (payload.stayingInHostel) {
      for (const d of cleanDates) {
        const m = payload.mealsByDate[d];
        filteredMeals[d] = {
          breakfast: m ? Boolean(m.breakfast) : true,
          lunch: m ? Boolean(m.lunch) : true,
          dinner: m ? Boolean(m.dinner) : true,
        };
      }
    }

    const record: StoredHolidayDeclaration = {
      id: decId,
      studentId: student.id,
      studentRegNo: student.registerNumber,
      studentName: student.name,
      hostelBlock: student.hostelBlock,
      roomNumber: student.roomNumber,
      periodId: period.id,
      stayingInHostel: payload.stayingInHostel,
      presenceDates: cleanDates,
      mealsByDate: filteredMeals,
      operationalNotes: (payload.operationalNotes || '').trim().slice(0, 300),
      submittedAt: existingIdx >= 0 ? this.db.holidayDeclarations[existingIdx].submittedAt : now,
      updatedAt: now,
      academicYear: period.academicYear,
    };

    if (existingIdx >= 0) {
      this.db.holidayDeclarations[existingIdx] = record;
    } else {
      this.db.holidayDeclarations.unshift(record);
    }

    this.save();
    return { declaration: record, isUpdate: existingIdx >= 0 };
  }
}

export const studentStore = new StudentStore();
