// Adaptador de identidad sobre Supabase Auth.
import type { AdaptadorAuth } from './sesion';
import { supabase } from './supabase';

/** Devuelve el adaptador, o null si Supabase Auth no está configurado. */
export function crearAuthSupabase(): AdaptadorAuth | null {
  const cliente = supabase;
  if (!cliente) return null;
  return {
    async haySesion() {
      const { data, error } = await cliente.auth.getSession();
      return !error && !!data.session;
    },
    async ingresar(email, password) {
      const { error } = await cliente.auth.signInWithPassword({ email: email.trim(), password });
      // Mensaje genérico: no revela si el correo existe.
      if (error) throw new Error('Correo o contraseña incorrectos.');
    },
    async salir() {
      await cliente.auth.signOut();
    },
    alTerminar(callback) {
      const { data } = cliente.auth.onAuthStateChange((evento) => {
        if (evento === 'SIGNED_OUT') callback();
      });
      return () => data.subscription.unsubscribe();
    },
  };
}
