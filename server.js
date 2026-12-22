import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import {
  createSessionToken,
  normalizeRegNo,
  studentStore,
  toPublicStudent,
  verifyPassword,
  verifySessionToken
} from "./server/studentStore.ts";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const PORT = 3e3;
const FASTAPI_BASE_URL = (process.env.FASTAPI_BASE_URL || "").replace(/\/$/, "");
app.use(express.json({ limit: "1mb" }));
async function proxyToFastApiIfConfigured(req, res, next) {
  if (!FASTAPI_BASE_URL) return next();
  try {
    const targetUrl = `${FASTAPI_BASE_URL}${req.originalUrl}`;
    const headers = {
      "Content-Type": "application/json"
    };
    if (req.headers.authorization) {
      headers.Authorization = req.headers.authorization;
    }
    const init = {
      method: req.method,
      headers
    };
    if (!["GET", "HEAD"].includes(req.method) && req.body && Object.keys(req.body).length > 0) {
      init.body = JSON.stringify(req.body);
    }
    const upstream = await fetch(targetUrl, init);
    const bodyText = await upstream.text();
    res.status(upstream.status);
    res.setHeader("Content-Type", upstream.headers.get("content-type") || "application/json");
    return res.send(bodyText);
  } catch (err) {
    console.warn("FastAPI upstream unreachable, falling back to Express student store:", err);
    return next();
  }
}
function requireStudentAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const claims = verifySessionToken(token);
  if (!claims) {
    return res.status(401).json({ error: "Authentication required. Please sign in." });
  }
  const student = studentStore.findStudentById(claims.sub);
  if (!student) {
    return res.status(401).json({ error: "Session is no longer valid. Please sign in again." });
  }
  req.student = student;
  return next();
}
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "mit-student-outpass-portal",
    mode: FASTAPI_BASE_URL ? "fastapi-proxy" : "express-node-store",
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
});
app.use("/api/student", proxyToFastApiIfConfigured);
app.post("/api/student/auth/register", (req, res) => {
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
    password
  } = req.body || {};
  if (!registerNumber || !name || !email || !phone || !hostelBlock || !roomNumber || !branch || !year || !parentPhone || !password) {
    return res.status(400).json({ error: "All required student fields must be completed." });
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
    guardianName: guardianName ? String(guardianName) : void 0,
    password: String(password)
  });
  if (result.error || !result.student) {
    return res.status(409).json({ error: result.error || "Registration failed." });
  }
  const token = createSessionToken(result.student);
  return res.status(201).json({ student: result.student, token });
});
app.post("/api/student/auth/login", (req, res) => {
  const { identifier, password } = req.body || {};
  if (!identifier || !password) {
    return res.status(400).json({ error: "Enter your Register Number or Email and password." });
  }
  const student = studentStore.findStudentByIdentifier(String(identifier));
  if (!student || !verifyPassword(String(password), student.passwordSalt, student.passwordHash)) {
    return res.status(401).json({ error: "Invalid Register Number / Email or password." });
  }
  const pub = toPublicStudent(student);
  const token = createSessionToken(pub);
  return res.json({ student: pub, token });
});
app.get("/api/student/auth/me", requireStudentAuth, (req, res) => {
  return res.json({ student: toPublicStudent(req.student) });
});
app.put("/api/student/profile", requireStudentAuth, (req, res) => {
  const { name, phone, hostelBlock, roomNumber, branch, year, parentPhone, guardianName } = req.body || {};
  const updated = studentStore.updateStudentProfile(req.student.id, {
    name: typeof name === "string" ? name : void 0,
    phone: typeof phone === "string" ? phone : void 0,
    hostelBlock: typeof hostelBlock === "string" ? hostelBlock : void 0,
    roomNumber: typeof roomNumber === "string" ? roomNumber : void 0,
    branch: typeof branch === "string" ? branch : void 0,
    year: typeof year === "string" ? year : void 0,
    parentPhone: typeof parentPhone === "string" ? parentPhone : void 0,
    guardianName: typeof guardianName === "string" ? guardianName : void 0
  });
  if (!updated) {
    return res.status(404).json({ error: "Student profile not found." });
  }
  return res.json({ student: updated });
});
app.put("/api/student/profile/password", requireStudentAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: "Provide both your current and new password." });
  }
  const result = studentStore.updateStudentPassword(req.student.id, String(currentPassword), String(newPassword));
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }
  return res.json({ ok: true, message: "Password updated successfully." });
});
app.get("/api/student/outpasses", requireStudentAuth, (req, res) => {
  const outpasses = studentStore.listOutpassesForStudent(req.student.id);
  return res.json({ outpasses, count: outpasses.length });
});
app.get("/api/student/outpasses/:outpassId", requireStudentAuth, (req, res) => {
  const record = studentStore.getOutpassForStudent(req.student.id, req.params.outpassId);
  if (!record) {
    return res.status(404).json({ error: "Outpass not found." });
  }
  return res.json({ outpass: record });
});
app.post("/api/student/outpasses", requireStudentAuth, (req, res) => {
  const body = req.body || {};
  const destination = String(body.destination || "").trim();
  const visitAddress = String(body.visitAddress || "").trim();
  const purpose = String(body.purpose || "").trim();
  const departureDateTime = String(body.departureDateTime || "").trim();
  const returnDateTime = String(body.returnDateTime || "").trim();
  const parentPhone = String(body.parentPhone || req.student.parentPhone || "").trim();
  const isMedicalLeave = Boolean(body.isMedicalLeave);
  if (!destination || !visitAddress || !purpose || !departureDateTime || !returnDateTime) {
    return res.status(400).json({ error: "All outpass fields are required." });
  }
  const depMs = new Date(departureDateTime).getTime();
  const retMs = new Date(returnDateTime).getTime();
  if (!Number.isFinite(depMs) || !Number.isFinite(retMs) || retMs <= depMs) {
    return res.status(400).json({ error: "Return date and time must be later than departure." });
  }
  const allowedCategories = /* @__PURE__ */ new Set(["NATIVE", "GENERAL", "MEDICAL", "OFFICIAL_OD", "EMERGENCY"]);
  let category = "GENERAL";
  if (isMedicalLeave) {
    category = "MEDICAL";
  } else if (allowedCategories.has(String(body.category))) {
    category = body.category;
  } else if (/native|home|parents|family|village|hometown/i.test(`${destination} ${purpose} ${visitAddress}`)) {
    category = "NATIVE";
  }
  const proposedDays = Math.max(1, Math.min(30, Math.ceil((retMs - depMs) / (24 * 60 * 60 * 1e3))));
  const created = studentStore.createOutpass(req.student, {
    destination,
    visitAddress,
    purpose,
    category,
    isMedicalLeave,
    isNativePlace: category === "NATIVE",
    diseaseType: isMedicalLeave ? String(body.diseaseType || "Medical Condition") : void 0,
    medicalDetails: isMedicalLeave && body.medicalDetails ? {
      diseaseType: String(body.medicalDetails.diseaseType || body.diseaseType || "Medical Condition"),
      doctorName: body.medicalDetails.doctorName ? String(body.medicalDetails.doctorName) : void 0,
      hospitalClinic: body.medicalDetails.hospitalClinic ? String(body.medicalDetails.hospitalClinic) : void 0,
      symptoms: body.medicalDetails.symptoms ? String(body.medicalDetails.symptoms) : void 0,
      bedRestDays: proposedDays
    } : void 0,
    proposedDays,
    departureDateTime: new Date(depMs).toISOString(),
    returnDateTime: new Date(retMs).toISOString(),
    parentPhone
  });
  return res.status(201).json({ outpass: created });
});
app.patch("/api/student/outpasses/:outpassId/cancel", requireStudentAuth, (req, res) => {
  const result = studentStore.cancelOutpass(req.student.id, req.params.outpassId);
  if (result.error || !result.outpass) {
    return res.status(400).json({ error: result.error || "Could not cancel outpass." });
  }
  return res.json({ outpass: result.outpass });
});
app.get("/api/student/holiday/periods", (_req, res) => {
  return res.json({ periods: studentStore.getHolidayPeriods() });
});
app.get("/api/student/holiday/declarations", requireStudentAuth, (req, res) => {
  const declarations = studentStore.getDeclarationsForStudent(req.student.id);
  return res.json({ declarations });
});
app.put("/api/student/holiday/declarations/:periodId", requireStudentAuth, (req, res) => {
  const body = req.body || {};
  if (typeof body.stayingInHostel !== "boolean") {
    return res.status(400).json({ error: "Specify whether you are staying in the hostel." });
  }
  const result = studentStore.upsertHolidayDeclaration(req.student, req.params.periodId, {
    stayingInHostel: body.stayingInHostel,
    presenceDates: Array.isArray(body.presenceDates) ? body.presenceDates.map(String) : [],
    mealsByDate: body.mealsByDate && typeof body.mealsByDate === "object" ? body.mealsByDate : {},
    operationalNotes: typeof body.operationalNotes === "string" ? body.operationalNotes : ""
  });
  if (result.error || !result.declaration) {
    return res.status(400).json({ error: result.error || "Could not save declaration." });
  }
  return res.json({
    declaration: result.declaration,
    isUpdate: Boolean(result.isUpdate)
  });
});
app.get("/api/holiday/periods", (_req, res) => {
  return res.json({ periods: studentStore.getHolidayPeriods() });
});
void normalizeRegNo;
async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, "dist")));
    app.get("*", (_req, res) => {
      res.sendFile(path.resolve(__dirname, "dist", "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`MIT Student Outpass Portal server running at http://localhost:${PORT}`);
  });
}
startServer();
