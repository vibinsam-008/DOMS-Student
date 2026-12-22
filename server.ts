import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  createSessionToken,
  normalizeRegNo,
  studentStore,
  StoredStudent,
  toPublicStudent,
  verifyPassword,
  verifySessionToken,
} from './server/studentStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;
const FASTAPI_BASE_URL = (process.env.FASTAPI_BASE_URL || '').replace(/\/$/, '');

app.use(express.json({ limit: '1mb' }));

interface AuthedRequest extends Request {
  student?: StoredStudent;
}

/**
 * Optional transparent proxy to the standalone FastAPI service when
 * FASTAPI_BASE_URL is configured (e.g. http://127.0.0.1:8000).
 * Falls back to the built-in Express MongoDB-compatible API otherwise.
 */
async function proxyToFastApiIfConfigured(req: Request, res: Response, next: NextFunction) {
  if (!FASTAPI_BASE_URL) return next();
  try {
    const targetUrl = `${FASTAPI_BASE_URL}${req.originalUrl}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (req.headers.authorization) {
      headers.Authorization = req.headers.authorization;
    }
    const init: RequestInit = {
      method: req.method,
      headers,
    };
    if (!['GET', 'HEAD'].includes(req.method) && req.body && Object.keys(req.body).length > 0) {
      init.body = JSON.stringify(req.body);
    }
    const upstream = await fetch(targetUrl, init);
    const bodyText = await upstream.text();
    res.status(upstream.status);
    res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json');
    return res.send(bodyText);
  } catch (err) {
    console.warn('FastAPI upstream unreachable, falling back to Express student store:', err);
    return next();
  }
}

function requireStudentAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const claims = verifySessionToken(token);
  if (!claims) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  const student = studentStore.findStudentById(claims.sub);
  if (!student) {
    return res.status(401).json({ error: 'Session is no longer valid. Please sign in again.' });
  }
  req.student = student;
  return next();
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'mit-student-outpass-portal',
    mode: FASTAPI_BASE_URL ? 'fastapi-proxy' : 'express-node-store',
    timestamp: new Date().toISOString(),
  });
});

// Route student API traffic through optional FastAPI proxy
app.use('/api/student', proxyToFastApiIfConfigured);

// =========================================================================
// STUDENT AUTHENTICATION ROUTES
// =========================================================================

app.post('/api/student/auth/register', (req: Request, res: Response) => {
  const {
    registerNumber,
    name,
    email,
    phone,
    hostelBlock,
    roomNumber,
    branch,
    year,
    parentPhone,
    guardianName,
    password,
  } = req.body || {};

  if (!registerNumber || !name || !email || !phone || !hostelBlock || !roomNumber || !branch || !year || !parentPhone || !password) {
    return res.status(400).json({ error: 'All required student fields must be completed.' });
  }

  const result = studentStore.createStudent({
    registerNumber: String(registerNumber),
    name: String(name),
    email: String(email),
    phone: String(phone),
    hostelBlock: String(hostelBlock),
    roomNumber: String(roomNumber),
    branch: String(branch),
    year: String(year),
    parentPhone: String(parentPhone),
    guardianName: guardianName ? String(guardianName) : undefined,
    password: String(password),
  });

  if (result.error || !result.student) {
    return res.status(409).json({ error: result.error || 'Registration failed.' });
  }

  const token = createSessionToken(result.student);
  return res.status(201).json({ student: result.student, token });
});

app.post('/api/student/auth/login', (req: Request, res: Response) => {
  const { identifier, password } = req.body || {};
  if (!identifier || !password) {
    return res.status(400).json({ error: 'Enter your Register Number or Email and password.' });
  }

  const student = studentStore.findStudentByIdentifier(String(identifier));
  if (!student || !verifyPassword(String(password), student.passwordSalt, student.passwordHash)) {
    return res.status(401).json({ error: 'Invalid Register Number / Email or password.' });
  }

  const pub = toPublicStudent(student);
  const token = createSessionToken(pub);
  return res.json({ student: pub, token });
});

app.get('/api/student/auth/me', requireStudentAuth, (req: AuthedRequest, res: Response) => {
  return res.json({ student: toPublicStudent(req.student!) });
});

// =========================================================================
// STUDENT PROFILE ROUTES
// =========================================================================

app.put('/api/student/profile', requireStudentAuth, (req: AuthedRequest, res: Response) => {
  const { name, phone, hostelBlock, roomNumber, branch, year, parentPhone, guardianName } = req.body || {};
  const updated = studentStore.updateStudentProfile(req.student!.id, {
    name: typeof name === 'string' ? name : undefined,
    phone: typeof phone === 'string' ? phone : undefined,
    hostelBlock: typeof hostelBlock === 'string' ? hostelBlock : undefined,
    roomNumber: typeof roomNumber === 'string' ? roomNumber : undefined,
    branch: typeof branch === 'string' ? branch : undefined,
    year: typeof year === 'string' ? year : undefined,
    parentPhone: typeof parentPhone === 'string' ? parentPhone : undefined,
    guardianName: typeof guardianName === 'string' ? guardianName : undefined,
  });

  if (!updated) {
    return res.status(404).json({ error: 'Student profile not found.' });
  }
  return res.json({ student: updated });
});

app.put('/api/student/profile/password', requireStudentAuth, (req: AuthedRequest, res: Response) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Provide both your current and new password.' });
  }
  const result = studentStore.updateStudentPassword(req.student!.id, String(currentPassword), String(newPassword));
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }
  return res.json({ ok: true, message: 'Password updated successfully.' });
});

// =========================================================================
// STUDENT OUTPASS ROUTES (STRICTLY SCOPED TO AUTHENTICATED STUDENT)
// =========================================================================

app.get('/api/student/outpasses', requireStudentAuth, (req: AuthedRequest, res: Response) => {
  const outpasses = studentStore.listOutpassesForStudent(req.student!.id);
  return res.json({ outpasses, count: outpasses.length });
});

app.get('/api/student/outpasses/:outpassId', requireStudentAuth, (req: AuthedRequest, res: Response) => {
  const record = studentStore.getOutpassForStudent(req.student!.id, req.params.outpassId);
  if (!record) {
    return res.status(404).json({ error: 'Outpass not found.' });
  }
  return res.json({ outpass: record });
});

app.post('/api/student/outpasses', requireStudentAuth, (req: AuthedRequest, res: Response) => {
  const body = req.body || {};
  const destination = String(body.destination || '').trim();
  const visitAddress = String(body.visitAddress || '').trim();
  const purpose = String(body.purpose || '').trim();
  const departureDateTime = String(body.departureDateTime || '').trim();
  const returnDateTime = String(body.returnDateTime || '').trim();
  const parentPhone = String(body.parentPhone || req.student!.parentPhone || '').trim();
  const isMedicalLeave = Boolean(body.isMedicalLeave);

  if (!destination || !visitAddress || !purpose || !departureDateTime || !returnDateTime) {
    return res.status(400).json({ error: 'All outpass fields are required.' });
  }

  const depMs = new Date(departureDateTime).getTime();
  const retMs = new Date(returnDateTime).getTime();
  if (!Number.isFinite(depMs) || !Number.isFinite(retMs) || retMs <= depMs) {
    return res.status(400).json({ error: 'Return date and time must be later than departure.' });
  }

  const allowedCategories = new Set(['NATIVE', 'GENERAL', 'MEDICAL', 'OFFICIAL_OD', 'EMERGENCY']);
  let category: 'NATIVE' | 'GENERAL' | 'MEDICAL' | 'OFFICIAL_OD' | 'EMERGENCY' = 'GENERAL';
  if (isMedicalLeave) {
    category = 'MEDICAL';
  } else if (allowedCategories.has(String(body.category))) {
    category = body.category;
  } else if (/native|home|parents|family|village|hometown/i.test(`${destination} ${purpose} ${visitAddress}`)) {
    category = 'NATIVE';
  }

  const proposedDays = Math.max(1, Math.min(30, Math.ceil((retMs - depMs) / (24 * 60 * 60 * 1000))));

  const created = studentStore.createOutpass(req.student!, {
    destination,
    visitAddress,
    purpose,
    category,
    isMedicalLeave,
    isNativePlace: category === 'NATIVE',
    diseaseType: isMedicalLeave ? String(body.diseaseType || 'Medical Condition') : undefined,
    medicalDetails: isMedicalLeave && body.medicalDetails ? {
      diseaseType: String(body.medicalDetails.diseaseType || body.diseaseType || 'Medical Condition'),
      doctorName: body.medicalDetails.doctorName ? String(body.medicalDetails.doctorName) : undefined,
      hospitalClinic: body.medicalDetails.hospitalClinic ? String(body.medicalDetails.hospitalClinic) : undefined,
      symptoms: body.medicalDetails.symptoms ? String(body.medicalDetails.symptoms) : undefined,
      bedRestDays: proposedDays,
    } : undefined,
    proposedDays,
    departureDateTime: new Date(depMs).toISOString(),
    returnDateTime: new Date(retMs).toISOString(),
    parentPhone,
  });

  return res.status(201).json({ outpass: created });
});

app.patch('/api/student/outpasses/:outpassId/cancel', requireStudentAuth, (req: AuthedRequest, res: Response) => {
  const result = studentStore.cancelOutpass(req.student!.id, req.params.outpassId);
  if (result.error || !result.outpass) {
    return res.status(400).json({ error: result.error || 'Could not cancel outpass.' });
  }
  return res.json({ outpass: result.outpass });
});

// =========================================================================
// STUDENT HOLIDAY HOSTEL & MESS DECLARATION ROUTES
// =========================================================================

app.get('/api/student/holiday/periods', (_req: Request, res: Response) => {
  return res.json({ periods: studentStore.getHolidayPeriods() });
});

app.get('/api/student/holiday/declarations', requireStudentAuth, (req: AuthedRequest, res: Response) => {
  const declarations = studentStore.getDeclarationsForStudent(req.student!.id);
  return res.json({ declarations });
});

app.put('/api/student/holiday/declarations/:periodId', requireStudentAuth, (req: AuthedRequest, res: Response) => {
  const body = req.body || {};
  if (typeof body.stayingInHostel !== 'boolean') {
    return res.status(400).json({ error: 'Specify whether you are staying in the hostel.' });
  }

  const result = studentStore.upsertHolidayDeclaration(req.student!, req.params.periodId, {
    stayingInHostel: body.stayingInHostel,
    presenceDates: Array.isArray(body.presenceDates) ? body.presenceDates.map(String) : [],
    mealsByDate: body.mealsByDate && typeof body.mealsByDate === 'object' ? body.mealsByDate : {},
    operationalNotes: typeof body.operationalNotes === 'string' ? body.operationalNotes : '',
  });

  if (result.error || !result.declaration) {
    return res.status(400).json({ error: result.error || 'Could not save declaration.' });
  }

  return res.json({
    declaration: result.declaration,
    isUpdate: Boolean(result.isUpdate),
  });
});

// Keep legacy endpoint alive just in case a client checks it
app.get('/api/holiday/periods', (_req: Request, res: Response) => {
  return res.json({ periods: studentStore.getHolidayPeriods() });
});

// Avoid unused import warning for normalizeRegNo
void normalizeRegNo;

// =========================================================================
// DEV VITE MIDDLEWARE & PROD STATIC SERVING
// =========================================================================

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MIT Student Outpass Portal server running at http://localhost:${PORT}`);
  });
}

startServer();
