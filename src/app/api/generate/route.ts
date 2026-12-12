import { NextRequest, NextResponse } from 'next/server';
import { generateMasterTimetable } from '@/lib/solver';
import { GenerateRequest } from '@/types/timetable';

export async function POST(req: NextRequest) {
  try {
    const body: GenerateRequest = await req.json();
    const result = generateMasterTimetable(body);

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