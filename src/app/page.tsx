'use client';

import React, { useState, useMemo } from 'react';
import * as XLSX from 'xlsx';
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
  GraduationCap,
  Clock,
  FlaskConical,
  Search,
  Sparkles,
  ArrowRight,
  DoorOpen,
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

type NavTab = 'DASHBOARD' | 'INFRASTRUCTURE' | 'FACULTY' | 'CURRICULUM' | 'TIMETABLE';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const TIME_SLOTS = [
  '09:00 - 10:00',
  '10:00 - 11:00',
  '11:15 - 12:15',
  '12:15 - 01:15',
  '02:00 - 03:00',
  '03:00 - 04:00',
];

export default function MultiBranchTimetableDashboard() {
  // Navigation & Global Selection State
  const [activeNav, setActiveNav] = useState<NavTab>('DASHBOARD');
  const [selectedBranch, setSelectedBranch] = useState<BranchCode>('CSE');
  const [cycle, setCycle] = useState<CycleType>('ODD');

  // Branch-specific Room Counts
  const [branchRooms, setBranchRooms] = useState<
    Record<BranchCode, { lecture: number; lab: number }>
  >({
    CSE: { lecture: 6, lab: 4 },
    ISE: { lecture: 5, lab: 4 },
    ECE: { lecture: 6, lab: 4 },
    EEE: { lecture: 5, lab: 3 },
    MECH: { lecture: 6, lab: 4 },
    CIVIL: { lecture: 5, lab: 3 },
  });

  // Master Data State
  const [subjects, setSubjects] = useState<Subject[]>(DEFAULT_SUBJECTS);
  const [faculty, setFaculty] = useState<Faculty[]>(DEFAULT_FACULTY);

  // Curriculum & Faculty UI Filters
  const [selectedSemTab, setSelectedSemTab] = useState<number>(1);
  const [facultySearch, setFacultySearch] = useState('');

  // Add Subject Form
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newCredits, setNewCredits] = useState<1 | 3 | 4>(3);
  const [newIsLab, setNewIsLab] = useState(false);

  // Generation & Timetable Output State (stored per branch+cycle key)
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultsMap, setResultsMap] = useState<Record<string, GenerateResponse>>({});
  const [timetableViewMode, setTimetableViewMode] = useState<'SEMESTER' | 'FACULTY' | 'ROOM'>('SEMESTER');
  const [selectedFacultyFilter, setSelectedFacultyFilter] = useState<string>('');
  const [selectedRoomFilter, setSelectedRoomFilter] = useState<string>('');

  const activeSemesters = useMemo(
    () => (cycle === 'ODD' ? [1, 3, 5, 7] : [2, 4, 6, 8]),
    [cycle]
  );

  const currentBranchInfo = BRANCHES.find((b) => b.code === selectedBranch)!;
  const currentRooms = branchRooms[selectedBranch];
  const resultKey = `${selectedBranch}-${cycle}`;
  const currentResult = resultsMap[resultKey] || null;

  // Filtered Subjects & Faculty for Current Branch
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
    // Auto-seed starter subjects if branch has none yet
    const hasSubs = subjects.some((s) => s.branch === branch);
    if (!hasSubs) {
      setSubjects((prev) => [...prev, ...generateStarterCurriculumForBranch(branch)]);
    }
  };

  const handleCycleSwitch = (newCycle: CycleType) => {
    setCycle(newCycle);
    setSelectedSemTab(newCycle === 'ODD' ? 1 : 2);
    setErrorMsg(null);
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
        // Replace only the current branch's faculty list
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
    if (!newCode.trim() || !newName.trim()) return;
    const newSub: Subject = {
      id: `${selectedBranch}-sub-${Date.now()}`,
      branch: selectedBranch,
      code: newCode.trim().toUpperCase(),
      name: newName.trim(),
      semester: selectedSemTab,
      credits: newIsLab ? 1 : newCredits,
      isLab: newIsLab,
      labDuration: 2,
    };
    setSubjects([...subjects, newSub]);
    setNewCode('');
    setNewName('');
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
        setActiveNav('TIMETABLE');
      }
    } catch {
      setErrorMsg('Network error connecting to generator API.');
    } finally {
      setLoading(false);
    }
  };

  const exportTimetableToExcel = () => {
    if (!currentResult) return;
    const wb = XLSX.utils.book_new();

    activeSemesters.forEach((sem) => {
      const semCells = currentResult.timetable.filter((c) => c.semester === sem);
      const sheetRows = DAYS.map((day) => {
        const rowObj: Record<string, string> = { Day: day };
        TIME_SLOTS.forEach((slotLabel, idx) => {
          const cell = semCells.find((c) => c.day === day && c.slotIndex === idx);
          rowObj[slotLabel] = cell
            ? `${cell.subjectCode} - ${cell.subjectName} (${cell.facultyName}) [${cell.roomName}]`
            : 'FREE';
        });
        return rowObj;
      });
      sheetRows.push({
        Day: 'Saturday',
        [TIME_SLOTS[0]]: 'RESERVED FOR PLACEMENTS & CLUB ACTIVITIES',
      });
      const ws = XLSX.utils.json_to_sheet(sheetRows);
      XLSX.utils.book_append_sheet(wb, ws, `${selectedBranch}_Sem_${sem}`);
    });

    XLSX.writeFile(wb, `TT_GENERATOR_${selectedBranch}_${cycle}_CYCLE.xlsx`);
  };

  // Curriculum Split for Selected Semester Tab
  const activeTabSubjects = branchSubjects.filter((s) => s.semester === selectedSemTab);
  const theoryList = activeTabSubjects.filter((s) => !s.isLab);
  const labList = activeTabSubjects.filter((s) => s.isLab);

  // Total Weekly Hours Required across all 4 active semesters
  const totalRequiredHours = cycleSubjects.reduce(
    (acc, s) => acc + (s.isLab ? s.labDuration : s.credits),
    0
  );

  // Unique rooms used in generated timetable
  const uniqueRoomsUsed = useMemo(() => {
    if (!currentResult) return [];
    return Array.from(new Set(currentResult.timetable.map((t) => t.roomName))).sort();
  }, [currentResult]);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900">
      {/* LEFT SIDEBAR NAVIGATION */}
      <aside className="w-full lg:w-72 bg-slate-900 text-white flex flex-col justify-between shrink-0">
        <div>
          {/* Brand Logo */}
          <div className="p-6 border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="bg-indigo-600 p-2.5 rounded-xl shadow-lg shadow-indigo-600/30">
                <Calendar className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight">TT GENERATOR</h1>
                <p className="text-[11px] text-slate-400">Multi-Branch Academic ERP</p>
              </div>
            </div>
          </div>

          {/* Branch Selector Box */}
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

          {/* Navigation Menu */}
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
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition ${
                activeNav === 'INFRASTRUCTURE'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Building2 className="w-4 h-4" />
              1. Rooms & Rules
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

        {/* Bottom Generate Action inside Sidebar */}
        <div className="p-4 border-t border-slate-800">
          <button
            onClick={handleGenerateTimetable}
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 text-white font-bold py-3.5 px-4 rounded-xl shadow-lg transition"
          >
            <Play className="w-4 h-4 fill-current" />
            {loading ? 'Solving...' : `Generate ${selectedBranch} TT`}
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* TOP HEADER BAR */}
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
              Mon–Fri Academic Grid • Saturday Reserved for Placements & Club Activities
            </p>
          </div>

          {/* Odd / Even Semester Cycle Toggle */}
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

        {/* Global Error Alert */}
        {errorMsg && (
          <div className="mx-6 mt-6 flex items-center gap-3 bg-red-50 border border-red-200 text-red-800 px-4 py-3.5 rounded-xl text-sm">
            <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
            <p className="font-medium">{errorMsg}</p>
          </div>
        )}

        {/* DYNAMIC TAB CONTENT */}
        <div className="p-6 max-w-7xl w-full mx-auto space-y-6">
          {/* ================= VIEW 0: EXECUTIVE DASHBOARD ================= */}
          {activeNav === 'DASHBOARD' && (
            <>
              {/* Top 4 KPI Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-400">
                      Active Semesters
                    </span>
                    <GraduationCap className="w-5 h-5 text-indigo-600" />
                  </div>
                  <p className="text-2xl font-extrabold text-slate-900 mt-2">
                    Sem {activeSemesters.join(', ')}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {cycle} Semester Academic Cycle
                  </p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-400">
                      Department Faculty
                    </span>
                    <Users className="w-5 h-5 text-emerald-600" />
                  </div>
                  <p className="text-2xl font-extrabold text-slate-900 mt-2">
                    {branchFaculty.length} Lecturers
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Top-3 Subject Priorities Loaded
                  </p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-400">
                      Infrastructure Pool
                    </span>
                    <Building2 className="w-5 h-5 text-blue-600" />
                  </div>
                  <p className="text-2xl font-extrabold text-slate-900 mt-2">
                    {currentRooms.lecture} Rooms • {currentRooms.lab} Labs
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Dedicated to {selectedBranch} Department
                  </p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-400">
                      Weekly Teaching Load
                    </span>
                    <Clock className="w-5 h-5 text-purple-600" />
                  </div>
                  <p className="text-2xl font-extrabold text-slate-900 mt-2">
                    {totalRequiredHours} Hours / Wk
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Across all 4 active semesters
                  </p>
                </div>
              </div>

              {/* 4-Step Guided Workflow Cards */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <h3 className="text-base font-bold text-slate-900 mb-1">
                  Quick Setup & Generation Workflow ({selectedBranch} Department)
                </h3>
                <p className="text-xs text-slate-500 mb-6">
                  Complete or verify these 3 configuration steps, then generate your clash-free 4-semester schedule.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {/* Card 1 */}
                  <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
                    <div>
                      <span className="inline-block text-xs font-bold bg-indigo-100 text-indigo-800 px-2.5 py-1 rounded-md mb-3">
                        Step 1
                      </span>
                      <h4 className="font-bold text-slate-900">Configure Classrooms & Labs</h4>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                        Currently set to <strong>{currentRooms.lecture} Lecture Halls</strong> and{' '}
                        <strong>{currentRooms.lab} Labs</strong> for {selectedBranch}.
                      </p>
                    </div>
                    <button
                      onClick={() => setActiveNav('INFRASTRUCTURE')}
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800"
                    >
                      Edit Rooms <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Card 2 */}
                  <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
                    <div>
                      <span className="inline-block text-xs font-bold bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-md mb-3">
                        Step 2
                      </span>
                      <h4 className="font-bold text-slate-900">Faculty Priority Excel</h4>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                        <strong>{branchFaculty.length} faculty members</strong> loaded with Priority 1, 2, and 3 subject preferences.
                      </p>
                    </div>
                    <button
                      onClick={() => setActiveNav('FACULTY')}
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-900"
                    >
                      Upload / Manage Faculty <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Card 3 */}
                  <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
                    <div>
                      <span className="inline-block text-xs font-bold bg-purple-100 text-purple-800 px-2.5 py-1 rounded-md mb-3">
                        Step 3
                      </span>
                      <h4 className="font-bold text-slate-900">4-Semester Subjects & Labs</h4>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                        <strong>{cycleSubjects.length} total courses</strong> configured across Semesters{' '}
                        {activeSemesters.join(', ')} (4/3/1 credits + 3 labs/sem).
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

                {/* Big Hero Generate Action */}
                <div className="mt-8 pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="text-xs text-slate-600">
                    <strong>Ready to schedule?</strong> Engine enforces zero faculty overlap, zero room collisions, and keeps Saturday free for placements/clubs.
                  </div>
                  <button
                    onClick={handleGenerateTimetable}
                    disabled={loading}
                    className="flex items-center gap-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-3.5 rounded-xl shadow-md transition shrink-0"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    {loading
                      ? 'Generating...'
                      : `Generate ${selectedBranch} (${cycle}) Timetable`}
                  </button>
                </div>
              </div>

              {/* Semester Readiness Breakdown Table */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <h3 className="text-base font-bold text-slate-900 mb-4">
                  Active {cycle} Cycle Readiness by Semester ({selectedBranch})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {activeSemesters.map((sem) => {
                    const semSubs = branchSubjects.filter((s) => s.semester === sem);
                    const tCount = semSubs.filter((s) => !s.isLab).length;
                    const lCount = semSubs.filter((s) => s.isLab).length;
                    const hrs = semSubs.reduce((a, b) => a + (b.isLab ? b.labDuration : b.credits), 0);

                    return (
                      <div key={sem} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
                        <div className="flex justify-between items-center mb-2">
                          <span className="font-extrabold text-indigo-900">Semester {sem}</span>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                              lCount === 3
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {lCount}/3 Labs
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          • <strong>{tCount}</strong> Theory Subjects
                        </p>
                        <p className="text-xs text-slate-600">
                          • <strong>{lCount}</strong> Practical Labs (2 hrs each)
                        </p>
                        <p className="text-xs font-semibold text-slate-800 mt-2 pt-2 border-t border-slate-200">
                          Total Load: {hrs} hrs / 30 slots
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* ================= VIEW 1: INFRASTRUCTURE & RULES ================= */}
          {activeNav === 'INFRASTRUCTURE' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
                <div className="flex items-center gap-2.5 text-indigo-700 font-bold text-lg">
                  <Building2 className="w-6 h-6" />
                  <h3>{selectedBranch} Department Room Allocation</h3>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Available Lecture Classrooms ({selectedBranch}-LH-101 to {selectedBranch}-LH-{100 + currentRooms.lecture})
                  </label>
                  <input
                    type="number"
                    min={4}
                    max={25}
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
                  <p className="text-xs text-slate-500 mt-1">
                    Minimum 4 rooms recommended so all 4 active semesters can run theory classes simultaneously.
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Available Laboratory Rooms ({selectedBranch}-LAB-201 to {selectedBranch}-LAB-{200 + currentRooms.lab})
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={15}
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
              </div>

              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <h3 className="font-bold text-lg text-slate-900">
                  Institutional Scheduling Constraints
                </h3>
                <ul className="space-y-3 text-sm text-slate-700">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Odd / Even Separation:</strong> Only 4 semesters run at once ({activeSemesters.join(', ')}).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Credit-to-Hour Mapping:</strong> 4-Credit = 4 classes/week, 3-Credit = 3 classes/week, 1-Credit = 1 class/week.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>3 Mandatory Labs/Semester:</strong> Scheduled as 2-hour continuous blocks in dedicated lab rooms.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Zero Faculty Clash:</strong> No lecturer is ever assigned two classes in the same time slot across any semester.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>5-Day Academic Week:</strong> Monday to Friday classes; Saturday is strictly reserved for Placements & Club Activities.
                    </span>
                  </li>
                </ul>
              </div>
            </div>
          )}

          {/* ================= VIEW 2: FACULTY EXCEL UPLOAD ================= */}
          {activeNav === 'FACULTY' && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {selectedBranch} Faculty Top-3 Subject Preferences
                  </h3>
                  <p className="text-xs text-slate-500">
                    Upload an Excel sheet (<code>.xlsx</code>) with columns: <code>EmpID, FacultyName, Designation, Priority1, Priority2, Priority3</code>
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

              {/* Search Bar */}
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

              {/* Faculty Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 uppercase">
                    <tr>
                      <th className="p-3.5">Emp ID</th>
                      <th className="p-3.5">Faculty Name</th>
                      <th className="p-3.5">Designation</th>
                      <th className="p-3.5 text-emerald-700">Priority 1 (1st Choice)</th>
                      <th className="p-3.5 text-blue-700">Priority 2 (2nd Choice)</th>
                      <th className="p-3.5 text-purple-700">Priority 3 (3rd Choice)</th>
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
                    {filteredFacultyList.length === 0 && (
                      <tr>
                        <td colSpan={6} className="p-8 text-center text-slate-500">
                          No faculty found for {selectedBranch}. Upload an Excel sheet using the button above!
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= VIEW 3: 4-SEMESTER CURRICULUM ================= */}
          {activeNav === 'CURRICULUM' && (
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {selectedBranch} Curriculum — {cycle} Semesters
                  </h3>
                  <p className="text-xs text-slate-500">
                    Manage theory credits (4, 3, 1) and the 3 mandatory labs for each active semester.
                  </p>
                </div>

                {/* 4 Semester Tabs */}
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
                      Semester {sem}
                    </button>
                  ))}
                </div>
              </div>

              {/* Add Course Form */}
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <input
                  type="text"
                  placeholder={`Code (e.g. 22${selectedBranch}${selectedSemTab}5)`}
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                />
                <input
                  type="text"
                  placeholder="Subject or Laboratory Name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white sm:col-span-2"
                />
                <select
                  disabled={newIsLab}
                  value={newCredits}
                  onChange={(e) => setNewCredits(Number(e.target.value) as 1 | 3 | 4)}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  <option value={4}>4 Credits (4 classes/wk)</option>
                  <option value={3}>3 Credits (3 classes/wk)</option>
                  <option value={1}>1 Credit (1 class/wk)</option>
                </select>
                <label className="flex items-center justify-center gap-2 text-xs font-bold bg-white border border-slate-300 rounded-lg px-3 py-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newIsLab}
                    onChange={(e) => setNewIsLab(e.target.checked)}
                  />
                  Practical Lab
                </label>
                <button
                  onClick={handleAddSubject}
                  className="flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg px-4 py-2 text-xs font-bold transition"
                >
                  <Plus className="w-4 h-4" />
                  Add Course
                </button>
              </div>

              {/* Split View: Theory Subjects (Left) & 3 Labs (Right) */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Theory Column (2/3 width) */}
                <div className="lg:col-span-2 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-indigo-600" />
                      Theory Subjects (Semester {selectedSemTab})
                    </h4>
                    <span className="text-xs text-slate-500">
                      {theoryList.length} Theory Courses
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {theoryList.map((sub) => (
                      <div
                        key={sub.id}
                        className="p-4 rounded-xl border border-slate-200 bg-white flex justify-between items-start shadow-xs"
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
                          <p className="text-sm font-semibold text-slate-800 mt-1.5">
                            {sub.name}
                          </p>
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

                {/* Labs Column (1/3 width) */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                      <FlaskConical className="w-4 h-4 text-purple-600" />
                      Practical Labs (Semester {selectedSemTab})
                    </h4>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        labList.length === 3
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {labList.length} / 3 Labs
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
                              LAB • 2 Hrs Continuous
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-slate-900 mt-1.5">
                            {lab.name}
                          </p>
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

          {/* ================= VIEW 4: MASTER TIMETABLE OUTPUT ================= */}
          {activeNav === 'TIMETABLE' && (
            <>
              {!currentResult ? (
                <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-4">
                  <Calendar className="w-12 h-12 text-indigo-400 mx-auto" />
                  <h3 className="text-lg font-bold text-slate-900">
                    No Timetable Generated Yet for {selectedBranch} ({cycle} Cycle)
                  </h3>
                  <p className="text-sm text-slate-500 max-w-md mx-auto">
                    Click the button below to run the constraint-satisfaction solver across Semesters{' '}
                    {activeSemesters.join(', ')}.
                  </p>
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
                  {/* Top Summary Banner */}
                  <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-emerald-700 font-extrabold text-lg">
                        <CheckCircle2 className="w-6 h-6" />
                        <h3>{currentResult.message}</h3>
                      </div>
                      <div className="flex flex-wrap gap-3 mt-2 text-xs">
                        <span className="bg-slate-100 px-2.5 py-1 rounded-md font-semibold">
                          Total Classes: <strong>{currentResult.stats.totalClassesScheduled}</strong>
                        </span>
                        <span className="bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-md font-semibold">
                          Priority 1 Matches: <strong>{currentResult.stats.priority1Matches}</strong>
                        </span>
                        <span className="bg-blue-50 text-blue-800 px-2.5 py-1 rounded-md font-semibold">
                          Priority 2 Matches: <strong>{currentResult.stats.priority2Matches}</strong>
                        </span>
                        <span className="bg-purple-50 text-purple-800 px-2.5 py-1 rounded-md font-semibold">
                          Priority 3 Matches: <strong>{currentResult.stats.priority3Matches}</strong>
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={exportTimetableToExcel}
                      className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-3 rounded-xl text-xs font-bold shadow transition shrink-0"
                    >
                      <Download className="w-4 h-4" />
                      Download {selectedBranch} Excel (.xlsx)
                    </button>
                  </div>

                  {/* View Switcher Toolbar */}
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
                        4-Semester Master View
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
                        Classroom / Lab Occupancy View
                      </button>
                    </div>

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

                  {/* MODE A: ALL 4 SEMESTERS VIEW */}
                  {timetableViewMode === 'SEMESTER' && (
                    <div className="space-y-8">
                      {activeSemesters.map((sem) => {
                        const semCells = currentResult.timetable.filter((c) => c.semester === sem);
                        return (
                          <div
                            key={sem}
                            className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm"
                          >
                            <div className="bg-slate-900 text-white px-5 py-3.5 flex justify-between items-center">
                              <div className="flex items-center gap-2.5">
                                <span className="bg-indigo-500 text-white text-xs font-extrabold px-2.5 py-0.5 rounded">
                                  {selectedBranch}
                                </span>
                                <h4 className="font-bold text-sm">
                                  Semester {sem} Official Timetable
                                </h4>
                              </div>
                              <span className="text-xs text-slate-300">
                                {semCells.length} Weekly Hours Scheduled
                              </span>
                            </div>

                            <div className="overflow-x-auto">
                              <table className="w-full text-xs border-collapse">
                                <thead>
                                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                                    <th className="p-3 text-left font-bold border-r border-slate-200 w-28">
                                      Day / Time
                                    </th>
                                    {TIME_SLOTS.map((slot, i) => (
                                      <th
                                        key={i}
                                        className="p-3 text-center font-bold border-r border-slate-200 min-w-[155px]"
                                      >
                                        {slot}
                                      </th>
                                    ))}
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                  {DAYS.map((day) => (
                                    <tr key={day}>
                                      <td className="p-3 font-bold text-slate-800 border-r border-slate-200 bg-slate-50">
                                        {day}
                                      </td>
                                      {TIME_SLOTS.map((_, slotIdx) => {
                                        const cell = semCells.find(
                                          (c) => c.day === day && c.slotIndex === slotIdx
                                        );
                                        return (
                                          <td
                                            key={slotIdx}
                                            className={`p-2.5 border-r border-slate-200 align-top ${
                                              cell
                                                ? cell.isLab
                                                  ? 'bg-purple-50/80'
                                                  : 'bg-indigo-50/30'
                                                : 'text-center text-slate-400'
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
                                                <p className="text-[10px] text-slate-500 mt-1">
                                                  {cell.facultyName}
                                                </p>
                                              </div>
                                            ) : (
                                              <span className="text-[11px]">— Free —</span>
                                            )}
                                          </td>
                                        );
                                      })}
                                    </tr>
                                  ))}
                                  <tr className="bg-amber-50">
                                    <td className="p-3 font-bold text-amber-900 border-r border-slate-200">
                                      Saturday
                                    </td>
                                    <td
                                      colSpan={6}
                                      className="p-3 text-center font-bold text-amber-800 tracking-wide"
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

                  {/* MODE B: FACULTY INDIVIDUAL SCHEDULE VIEW */}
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
                              {TIME_SLOTS.map((slot, i) => (
                                <th key={i} className="p-3 text-center font-bold border-r border-slate-200">
                                  {slot}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {DAYS.map((day) => (
                              <tr key={day}>
                                <td className="p-3 font-bold text-slate-800 border-r border-slate-200 bg-slate-50">
                                  {day}
                                </td>
                                {TIME_SLOTS.map((_, slotIdx) => {
                                  const cell = currentResult.timetable.find(
                                    (c) =>
                                      c.facultyId === selectedFacultyFilter &&
                                      c.day === day &&
                                      c.slotIndex === slotIdx
                                  );
                                  return (
                                    <td
                                      key={slotIdx}
                                      className={`p-2.5 border-r border-slate-200 ${
                                        cell ? 'bg-emerald-50' : 'text-center text-slate-400'
                                      }`}
                                    >
                                      {cell ? (
                                        <div>
                                          <span className="inline-block bg-emerald-700 text-white text-[10px] font-bold px-2 py-0.5 rounded mb-1">
                                            SEM {cell.semester} • {cell.roomName}
                                          </span>
                                          <p className="font-extrabold text-slate-900">{cell.subjectCode}</p>
                                          <p className="text-[11px] text-slate-600">{cell.subjectName}</p>
                                        </div>
                                      ) : (
                                        'Free'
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

                  {/* MODE C: CLASSROOM / LAB OCCUPANCY VIEW */}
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
                              {TIME_SLOTS.map((slot, i) => (
                                <th key={i} className="p-3 text-center font-bold border-r border-slate-200">
                                  {slot}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {DAYS.map((day) => (
                              <tr key={day}>
                                <td className="p-3 font-bold text-slate-800 border-r border-slate-200 bg-slate-50">
                                  {day}
                                </td>
                                {TIME_SLOTS.map((_, slotIdx) => {
                                  const cell = currentResult.timetable.find(
                                    (c) =>
                                      c.roomName === selectedRoomFilter &&
                                      c.day === day &&
                                      c.slotIndex === slotIdx
                                  );
                                  return (
                                    <td
                                      key={slotIdx}
                                      className={`p-2.5 border-r border-slate-200 ${
                                        cell ? 'bg-blue-50' : 'text-center text-slate-400'
                                      }`}
                                    >
                                      {cell ? (
                                        <div>
                                          <span className="inline-block bg-blue-700 text-white text-[10px] font-bold px-2 py-0.5 rounded mb-1">
                                            SEM {cell.semester}
                                          </span>
                                          <p className="font-extrabold text-slate-900">{cell.subjectCode}</p>
                                          <p className="text-[11px] text-slate-600">{cell.facultyName}</p>
                                        </div>
                                      ) : (
                                        'Vacant'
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