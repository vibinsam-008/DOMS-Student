import {
  DailyMealPlan,
  StudentAccount,
  StudentHolidayDeclaration,
  StudentHolidayPeriod,
  StudentMedicalDetails,
  StudentOutpass,
  StudentOutpassCategory,
} from '../types/student';

const TOKEN_STORAGE_KEY = 'mit_student_auth_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const message = (data && (data.error || data.detail)) || `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export const studentApi = {
  async login(identifier: string, password: string): Promise<{ student: StudentAccount; token: string }> {
    const data = await requestJson<{ student: StudentAccount; token: string }>('/api/student/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setStoredToken(data.token);
    return data;
  },

  async register(payload: {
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
  }): Promise<{ student: StudentAccount; token: string }> {
    const data = await requestJson<{ student: StudentAccount; token: string }>('/api/student/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setStoredToken(data.token);
    return data;
  },

  async getMe(): Promise<StudentAccount> {
    const data = await requestJson<{ student: StudentAccount }>('/api/student/auth/me');
    return data.student;
  },

  async updateProfile(patch: Partial<Pick<StudentAccount, 'name' | 'phone' | 'hostelBlock' | 'roomNumber' | 'branch' | 'year' | 'parentPhone' | 'guardianName'>>): Promise<StudentAccount> {
    const data = await requestJson<{ student: StudentAccount }>('/api/student/profile', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    return data.student;
  },

  async updatePassword(currentPassword: string, newPassword: string): Promise<{ ok: boolean; message: string }> {
    return requestJson<{ ok: boolean; message: string }>('/api/student/profile/password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  async listOutpasses(): Promise<StudentOutpass[]> {
    const data = await requestJson<{ outpasses: StudentOutpass[] }>('/api/student/outpasses');
    return data.outpasses;
  },

  async createOutpass(payload: {
    destination: string;
    visitAddress: string;
    purpose: string;
    category: StudentOutpassCategory;
    isMedicalLeave: boolean;
    diseaseType?: string;
    medicalDetails?: StudentMedicalDetails;
    departureDateTime: string;
    returnDateTime: string;
    parentPhone: string;
  }): Promise<StudentOutpass> {
    const data = await requestJson<{ outpass: StudentOutpass }>('/api/student/outpasses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.outpass;
  },

  async cancelOutpass(outpassId: string): Promise<StudentOutpass> {
    const data = await requestJson<{ outpass: StudentOutpass }>(
      `/api/student/outpasses/${encodeURIComponent(outpassId)}/cancel`,
      { method: 'PATCH' }
    );
    return data.outpass;
  },

  async listHolidayPeriods(): Promise<StudentHolidayPeriod[]> {
    const data = await requestJson<{ periods: StudentHolidayPeriod[] }>('/api/student/holiday/periods');
    return data.periods;
  },

  async listHolidayDeclarations(): Promise<StudentHolidayDeclaration[]> {
    const data = await requestJson<{ declarations: StudentHolidayDeclaration[] }>(
      '/api/student/holiday/declarations'
    );
    return data.declarations;
  },

  async saveHolidayDeclaration(
    periodId: string,
    payload: {
      stayingInHostel: boolean;
      presenceDates: string[];
      mealsByDate: Record<string, DailyMealPlan>;
      operationalNotes: string;
    }
  ): Promise<{ declaration: StudentHolidayDeclaration; isUpdate: boolean }> {
    return requestJson<{ declaration: StudentHolidayDeclaration; isUpdate: boolean }>(
      `/api/student/holiday/declarations/${encodeURIComponent(periodId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    );
  },

  logout(): void {
    setStoredToken(null);
  },
};
