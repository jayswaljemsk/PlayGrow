// Only one voice note plays at a time, anywhere in the app: starting one pauses any
// other that is playing (tips page, game page, the founder Content tab). Each player
// keeps its place, so tapping it again carries on from where it stopped.
export function playOneAtATime() {
  document.addEventListener(
    'play',
    (e) => {
      const started = e.target;
      if (!(started instanceof HTMLMediaElement)) return;
      for (const other of document.querySelectorAll<HTMLMediaElement>('audio, video')) {
        if (other !== started && !other.paused) other.pause();
      }
    },
    // Media events don't bubble, so listen on the way down.
    true,
  );
}
