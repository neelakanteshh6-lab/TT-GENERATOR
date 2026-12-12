import {
  Allocation,
  Faculty,
  GenerateRequest,
  GenerateResponse,
  TimetableCell,
} from '@/types/timetable';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const SLOTS_PER_DAY = 6; // 0,1 (Morning) | 2,3 (Midday before Lunch) | 4,5 (Afternoon after Lunch)
const SECTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function generateMasterTimetable(req: GenerateRequest): GenerateResponse {
  const {
    branch,
    cycle,
    lectureRoomsCount,
    labRoomsCount,
    sectionsPerSem,
    compactStudentSchedule = true,
    subjects,
    faculty,
  } = req;

  const activeSemesters = cycle === 'ODD' ? [1, 3, 5, 7] : [2, 4, 6, 8];
  const activeSubjects = subjects.filter(
    (s) => s.branch === branch && activeSemesters.includes(s.semester)
  );
  const branchFaculty = faculty.filter((f) => f.branch === branch);

  if (activeSubjects.length === 0 || branchFaculty.length === 0) {
    return {
      success: false,
      message: `Missing data for ${branch} (${cycle} Cycle). Please ensure subjects and faculty are configured.`,
      allocations: [],
      timetable: [],
      stats: {
        totalClassesScheduled: 0,
        totalSectionsScheduled: 0,
        priority1Matches: 0,
        priority2Matches: 0,
        priority3Matches: 0,
        fallbackMatches: 0,
      },
    };
  }

  // Generate Room Pool
  const lectureRooms = Array.from(
    { length: lectureRoomsCount },
    (_, i) => `${branch}-LH-${101 + i}`
  );
  const labRooms = Array.from(
    { length: labRoomsCount },
    (_, i) => `${branch}-LAB-${201 + i}`
  );

  // Build (Semester + Section) pairs
  const semSectionList: { semester: number; section: string }[] = [];
  for (const sem of activeSemesters) {
    const count = Math.max(1, Math.min(6, sectionsPerSem?.[sem] || 1));
    for (let i = 0; i < count; i++) {
      semSectionList.push({ semester: sem, section: SECTION_LABELS[i] });
    }
  }

  // STEP 1: Allocate Every (Subject + Section) to Faculty based on Top 3 Priorities
  const facultyWeeklyLoad: Record<string, number> = {};
  branchFaculty.forEach((f) => (facultyWeeklyLoad[f.id] = 0));

  const allocations: Allocation[] = [];
  let p1Count = 0;
  let p2Count = 0;
  let p3Count = 0;
  let fallbackCount = 0;

  const expandedTasks: { subject: (typeof activeSubjects)[0]; section: string }[] = [];
  for (const { semester, section } of semSectionList) {
    const semSubs = activeSubjects.filter((s) => s.semester === semester);
    for (const sub of semSubs) {
      expandedTasks.push({ subject: sub, section });
    }
  }

  expandedTasks.sort((a, b) => {
    if (a.subject.isLab !== b.subject.isLab) return a.subject.isLab ? -1 : 1;
    return b.subject.credits - a.subject.credits;
  });

  const maxAllowedLoad = Math.max(
    22,
    Math.ceil((expandedTasks.length * 3) / branchFaculty.length) + 6
  );

  for (const task of expandedTasks) {
    const { subject: subj, section } = task;
    const hoursNeeded = subj.isLab ? subj.labDuration : subj.credits;
    const codeUpper = subj.code.trim().toUpperCase();

    const p1Candidates = branchFaculty
      .filter((f) => f.priority1.trim().toUpperCase() === codeUpper)
      .sort((a, b) => facultyWeeklyLoad[a.id] - facultyWeeklyLoad[b.id]);

    const p2Candidates = branchFaculty
      .filter((f) => f.priority2.trim().toUpperCase() === codeUpper)
      .sort((a, b) => facultyWeeklyLoad[a.id] - facultyWeeklyLoad[b.id]);

    const p3Candidates = branchFaculty
      .filter((f) => f.priority3.trim().toUpperCase() === codeUpper)
      .sort((a, b) => facultyWeeklyLoad[a.id] - facultyWeeklyLoad[b.id]);

    let chosenFaculty: Faculty | null = null;
    let matchedPriority: 1 | 2 | 3 | 0 = 0;

    if (
      p1Candidates.length > 0 &&
      facultyWeeklyLoad[p1Candidates[0].id] + hoursNeeded <= maxAllowedLoad
    ) {
      chosenFaculty = p1Candidates[0];
      matchedPriority = 1;
      p1Count++;
    } else if (
      p2Candidates.length > 0 &&
      facultyWeeklyLoad[p2Candidates[0].id] + hoursNeeded <= maxAllowedLoad
    ) {
      chosenFaculty = p2Candidates[0];
      matchedPriority = 2;
      p2Count++;
    } else if (
      p3Candidates.length > 0 &&
      facultyWeeklyLoad[p3Candidates[0].id] + hoursNeeded <= maxAllowedLoad
    ) {
      chosenFaculty = p3Candidates[0];
      matchedPriority = 3;
      p3Count++;
    } else {
      const fallback = [...branchFaculty].sort(
        (a, b) => facultyWeeklyLoad[a.id] - facultyWeeklyLoad[b.id]
      )[0];
      chosenFaculty = fallback;
      matchedPriority = 0;
      fallbackCount++;
    }

    facultyWeeklyLoad[chosenFaculty.id] += hoursNeeded;
    allocations.push({
      subject: subj,
      section,
      facultyId: chosenFaculty.id,
      facultyName: chosenFaculty.name,
      priorityMatched: matchedPriority,
    });
  }

  // STEP 2: Schedule All Semesters & Sections Simultaneously
  const facultyBusy = new Set<string>();
  const roomBusy = new Set<string>();
  const semSectionBusy = new Set<string>();

  const timetable: TimetableCell[] = [];

  // Prevent faculty from teaching consecutive (back-to-back) periods on the same day
  const hasConsecutiveFacultyClass = (
    facId: string,
    dayIdx: number,
    slotIdx: number
  ): boolean => {
    const prevBusy = slotIdx > 0 && facultyBusy.has(`${dayIdx}-${slotIdx - 1}-${facId}`);
    const nextBusy =
      slotIdx < SLOTS_PER_DAY - 1 && facultyBusy.has(`${dayIdx}-${slotIdx + 1}-${facId}`);
    return prevBusy || nextBusy;
  };

  // Prevent internal gaps for a student section (so students don't get an empty 3rd/4th hour before an afternoon lab)
  const createsStudentInternalGap = (
    sem: number,
    sec: string,
    dayIdx: number,
    slotIdx: number
  ): boolean => {
    // Slot 0 (9:00 AM) never creates a leading gap
    if (slotIdx === 0) return false;

    // Check if there is an earlier empty slot before slotIdx on the same day
    let hasEmptyEarlierSlot = false;
    for (let s = 0; s < slotIdx; s++) {
      if (!semSectionBusy.has(`${dayIdx}-${s}-${sem}-${sec}`)) {
        hasEmptyEarlierSlot = true;
        break;
      }
    }

    // Also check if there is already a scheduled class AFTER slotIdx (e.g., an afternoon lab at slots 4 & 5)
    let hasLaterClass = false;
    for (let s = slotIdx + 1; s < SLOTS_PER_DAY; s++) {
      if (semSectionBusy.has(`${dayIdx}-${s}-${sem}-${sec}`)) {
        hasLaterClass = true;
        break;
      }
    }

    // If there is a later class (like an afternoon lab), filling this earlier slot REMOVES a gap (allow it!)
    if (hasLaterClass) return false;

    // Otherwise, avoid skipping an earlier empty slot so free periods stay grouped at the end of the day (Half-Day!)
    return hasEmptyEarlierSlot;
  };

  const canPlace = (
    sem: number,
    sec: string,
    dayIdx: number,
    slotIdx: number,
    facId: string,
    roomName: string,
    enforceNoConsecutiveFaculty: boolean = true,
    enforceCompactStudents: boolean = true
  ): boolean => {
    if (semSectionBusy.has(`${dayIdx}-${slotIdx}-${sem}-${sec}`)) return false;
    if (facultyBusy.has(`${dayIdx}-${slotIdx}-${facId}`)) return false;
    if (roomBusy.has(`${dayIdx}-${slotIdx}-${roomName}`)) return false;

    if (enforceNoConsecutiveFaculty && hasConsecutiveFacultyClass(facId, dayIdx, slotIdx)) {
      return false;
    }

    if (
      compactStudentSchedule &&
      enforceCompactStudents &&
      createsStudentInternalGap(sem, sec, dayIdx, slotIdx)
    ) {
      return false;
    }

    return true;
  };

  const bookSlot = (
    alloc: Allocation,
    dayIdx: number,
    slotIdx: number,
    roomName: string
  ) => {
    const sem = alloc.subject.semester;
    const sec = alloc.section;
    semSectionBusy.add(`${dayIdx}-${slotIdx}-${sem}-${sec}`);
    facultyBusy.add(`${dayIdx}-${slotIdx}-${alloc.facultyId}`);
    roomBusy.add(`${dayIdx}-${slotIdx}-${roomName}`);

    timetable.push({
      branch,
      semester: sem,
      section: sec,
      day: DAYS[dayIdx],
      slotIndex: slotIdx,
      subjectCode: alloc.subject.code,
      subjectName: alloc.subject.name,
      facultyId: alloc.facultyId,
      facultyName: alloc.facultyName,
      roomName,
      isLab: alloc.subject.isLab,
    });
  };

  // 2A: Schedule LABS first (3 labs per section, 2 continuous periods)
  // Place labs in Afternoon (4,5) or Midday (2,3) or Morning (0,1)
  const labAllocations = allocations.filter((a) => a.subject.isLab);
  const preferredLabStartSlots = [4, 2, 0];

  for (const alloc of labAllocations) {
    let placed = false;
    const sem = alloc.subject.semester;
    const sec = alloc.section;
    // Spread labs across Mon, Tue, Wed, Thu (leaving Friday lighter for potential half-day)
    const dayOrder = [0, 1, 2, 3, 4];

    for (const dayIdx of dayOrder) {
      if (placed) break;
      const alreadyHasLabToday = timetable.some(
        (c) =>
          c.semester === sem &&
          c.section === sec &&
          c.day === DAYS[dayIdx] &&
          c.isLab
      );
      if (alreadyHasLabToday) continue;

      for (const startSlot of preferredLabStartSlots) {
        if (placed) break;
        if (startSlot + 1 >= SLOTS_PER_DAY) continue;

        for (const labRoom of labRooms) {
          // Do not enforce student compactness during lab placement because theory classes will backfill 0..3
          const slot1Ok = canPlace(sem, sec, dayIdx, startSlot, alloc.facultyId, labRoom, true, false);
          const slot2Ok = canPlace(sem, sec, dayIdx, startSlot + 1, alloc.facultyId, labRoom, true, false);

          if (slot1Ok && slot2Ok) {
            bookSlot(alloc, dayIdx, startSlot, labRoom);
            bookSlot(alloc, dayIdx, startSlot + 1, labRoom);
            placed = true;
            break;
          }
        }
      }
    }

    // Relaxed pass for Labs if needed
    if (!placed) {
      for (let dayIdx = 0; dayIdx < 5 && !placed; dayIdx++) {
        for (let startSlot = 0; startSlot < SLOTS_PER_DAY - 1 && !placed; startSlot++) {
          for (const labRoom of labRooms) {
            if (
              canPlace(sem, sec, dayIdx, startSlot, alloc.facultyId, labRoom, false, false) &&
              canPlace(sem, sec, dayIdx, startSlot + 1, alloc.facultyId, labRoom, false, false)
            ) {
              bookSlot(alloc, dayIdx, startSlot, labRoom);
              bookSlot(alloc, dayIdx, startSlot + 1, labRoom);
              placed = true;
              break;
            }
          }
        }
      }
    }

    if (!placed) {
      return {
        success: false,
        message: `Conflict Error in ${branch}: Could not fit ${alloc.subject.code} for Sem ${sem} Sec ${sec}. Increase Lab Rooms or Faculty count.`,
        allocations,
        timetable,
        stats: {
          totalClassesScheduled: timetable.length,
          totalSectionsScheduled: semSectionList.length,
          priority1Matches: p1Count,
          priority2Matches: p2Count,
          priority3Matches: p3Count,
          fallbackMatches: fallbackCount,
        },
      };
    }
  }

  // 2B: Schedule THEORY Subjects with Contiguous Morning-First Packing + Gap-Filling Before Afternoon Labs
  const theoryAllocations = allocations
    .filter((a) => !a.subject.isLab)
    .sort((a, b) => b.subject.credits - a.subject.credits);

  // Sequential slot order (0, 1, 2, 3, 4, 5) packs classes contiguously from 9:00 AM
  const COMPACT_SLOT_ORDER = [0, 1, 2, 3, 4, 5];

  for (const alloc of theoryAllocations) {
    const sem = alloc.subject.semester;
    const sec = alloc.section;
    const classesNeeded = alloc.subject.credits;
    let classesPlaced = 0;

    // Helper: Prioritize days that already have an Afternoon Lab (slots 4 & 5) so periods 0,1,2,3 are completely filled!
    const getPrioritizedDays = (): number[] => {
      const daysWithAfternoonLab: number[] = [];
      const otherDays: number[] = [];
      for (let d = 0; d < 5; d++) {
        const hasAfternoonLab = timetable.some(
          (c) =>
            c.semester === sem &&
            c.section === sec &&
            c.day === DAYS[d] &&
            c.isLab &&
            c.slotIndex >= 4
        );
        if (hasAfternoonLab) {
          daysWithAfternoonLab.push(d);
        } else {
          otherDays.push(d);
        }
      }
      return [...daysWithAfternoonLab, ...otherDays];
    };

    const prioritizedDays = getPrioritizedDays();

    // Pass 1 (Strict): Max 1 class/day + Non-Consecutive Faculty + Compact Student Schedule (Zero Middle Gaps)
    for (const dayIdx of prioritizedDays) {
      if (classesPlaced >= classesNeeded) break;
      for (const slotIdx of COMPACT_SLOT_ORDER) {
        let roomFound: string | null = null;
        for (const room of lectureRooms) {
          if (canPlace(sem, sec, dayIdx, slotIdx, alloc.facultyId, room, true, true)) {
            roomFound = room;
            break;
          }
        }
        if (roomFound) {
          bookSlot(alloc, dayIdx, slotIdx, roomFound);
          classesPlaced++;
          break;
        }
      }
    }

    // Pass 2: Allow 2nd theory class on same day (especially on Afternoon-Lab days to fill 3rd/4th hr), still keeping Non-Consecutive Faculty & Compact Students
    if (classesPlaced < classesNeeded) {
      for (const dayIdx of prioritizedDays) {
        if (classesPlaced >= classesNeeded) break;
        for (const slotIdx of COMPACT_SLOT_ORDER) {
          if (classesPlaced >= classesNeeded) break;
          for (const room of lectureRooms) {
            if (canPlace(sem, sec, dayIdx, slotIdx, alloc.facultyId, room, true, true)) {
              bookSlot(alloc, dayIdx, slotIdx, room);
              classesPlaced++;
              break;
            }
          }
        }
      }
    }

    // Pass 3: Relax student compactness slightly while still strictly enforcing Non-Consecutive Faculty
    if (classesPlaced < classesNeeded) {
      for (const dayIdx of prioritizedDays) {
        if (classesPlaced >= classesNeeded) break;
        for (const slotIdx of COMPACT_SLOT_ORDER) {
          if (classesPlaced >= classesNeeded) break;
          for (const room of lectureRooms) {
            if (canPlace(sem, sec, dayIdx, slotIdx, alloc.facultyId, room, true, false)) {
              bookSlot(alloc, dayIdx, slotIdx, room);
              classesPlaced++;
              break;
            }
          }
        }
      }
    }

    // Pass 4 (Last Resort Fallback): Relax consecutive faculty rule only if faculty count is critically tight
    if (classesPlaced < classesNeeded) {
      for (const dayIdx of prioritizedDays) {
        if (classesPlaced >= classesNeeded) break;
        for (const slotIdx of COMPACT_SLOT_ORDER) {
          if (classesPlaced >= classesNeeded) break;
          for (const room of lectureRooms) {
            if (canPlace(sem, sec, dayIdx, slotIdx, alloc.facultyId, room, false, false)) {
              bookSlot(alloc, dayIdx, slotIdx, room);
              classesPlaced++;
              break;
            }
          }
        }
      }
    }

    if (classesPlaced < classesNeeded) {
      return {
        success: false,
        message: `Conflict Error in ${branch}: Scheduled ${classesPlaced}/${classesNeeded} classes for ${alloc.subject.code} (Sem ${sem} Sec ${sec}). Increase Lecture Rooms or Faculty count.`,
        allocations,
        timetable,
        stats: {
          totalClassesScheduled: timetable.length,
          totalSectionsScheduled: semSectionList.length,
          priority1Matches: p1Count,
          priority2Matches: p2Count,
          priority3Matches: p3Count,
          fallbackMatches: fallbackCount,
        },
      };
    }
  }

  return {
    success: true,
    message: `${branch} Master Timetable generated across ${semSectionList.length} sections with compact half-day packing & non-consecutive faculty spacing!`,
    allocations,
    timetable,
    stats: {
      totalClassesScheduled: timetable.length,
      totalSectionsScheduled: semSectionList.length,
      priority1Matches: p1Count,
      priority2Matches: p2Count,
      priority3Matches: p3Count,
      fallbackMatches: fallbackCount,
    },
  };
}