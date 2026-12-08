"use client";

import { createSupabaseBrowserClient } from "./supabaseBrowser";

/** fetch() que adjunta el token de sesión del admin para las rutas /api protegidas. */
export async function adminFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const { data } = await createSupabaseBrowserClient().auth.getSession();
  const token = data.session?.access_token;
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(input, { ...init, headers });
}
