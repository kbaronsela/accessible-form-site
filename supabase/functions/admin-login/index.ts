import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const allowedOrigins = new Set([
  'https://kbaronsela.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
])

function jsonResponse(body: unknown, status: number, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Headers':
        'authorization, x-client-info, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Cache-Control': 'no-store',
      'Content-Type': 'application/json',
      Vary: 'Origin',
    },
  })
}

Deno.serve(async (request) => {
  const origin = request.headers.get('Origin') ?? ''
  if (!allowedOrigins.has(origin)) {
    return new Response('Forbidden', { status: 403 })
  }

  if (request.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Headers':
          'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        Vary: 'Origin',
      },
    })
  }
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, origin)
  }

  let credentials: unknown
  try {
    credentials = await request.json()
  } catch {
    return jsonResponse({ error: 'Invalid request' }, 400, origin)
  }

  if (
    typeof credentials !== 'object' ||
    credentials === null ||
    !('username' in credentials) ||
    !('password' in credentials) ||
    typeof credentials.username !== 'string' ||
    typeof credentials.password !== 'string' ||
    credentials.username.trim().toLowerCase() !== 'admin' ||
    credentials.password.length === 0
  ) {
    return jsonResponse({ error: 'Invalid username or password' }, 401, origin)
  }

  const email = Deno.env.get('ADMIN_LOGIN_EMAIL')
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  if (!email || !supabaseUrl || !anonKey) {
    console.error('Admin login function is missing required configuration.')
    return jsonResponse({ error: 'Login is unavailable' }, 500, origin)
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  })
  const { data, error } = await authClient.auth.signInWithPassword({
    email,
    password: credentials.password,
  })

  if (error || !data.session) {
    return jsonResponse({ error: 'Invalid username or password' }, 401, origin)
  }

  return jsonResponse(
    {
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
    },
    200,
    origin,
  )
})
