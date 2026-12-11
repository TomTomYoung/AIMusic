// Restart a newly selected recording at the strike and keep just one player audible.
const players = [...document.querySelectorAll('audio')];
for (const player of players) {
  player.addEventListener('play', () => {
    for (const other of players) {
      if (other === player) continue;
      other.pause();
      if (other.readyState) other.currentTime = 0;
    }
  });
  player.addEventListener('volumechange', () => {
    for (const other of players) {
      if (other.volume !== player.volume) other.volume = player.volume;
      if (other.muted !== player.muted) other.muted = player.muted;
    }
  });
}
