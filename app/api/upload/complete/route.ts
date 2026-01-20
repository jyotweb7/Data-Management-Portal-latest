import { NextResponse } from 'next/server';
import { supabase } from '@/utils/supabase/client';

export async function POST(request: Request) {
  try {
    const { sessionId } = await request.json();

    if (!sessionId) {
      return NextResponse.json({ error: 'Session ID is required' }, { status: 400 });
    }

    // Update session status to COMPLETED
    const { data, error } = await supabase
      .from('upload_sessions')
      .update({ status: 'COMPLETED' })
      .eq('id', sessionId)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return NextResponse.json({ success: true, session: data });
  } catch (error) {
    console.error('Complete session error:', error);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return NextResponse.json({ error: (error as any).message }, { status: 500 });
  }
}
