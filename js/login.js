import { db } from './db.js';

const $ = s => document.querySelector(s);
const say = text => { $('#message').textContent = text; };
const redirectTo = `${location.origin}/login.html`;
let factorId;
let recovering = location.hash.includes('type=recovery');

async function refresh() {
  const { data: { session } } = await db.auth.getSession();
  $('#auth').hidden = !!session;
  $('#account').hidden = !session;
  $('#mfa').hidden = true;
  $('#new-password').hidden = !recovering;
  if (!session) return;

  const { data: me, error: profileError } = await db.from('profiles').select('tier').eq('id', session.user.id).single();
  const staff = ['owner', 'coowner', 'admin'].includes(me?.tier);
  const { data: level } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
  if (profileError) console.error('Profile could not load:', profileError);
  const about = {
    guest: 'You’re a guest user: you can read everything. An admin needs to approve you before you can like or comment.',
    user: 'You’re a user: you can like, comment and RSVP.',
    admin: 'You’re an admin.', coowner: 'You’re a co-owner.', owner: 'You’re an owner.'
  };
  say(`${about[me?.tier] ?? 'You’re signed in, but your account role could not be loaded.'}${staff && level.currentLevel !== 'aal2'
    ? ' To open the dashboard, finish two-factor sign-in: scan the QR code with an authenticator app (first time only), then enter the 6-digit code.' : ''}`);
  $('#admin-link').hidden = !(staff && level.currentLevel === 'aal2');
  $('#door-link').hidden = !(me?.tier === 'user' || (staff && level.currentLevel === 'aal2'));

  const { data: factors } = await db.auth.mfa.listFactors();
  const verified = factors.totp[0];
  const needsCode = level.currentLevel !== 'aal2' && (staff || verified);
  if (!needsCode) return;

  $('#mfa').hidden = false;
  if (verified) { factorId = verified.id; return; }

  // Clear unfinished attempts, then show a QR code
  for (const f of factors.all.filter(f => f.status === 'unverified')) {
    await db.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await db.auth.mfa.enroll({ factorType: 'totp' });
  if (error) return say(error.message);
  factorId = data.id;
  $('#qr').src = data.totp.qr_code;
  $('#qr').hidden = false;
}

$('#auth').addEventListener('submit', async e => {
  e.preventDefault();
  const { email, password } = Object.fromEntries(new FormData(e.target));
  const action = e.submitter?.value || 'login';

  if (action === 'reset') {
    await db.auth.resetPasswordForEmail(email, { redirectTo });
    return say('If that account exists, a reset email is on its way.');
  }
  if (action === 'signup') {
    const { error } = await db.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } });
    return say(error ? error.message : 'Check your email to confirm your account.');
  }
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) return say('Email or password is incorrect.');
  refresh();
});

$('#mfa').addEventListener('submit', async e => {
  e.preventDefault();
  const code = new FormData(e.target).get('code');
  const { error } = await db.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return say('That code did not work.');
  e.target.reset();
  refresh();
});

$('#new-password').addEventListener('submit', async e => {
  e.preventDefault();
  const password = new FormData(e.target).get('password');
  const { error } = await db.auth.updateUser({ password });
  if (error) return say(error.message);
  recovering = false;
  await refresh();
  say('Password updated.');
});

$('#logout').addEventListener('click', async () => {
  await db.auth.signOut();
  location.reload();
});

db.auth.onAuthStateChange(event => {
  if (event === 'PASSWORD_RECOVERY') { recovering = true; $('#new-password').hidden = false; }
});

refresh();