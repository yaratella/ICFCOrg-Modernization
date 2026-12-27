// Glow that follows the mouse across each tile
document.querySelectorAll('.tile').forEach(tile => {
  tile.addEventListener('pointermove', e => {
    const box = tile.getBoundingClientRect();
    tile.style.setProperty('--x', `${e.clientX - box.left}px`);
    tile.style.setProperty('--y', `${e.clientY - box.top}px`);
  });
});