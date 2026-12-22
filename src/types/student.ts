export type StudentOutpassStatus =
  | 'PENDING_RC'
  | 'APPROVED'
  | 'REJECTED'
  | 'OUT_OF_CAMPUS'
  | 'RETURNED_TO_CAMPUS'
  | 'CANCELLED'
  | 'EXPIRED';

export type StudentOutpassCategory = 'NATIVE' | 'GENERAL' | 'MEDICAL' | 'OFFICIAL_OD' | 'EMERGENCY';

export interface StudentAccount {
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

export interface StudentMedicalDetails {
  diseaseType: string;
  doctorName?: string;
  hospitalClinic?: string;
  symptoms?: string;
  bedRestDays?: number;
}

export interface StudentRCDecision {
  decision: 'APPROVED' | 'REJECTED';
  rcId: string;
  rcName: string;
  remarks: string;
  parentCallVerified: boolean;
  decidedAt: string;
}

export interface StudentGateLogs {
  departedAt?: string;
  departedGatePost?: string;
  returnedAt?: string;
  returnedGatePost?: string;
  isLate?: boolean;
  securityNote?: string;
}

export interface StudentOutpass {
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
  category: StudentOutpassCategory;
  isMedicalLeave: boolean;
  isNativePlace: boolean;
  diseaseType?: string;
  medicalDetails?: StudentMedicalDetails;
  proposedDays: number;
  departureDateTime: string;
  returnDateTime: string;
  status: StudentOutpassStatus;
  rcDecision?: StudentRCDecision;
  gateLogs?: StudentGateLogs;
  verificationToken: string;
  academicYear: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentHolidayPeriod {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  submissionDeadline: string;
  academicYear: string;
  description: string;
  isActive: boolean;
}

export interface DailyMealPlan {
  breakfast: boolean;
  lunch: boolean;
  dinner: boolean;
}

export interface StudentHolidayDeclaration {
  id: string;
  studentId: string;
  studentRegNo: string;
  studentName: string;
  hostelBlock: string;
  roomNumber: string;
  periodId: string;
  stayingInHostel: boolean;
  presenceDates: string[];
  mealsByDate: Record<string, DailyMealPlan>;
  operationalNotes: string;
  submittedAt: string;
  updatedAt: string;
  academicYear: string;
}

export interface StudentSummaryStats {
  activeCount: number;
  pendingCount: number;
  approvedCount: number;
  outOfCampusCount: number;
  completedCount: number;
  totalCount: number;
}

export const STUDENT_HOSTEL_BLOCKS = [
  'Marutham',
  'Thamirabarani',
  'Kaveri',
  'Vaigai',
  'Amaravathi',
  'Bhavani',
  'Ponni',
  'Ganga',
  'Kurinji',
  'Orchid',
  'NRI Hostel',
] as const;

export const STUDENT_BRANCHES = [
  'Artificial Intelligence & Data Science (AI&DS)',
  'Computer Science & Engineering (CSE)',
  'Electronics & Communication Engineering (ECE)',
  'Information Technology (IT)',
  'Aeronautical Engineering',
  'Automobile Engineering',
  'Mechanical Engineering',
  'Production Technology',
  'Rubber & Plastics Technology',
] as const;

export const STUDENT_COMMON_DISEASES = [
  'Viral Fever / High Temperature',
  'Dengue Fever',
  'Typhoid',
  'Acute Gastroenteritis / Food Poisoning',
  'Chickenpox / Varicella',
  'Orthopedic / Fracture / Ligament Tear',
  'Severe Migraine / Neurological',
  'Asthma / Acute Respiratory Infection',
  'Eye Infection / Viral Conjunctivitis',
  'Jaundice / Viral Hepatitis',
  'Post-Surgical Recovery',
  'Dental Emergency / Surgery',
  'Other Medical Illness',
] as const;

export const STATUS_LABELS: Record<StudentOutpassStatus, string> = {
  PENDING_RC: 'Pending Review',
  APPROVED: 'Approved',
  REJECTED: 'Declined',
  OUT_OF_CAMPUS: 'Out of Campus',
  RETURNED_TO_CAMPUS: 'Returned',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
};
