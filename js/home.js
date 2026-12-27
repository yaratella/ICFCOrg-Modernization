const slides = [...document.querySelectorAll('.slide')];
const pause = document.querySelector('#pause');
let current = 0;
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;

pause.textContent = playing ? 'Pause photos' : 'Play photos';

setInterval(() => {
  if (!playing) return;
  slides[current].classList.remove('active');
  current = (current + 1) % slides.length;
  slides[current].classList.add('active');
}, 6000);

pause.addEventListener('click', () => {
  playing = !playing;
  pause.textContent = playing ? 'Pause photos' : 'Play photos';
});