import { db } from '../core/db.js';
import { REQUIRE_2FA } from '../core/config.js';

// Who is looking? The database enforces every rule again; this only decides what to show.
const { data: { session } } = await db.auth.getSession();
let me = null, staff = false, canPost = false;

if (session) {
  const { data } = await db.from('profiles')
    .select('*').eq('id', session.user.id).single();
  const { data: level } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
  me = data;
  const passed = !REQUIRE_2FA || level.currentLevel === 'aal2';
  staff = ['owner', 'coowner', 'admin'].includes(me?.tier) && passed;
  canPost = staff || (me?.tier === 'superuser' && passed);
}

export const viewer = {
  signedIn: !!session,
  me,
  staff,
  canPost,
  needsCode: !canPost && ['owner', 'coowner', 'admin', 'superuser'].includes(me?.tier),
  member: !!me && me.tier !== 'guest',
  primary: staff && session?.user.email?.toLowerCase() === 'zriganyaraa@gmail.com'
};