import { h } from './dom';

/** A button for something that cannot be undone. It asks once more, and takes the question back when nobody answers it. */
export function sureButton(className: string, label: string, act: () => void, tell: (text: string) => void): HTMLButtonElement {
  const question = `Press again to ${label[0].toLowerCase()}${label.slice(1)}`;
  const button = h('button', { class: className, type: 'button' }, label);
  let asked = false;
  const elsewhere = ({ target }: Event): void => {
    if (target !== button) ask(false);
  };
  const ask = (now: boolean): void => {
    asked = now;
    button.textContent = now ? question : label;
    if (now) document.addEventListener('pointerdown', elsewhere, true);
    else document.removeEventListener('pointerdown', elsewhere, true);
  };
  button.addEventListener('click', () => {
    const sure = asked;
    ask(!sure);
    if (sure) {
      act();
      return;
    }
    // Not every browser does this for a button that is pressed, and without it there is nothing to leave.
    button.focus();
    tell(`${question}.`);
  });
  // Safari takes the keyboard away from a button that is pressed, and that would look like leaving it.
  button.addEventListener('mousedown', (press) => press.preventDefault());
  button.addEventListener('blur', () => ask(false));
  return button;
}
