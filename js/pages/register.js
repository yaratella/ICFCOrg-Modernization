import { db } from '../core/db.js';

document.querySelector('#register').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.target;
  const { email, password, ...details } = Object.fromEntries(new FormData(form));
  const limit = new Date();
  limit.setFullYear(limit.getFullYear() - 13);
  if (new Date(details.birthday) > limit) {
    document.querySelector('#message').textContent = 'You need to be 13 or older to create an account.';
    return;
  }

  const { error } = await db.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${location.origin}/login.html`, data: details }
  });

  document.querySelector('#message').textContent =
    error ? error.message : 'Check your email to confirm your account.';
  if (!error) form.reset();
});