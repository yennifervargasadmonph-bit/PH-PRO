import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { crearClienteServidor } from '@/lib/supabase/server'
import { cookieActividad } from '@/lib/sesion'

// Los correos de Supabase con la plantilla por defecto (sin SMTP propio no se pueden editar) devuelven
// los tokens en el fragmento de la URL (#access_token=…&refresh_token=…&type=recovery), que el servidor
// no ve. /ingresar los lee en el navegador, los borra de la barra de direcciones y los envía aquí
// (mismo origen: el proxy rechaza otros sitios y limita los intentos por IP). Supabase valida el token
// al fijar la sesión; si es válido se guarda en cookies, empieza a contar la inactividad y se indica
// a dónde ir: crear la contraseña si el enlace era de recuperación o invitación.
const Cuerpo = z.object({
  access_token: z.string().min(20).max(4096),
  refresh_token: z.string().min(1).max(512),
  type: z.string().max(32).optional(),
})

export async function POST(request: NextRequest) {
  const datos = Cuerpo.safeParse(await request.json().catch(() => null))
  if (!datos.success) return NextResponse.json({ error: 'enlace' }, { status: 400, headers: { 'Cache-Control': 'no-store' } })
  const supabase = await crearClienteServidor()
  const { error } = await supabase.auth.setSession({
    access_token: datos.data.access_token,
    refresh_token: datos.data.refresh_token,
  })
  if (error) return NextResponse.json({ error: 'enlace' }, { status: 401, headers: { 'Cache-Control': 'no-store' } })
  const crearClave = datos.data.type === 'recovery' || datos.data.type === 'invite' || datos.data.type === 'signup'
  const r = NextResponse.json({ destino: crearClave ? '/nueva-clave' : '/central' }, { headers: { 'Cache-Control': 'no-store' } })
  r.cookies.set(cookieActividad(request.nextUrl.protocol === 'https:'))
  return r
}
