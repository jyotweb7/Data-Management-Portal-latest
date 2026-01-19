import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

export const createClient = () => {
    // For simple API routes where we just need admin access or anon access, standard client works.
    // However, if we need row level security based on cookies, we need cookie handling.
    // Given the project structure, let's use a basic client for now that reads env vars,
    // assuming standard Next.js + Supabase setup. 
    // IF we need auth context in API, we'd use @supabase/ssr.
    // Checking package.json... we have @supabase/supabase-js but NOT @supabase/ssr.
    // So we will stick to a basic client or the one from `client.ts` if acceptable, 
    // BUT `client.ts` is "use client" safe? Actually `utils/supabase/client.ts` is just `createClient`.
    
    // For server components/API routes in App Router, we usually want read-only access or service role.
    // Let's create a standard client using env vars.
    
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder'

    return createSupabaseClient(supabaseUrl, supabaseKey)
}
