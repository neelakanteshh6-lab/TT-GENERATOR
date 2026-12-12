import { NextRequest, NextResponse } from 'next/server';
import { generateMasterTimetable } from '@/lib/solver';
import { GenerateRequest } from '@/types/timetable';

const responseCache = new Map<string, Awaited<ReturnType<typeof generateMasterTimetable>>>();

export async function POST(req: NextRequest) {
  try {
    const body: GenerateRequest = await req.json();
    const cacheKey = JSON.stringify([
      body.branch,
      body.cycle,
      body.lectureRoomsCount,
      body.labRoomsCount,
      body.subjects,
      body.faculty,
    ]);
    const cached = responseCache.get(cacheKey);
    if (cached) {
      return NextResponse.json(cached, {
        status: cached.success ? 200 : 400,
        headers: { 'Cache-Control': 'private, max-age=300' },
      });
    }

    const result = generateMasterTimetable(body);
    if (responseCache.size >= 20) {
      const oldestKey = responseCache.keys().next().value;
      if (oldestKey) responseCache.delete(oldestKey);
    }
    responseCache.set(cacheKey, result);

    if (!result.success) {
      return NextResponse.json(result, { status: 400 });
    }

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error('Timetable Generation Error:', error);
    return NextResponse.json(
      { success: false, message: 'Internal Server Error while generating timetable.' },
      { status: 500 }
    );
  }
}