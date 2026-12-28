import {
  Allocation,
  Faculty,
  GenerateRequest,
  GenerateResponse,
  TimetableCell,
} from '@/types/timetable';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const SLOTS_PER_DAY = 6; // 0,1 (Morning) | 2,3 (Midday) | 4,5 (Afternoon)
const SECTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
const MAX_SECTIONS = SECTION_LABELS.length; // 12 sections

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
    { length: Math.max(1, lectureRoomsCount) },
    (_, i) => `${branch}-LH-${101 + i}`
  );
  const labRooms = Array.from(
    { length: Math.max(1, labRoomsCount) },
    (_, i) => `${branch}-LAB-${201 + i}`
  );

  // Build (Semester + Section) pairs (supports up to 12 sections: A..L)
  const semSectionList: { semester: number; section: string }[] = [];
  for (const sem of activeSemesters) {
    const count = Math.max(1, Math.min(MAX_SECTIONS, sectionsPerSem?.[sem] || 1));
    for (let i = 0; i < count; i++) {
      semSectionList.push({ semester: sem, section: SECTION_LABELS[i] });
    }
  }

  // Assign a preferred Home Classroom to each section for better room continuity & even classroom utilization
  const sectionHomeRoom: Record<string, string> = {};
  const roomWeeklyUsage: Record<string, number> = {};
  lectureRooms.forEach((r) => (roomWeeklyUsage[r] = 0));
  labRooms.forEach((r) => (roomWeeklyUsage[r] = 0));

  semSectionList.forEach(({ semester, section }, idx) => {
    sectionHomeRoom[`${semester}-${section}`] = lectureRooms[idx % lectureRooms.length];
  });

  // STEP 1: Allocate Faculty (1 Faculty for Theory; 3 Faculty + 1 Lab Attender for Labs)
  const facultyWeeklyLoad: Record<string, number> = {};
  branchFaculty.forEach((f) => (facultyWeeklyLoad[f.id] = 0));

  const allocations: Allocation[] = [];
  let p1Count = 0;
  let p2Count = 0;
  let p3Count = 0;
  let fallbackCount = 0;
  let attenderCounter = 1;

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
    24,
    Math.ceil((expandedTasks.length * 4) / Math.max(1, branchFaculty.length)) + 8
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

    // For Labs: pick 2 additional co-faculty (total 3 faculty) + 1 Lab Attender
    let coFacultyIds: string[] | undefined;
    let coFacultyNames: string[] | undefined;
    let labAttender: string | undefined;

    if (subj.isLab) {
      const coCandidates = branchFaculty
        .filter((f) => f.id !== chosenFaculty!.id)
        .sort((a, b) => facultyWeeklyLoad[a.id] - facultyWeeklyLoad[b.id])
        .slice(0, 2);

      coFacultyIds = coCandidates.map((c) => c.id);
      coFacultyNames = coCandidates.map((c) => c.name);
      coCandidates.forEach((c) => {
        facultyWeeklyLoad[c.id] += hoursNeeded;
      });
      labAttender = `Lab Attender ${((attenderCounter++ - 1) % Math.max(1, labRoomsCount)) + 1}`;
    }

    allocations.push({
      subject: subj,
      section,
      facultyId: chosenFaculty.id,
      facultyName: chosenFaculty.name,
      coFacultyIds,
      coFacultyNames,
      labAttender,
      priorityMatched: matchedPriority,
    });
  }

  // STEP 2: Schedule All Semesters & Sections
  const facultyBusy = new Set<string>();
  const roomBusy = new Set<string>();
  const semSectionBusy = new Set<string>();
  const timetable: TimetableCell[] = [];

  const getAllFacultyIds = (alloc: Allocation): string[] => [
    alloc.facultyId,
    ...(alloc.coFacultyIds || []),
  ];

  const getCellFacultyIds = (cell: TimetableCell): string[] => [
    cell.facultyId,
    ...(cell.coFacultyIds || []),
  ];

  // Prevent faculty from teaching consecutive (back-to-back) periods on the same day
  const hasConsecutiveFacultyClass = (
    facIds: string[],
    dayIdx: number,
    slotIdx: number
  ): boolean => {
    return facIds.some((facId) => {
      const prevBusy = slotIdx > 0 && facultyBusy.has(`${dayIdx}-${slotIdx - 1}-${facId}`);
      const nextBusy =
        slotIdx < SLOTS_PER_DAY - 1 && facultyBusy.has(`${dayIdx}-${slotIdx + 1}-${facId}`);
      return prevBusy || nextBusy;
    });
  };

  // STRICT front-loading: do not allow placing a class at slotIdx if ANY earlier slot (0..slotIdx-1) is empty
  const createsStudentInternalGap = (
    sem: number,
    sec: string,
    dayIdx: number,
    slotIdx: number
  ): boolean => {
    for (let s = 0; s < slotIdx; s++) {
      if (!semSectionBusy.has(`${dayIdx}-${s}-${sem}-${sec}`)) {
        return true;
      }
    }
    return false;
  };

  const canPlace = (
    sem: number,
    sec: string,
    dayIdx: number,
    slotIdx: number,
    facIds: string[],
    roomName: string,
    enforceNoConsecutiveFaculty = true,
    enforceCompactStudents = true
  ): boolean => {
    if (semSectionBusy.has(`${dayIdx}-${slotIdx}-${sem}-${sec}`)) return false;
    if (roomBusy.has(`${dayIdx}-${slotIdx}-${roomName}`)) return false;
    if (facIds.some((fid) => facultyBusy.has(`${dayIdx}-${slotIdx}-${fid}`))) return false;

    if (enforceNoConsecutiveFaculty && hasConsecutiveFacultyClass(facIds, dayIdx, slotIdx)) {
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
    roomBusy.add(`${dayIdx}-${slotIdx}-${roomName}`);
    roomWeeklyUsage[roomName] = (roomWeeklyUsage[roomName] || 0) + 1;

    getAllFacultyIds(alloc).forEach((fid) => {
      facultyBusy.add(`${dayIdx}-${slotIdx}-${fid}`);
    });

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
      coFacultyIds: alloc.coFacultyIds,
      coFacultyNames: alloc.coFacultyNames,
      labAttender: alloc.labAttender,
      roomName,
      isLab: alloc.subject.isLab,
    });
  };

  // Ordered lecture room preference: try section's Home Room first, then least-used lecture room
  const getOrderedLectureRooms = (sem: number, sec: string): string[] => {
    const homeRoom = sectionHomeRoom[`${sem}-${sec}`];
    const others = lectureRooms
      .filter((r) => r !== homeRoom)
      .sort((a, b) => (roomWeeklyUsage[a] || 0) - (roomWeeklyUsage[b] || 0));
    return [homeRoom, ...others];
  };

  // Ordered lab rooms: pick least-used lab room first so all labs are utilized evenly
  const getOrderedLabRooms = (): string[] =>
    [...labRooms].sort((a, b) => (roomWeeklyUsage[a] || 0) - (roomWeeklyUsage[b] || 0));

  // 2A: Schedule LABS first (2 continuous periods, front-loaded into 0+1, 2+3, or 4+5)
  const labAllocations = allocations.filter((a) => a.subject.isLab);
  const preferredLabStartSlots = compactStudentSchedule ? [0, 2, 4] : [4, 2, 0];

  for (const alloc of labAllocations) {
    let placed = false;
    const sem = alloc.subject.semester;
    const sec = alloc.section;
    const facIds = getAllFacultyIds(alloc);

    for (let dayIdx = 0; dayIdx < 5 && !placed; dayIdx++) {
      const alreadyHasLabToday = timetable.some(
        (c) =>
          c.semester === sem &&
          c.section === sec &&
          c.day === DAYS[dayIdx] &&
          c.isLab
      );
      if (alreadyHasLabToday) continue;

      for (const startSlot of preferredLabStartSlots) {
        if (placed || startSlot + 1 >= SLOTS_PER_DAY) continue;
        for (const labRoom of getOrderedLabRooms()) {
          if (
            canPlace(sem, sec, dayIdx, startSlot, facIds, labRoom, true, false) &&
            canPlace(sem, sec, dayIdx, startSlot + 1, facIds, labRoom, true, false)
          ) {
            bookSlot(alloc, dayIdx, startSlot, labRoom);
            bookSlot(alloc, dayIdx, startSlot + 1, labRoom);
            placed = true;
            break;
          }
        }
      }
    }

    // Relaxed fallback for Labs (allow adjacent faculty if pool is tight)
    if (!placed) {
      for (let dayIdx = 0; dayIdx < 5 && !placed; dayIdx++) {
        for (let startSlot = 0; startSlot < SLOTS_PER_DAY - 1 && !placed; startSlot++) {
          for (const labRoom of getOrderedLabRooms()) {
            if (
              canPlace(sem, sec, dayIdx, startSlot, facIds, labRoom, false, false) &&
              canPlace(sem, sec, dayIdx, startSlot + 1, facIds, labRoom, false, false)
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
        message: `Conflict Error in ${branch}: Could not fit ${alloc.subject.code} (3 faculty + 1 attender) for Sem ${sem} Sec ${sec}. Increase Lab Rooms or Faculty count.`,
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

  // 2B: Schedule THEORY Subjects (strictly front-loaded into earliest empty slots)
  const theoryAllocations = allocations
    .filter((a) => !a.subject.isLab)
    .sort((a, b) => b.subject.credits - a.subject.credits);

  const COMPACT_SLOT_ORDER = [0, 1, 2, 3, 4, 5];

  for (const alloc of theoryAllocations) {
    const sem = alloc.subject.semester;
    const sec = alloc.section;
    const facIds = getAllFacultyIds(alloc);
    const classesNeeded = alloc.subject.credits;
    let classesPlaced = 0;

    // Prioritize days that already have classes so days fill continuously from Slot 0
    const getPrioritizedDays = (): number[] => {
      const daysWithLab: number[] = [];
      const otherDays: number[] = [];
      for (let d = 0; d < 5; d++) {
        const hasLab = timetable.some(
          (c) =>
            c.semester === sem &&
            c.section === sec &&
            c.day === DAYS[d] &&
            c.isLab
        );
        if (hasLab) daysWithLab.push(d);
        else otherDays.push(d);
      }
      return [...daysWithLab, ...otherDays];
    };

    const prioritizedDays = getPrioritizedDays();
    const roomOrder = getOrderedLectureRooms(sem, sec);

    // Pass 1 (Strict): Max 1 class/day + Non-Consecutive Faculty + Strict No Mid-Day Gap
    for (const dayIdx of prioritizedDays) {
      if (classesPlaced >= classesNeeded) break;
      for (const slotIdx of COMPACT_SLOT_ORDER) {
        const foundRoom = roomOrder.find((room) =>
          canPlace(sem, sec, dayIdx, slotIdx, facIds, room, true, true)
        );
        if (foundRoom) {
          bookSlot(alloc, dayIdx, slotIdx, foundRoom);
          classesPlaced++;
          break;
        }
      }
    }

    // Pass 2: Allow 2nd class same day (keeps Non-Consecutive Faculty + Strict No Mid-Day Gap)
    if (classesPlaced < classesNeeded) {
      for (const dayIdx of prioritizedDays) {
        if (classesPlaced >= classesNeeded) break;
        for (const slotIdx of COMPACT_SLOT_ORDER) {
          if (classesPlaced >= classesNeeded) break;
          const foundRoom = roomOrder.find((room) =>
            canPlace(sem, sec, dayIdx, slotIdx, facIds, room, true, true)
          );
          if (foundRoom) {
            bookSlot(alloc, dayIdx, slotIdx, foundRoom);
            classesPlaced++;
          }
        }
      }
    }

    // Pass 3: Keep Strict No Mid-Day Gap, relax consecutive faculty rule if needed
    if (classesPlaced < classesNeeded) {
      for (const dayIdx of prioritizedDays) {
        if (classesPlaced >= classesNeeded) break;
        for (const slotIdx of COMPACT_SLOT_ORDER) {
          if (classesPlaced >= classesNeeded) break;
          const foundRoom = roomOrder.find((room) =>
            canPlace(sem, sec, dayIdx, slotIdx, facIds, room, false, true)
          );
          if (foundRoom) {
            bookSlot(alloc, dayIdx, slotIdx, foundRoom);
            classesPlaced++;
          }
        }
      }
    }

    // Pass 4 (Fallback): Relax both rules only if schedule is critically tight
    if (classesPlaced < classesNeeded) {
      for (const dayIdx of prioritizedDays) {
        if (classesPlaced >= classesNeeded) break;
        for (const slotIdx of COMPACT_SLOT_ORDER) {
          if (classesPlaced >= classesNeeded) break;
          const foundRoom = roomOrder.find((room) =>
            canPlace(sem, sec, dayIdx, slotIdx, facIds, room, false, false)
          );
          if (foundRoom) {
            bookSlot(alloc, dayIdx, slotIdx, foundRoom);
            classesPlaced++;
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

  // STEP 3: Post-Scheduling Compaction Pass
  // Eliminates any remaining mid-day free hours (e.g., 3rd/4th hr) by shifting classes left
  // so every Free / Library hour appears strictly at the END of the day.
  if (compactStudentSchedule) {
    let moved = true;
    let passes = 0;

    while (moved && passes < 4) {
      moved = false;
      passes++;

      for (const { semester: sem, section: sec } of semSectionList) {
        for (let dayIdx = 0; dayIdx < DAYS.length; dayIdx++) {
          const dayName = DAYS[dayIdx];
          const dayCells = timetable
            .filter(
              (c) => c.semester === sem && c.section === sec && c.day === dayName
            )
            .sort((a, b) => a.slotIndex - b.slotIndex);

          for (let i = 0; i < dayCells.length; i++) {
            const cell = dayCells[i];

            if (cell.isLab) {
              // Handle 2-hour lab blocks as an atomic pair
              const partner = dayCells.find(
                (c) =>
                  c.isLab &&
                  c.subjectCode === cell.subjectCode &&
                  c.slotIndex === cell.slotIndex + 1
              );
              if (!partner) continue;

              const facIds = getCellFacultyIds(cell);
              const candidateStarts = [0, 2, 4].filter((s) => s < cell.slotIndex);

              for (const targetStart of candidateStarts) {
                const targetEnd = targetStart + 1;
                const slot1Free = !semSectionBusy.has(`${dayIdx}-${targetStart}-${sem}-${sec}`);
                const slot2Free = !semSectionBusy.has(`${dayIdx}-${targetEnd}-${sem}-${sec}`);

                if (!slot1Free || !slot2Free) continue;

                const facFree = facIds.every(
                  (fid) =>
                    !facultyBusy.has(`${dayIdx}-${targetStart}-${fid}`) &&
                    !facultyBusy.has(`${dayIdx}-${targetEnd}-${fid}`)
                );
                const roomFree =
                  !roomBusy.has(`${dayIdx}-${targetStart}-${cell.roomName}`) &&
                  !roomBusy.has(`${dayIdx}-${targetEnd}-${cell.roomName}`);

                if (facFree && roomFree) {
                  // Release old slots
                  semSectionBusy.delete(`${dayIdx}-${cell.slotIndex}-${sem}-${sec}`);
                  semSectionBusy.delete(`${dayIdx}-${partner.slotIndex}-${sem}-${sec}`);
                  roomBusy.delete(`${dayIdx}-${cell.slotIndex}-${cell.roomName}`);
                  roomBusy.delete(`${dayIdx}-${partner.slotIndex}-${partner.roomName}`);
                  facIds.forEach((fid) => {
                    facultyBusy.delete(`${dayIdx}-${cell.slotIndex}-${fid}`);
                    facultyBusy.delete(`${dayIdx}-${partner.slotIndex}-${fid}`);
                  });

                  // Book earlier slots
                  cell.slotIndex = targetStart;
                  partner.slotIndex = targetEnd;
                  semSectionBusy.add(`${dayIdx}-${targetStart}-${sem}-${sec}`);
                  semSectionBusy.add(`${dayIdx}-${targetEnd}-${sem}-${sec}`);
                  roomBusy.add(`${dayIdx}-${targetStart}-${cell.roomName}`);
                  roomBusy.add(`${dayIdx}-${targetEnd}-${partner.roomName}`);
                  facIds.forEach((fid) => {
                    facultyBusy.add(`${dayIdx}-${targetStart}-${fid}`);
                    facultyBusy.add(`${dayIdx}-${targetEnd}-${fid}`);
                  });

                  moved = true;
                  break;
                }
              }
            } else {
              // Shift theory class to the earliest empty slot before it
              const facIds = getCellFacultyIds(cell);
              const roomOrder = getOrderedLectureRooms(sem, sec);

              for (let targetSlot = 0; targetSlot < cell.slotIndex; targetSlot++) {
                if (semSectionBusy.has(`${dayIdx}-${targetSlot}-${sem}-${sec}`)) continue;

                const facFree = facIds.every(
                  (fid) => !facultyBusy.has(`${dayIdx}-${targetSlot}-${fid}`)
                );
                if (!facFree) continue;

                const availableRoom = roomOrder.find(
                  (r) => !roomBusy.has(`${dayIdx}-${targetSlot}-${r}`)
                );
                if (!availableRoom) continue;

                // Release old slot
                semSectionBusy.delete(`${dayIdx}-${cell.slotIndex}-${sem}-${sec}`);
                roomBusy.delete(`${dayIdx}-${cell.slotIndex}-${cell.roomName}`);
                roomWeeklyUsage[cell.roomName] = Math.max(
                  0,
                  (roomWeeklyUsage[cell.roomName] || 1) - 1
                );
                facIds.forEach((fid) => {
                  facultyBusy.delete(`${dayIdx}-${cell.slotIndex}-${fid}`);
                });

                // Book new earlier slot
                cell.slotIndex = targetSlot;
                cell.roomName = availableRoom;
                semSectionBusy.add(`${dayIdx}-${targetSlot}-${sem}-${sec}`);
                roomBusy.add(`${dayIdx}-${targetSlot}-${availableRoom}`);
                roomWeeklyUsage[availableRoom] = (roomWeeklyUsage[availableRoom] || 0) + 1;
                facIds.forEach((fid) => {
                  facultyBusy.add(`${dayIdx}-${targetSlot}-${fid}`);
                });

                moved = true;
                break;
              }
            }
          }
        }
      }
    }
  }

  return {
    success: true,
    message: `${branch} Master Timetable generated across ${semSectionList.length} sections with continuous classes (no mid-day gaps), balanced home rooms, and 3-faculty labs (+ attender)!`,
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