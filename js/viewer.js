import { db } from './db.js';

// Who is looking? The database enforces every rule again; this only decides what to show.
const { data: { session } } = await db.auth.getSession();
let me = null, staff = false;

if (session) {
  const { data } = await db.from('profiles')
    .select('id, tier, display_name').eq('id', session.user.id).single();
  const { data: level } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
  me = data;
  staff = ['owner', 'coowner', 'admin'].includes(me?.tier) && level.currentLevel === 'aal2';
}

export const viewer = {
  signedIn: !!session,
  me,
  staff,
  needsCode: !staff && ['owner', 'coowner', 'admin'].includes(me?.tier),
  member: !!me && me.tier !== 'guest',
  primary: staff && session?.user.email?.toLowerCase() === 'zriganyaraa@gmail.com'
};