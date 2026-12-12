module.exports=["[project]/src/app/api/generate/route.ts [app-route] (ecmascript)",((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "POST",
    ()=>POST
]);
var __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/node_modules/next/server.js [app-route] (ecmascript)");
var __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$solver$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__ = __turbopack_context__.i("[project]/src/lib/solver.ts [app-route] (ecmascript)");
;
;
async function POST(req) {
    try {
        const body = await req.json();
        const result = (0, __TURBOPACK__imported__module__$5b$project$5d2f$src$2f$lib$2f$solver$2e$ts__$5b$app$2d$route$5d$__$28$ecmascript$29$__["generateMasterTimetable"])(body);
        if (!result.success) {
            return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json(result, {
                status: 400
            });
        }
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json(result, {
            status: 200
        });
    } catch (error) {
        console.error('Timetable Generation Error:', error);
        return __TURBOPACK__imported__module__$5b$project$5d2f$node_modules$2f$next$2f$server$2e$js__$5b$app$2d$route$5d$__$28$ecmascript$29$__["NextResponse"].json({
            success: false,
            message: 'Internal Server Error while generating timetable.'
        }, {
            status: 500
        });
    }
}
}),"[project]/src/lib/solver.ts [app-route] (ecmascript)",((__turbopack_context__) => {
"use strict";

__turbopack_context__.s([
    "generateMasterTimetable",
    ()=>generateMasterTimetable
]);
const DAYS = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday'
];
const SLOTS_PER_DAY = 6;
function generateMasterTimetable(req) {
    const { branch, cycle, lectureRoomsCount, labRoomsCount, subjects, faculty } = req;
    const activeSemesters = cycle === 'ODD' ? [
        1,
        3,
        5,
        7
    ] : [
        2,
        4,
        6,
        8
    ];
    const activeSubjects = subjects.filter((s)=>s.branch === branch && activeSemesters.includes(s.semester));
    const branchFaculty = faculty.filter((f)=>f.branch === branch);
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
                fallbackMatches: 0
            }
        };
    }
    // Branch-prefixed Room Names (e.g., CSE-LH-101, CSE-LAB-201)
    const lectureRooms = Array.from({
        length: lectureRoomsCount
    }, (_, i)=>`${branch}-LH-${101 + i}`);
    const labRooms = Array.from({
        length: labRoomsCount
    }, (_, i)=>`${branch}-LAB-${201 + i}`);
    // STEP 1: Allocate Subjects to Faculty based on Top 3 Priorities
    const facultyWeeklyLoad = {};
    branchFaculty.forEach((f)=>facultyWeeklyLoad[f.id] = 0);
    const allocations = [];
    let p1Count = 0;
    let p2Count = 0;
    let p3Count = 0;
    let fallbackCount = 0;
    const sortedSubjects = [
        ...activeSubjects
    ].sort((a, b)=>{
        if (a.isLab !== b.isLab) return a.isLab ? -1 : 1;
        return b.credits - a.credits;
    });
    for (const subj of sortedSubjects){
        const hoursNeeded = subj.isLab ? subj.labDuration : subj.credits;
        const codeUpper = subj.code.trim().toUpperCase();
        const p1Candidates = branchFaculty.filter((f)=>f.priority1.trim().toUpperCase() === codeUpper).sort((a, b)=>facultyWeeklyLoad[a.id] - facultyWeeklyLoad[b.id]);
        const p2Candidates = branchFaculty.filter((f)=>f.priority2.trim().toUpperCase() === codeUpper).sort((a, b)=>facultyWeeklyLoad[a.id] - facultyWeeklyLoad[b.id]);
        const p3Candidates = branchFaculty.filter((f)=>f.priority3.trim().toUpperCase() === codeUpper).sort((a, b)=>facultyWeeklyLoad[a.id] - facultyWeeklyLoad[b.id]);
        let chosenFaculty = null;
        let matchedPriority = 0;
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
            const fallback = [
                ...branchFaculty
            ].sort((a, b)=>facultyWeeklyLoad[a.id] - facultyWeeklyLoad[b.id])[0];
            chosenFaculty = fallback;
            matchedPriority = 0;
            fallbackCount++;
        }
        facultyWeeklyLoad[chosenFaculty.id] += hoursNeeded;
        allocations.push({
            subject: subj,
            facultyId: chosenFaculty.id,
            facultyName: chosenFaculty.name,
            priorityMatched: matchedPriority
        });
    }
    // STEP 2: Schedule All 4 Semesters Simultaneously Without Clashes
    const facultyBusy = new Set();
    const roomBusy = new Set();
    const semesterBusy = new Set();
    const timetable = [];
    const canPlace = (sem, dayIdx, slotIdx, facId, roomName)=>{
        if (semesterBusy.has(`${dayIdx}-${slotIdx}-${sem}`)) return false;
        if (facultyBusy.has(`${dayIdx}-${slotIdx}-${facId}`)) return false;
        if (roomBusy.has(`${dayIdx}-${slotIdx}-${roomName}`)) return false;
        return true;
    };
    const bookSlot = (alloc, dayIdx, slotIdx, roomName)=>{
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
            isLab: alloc.subject.isLab
        });
    };
    // 2A: Schedule LABS first (3 labs per semester, 2 continuous periods)
    const labAllocations = allocations.filter((a)=>a.subject.isLab);
    const preferredLabStartSlots = [
        4,
        2,
        0
    ];
    for (const alloc of labAllocations){
        let placed = false;
        const sem = alloc.subject.semester;
        const dayOrder = [
            0,
            1,
            2,
            3,
            4
        ].sort(()=>Math.random() - 0.5);
        for (const dayIdx of dayOrder){
            if (placed) break;
            const alreadyHasLabToday = timetable.some((c)=>c.semester === sem && c.day === DAYS[dayIdx] && c.isLab);
            if (alreadyHasLabToday) continue;
            for (const startSlot of preferredLabStartSlots){
                if (placed) break;
                if (startSlot + 1 >= SLOTS_PER_DAY) continue;
                for (const labRoom of labRooms){
                    if (canPlace(sem, dayIdx, startSlot, alloc.facultyId, labRoom) && canPlace(sem, dayIdx, startSlot + 1, alloc.facultyId, labRoom)) {
                        bookSlot(alloc, dayIdx, startSlot, labRoom);
                        bookSlot(alloc, dayIdx, startSlot + 1, labRoom);
                        placed = true;
                        break;
                    }
                }
            }
        }
        if (!placed) {
            for(let dayIdx = 0; dayIdx < 5 && !placed; dayIdx++){
                for(let startSlot = 0; startSlot < SLOTS_PER_DAY - 1 && !placed; startSlot++){
                    for (const labRoom of labRooms){
                        if (canPlace(sem, dayIdx, startSlot, alloc.facultyId, labRoom) && canPlace(sem, dayIdx, startSlot + 1, alloc.facultyId, labRoom)) {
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
                    fallbackMatches: fallbackCount
                }
            };
        }
    }
    // 2B: Schedule THEORY Subjects (4 credits = 4/wk, 3 credits = 3/wk, 1 credit = 1/wk)
    const theoryAllocations = allocations.filter((a)=>!a.subject.isLab).sort((a, b)=>b.subject.credits - a.subject.credits);
    for (const alloc of theoryAllocations){
        const sem = alloc.subject.semester;
        const classesNeeded = alloc.subject.credits;
        let classesPlaced = 0;
        for(let dayIdx = 0; dayIdx < 5 && classesPlaced < classesNeeded; dayIdx++){
            for(let slotIdx = 0; slotIdx < SLOTS_PER_DAY; slotIdx++){
                let roomFound = null;
                for (const room of lectureRooms){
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
            for(let dayIdx = 0; dayIdx < 5 && classesPlaced < classesNeeded; dayIdx++){
                for(let slotIdx = 0; slotIdx < SLOTS_PER_DAY && classesPlaced < classesNeeded; slotIdx++){
                    for (const room of lectureRooms){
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
                    fallbackMatches: fallbackCount
                }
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
            fallbackMatches: fallbackCount
        }
    };
}
}),"[externals]/crypto [external] (crypto, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("crypto", () => require("crypto"));

module.exports = mod;
}),"[externals]/next/dist/compiled/@opentelemetry/api [external] (next/dist/compiled/@opentelemetry/api, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/compiled/@opentelemetry/api", () => require("next/dist/compiled/@opentelemetry/api"));

module.exports = mod;
}),"[externals]/next/dist/compiled/next-server/app-page-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-page-turbo.runtime.dev.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-page-turbo.runtime.dev.js"));

module.exports = mod;
}),"[externals]/next/dist/compiled/next-server/app-route-turbo.runtime.dev.js [external] (next/dist/compiled/next-server/app-route-turbo.runtime.dev.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/compiled/next-server/app-route-turbo.runtime.dev.js", () => require("next/dist/compiled/next-server/app-route-turbo.runtime.dev.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/action-async-storage.external.js [external] (next/dist/server/app-render/action-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/action-async-storage.external.js", () => require("next/dist/server/app-render/action-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/after-task-async-storage.external.js [external] (next/dist/server/app-render/after-task-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/after-task-async-storage.external.js", () => require("next/dist/server/app-render/after-task-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/work-async-storage.external.js [external] (next/dist/server/app-render/work-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/work-async-storage.external.js", () => require("next/dist/server/app-render/work-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/app-render/work-unit-async-storage.external.js [external] (next/dist/server/app-render/work-unit-async-storage.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/app-render/work-unit-async-storage.external.js", () => require("next/dist/server/app-render/work-unit-async-storage.external.js"));

module.exports = mod;
}),"[externals]/next/dist/server/runtime-reacts.external.js [external] (next/dist/server/runtime-reacts.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/server/runtime-reacts.external.js", () => require("next/dist/server/runtime-reacts.external.js"));

module.exports = mod;
}),"[externals]/next/dist/shared/lib/no-fallback-error.external.js [external] (next/dist/shared/lib/no-fallback-error.external.js, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("next/dist/shared/lib/no-fallback-error.external.js", () => require("next/dist/shared/lib/no-fallback-error.external.js"));

module.exports = mod;
}),"[externals]/node:stream [external] (node:stream, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("node:stream", () => require("node:stream"));

module.exports = mod;
}),"[externals]/path [external] (path, cjs)",((__turbopack_context__, module, exports) => {

var mod = __turbopack_context__.x("path", () => require("path"));

module.exports = mod;
})];

//# sourceMappingURL=%5Broot-of-the-server%5D__1-wo-c5k90pjd._.js.map