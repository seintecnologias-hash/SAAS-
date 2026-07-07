/**
 * Cliente Supabase para Server Components y route handlers.
 * SUPABASE_SERVICE_ROLE_KEY solo se usa aquí (nunca en el cliente).
 */
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export function createClient() {
  const cookieStore = cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Server Component: middleware refresca la sesión
          }
        },
      },
    },
  );
}
