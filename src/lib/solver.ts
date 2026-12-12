import {
  Allocation,
  Faculty,
  GenerateRequest,
  GenerateResponse,
  TimetableCell,
} from '@/types/timetable';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const SLOTS_PER_DAY = 6;

export function generateMasterTimetable(req: GenerateRequest): GenerateResponse {
  const { branch, cycle, lectureRoomsCount, labRoomsCount, subjects, faculty } = req;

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
        priority1Matches: 0,
        priority2Matches: 0,
        priority3Matches: 0,
        fallbackMatches: 0,
      },
    };
  }

  // Branch-prefixed Room Names (e.g., CSE-LH-101, CSE-LAB-201)
  const lectureRooms = Array.from(
    { length: lectureRoomsCount },
    (_, i) => `${branch}-LH-${101 + i}`
  );
  const labRooms = Array.from(
    { length: labRoomsCount },
    (_, i) => `${branch}-LAB-${201 + i}`
  );

  // STEP 1: Allocate Subjects to Faculty based on Top 3 Priorities
  const facultyWeeklyLoad: Record<string, number> = {};
  branchFaculty.forEach((f) => (facultyWeeklyLoad[f.id] = 0));

  const allocations: Allocation[] = [];
  let p1Count = 0;
  let p2Count = 0;
  let p3Count = 0;
  let fallbackCount = 0;

  const sortedSubjects = [...activeSubjects].sort((a, b) => {
    if (a.isLab !== b.isLab) return a.isLab ? -1 : 1;
    return b.credits - a.credits;
  });

  for (const subj of sortedSubjects) {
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

    if (p1Candidates.length > 0 && facultyWeeklyLoad[p1Candidates[0].id] + hoursNeeded <= 22) {
      chosenFaculty = p1Candidates[0];
      matchedPriority = 1;
      p1Count++;
    } else if (p2Candidates.length > 0 && facultyWeeklyLoad[p2Candidates[0].id] + hoursNeeded <= 22) {
      chosenFaculty = p2Candidates[0];
      matchedPriority = 2;
      p2Count++;
    } else if (p3Candidates.length > 0 && facultyWeeklyLoad[p3Candidates[0].id] + hoursNeeded <= 22) {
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
      facultyId: chosenFaculty.id,
      facultyName: chosenFaculty.name,
      priorityMatched: matchedPriority,
    });
  }

  // STEP 2: Schedule All 4 Semesters Simultaneously Without Clashes
  const facultyBusy = new Set<string>();
  const roomBusy = new Set<string>();
  const semesterBusy = new Set<string>();

  const timetable: TimetableCell[] = [];

  const canPlace = (
    sem: number,
    dayIdx: number,
    slotIdx: number,
    facId: string,
    roomName: string
  ): boolean => {
    if (semesterBusy.has(`${dayIdx}-${slotIdx}-${sem}`)) return false;
    if (facultyBusy.has(`${dayIdx}-${slotIdx}-${facId}`)) return false;
    if (roomBusy.has(`${dayIdx}-${slotIdx}-${roomName}`)) return false;
    return true;
  };

  const bookSlot = (
    alloc: Allocation,
    dayIdx: number,
    slotIdx: number,
    roomName: string
  ) => {
    const sem = alloc.subject.semester;
    semesterBusy.add(`${dayIdx}-${slotIdx}-${sem}`);
    facultyBusy.add(`${dayIdx}-${slotIdx}-${alloc.facultyId}`);
    roomBusy.add(`${dayIdx}-${slotIdx}-${roomName}`);

    timetable.push({
      branch,
      semester: sem,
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

  // 2A: Schedule LABS first (3 labs per semester, 2 continuous periods)
  const labAllocations = allocations.filter((a) => a.subject.isLab);
  const preferredLabStartSlots = [4, 2, 0];

  for (const alloc of labAllocations) {
    let placed = false;
    const sem = alloc.subject.semester;
    const dayOrder = [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5);

    for (const dayIdx of dayOrder) {
      if (placed) break;
      const alreadyHasLabToday = timetable.some(
        (c) => c.semester === sem && c.day === DAYS[dayIdx] && c.isLab
      );
      if (alreadyHasLabToday) continue;

      for (const startSlot of preferredLabStartSlots) {
        if (placed) break;
        if (startSlot + 1 >= SLOTS_PER_DAY) continue;

        for (const labRoom of labRooms) {
          if (
            canPlace(sem, dayIdx, startSlot, alloc.facultyId, labRoom) &&
            canPlace(sem, dayIdx, startSlot + 1, alloc.facultyId, labRoom)
          ) {
            bookSlot(alloc, dayIdx, startSlot, labRoom);
            bookSlot(alloc, dayIdx, startSlot + 1, labRoom);
            placed = true;
            break;
          }
        }
      }
    }

    if (!placed) {
      for (let dayIdx = 0; dayIdx < 5 && !placed; dayIdx++) {
        for (let startSlot = 0; startSlot < SLOTS_PER_DAY - 1 && !placed; startSlot++) {
          for (const labRoom of labRooms) {
            if (
              canPlace(sem, dayIdx, startSlot, alloc.facultyId, labRoom) &&
              canPlace(sem, dayIdx, startSlot + 1, alloc.facultyId, labRoom)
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
        message: `Conflict Error in ${branch}: Could not fit ${alloc.subject.code} (Sem ${sem}). Increase Lab Rooms or Faculty count.`,
        allocations,
        timetable,
        stats: {
          totalClassesScheduled: timetable.length,
          priority1Matches: p1Count,
          priority2Matches: p2Count,
          priority3Matches: p3Count,
          fallbackMatches: fallbackCount,
        },
      };
    }
  }

  // 2B: Schedule THEORY Subjects (4 credits = 4/wk, 3 credits = 3/wk, 1 credit = 1/wk)
  const theoryAllocations = allocations
    .filter((a) => !a.subject.isLab)
    .sort((a, b) => b.subject.credits - a.subject.credits);

  for (const alloc of theoryAllocations) {
    const sem = alloc.subject.semester;
    const classesNeeded = alloc.subject.credits;
    let classesPlaced = 0;

    for (let dayIdx = 0; dayIdx < 5 && classesPlaced < classesNeeded; dayIdx++) {
      for (let slotIdx = 0; slotIdx < SLOTS_PER_DAY; slotIdx++) {
        let roomFound: string | null = null;
        for (const room of lectureRooms) {
          if (canPlace(sem, dayIdx, slotIdx, alloc.facultyId, room)) {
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

    if (classesPlaced < classesNeeded) {
      for (let dayIdx = 0; dayIdx < 5 && classesPlaced < classesNeeded; dayIdx++) {
        for (let slotIdx = 0; slotIdx < SLOTS_PER_DAY && classesPlaced < classesNeeded; slotIdx++) {
          for (const room of lectureRooms) {
            if (canPlace(sem, dayIdx, slotIdx, alloc.facultyId, room)) {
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
        message: `Conflict Error in ${branch}: Scheduled ${classesPlaced}/${classesNeeded} classes for ${alloc.subject.code} (Sem ${sem}). Increase Lecture Rooms.`,
        allocations,
        timetable,
        stats: {
          totalClassesScheduled: timetable.length,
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
    message: `${branch} Department Master Timetable generated for all 4 ${cycle} Semesters!`,
    allocations,
    timetable,
    stats: {
      totalClassesScheduled: timetable.length,
      priority1Matches: p1Count,
      priority2Matches: p2Count,
      priority3Matches: p3Count,
      fallbackMatches: fallbackCount,
    },
  };
}