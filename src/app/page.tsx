'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  LayoutDashboard,
  Building2,
  Users,
  BookOpen,
  Calendar,
  Upload,
  Download,
  Play,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  Clock,
  FlaskConical,
  Search,
  Sparkles,
  ArrowRight,
  DoorOpen,
  Layers,
  Coffee,
  Utensils,
  SunMedium,
  FileDown,
  LogOut,
  Save,
} from 'lucide-react';
import {
  BranchCode,
  CycleType,
  Faculty,
  GenerateResponse,
  Subject,
} from '@/types/timetable';
import {
  BRANCHES,
  DEFAULT_FACULTY,
  DEFAULT_SUBJECTS,
  generateStarterCurriculumForBranch,
} from '@/lib/branchPresets';
import {
  UserAccount,
  getCurrentUser,
  loadUserWorkspace,
  logoutUser,
  saveUserWorkspace,
} from '@/lib/userStorage';

type NavTab = 'DASHBOARD' | 'INFRASTRUCTURE' | 'FACULTY' | 'CURRICULUM' | 'TIMETABLE';
type CourseMode = 'THEORY' | 'LAB' | 'BOTH';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const SECTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
const MAX_SECTIONS = SECTION_LABELS.length; // Up to 12 sections per semester

// Full Daily Bell Schedule including Short Break & Lunch Break
interface ScheduleColumn {
  type: 'CLASS' | 'SHORT_BREAK' | 'LUNCH_BREAK';
  label: string;
  slotIndex?: number; // Maps to 0..5 in solver
}

const DAILY_COLUMNS: ScheduleColumn[] = [
  { type: 'CLASS', label: '09:00 - 10:00', slotIndex: 0 },
  { type: 'CLASS', label: '10:00 - 11:00', slotIndex: 1 },
  { type: 'SHORT_BREAK', label: '11:00 - 11:15' },
  { type: 'CLASS', label: '11:15 - 12:15', slotIndex: 2 },
  { type: 'CLASS', label: '12:15 - 01:15', slotIndex: 3 },
  { type: 'LUNCH_BREAK', label: '01:15 - 02:00' },
  { type: 'CLASS', label: '02:00 - 03:00', slotIndex: 4 },
  { type: 'CLASS', label: '03:00 - 04:00', slotIndex: 5 },
];

export default function MultiBranchTimetableDashboard() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);

  const [activeNav, setActiveNav] = useState<NavTab>('DASHBOARD');
  const [selectedBranch, setSelectedBranch] = useState<BranchCode>('CSE');
  const [cycle, setCycle] = useState<CycleType>('ODD');

  // Branch-specific Room Counts
  const [branchRooms, setBranchRooms] = useState<
    Record<BranchCode, { lecture: number; lab: number }>
  >({
    CSE: { lecture: 8, lab: 5 },
    ISE: { lecture: 6, lab: 4 },
    ECE: { lecture: 8, lab: 5 },
    EEE: { lecture: 6, lab: 4 },
    MECH: { lecture: 8, lab: 5 },
    CIVIL: { lecture: 6, lab: 4 },
  });

  // Number of Sections per Semester (1 to 12: A..L) per Branch
  const [branchSections, setBranchSections] = useState<
    Record<BranchCode, Record<number, number>>
  >({
    CSE: { 1: 2, 2: 2, 3: 2, 4: 2, 5: 1, 6: 1, 7: 1, 8: 1 },
    ISE: { 1: 2, 2: 2, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 },
    ECE: { 1: 2, 2: 2, 3: 2, 4: 2, 5: 1, 6: 1, 7: 1, 8: 1 },
    EEE: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 },
    MECH: { 1: 2, 2: 2, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 },
    CIVIL: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 },
  });

  const [compactStudentSchedule, setCompactStudentSchedule] = useState<boolean>(true);

  // Master Data State
  const [subjects, setSubjects] = useState<Subject[]>(DEFAULT_SUBJECTS);
  const [faculty, setFaculty] = useState<Faculty[]>(DEFAULT_FACULTY);

  // Curriculum & Faculty UI Filters
  const [selectedSemTab, setSelectedSemTab] = useState<number>(1);
  const [facultySearch, setFacultySearch] = useState('');

  // Add Subject Form (supports THEORY, LAB, or BOTH with separate Lab code & name)
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newCredits, setNewCredits] = useState<1 | 3 | 4>(3);
  const [newCourseMode, setNewCourseMode] = useState<CourseMode>('THEORY');
  const [newLabCode, setNewLabCode] = useState('');
  const [newLabName, setNewLabName] = useState('');

  // Generation & Timetable Output State
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultsMap, setResultsMap] = useState<Record<string, GenerateResponse>>({});
  const [timetableViewMode, setTimetableViewMode] = useState<'SEMESTER' | 'FACULTY' | 'ROOM'>('SEMESTER');
  const [selectedSemFilter, setSelectedSemFilter] = useState<number | 'ALL'>('ALL');
  const [selectedFacultyFilter, setSelectedFacultyFilter] = useState<string>('');
  const [selectedRoomFilter, setSelectedRoomFilter] = useState<string>('');

  // Redirect to /login if not signed in & load this user's saved workspace
  useEffect(() => {
    const user = getCurrentUser();
    if (!user) {
      router.replace('/login');
      return;
    }
    setCurrentUser(user);

    const saved = loadUserWorkspace(user.id);
    if (saved) {
      setSelectedBranch(saved.selectedBranch);
      setCycle(saved.cycle);
      setBranchRooms(saved.branchRooms);
      setBranchSections(saved.branchSections);
      setCompactStudentSchedule(saved.compactStudentSchedule);
      setSubjects(saved.subjects);
      setFaculty(saved.faculty);
      setResultsMap(saved.resultsMap);
      setLastSavedTime(new Date(saved.updatedAt).toLocaleTimeString());
    }
    setAuthChecked(true);
  }, [router]);

  // Automatically save every change to this user's account
  useEffect(() => {
    if (!authChecked || !currentUser) return;
    saveUserWorkspace(currentUser.id, {
      selectedBranch,
      cycle,
      branchRooms,
      branchSections,
      compactStudentSchedule,
      subjects,
      faculty,
      resultsMap,
    });
    setLastSavedTime(new Date().toLocaleTimeString());
  }, [
    authChecked,
    currentUser,
    selectedBranch,
    cycle,
    branchRooms,
    branchSections,
    compactStudentSchedule,
    subjects,
    faculty,
    resultsMap,
  ]);

  const handleLogout = () => {
    logoutUser();
    router.replace('/login');
  };

  const activeSemesters = useMemo(
    () => (cycle === 'ODD' ? [1, 3, 5, 7] : [2, 4, 6, 8]),
    [cycle]
  );

  const currentBranchInfo = BRANCHES.find((b) => b.code === selectedBranch)!;
  const currentRooms = branchRooms[selectedBranch];
  const currentSectionsMap = branchSections[selectedBranch];
  const resultKey = `${selectedBranch}-${cycle}`;
  const currentResult = resultsMap[resultKey] || null;

  const totalActiveSections = useMemo(
    () => activeSemesters.reduce((sum, sem) => sum + (currentSectionsMap[sem] || 1), 0),
    [activeSemesters, currentSectionsMap]
  );

  const branchSubjects = useMemo(
    () => subjects.filter((s) => s.branch === selectedBranch),
    [subjects, selectedBranch]
  );

  const cycleSubjects = useMemo(
    () => branchSubjects.filter((s) => activeSemesters.includes(s.semester)),
    [branchSubjects, activeSemesters]
  );

  const branchFaculty = useMemo(
    () => faculty.filter((f) => f.branch === selectedBranch),
    [faculty, selectedBranch]
  );

  const filteredFacultyList = useMemo(() => {
    if (!facultySearch.trim()) return branchFaculty;
    const q = facultySearch.toLowerCase();
    return branchFaculty.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.empId.toLowerCase().includes(q) ||
        f.priority1.toLowerCase().includes(q) ||
        f.priority2.toLowerCase().includes(q) ||
        f.priority3.toLowerCase().includes(q)
    );
  }, [branchFaculty, facultySearch]);

  // Handlers
  const handleBranchSwitch = (branch: BranchCode) => {
    setSelectedBranch(branch);
    setErrorMsg(null);
    setSelectedSemFilter('ALL');
    if (!subjects.some((s) => s.branch === branch)) {
      setSubjects((prev) => [...prev, ...generateStarterCurriculumForBranch(branch)]);
    }
  };

  const handleCycleSwitch = (newCycle: CycleType) => {
    setCycle(newCycle);
    setSelectedSemTab(newCycle === 'ODD' ? 1 : 2);
    setSelectedSemFilter('ALL');
    setErrorMsg(null);
  };

  const updateSectionCount = (sem: number, count: number) => {
    const safeCount = Math.max(1, Math.min(MAX_SECTIONS, count));
    setBranchSections((prev) => ({
      ...prev,
      [selectedBranch]: {
        ...prev[selectedBranch],
        [sem]: safeCount,
      },
    }));
  };

  const downloadBranchExcelTemplate = () => {
    const existing = branchFaculty;
    const rows =
      existing.length > 0
        ? existing.map((f) => ({
            EmpID: f.empId,
            FacultyName: f.name,
            Designation: f.designation,
            Priority1: f.priority1,
            Priority2: f.priority2,
            Priority3: f.priority3,
          }))
        : activeSemesters.map((sem, idx) => ({
            EmpID: `${selectedBranch}0${idx + 1}`,
            FacultyName: `Prof. ${selectedBranch} Faculty ${idx + 1}`,
            Designation: 'Assistant Professor',
            Priority1:
              cycleSubjects.find((s) => s.semester === sem && !s.isLab)?.code || `22${selectedBranch}${sem}1`,
            Priority2:
              cycleSubjects.find((s) => s.semester === sem && s.isLab)?.code || `22${selectedBranch}L${sem}6`,
            Priority3: `22${selectedBranch}${sem}2`,
          }));

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `${selectedBranch}_Faculty`);
    XLSX.writeFile(workbook, `${selectedBranch}_Faculty_Priorities_Template.xlsx`);
  };

  const handleExcelUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target?.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json<Record<string, string>>(ws);

      const parsed: Faculty[] = data.map((row, idx) => ({
        id: `${selectedBranch}-fac-${Date.now()}-${idx}`,
        branch: selectedBranch,
        empId: String(row.EmpID || row['Employee ID'] || `${selectedBranch}${idx + 1}`),
        name: String(row.FacultyName || row['Faculty Name'] || row.Name || `Lecturer ${idx + 1}`),
        designation: String(row.Designation || 'Assistant Professor'),
        priority1: String(row.Priority1 || row['Priority 1'] || '').trim(),
        priority2: String(row.Priority2 || row['Priority 2'] || '').trim(),
        priority3: String(row.Priority3 || row['Priority 3'] || '').trim(),
      }));

      if (parsed.length > 0) {
        setFaculty((prev) => [
          ...prev.filter((f) => f.branch !== selectedBranch),
          ...parsed,
        ]);
        setErrorMsg(null);
      } else {
        setErrorMsg('Uploaded Excel sheet was empty or missing required columns.');
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleAddSubject = () => {
    if (!newCode.trim() || !newName.trim()) {
      setErrorMsg('Please enter both Subject Code and Subject Name.');
      return;
    }

    if (newCourseMode === 'BOTH' && !newLabCode.trim()) {
      setErrorMsg(
        'Please enter a separate Lab Subject Code when "Both (Theory + Lab)" is selected.'
      );
      return;
    }

    const baseCode = newCode.trim().toUpperCase();
    const baseName = newName.trim();
    const customLabCode = newLabCode.trim().toUpperCase();
    const customLabName = newLabName.trim() || `${baseName} Lab`;
    const timestamp = Date.now();
    const newEntries: Subject[] = [];

    if (newCourseMode === 'THEORY' || newCourseMode === 'BOTH') {
      newEntries.push({
        id: `${selectedBranch}-sub-th-${timestamp}`,
        branch: selectedBranch,
        code: baseCode,
        name: baseName,
        semester: selectedSemTab,
        credits: newCredits,
        isLab: false,
        labDuration: 0,
      });
    }

    if (newCourseMode === 'LAB' || newCourseMode === 'BOTH') {
      newEntries.push({
        id: `${selectedBranch}-sub-lab-${timestamp + 1}`,
        branch: selectedBranch,
        code: newCourseMode === 'BOTH' ? customLabCode : baseCode,
        name: newCourseMode === 'BOTH' ? customLabName : baseName,
        semester: selectedSemTab,
        credits: 1,
        isLab: true,
        labDuration: 2,
      });
    }

    setSubjects((prev) => [...prev, ...newEntries]);
    setNewCode('');
    setNewName('');
    setNewLabCode('');
    setNewLabName('');
    setErrorMsg(null);
  };

  const handleDeleteSubject = (id: string) => {
    setSubjects(subjects.filter((s) => s.id !== id));
  };

  const handleGenerateTimetable = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          branch: selectedBranch,
          cycle,
          lectureRoomsCount: currentRooms.lecture,
          labRoomsCount: currentRooms.lab,
          sectionsPerSem: currentSectionsMap,
          compactStudentSchedule,
          subjects,
          faculty,
        }),
      });
      const data: GenerateResponse = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.message || 'Failed to generate timetable.');
      } else {
        setResultsMap((prev) => ({ ...prev, [resultKey]: data }));
        if (branchFaculty.length > 0) setSelectedFacultyFilter(branchFaculty[0].id);
        if (data.timetable.length > 0) setSelectedRoomFilter(data.timetable[0].roomName);
        setSelectedSemFilter('ALL');
        setActiveNav('TIMETABLE');
      }
    } catch {
      setErrorMsg('Network error connecting to generator API.');
    } finally {
      setLoading(false);
    }
  };

  // Download a SEPARATE Landscape PDF for a single Semester-Section
  const exportSectionToPDF = (sem: number, sec: string) => {
    if (!currentResult) return;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const secCells = currentResult.timetable.filter(
      (c) => c.semester === sem && c.section === sec
    );

    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(`${currentBranchInfo.name} (${selectedBranch})`, 14, 15);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text(
      `${cycle} Cycle  |  Semester ${sem} — Section ${sec} Timetable  |  ${secCells.length} Teaching Hrs`,
      14,
      22
    );

    const head = [['Day / Time', ...DAILY_COLUMNS.map((c) => c.label)]];
    const body = DAYS.map((day) => {
      const hasAfternoonClass = secCells.some((c) => c.day === day && c.slotIndex >= 4);
      return [
        day,
        ...DAILY_COLUMNS.map((col) => {
          if (col.type === 'SHORT_BREAK') return 'SHORT BREAK\n(15 mins)';
          if (col.type === 'LUNCH_BREAK') return 'LUNCH BREAK\n(45 mins)';
          const cell = secCells.find(
            (c) => c.day === day && c.slotIndex === col.slotIndex
          );
          if (cell) {
            const facText = cell.isLab
              ? `${cell.facultyName}${
                  cell.coFacultyNames?.length ? `, ${cell.coFacultyNames.join(', ')}` : ''
                }\n+ ${cell.labAttender || 'Lab Attender'}`
              : cell.facultyName;
            return `${cell.subjectCode} [${cell.roomName}]\n${cell.subjectName}\n${facText}`;
          }
          if (col.slotIndex !== undefined && col.slotIndex >= 4 && !hasAfternoonClass) {
            return 'HALF-DAY OFF';
          }
          return 'FREE / LIBRARY';
        }),
      ];
    });

    body.push([
      'Saturday',
      {
        content: 'PLACEMENT TRAINING, HACKATHONS & CLUB ACTIVITIES (NO REGULAR CLASSES)',
        colSpan: 8,
        styles: { halign: 'center', fontStyle: 'bold', fillColor: [254, 243, 199] },
      } as unknown as string,
    ]);

    autoTable(doc, {
      startY: 27,
      head,
      body,
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 2.5, valign: 'middle', halign: 'center' },
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
      columnStyles: {
        0: { fontStyle: 'bold', fillColor: [241, 245, 249], halign: 'left', cellWidth: 24 },
      },
    });

    doc.save(`${selectedBranch}_Sem${sem}_Sec${sec}_Timetable.pdf`);
  };

  // Multi-Sheet Excel Export
  const exportTimetableToExcel = () => {
    if (!currentResult) return;
    const wb = XLSX.utils.book_new();

    activeSemesters.forEach((sem) => {
      const secCount = currentSectionsMap[sem] || 1;
      for (let i = 0; i < secCount; i++) {
        const sec = SECTION_LABELS[i];
        const secCells = currentResult.timetable.filter(
          (c) => c.semester === sem && c.section === sec
        );

        const sheetRows = DAYS.map((day) => {
          const rowObj: Record<string, string> = { Day: day };
          const hasAfternoonClass = secCells.some((c) => c.day === day && c.slotIndex >= 4);

          DAILY_COLUMNS.forEach((col) => {
            if (col.type === 'SHORT_BREAK') {
              rowObj[col.label] = 'SHORT BREAK (15 Mins)';
            } else if (col.type === 'LUNCH_BREAK') {
              rowObj[col.label] = 'LUNCH BREAK (45 Mins)';
            } else {
              const cell = secCells.find(
                (c) => c.day === day && c.slotIndex === col.slotIndex
              );
              if (cell) {
                const facInfo = cell.isLab
                  ? `${cell.facultyName}${
                      cell.coFacultyNames?.length ? `, ${cell.coFacultyNames.join(', ')}` : ''
                    } + ${cell.labAttender || 'Lab Attender'}`
                  : cell.facultyName;
                rowObj[col.label] = `${cell.subjectCode} - ${cell.subjectName} (${facInfo}) [${cell.roomName}]`;
              } else if (col.slotIndex !== undefined && col.slotIndex >= 4 && !hasAfternoonClass) {
                rowObj[col.label] = 'HALF-DAY OFF';
              } else {
                rowObj[col.label] = 'FREE PERIOD / LIBRARY';
              }
            }
          });
          return rowObj;
        });

        sheetRows.push({
          Day: 'Saturday',
          [DAILY_COLUMNS[0].label]: 'RESERVED FOR PLACEMENTS & CLUB ACTIVITIES',
        });

        const ws = XLSX.utils.json_to_sheet(sheetRows);
        XLSX.utils.book_append_sheet(wb, ws, `${selectedBranch}_Sem${sem}_Sec${sec}`);
      }
    });

    XLSX.writeFile(wb, `TT_GENERATOR_${selectedBranch}_${cycle}_ALL_SECTIONS.xlsx`);
  };

  const activeTabSubjects = branchSubjects.filter((s) => s.semester === selectedSemTab);
  const theoryList = activeTabSubjects.filter((s) => !s.isLab);
  const labList = activeTabSubjects.filter((s) => s.isLab);

  const totalRequiredHours = activeSemesters.reduce((acc, sem) => {
    const semSubs = branchSubjects.filter((s) => s.semester === sem);
    const semHrs = semSubs.reduce((sum, s) => sum + (s.isLab ? s.labDuration : s.credits), 0);
    return acc + semHrs * (currentSectionsMap[sem] || 1);
  }, 0);

  const uniqueRoomsUsed = useMemo(() => {
    if (!currentResult) return [];
    return Array.from(new Set(currentResult.timetable.map((t) => t.roomName))).sort();
  }, [currentResult]);

  const renderedSemSections = useMemo(() => {
    const list: { semester: number; section: string }[] = [];
    const semsToShow =
      selectedSemFilter === 'ALL' ? activeSemesters : [selectedSemFilter];
    for (const sem of semsToShow) {
      const count = currentSectionsMap[sem] || 1;
      for (let i = 0; i < count; i++) {
        list.push({ semester: sem, section: SECTION_LABELS[i] });
      }
    }
    return list;
  }, [activeSemesters, currentSectionsMap, selectedSemFilter]);

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white text-sm font-semibold">
        Loading your saved workspace...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900">
      {/* LEFT SIDEBAR NAVIGATION */}
      <aside className="w-full lg:w-72 bg-slate-900 text-white flex flex-col justify-between shrink-0">
        <div>
          <div className="p-6 border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="bg-indigo-600 p-2.5 rounded-xl shadow-lg shadow-indigo-600/30">
                <Calendar className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight">TT GENERATOR</h1>
                <p className="text-[11px] text-slate-400">Multi-Branch & Multi-Section ERP</p>
              </div>
            </div>
          </div>

          <div className="p-4 border-b border-slate-800">
            <label className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 block mb-2">
              Active Engineering Branch
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {BRANCHES.map((b) => (
                <button
                  key={b.code}
                  onClick={() => handleBranchSwitch(b.code)}
                  className={`py-2 px-2 rounded-lg text-xs font-bold transition ${
                    selectedBranch === b.code
                      ? 'bg-indigo-600 text-white shadow'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {b.code}
                </button>
              ))}
            </div>
            <p className="text-xs text-indigo-300 font-medium mt-2 truncate">
              {currentBranchInfo.name}
            </p>
          </div>

          <nav className="p-4 space-y-1.5">
            <button
              onClick={() => setActiveNav('DASHBOARD')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition ${
                activeNav === 'DASHBOARD'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              Dashboard Overview
            </button>

            <button
              onClick={() => setActiveNav('INFRASTRUCTURE')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold transition ${
                activeNav === 'INFRASTRUCTURE'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-3">
                <Building2 className="w-4 h-4" />
                1. Sections & Rooms
              </span>
              <span className="text-xs bg-slate-800 px-2 py-0.5 rounded-full">
                {totalActiveSections} Sec
              </span>
            </button>

            <button
              onClick={() => setActiveNav('FACULTY')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold transition ${
                activeNav === 'FACULTY'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-3">
                <Users className="w-4 h-4" />
                2. Faculty Priorities
              </span>
              <span className="text-xs bg-slate-800 px-2 py-0.5 rounded-full">
                {branchFaculty.length}
              </span>
            </button>

            <button
              onClick={() => setActiveNav('CURRICULUM')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold transition ${
                activeNav === 'CURRICULUM'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-3">
                <BookOpen className="w-4 h-4" />
                3. 4-Sem Curriculum
              </span>
              <span className="text-xs bg-slate-800 px-2 py-0.5 rounded-full">
                {cycleSubjects.length}
              </span>
            </button>

            <button
              onClick={() => setActiveNav('TIMETABLE')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold transition ${
                activeNav === 'TIMETABLE'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span className="flex items-center gap-3">
                <Sparkles className="w-4 h-4" />
                4. Master Timetable
              </span>
              {currentResult && (
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              )}
            </button>
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800">
          {currentUser && (
            <div className="mb-3 p-3 rounded-xl bg-slate-800/80 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">{currentUser.name}</p>
                <p className="text-[10px] text-emerald-400 flex items-center gap-1 mt-0.5">
                  <Save className="w-3 h-3" />
                  {lastSavedTime ? `Saved ${lastSavedTime}` : 'Auto-save on'}
                </p>
              </div>
              <button
                onClick={handleLogout}
                title="Logout"
                className="p-2 rounded-lg bg-slate-700 hover:bg-rose-600 text-slate-200 hover:text-white transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}

          <button
            onClick={handleGenerateTimetable}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 text-white font-bold py-3.5 px-4 rounded-xl shadow-lg transition"
          >
            <Play className="w-4 h-4 fill-current" />
            {loading ? 'Solving...' : `Generate ${selectedBranch} (${totalActiveSections} Sec)`}
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sticky top-0 z-10">
          <div>
            <div className="flex items-center gap-2">
              <span className="bg-indigo-100 text-indigo-800 text-xs font-extrabold px-2.5 py-1 rounded-md">
                {selectedBranch} DEPT
              </span>
              <h2 className="text-lg font-bold text-slate-900">
                {currentBranchInfo.name}
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Home-Room Locking • 3 Faculty + 1 Lab Attender per Lab • Up to 12 Sections (A–L) • Separate PDF Export
            </p>
          </div>

          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 self-start sm:self-auto">
            <button
              onClick={() => handleCycleSwitch('ODD')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                cycle === 'ODD'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ODD Cycle (Sem 1, 3, 5, 7)
            </button>
            <button
              onClick={() => handleCycleSwitch('EVEN')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                cycle === 'EVEN'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              EVEN Cycle (Sem 2, 4, 6, 8)
            </button>
          </div>
        </header>

        {errorMsg && (
          <div className="mx-6 mt-6 flex items-center gap-3 bg-red-50 border border-red-200 text-red-800 px-4 py-3.5 rounded-xl text-sm">
            <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
            <p className="font-medium">{errorMsg}</p>
          </div>
        )}

        <div className="p-6 max-w-7xl w-full mx-auto space-y-6">
          {/* ================= VIEW 0: DASHBOARD ================= */}
          {activeNav === 'DASHBOARD' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-400">Active Sections</span>
                    <Layers className="w-5 h-5 text-indigo-600" />
                  </div>
                  <p className="text-2xl font-extrabold text-slate-900 mt-2">
                    {totalActiveSections} Total Sections
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Across Semesters {activeSemesters.join(', ')} (max 12/sem)
                  </p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-400">Department Faculty</span>
                    <Users className="w-5 h-5 text-emerald-600" />
                  </div>
                  <p className="text-2xl font-extrabold text-slate-900 mt-2">
                    {branchFaculty.length} Lecturers
                  </p>
                  <p className="text-xs text-slate-500 mt-1">3 Faculty + 1 Attender per Lab</p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-400">Infrastructure Pool</span>
                    <Building2 className="w-5 h-5 text-blue-600" />
                  </div>
                  <p className="text-2xl font-extrabold text-slate-900 mt-2">
                    {currentRooms.lecture} Rooms • {currentRooms.lab} Labs
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {currentRooms.lecture >= totalActiveSections
                      ? 'Optimal room-to-section ratio'
                      : `Tip: ${totalActiveSections}+ rooms recommended`}
                  </p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-400">Weekly Teaching Load</span>
                    <Clock className="w-5 h-5 text-purple-600" />
                  </div>
                  <p className="text-2xl font-extrabold text-slate-900 mt-2">
                    {totalRequiredHours} Hours / Wk
                  </p>
                  <p className="text-xs text-slate-500 mt-1">Includes all sections & labs</p>
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Configure Number of Sections per Semester ({selectedBranch} — {cycle} Cycle)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Supports up to <strong>12 sections per semester (A–L)</strong>. Each section gets its own timetable & PDF.
                    </p>
                  </div>
                  <span className="text-xs font-bold bg-indigo-50 text-indigo-800 px-3 py-1.5 rounded-lg">
                    Total Timetables: {totalActiveSections}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {activeSemesters.map((sem) => {
                    const secCount = currentSectionsMap[sem] || 1;
                    const labels = SECTION_LABELS.slice(0, secCount).join(', ');
                    return (
                      <div
                        key={sem}
                        className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between"
                      >
                        <div className="flex items-center justify-between mb-3">
                          <span className="font-extrabold text-slate-900">Semester {sem}</span>
                          <span className="text-xs font-bold bg-indigo-600 text-white px-2.5 py-0.5 rounded-full max-w-[120px] truncate">
                            {labels}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-medium text-slate-600">Sections:</label>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => updateSectionCount(sem, secCount - 1)}
                              className="w-7 h-7 rounded-lg bg-white border border-slate-300 font-bold text-slate-700 hover:bg-slate-100"
                            >
                              -
                            </button>
                            <span className="w-7 text-center font-extrabold text-sm">{secCount}</span>
                            <button
                              onClick={() => updateSectionCount(sem, secCount + 1)}
                              className="w-7 h-7 rounded-lg bg-white border border-slate-300 font-bold text-slate-700 hover:bg-slate-100"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
                    <div>
                      <span className="inline-block text-xs font-bold bg-indigo-100 text-indigo-800 px-2.5 py-1 rounded-md mb-3">
                        Step 1
                      </span>
                      <h4 className="font-bold text-slate-900">Sections & Room Pool</h4>
                      <p className="text-xs text-slate-600 mt-1.5">
                        <strong>{totalActiveSections} sections</strong> with <strong>{currentRooms.lecture} Rooms</strong> & <strong>{currentRooms.lab} Labs</strong>.
                      </p>
                    </div>
                    <button
                      onClick={() => setActiveNav('INFRASTRUCTURE')}
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800"
                    >
                      Configure Rooms & Sections <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
                    <div>
                      <span className="inline-block text-xs font-bold bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-md mb-3">
                        Step 2
                      </span>
                      <h4 className="font-bold text-slate-900">Faculty Priority Excel</h4>
                      <p className="text-xs text-slate-600 mt-1.5">
                        <strong>{branchFaculty.length} faculty</strong> loaded with Priority 1–3 preferences.
                      </p>
                    </div>
                    <button
                      onClick={() => setActiveNav('FACULTY')}
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-900"
                    >
                      Upload / Manage Faculty <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
                    <div>
                      <span className="inline-block text-xs font-bold bg-purple-100 text-purple-800 px-2.5 py-1 rounded-md mb-3">
                        Step 3
                      </span>
                      <h4 className="font-bold text-slate-900">Curriculum (Theory / Lab / Both)</h4>
                      <p className="text-xs text-slate-600 mt-1.5">
                        <strong>{cycleSubjects.length} total courses</strong> across Semesters {activeSemesters.join(', ')}.
                      </p>
                    </div>
                    <button
                      onClick={() => setActiveNav('CURRICULUM')}
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-purple-700 hover:text-purple-900"
                    >
                      Review Curriculum <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="text-xs text-slate-600">
                    <strong>Ready to schedule?</strong> Generates all <strong>{totalActiveSections} sections</strong> with balanced rooms, 3-faculty labs, and PDF exports.
                  </div>
                  <button
                    onClick={handleGenerateTimetable}
                    disabled={loading}
                    className="flex items-center gap-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-3.5 rounded-xl shadow-md transition shrink-0"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    {loading ? 'Generating...' : `Generate All ${totalActiveSections} Section Timetables`}
                  </button>
                </div>
              </div>
            </>
          )}

          {/* ================= VIEW 1: SECTIONS & INFRASTRUCTURE ================= */}
          {activeNav === 'INFRASTRUCTURE' && (
            <div className="space-y-6">
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <div className="flex items-center gap-2.5 text-indigo-700 font-bold text-lg mb-2">
                  <Layers className="w-6 h-6" />
                  <h3>Number of Sections per Semester ({selectedBranch} — {cycle} Cycle)</h3>
                </div>
                <p className="text-xs text-slate-500 mb-5">
                  Configure up to <strong>12 sections per semester</strong> (A through L).
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {activeSemesters.map((sem) => {
                    const count = currentSectionsMap[sem] || 1;
                    return (
                      <div key={sem} className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                        <label className="block text-sm font-extrabold text-slate-900 mb-1">
                          Semester {sem}
                        </label>
                        <p className="text-xs text-indigo-700 font-semibold mb-3 truncate">
                          Sections: {SECTION_LABELS.slice(0, count).join(', ')}
                        </p>
                        <input
                          type="number"
                          min={1}
                          max={MAX_SECTIONS}
                          value={count}
                          onChange={(e) => updateSectionCount(sem, Number(e.target.value))}
                          className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-sm font-bold bg-white"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
                  <div className="flex items-center gap-2.5 text-indigo-700 font-bold text-lg">
                    <Building2 className="w-6 h-6" />
                    <h3>{selectedBranch} Department Room Pool</h3>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      Lecture Classrooms ({selectedBranch}-LH-101 to {selectedBranch}-LH-{100 + currentRooms.lecture})
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={40}
                      value={currentRooms.lecture}
                      onChange={(e) =>
                        setBranchRooms({
                          ...branchRooms,
                          [selectedBranch]: {
                            ...currentRooms,
                            lecture: Math.max(1, Number(e.target.value)),
                          },
                        })
                      }
                      className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      Laboratory Rooms ({selectedBranch}-LAB-201 to {selectedBranch}-LAB-{200 + currentRooms.lab})
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={25}
                      value={currentRooms.lab}
                      onChange={(e) =>
                        setBranchRooms({
                          ...branchRooms,
                          [selectedBranch]: {
                            ...currentRooms,
                            lab: Math.max(1, Number(e.target.value)),
                          },
                        })
                      }
                      className="w-full border border-slate-300 rounded-xl px-4 py-2.5 text-sm font-semibold"
                    />
                  </div>

                  <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-1.5 font-bold text-sm text-teal-950">
                        <SunMedium className="w-4 h-4 text-teal-700" />
                        <span>Compact Student Days & Afternoon Half-Days</span>
                      </div>
                      <p className="text-xs text-teal-800 mt-1">
                        Packs student classes continuously from 9:00 AM and groups free hours into clean Half-Days.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={compactStudentSchedule}
                      onChange={(e) => setCompactStudentSchedule(e.target.checked)}
                      className="w-5 h-5 mt-1 accent-teal-600 cursor-pointer shrink-0"
                    />
                  </div>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                  <h3 className="font-bold text-lg text-slate-900">Scheduling Rules</h3>
                  <ul className="space-y-3 text-sm text-slate-700">
                    <li className="flex items-start gap-2.5">
                      <DoorOpen className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>Home-Room Continuity:</strong> Each section keeps its assigned lecture room (switching only if needed).
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <FlaskConical className="w-5 h-5 text-purple-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>Lab Staffing:</strong> Every 2-hour lab session gets <strong>3 Faculty + 1 Lab Attender</strong> automatically.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Coffee className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                      <span><strong>Short Break:</strong> 11:00 AM – 11:15 AM.</span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Utensils className="w-5 h-5 text-orange-600 shrink-0 mt-0.5" />
                      <span><strong>Lunch Break:</strong> 01:15 PM – 02:00 PM.</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* ================= VIEW 2: FACULTY ================= */}
          {activeNav === 'FACULTY' && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {selectedBranch} Faculty Top-3 Subject Preferences
                  </h3>
                  <p className="text-xs text-slate-500">
                    Upload Excel (<code>.xlsx</code>) with columns: <code>EmpID, FacultyName, Designation, Priority1, Priority2, Priority3</code>
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    onClick={downloadBranchExcelTemplate}
                    className="flex items-center gap-2 text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 px-4 py-2.5 rounded-xl font-bold transition"
                  >
                    <Download className="w-4 h-4" />
                    Download {selectedBranch} Template (.xlsx)
                  </button>

                  <label className="flex items-center gap-2 text-xs bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl font-bold cursor-pointer shadow-sm transition">
                    <Upload className="w-4 h-4" />
                    Upload {selectedBranch} Excel
                    <input
                      type="file"
                      accept=".xlsx, .xls"
                      onChange={handleExcelUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="relative max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder="Search faculty name, ID, or subject code..."
                  value={facultySearch}
                  onChange={(e) => setFacultySearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 uppercase">
                    <tr>
                      <th className="p-3.5">Emp ID</th>
                      <th className="p-3.5">Faculty Name</th>
                      <th className="p-3.5">Designation</th>
                      <th className="p-3.5 text-emerald-700">Priority 1</th>
                      <th className="p-3.5 text-blue-700">Priority 2</th>
                      <th className="p-3.5 text-purple-700">Priority 3</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredFacultyList.map((f) => (
                      <tr key={f.id} className="hover:bg-slate-50">
                        <td className="p-3.5 font-mono font-bold text-slate-700">{f.empId}</td>
                        <td className="p-3.5 font-semibold text-slate-900">{f.name}</td>
                        <td className="p-3.5 text-slate-500">{f.designation}</td>
                        <td className="p-3.5">
                          <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono font-bold px-2.5 py-1 rounded">
                            {f.priority1 || '—'}
                          </span>
                        </td>
                        <td className="p-3.5">
                          <span className="bg-blue-50 text-blue-800 border border-blue-200 font-mono font-bold px-2.5 py-1 rounded">
                            {f.priority2 || '—'}
                          </span>
                        </td>
                        <td className="p-3.5">
                          <span className="bg-purple-50 text-purple-800 border border-purple-200 font-mono font-bold px-2.5 py-1 rounded">
                            {f.priority3 || '—'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= VIEW 3: CURRICULUM (THEORY / LAB / BOTH) ================= */}
          {activeNav === 'CURRICULUM' && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {selectedBranch} Curriculum — {cycle} Semesters
                  </h3>
                  <p className="text-xs text-slate-500">
                    Add subjects as <strong>Theory Only</strong>, <strong>Practical Lab Only</strong>, or <strong>Both (Theory + Lab)</strong> with a separate Lab Subject Code.
                  </p>
                </div>

                <div className="flex gap-2">
                  {activeSemesters.map((sem) => (
                    <button
                      key={sem}
                      onClick={() => setSelectedSemTab(sem)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                        selectedSemTab === sem
                          ? 'bg-indigo-600 text-white shadow'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      Sem {sem} ({currentSectionsMap[sem] || 1} Sec)
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
                  <input
                    type="text"
                    placeholder={
                      newCourseMode === 'LAB'
                        ? `Lab Code (e.g. 22${selectedBranch}L${selectedSemTab}6)`
                        : `Theory Code (e.g. 22${selectedBranch}${selectedSemTab}5)`
                    }
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                  />
                  <input
                    type="text"
                    placeholder={
                      newCourseMode === 'LAB' ? 'Lab Subject Name' : 'Theory Subject Name'
                    }
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white sm:col-span-2"
                  />
                  <select
                    disabled={newCourseMode === 'LAB'}
                    value={newCredits}
                    onChange={(e) => setNewCredits(Number(e.target.value) as 1 | 3 | 4)}
                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                  >
                    <option value={4}>4 Credits (4 hrs/wk)</option>
                    <option value={3}>3 Credits (3 hrs/wk)</option>
                    <option value={1}>1 Credit (1 hr/wk)</option>
                  </select>
                  <select
                    value={newCourseMode}
                    onChange={(e) => {
                      const mode = e.target.value as CourseMode;
                      setNewCourseMode(mode);
                      if (mode !== 'BOTH') {
                        setNewLabCode('');
                        setNewLabName('');
                      }
                    }}
                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white font-semibold"
                  >
                    <option value="THEORY">Theory Only</option>
                    <option value="LAB">Practical Lab Only</option>
                    <option value="BOTH">Both (Theory + Lab)</option>
                  </select>
                  <button
                    onClick={handleAddSubject}
                    className="flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg px-4 py-2 text-xs font-bold transition"
                  >
                    <Plus className="w-4 h-4" />
                    Add Course
                  </button>
                </div>

                {/* Extra Separate Lab Code & Name Inputs when "Both (Theory + Lab)" is selected */}
                {newCourseMode === 'BOTH' && (
                  <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 pt-3 border-t border-purple-200 bg-purple-50/70 -mx-4 -mb-4 px-4 pb-4 rounded-b-xl">
                    <div className="sm:col-span-1 flex items-center gap-1.5 text-xs font-bold text-purple-900">
                      <FlaskConical className="w-4 h-4 text-purple-600 shrink-0" />
                      <span>Lab Details:</span>
                    </div>
                    <input
                      type="text"
                      placeholder={`Lab Code (e.g. 22${selectedBranch}L${selectedSemTab}6)`}
                      value={newLabCode}
                      onChange={(e) => setNewLabCode(e.target.value)}
                      className="border border-purple-300 rounded-lg px-3 py-2 text-sm bg-white sm:col-span-2"
                    />
                    <input
                      type="text"
                      placeholder="Lab Name (optional — defaults to Theory Name + Lab)"
                      value={newLabName}
                      onChange={(e) => setNewLabName(e.target.value)}
                      className="border border-purple-300 rounded-lg px-3 py-2 text-sm bg-white sm:col-span-3"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-indigo-600" />
                      Theory Subjects (Sem {selectedSemTab})
                    </h4>
                    <span className="text-xs text-slate-500">{theoryList.length} Courses</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {theoryList.map((sub) => (
                      <div
                        key={sub.id}
                        className="p-4 rounded-xl border border-slate-200 bg-white flex justify-between items-start"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-extrabold text-indigo-900">
                              {sub.code}
                            </span>
                            <span className="text-[11px] font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full">
                              {sub.credits} Credits ({sub.credits} hrs/wk)
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-slate-800 mt-1.5">{sub.name}</p>
                        </div>
                        <button
                          onClick={() => handleDeleteSubject(sub.id)}
                          className="text-slate-400 hover:text-red-600 p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                      <FlaskConical className="w-4 h-4 text-purple-600" />
                      Practical Labs (Sem {selectedSemTab})
                    </h4>
                    <span className="text-xs font-bold bg-purple-100 text-purple-800 px-2.5 py-0.5 rounded-full">
                      {labList.length} Labs
                    </span>
                  </div>
                  <div className="space-y-3">
                    {labList.map((lab) => (
                      <div
                        key={lab.id}
                        className="p-4 rounded-xl border border-purple-200 bg-purple-50/60 flex justify-between items-start"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-extrabold text-purple-950">
                              {lab.code}
                            </span>
                            <span className="text-[11px] font-bold bg-purple-200 text-purple-900 px-2 py-0.5 rounded-full">
                              LAB • 3 Fac + 1 Att
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-slate-900 mt-1.5">{lab.name}</p>
                        </div>
                        <button
                          onClick={() => handleDeleteSubject(lab.id)}
                          className="text-slate-400 hover:text-red-600 p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= VIEW 4: MASTER TIMETABLE ================= */}
          {activeNav === 'TIMETABLE' && (
            <>
              {!currentResult ? (
                <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-4">
                  <Calendar className="w-12 h-12 text-indigo-400 mx-auto" />
                  <h3 className="text-lg font-bold text-slate-900">
                    No Timetable Generated Yet for {selectedBranch} ({cycle} Cycle)
                  </h3>
                  <button
                    onClick={handleGenerateTimetable}
                    disabled={loading}
                    className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-3 rounded-xl shadow transition"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Generate {selectedBranch} Master Timetable
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-emerald-700 font-extrabold text-lg">
                        <CheckCircle2 className="w-6 h-6" />
                        <h3>{currentResult.message}</h3>
                      </div>
                      <div className="flex flex-wrap gap-3 mt-2 text-xs">
                        <span className="bg-indigo-50 text-indigo-800 px-2.5 py-1 rounded-md font-semibold">
                          Sections: <strong>{currentResult.stats.totalSectionsScheduled}</strong>
                        </span>
                        <span className="bg-slate-100 px-2.5 py-1 rounded-md font-semibold">
                          Classes: <strong>{currentResult.stats.totalClassesScheduled}</strong>
                        </span>
                        <span className="bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-md font-semibold">
                          P1: <strong>{currentResult.stats.priority1Matches}</strong>
                        </span>
                        <span className="bg-blue-50 text-blue-800 px-2.5 py-1 rounded-md font-semibold">
                          P2: <strong>{currentResult.stats.priority2Matches}</strong>
                        </span>
                        <span className="bg-purple-50 text-purple-800 px-2.5 py-1 rounded-md font-semibold">
                          P3: <strong>{currentResult.stats.priority3Matches}</strong>
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={exportTimetableToExcel}
                      className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 rounded-xl text-xs font-bold shadow transition shrink-0"
                    >
                      <Download className="w-4 h-4" />
                      Download All Sections Excel (.xlsx)
                    </button>
                  </div>

                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => setTimetableViewMode('SEMESTER')}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                          timetableViewMode === 'SEMESTER'
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        Section-Wise View ({renderedSemSections.length})
                      </button>
                      <button
                        onClick={() => setTimetableViewMode('FACULTY')}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                          timetableViewMode === 'FACULTY'
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        Faculty Clash-Check View
                      </button>
                      <button
                        onClick={() => setTimetableViewMode('ROOM')}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                          timetableViewMode === 'ROOM'
                            ? 'bg-slate-900 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        Classroom / Lab View
                      </button>
                    </div>

                    {timetableViewMode === 'SEMESTER' && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() => setSelectedSemFilter('ALL')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                            selectedSemFilter === 'ALL'
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          All Semesters
                        </button>
                        {activeSemesters.map((sem) => (
                          <button
                            key={sem}
                            onClick={() => setSelectedSemFilter(sem)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                              selectedSemFilter === sem
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            Sem {sem}
                          </button>
                        ))}
                      </div>
                    )}

                    {timetableViewMode === 'FACULTY' && (
                      <select
                        value={selectedFacultyFilter}
                        onChange={(e) => setSelectedFacultyFilter(e.target.value)}
                        className="border border-slate-300 rounded-xl px-3.5 py-2 text-xs font-bold bg-slate-50"
                      >
                        {branchFaculty.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name} ({f.empId})
                          </option>
                        ))}
                      </select>
                    )}

                    {timetableViewMode === 'ROOM' && (
                      <select
                        value={selectedRoomFilter}
                        onChange={(e) => setSelectedRoomFilter(e.target.value)}
                        className="border border-slate-300 rounded-xl px-3.5 py-2 text-xs font-bold bg-slate-50"
                      >
                        {uniqueRoomsUsed.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* MODE A: SECTION-WISE VIEW WITH SEPARATE PDF DOWNLOAD */}
                  {timetableViewMode === 'SEMESTER' && (
                    <div className="space-y-8">
                      {renderedSemSections.map(({ semester: sem, section: sec }) => {
                        const secCells = currentResult.timetable.filter(
                          (c) => c.semester === sem && c.section === sec
                        );
                        const freePeriodsCount = 30 - secCells.length;

                        return (
                          <div
                            key={`${sem}-${sec}`}
                            className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm"
                          >
                            <div className="bg-slate-900 text-white px-5 py-3.5 flex flex-wrap justify-between items-center gap-2">
                              <div className="flex items-center gap-2.5">
                                <span className="bg-indigo-500 text-white text-xs font-extrabold px-2.5 py-0.5 rounded">
                                  {selectedBranch}
                                </span>
                                <h4 className="font-bold text-sm">
                                  Semester {sem} — Section {sec} Timetable
                                </h4>
                              </div>
                              <div className="flex items-center gap-2.5 text-xs">
                                <span className="bg-slate-800 text-emerald-300 px-2.5 py-1 rounded font-semibold">
                                  {secCells.length} Teaching Hrs
                                </span>
                                <span className="bg-slate-800 text-slate-300 px-2.5 py-1 rounded font-semibold">
                                  {freePeriodsCount} Free Hrs
                                </span>
                                <button
                                  onClick={() => exportSectionToPDF(sem, sec)}
                                  className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-500 text-white px-3 py-1.5 rounded-lg font-bold transition"
                                >
                                  <FileDown className="w-3.5 h-3.5" />
                                  Download PDF
                                </button>
                              </div>
                            </div>

                            <div className="overflow-x-auto">
                              <table className="w-full text-xs border-collapse">
                                <thead>
                                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                                    <th className="p-3 text-left font-bold border-r border-slate-200 w-28">
                                      Day / Time
                                    </th>
                                    {DAILY_COLUMNS.map((col, idx) => (
                                      <th
                                        key={idx}
                                        className={`p-3 text-center font-bold border-r border-slate-200 ${
                                          col.type === 'CLASS'
                                            ? 'min-w-[145px]'
                                            : 'w-24 bg-amber-100/80 text-amber-900'
                                        }`}
                                      >
                                        <div>{col.label}</div>
                                        {col.type === 'SHORT_BREAK' && (
                                          <div className="text-[10px] font-extrabold text-amber-700 mt-0.5">
                                            SHORT BREAK
                                          </div>
                                        )}
                                        {col.type === 'LUNCH_BREAK' && (
                                          <div className="text-[10px] font-extrabold text-orange-700 mt-0.5">
                                            LUNCH BREAK
                                          </div>
                                        )}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                  {DAYS.map((day, dayIdx) => {
                                    const isAfternoonHalfDay = !secCells.some(
                                      (c) => c.day === day && c.slotIndex >= 4
                                    );
                                    return (
                                      <tr key={day}>
                                        <td className="p-3 font-bold text-slate-800 border-r border-slate-200 bg-slate-50">
                                          <div>{day}</div>
                                          {isAfternoonHalfDay && (
                                            <span className="inline-block mt-1 text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-teal-100 text-teal-800">
                                              Half-Day
                                            </span>
                                          )}
                                        </td>

                                        {DAILY_COLUMNS.map((col, colIdx) => {
                                          if (col.type === 'SHORT_BREAK') {
                                            return dayIdx === 0 ? (
                                              <td
                                                key={colIdx}
                                                rowSpan={5}
                                                className="border-r border-slate-200 bg-amber-50/90 text-center align-middle p-2"
                                              >
                                                <div className="flex flex-col items-center justify-center gap-1 text-amber-800 font-extrabold tracking-widest text-[11px]">
                                                  <Coffee className="w-4 h-4 text-amber-600 mb-1" />
                                                  <span>SHORT</span>
                                                  <span>BREAK</span>
                                                </div>
                                              </td>
                                            ) : null;
                                          }
                                          if (col.type === 'LUNCH_BREAK') {
                                            return dayIdx === 0 ? (
                                              <td
                                                key={colIdx}
                                                rowSpan={5}
                                                className="border-r border-slate-200 bg-orange-50/90 text-center align-middle p-2"
                                              >
                                                <div className="flex flex-col items-center justify-center gap-1 text-orange-800 font-extrabold tracking-widest text-[11px]">
                                                  <Utensils className="w-4 h-4 text-orange-600 mb-1" />
                                                  <span>LUNCH</span>
                                                  <span>BREAK</span>
                                                </div>
                                              </td>
                                            ) : null;
                                          }

                                          const cell = secCells.find(
                                            (c) => c.day === day && c.slotIndex === col.slotIndex
                                          );
                                          const isHalfDaySlot =
                                            !cell &&
                                            col.slotIndex !== undefined &&
                                            col.slotIndex >= 4 &&
                                            isAfternoonHalfDay;

                                          return (
                                            <td
                                              key={colIdx}
                                              className={`p-2.5 border-r border-slate-200 align-top ${
                                                cell
                                                  ? cell.isLab
                                                    ? 'bg-purple-50/80'
                                                    : 'bg-indigo-50/30'
                                                  : isHalfDaySlot
                                                  ? 'bg-teal-50/40 text-center align-middle'
                                                  : 'bg-emerald-50/30 text-center align-middle'
                                              }`}
                                            >
                                              {cell ? (
                                                <div>
                                                  <div className="flex justify-between items-center gap-1 mb-1">
                                                    <span className="font-extrabold text-indigo-950">
                                                      {cell.subjectCode}
                                                    </span>
                                                    <span className="text-[10px] font-mono bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-700">
                                                      {cell.roomName}
                                                    </span>
                                                  </div>
                                                  <p className="text-[11px] font-medium text-slate-700 line-clamp-1">
                                                    {cell.subjectName}
                                                  </p>
                                                  {cell.isLab ? (
                                                    <div className="mt-1 space-y-0.5 text-[10px] text-purple-900">
                                                      <p className="font-semibold">
                                                        {cell.facultyName}
                                                        {cell.coFacultyNames?.length
                                                          ? `, ${cell.coFacultyNames.join(', ')}`
                                                          : ''}
                                                      </p>
                                                      <p className="font-bold text-purple-700">
                                                        + {cell.labAttender || 'Lab Attender'}
                                                      </p>
                                                    </div>
                                                  ) : (
                                                    <p className="text-[10px] text-slate-500 mt-1">
                                                      {cell.facultyName}
                                                    </p>
                                                  )}
                                                </div>
                                              ) : (
                                                <div className="py-1.5">
                                                  <span
                                                    className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                                                      isHalfDaySlot
                                                        ? 'bg-teal-100 text-teal-800'
                                                        : 'bg-emerald-100/80 text-emerald-800'
                                                    }`}
                                                  >
                                                    {isHalfDaySlot ? 'Half-Day Off' : 'Free / Library'}
                                                  </span>
                                                </div>
                                              )}
                                            </td>
                                          );
                                        })}
                                      </tr>
                                    );
                                  })}
                                  <tr className="bg-amber-100/60">
                                    <td className="p-3 font-bold text-amber-950 border-r border-slate-200">
                                      Saturday
                                    </td>
                                    <td
                                      colSpan={8}
                                      className="p-3 text-center font-bold text-amber-900 tracking-wide"
                                    >
                                      PLACEMENT TRAINING, HACKATHONS & CLUB ACTIVITIES (NO REGULAR CLASSES)
                                    </td>
                                  </tr>
                                </tbody>
                              </table>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* MODE B: FACULTY VIEW (includes co-faculty lab assignments) */}
                  {timetableViewMode === 'FACULTY' && (
                    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                      <div className="bg-indigo-950 text-white px-5 py-3.5 flex items-center gap-2">
                        <Users className="w-4 h-4 text-indigo-300" />
                        <h4 className="font-bold text-sm">
                          Individual Faculty Timetable:{' '}
                          {branchFaculty.find((f) => f.id === selectedFacultyFilter)?.name}
                        </h4>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                              <th className="p-3 text-left font-bold border-r border-slate-200 w-28">
                                Day / Time
                              </th>
                              {DAILY_COLUMNS.map((col, i) => (
                                <th
                                  key={i}
                                  className={`p-3 text-center font-bold border-r border-slate-200 ${
                                    col.type !== 'CLASS' ? 'bg-amber-100/80 text-amber-900' : ''
                                  }`}
                                >
                                  <div>{col.label}</div>
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {DAYS.map((day, dayIdx) => (
                              <tr key={day}>
                                <td className="p-3 font-bold text-slate-800 border-r border-slate-200 bg-slate-50">
                                  {day}
                                </td>
                                {DAILY_COLUMNS.map((col, colIdx) => {
                                  if (col.type === 'SHORT_BREAK') {
                                    return dayIdx === 0 ? (
                                      <td
                                        key={colIdx}
                                        rowSpan={5}
                                        className="border-r border-slate-200 bg-amber-50 text-center font-bold text-amber-800"
                                      >
                                        SHORT<br />BREAK
                                      </td>
                                    ) : null;
                                  }
                                  if (col.type === 'LUNCH_BREAK') {
                                    return dayIdx === 0 ? (
                                      <td
                                        key={colIdx}
                                        rowSpan={5}
                                        className="border-r border-slate-200 bg-orange-50 text-center font-bold text-orange-800"
                                      >
                                        LUNCH<br />BREAK
                                      </td>
                                    ) : null;
                                  }

                                  const cell = currentResult.timetable.find(
                                    (c) =>
                                      (c.facultyId === selectedFacultyFilter ||
                                        c.coFacultyIds?.includes(selectedFacultyFilter)) &&
                                      c.day === day &&
                                      c.slotIndex === col.slotIndex
                                  );
                                  return (
                                    <td
                                      key={colIdx}
                                      className={`p-2.5 border-r border-slate-200 ${
                                        cell ? 'bg-emerald-50' : 'text-center text-slate-400'
                                      }`}
                                    >
                                      {cell ? (
                                        <div>
                                          <span className="inline-block bg-emerald-700 text-white text-[10px] font-bold px-2 py-0.5 rounded mb-1">
                                            SEM {cell.semester} (SEC {cell.section}) • {cell.roomName}
                                          </span>
                                          <p className="font-extrabold text-slate-900">{cell.subjectCode}</p>
                                          <p className="text-[11px] text-slate-600">{cell.subjectName}</p>
                                          {cell.isLab && (
                                            <p className="text-[10px] text-purple-700 font-bold mt-0.5">
                                              {cell.facultyId === selectedFacultyFilter ? 'Lead Lab Faculty' : 'Co-Lab Faculty'}
                                            </p>
                                          )}
                                        </div>
                                      ) : (
                                        <span className="text-[11px] text-slate-400">Free Period</span>
                                      )}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* MODE C: ROOM VIEW */}
                  {timetableViewMode === 'ROOM' && (
                    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                      <div className="bg-slate-800 text-white px-5 py-3.5 flex items-center gap-2">
                        <DoorOpen className="w-4 h-4 text-amber-300" />
                        <h4 className="font-bold text-sm">
                          Room Utilization Schedule: {selectedRoomFilter}
                        </h4>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                              <th className="p-3 text-left font-bold border-r border-slate-200 w-28">
                                Day / Time
                              </th>
                              {DAILY_COLUMNS.map((col, i) => (
                                <th
                                  key={i}
                                  className={`p-3 text-center font-bold border-r border-slate-200 ${
                                    col.type !== 'CLASS' ? 'bg-amber-100/80 text-amber-900' : ''
                                  }`}
                                >
                                  <div>{col.label}</div>
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {DAYS.map((day, dayIdx) => (
                              <tr key={day}>
                                <td className="p-3 font-bold text-slate-800 border-r border-slate-200 bg-slate-50">
                                  {day}
                                </td>
                                {DAILY_COLUMNS.map((col, colIdx) => {
                                  if (col.type === 'SHORT_BREAK') {
                                    return dayIdx === 0 ? (
                                      <td
                                        key={colIdx}
                                        rowSpan={5}
                                        className="border-r border-slate-200 bg-amber-50 text-center font-bold text-amber-800"
                                      >
                                        SHORT<br />BREAK
                                      </td>
                                    ) : null;
                                  }
                                  if (col.type === 'LUNCH_BREAK') {
                                    return dayIdx === 0 ? (
                                      <td
                                        key={colIdx}
                                        rowSpan={5}
                                        className="border-r border-slate-200 bg-orange-50 text-center font-bold text-orange-800"
                                      >
                                        LUNCH<br />BREAK
                                      </td>
                                    ) : null;
                                  }

                                  const cell = currentResult.timetable.find(
                                    (c) =>
                                      c.roomName === selectedRoomFilter &&
                                      c.day === day &&
                                      c.slotIndex === col.slotIndex
                                  );
                                  return (
                                    <td
                                      key={colIdx}
                                      className={`p-2.5 border-r border-slate-200 ${
                                        cell ? 'bg-blue-50' : 'text-center text-slate-400'
                                      }`}
                                    >
                                      {cell ? (
                                        <div>
                                          <span className="inline-block bg-blue-700 text-white text-[10px] font-bold px-2 py-0.5 rounded mb-1">
                                            SEM {cell.semester} • SEC {cell.section}
                                          </span>
                                          <p className="font-extrabold text-slate-900">{cell.subjectCode}</p>
                                          <p className="text-[11px] text-slate-600">{cell.facultyName}</p>
                                        </div>
                                      ) : (
                                        <span className="text-[11px] text-slate-400">Vacant</span>
                                      )}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}