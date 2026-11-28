'use client'

import { useEffect, useState } from 'react'

// Enlaces de los correos de Supabase con la plantilla por defecto: llegan con los tokens en el
// fragmento (#access_token=…&type=recovery). Se borran de la barra de direcciones de inmediato y se
// envían a /auth/sesion-enlace, que valida la sesión con Supabase y dice a dónde seguir.
// Se lee una sola vez por carga de página: en desarrollo React ejecuta el efecto dos veces y la segunda
// ya no encontraría el fragmento (se borró en la primera).
let fragmentoInicial: URLSearchParams | null = null

export function AvisoEnlaceAntiguo() {
  const [estado, setEstado] = useState<'nada' | 'abriendo' | 'error'>('nada')
  useEffect(() => {
    fragmentoInicial ??= new URLSearchParams(window.location.hash.slice(1))
    const f = fragmentoInicial
    const acceso = f.get('access_token')
    const renovar = f.get('refresh_token')
    const hayError = f.has('error') || f.has('error_code')
    if (!acceso && !hayError) return
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    let vivo = true
    const t = setTimeout(async () => {
      if (!acceso || !renovar) return setEstado('error')
      setEstado('abriendo')
      try {
        const r = await fetch('/auth/sesion-enlace', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ access_token: acceso, refresh_token: renovar, type: f.get('type') ?? undefined }),
        })
        const cuerpo = (await r.json().catch(() => ({}))) as { destino?: string }
        if (!r.ok || !cuerpo.destino?.startsWith('/') || cuerpo.destino.startsWith('//')) throw new Error('enlace')
        window.location.assign(cuerpo.destino)
      } catch {
        if (vivo) setEstado('error')
      }
    }, 0)
    return () => {
      vivo = false
      clearTimeout(t)
    }
  }, [])
  if (estado === 'nada') return null
  return (
    <p className="aviso info" style={{ marginBottom: 14 }} role="status">
      {estado === 'abriendo'
        ? 'Abriendo tu enlace…'
        : 'El enlace no es válido o ya venció. Pulsa «Olvidé mi contraseña» y te enviamos uno nuevo.'}
    </p>
  )
}
