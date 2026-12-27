import { db } from './db.js';

document.querySelector('#register').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target;
  const { email, password } = Object.fromEntries(new FormData(form));

  const { error } = await db.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${location.origin}/login.html` }
  });

  document.querySelector('#message').textContent =
    error ? error.message : 'Check your email to confirm your account.';
  if (!error) form.reset();
});