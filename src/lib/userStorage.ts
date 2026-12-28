import { BranchCode, CycleType, Faculty, GenerateResponse, Subject } from '@/types/timetable';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  password: string; // Stored locally for client-side auth
}

export interface UserWorkspaceData {
  selectedBranch: BranchCode;
  cycle: CycleType;
  branchRooms: Record<BranchCode, { lecture: number; lab: number }>;
  branchSections: Record<BranchCode, Record<number, number>>;
  compactStudentSchedule: boolean;
  subjects: Subject[];
  faculty: Faculty[];
  resultsMap: Record<string, GenerateResponse>;
  updatedAt: string;
}

const USERS_KEY = 'tt_gen_users';
const CURRENT_USER_KEY = 'tt_gen_current_user';
const WORKSPACE_PREFIX = 'tt_gen_workspace_';

export function getAllUsers(): UserAccount[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function registerUser(
  name: string,
  email: string,
  password: string
): { success: boolean; message: string; user?: UserAccount } {
  const cleanEmail = email.trim().toLowerCase();
  const users = getAllUsers();

  if (users.some((u) => u.email === cleanEmail)) {
    return { success: false, message: 'An account with this email already exists.' };
  }

  const newUser: UserAccount = {
    id: `user-${Date.now()}`,
    name: name.trim(),
    email: cleanEmail,
    password,
  };

  localStorage.setItem(USERS_KEY, JSON.stringify([...users, newUser]));
  localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(newUser));
  return { success: true, message: 'Account created!', user: newUser };
}

export function loginUser(
  email: string,
  password: string
): { success: boolean; message: string; user?: UserAccount } {
  const cleanEmail = email.trim().toLowerCase();
  const users = getAllUsers();
  const found = users.find((u) => u.email === cleanEmail && u.password === password);

  if (!found) {
    return { success: false, message: 'Invalid email or password.' };
  }

  localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(found));
  return { success: true, message: 'Logged in!', user: found };
}

export function getCurrentUser(): UserAccount | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CURRENT_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function logoutUser(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(CURRENT_USER_KEY);
}

export function saveUserWorkspace(userId: string, data: Omit<UserWorkspaceData, 'updatedAt'>): void {
  if (typeof window === 'undefined') return;
  const payload: UserWorkspaceData = {
    ...data,
    updatedAt: new Date().toISOString(),
  };
  localStorage.setItem(`${WORKSPACE_PREFIX}${userId}`, JSON.stringify(payload));
}

export function loadUserWorkspace(userId: string): UserWorkspaceData | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${WORKSPACE_PREFIX}${userId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}