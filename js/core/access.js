// Who may see the keypad. Guests and signed-out visitors get null.
// This hides things on screen; the code itself is protected by the database rules.
const KEYPAD_ROLES = ['user', 'superuser', 'admin', 'coowner', 'owner'];

export async function keypadRole() {
  try {
    const { db } = await import('./db.js');
    const { data: { session } } = await db.auth.getSession();
    if (!session) return null;
    const { data } = await db.from('profiles').select('tier').eq('id', session.user.id).single();
    return KEYPAD_ROLES.includes(data?.tier) ? data.tier : null;
  } catch {
    return null;
  }
}
