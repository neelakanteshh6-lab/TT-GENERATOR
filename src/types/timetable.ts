export type CycleType = 'ODD' | 'EVEN';

export type BranchCode = 'CSE' | 'ISE' | 'ECE' | 'EEE' | 'MECH' | 'CIVIL';

export interface BranchInfo {
  code: BranchCode;
  name: string;
  shortDesc: string;
}

export interface Subject {
  id: string;
  branch: BranchCode;
  code: string;
  name: string;
  semester: number; // 1,3,5,7 or 2,4,6,8
  credits: 1 | 3 | 4; // 4=4hrs, 3=3hrs, 1=1hr
  isLab: boolean; // 3 labs per semester
  labDuration: number; // 2 continuous periods for labs
}

export interface Faculty {
  id: string;
  branch: BranchCode;
  empId: string;
  name: string;
  designation: string;
  priority1: string; // Subject Code
  priority2: string; // Subject Code
  priority3: string; // Subject Code
}

export interface Allocation {
  subject: Subject;
  facultyId: string;
  facultyName: string;
  priorityMatched: 1 | 2 | 3 | 0;
}

export interface TimetableCell {
  branch: BranchCode;
  semester: number;
  day: string;
  slotIndex: number;
  subjectCode: string;
  subjectName: string;
  facultyId: string;
  facultyName: string;
  roomName: string;
  isLab: boolean;
}

export interface GenerateRequest {
  branch: BranchCode;
  cycle: CycleType;
  lectureRoomsCount: number;
  labRoomsCount: number;
  subjects: Subject[];
  faculty: Faculty[];
}

export interface GenerateResponse {
  success: boolean;
  message: string;
  allocations: Allocation[];
  timetable: TimetableCell[];
  stats: {
    totalClassesScheduled: number;
    priority1Matches: number;
    priority2Matches: number;
    priority3Matches: number;
    fallbackMatches: number;
  };
}