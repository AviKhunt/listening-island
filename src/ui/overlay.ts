import { Captions } from './captions';
import { compass } from './compass';
import { h, holdsFocus, nothingFocused } from './dom';
import { Herald } from './herald';
import { Notice } from './notice';
import { Panel, type PanelEvents, type Settings } from './panel';
import { PracticeCard } from './practice';
import { TalkBar, type TalkEvents } from './talk';
import { Title, type TitleChoices, type TitleFacts } from './title';

export interface OverlayEvents {
  readonly title: TitleChoices;
  readonly talk: TalkEvents;
  readonly panel: PanelEvents;
  /** One press of a button for looking around. Left and up are positive. */
  turn(left: number, up: number): void;
}

/** Everything drawn on top of the world. */
export class Overlay {
  readonly element: HTMLElement;
  readonly title: Title;
  readonly captions = new Captions();
  readonly talk: TalkBar;
  readonly panel: Panel;
  readonly practice = new PracticeCard();
  /** For whatever somebody does with their hands. */
  readonly games = h('div', { class: 'games-front' });
  readonly herald = new Herald();
  readonly notice = new Notice(this.herald, () => this.resume());
  private readonly front: HTMLElement;
  private readonly compass: HTMLElement;
  /** Whether what somebody was doing with the keyboard was cut short. */
  private interrupted = false;

  constructor(events: OverlayEvents, facts: TitleFacts, settings: Settings) {
    this.title = new Title(events.title, facts);
    this.talk = new TalkBar(events.talk, this.herald);
    this.panel = new Panel(events.panel, settings);
    this.compass = compass((left, up) => events.turn(left, up));
    this.front = h('div', { class: 'stage-front', inert: true }, this.captions.element, this.talk.element);
    this.element = h('div', { class: 'overlay' }, this.title.element, this.front, this.practice.element, this.compass, this.games, this.panel.element, this.notice.element, this.herald.element);
    this.captions.setVisible(settings.captions);
    this.showButtons(settings.buttons);
  }

  /** Whether the bar for talking is there to be used. */
  get talking(): boolean {
    return !this.front.inert;
  }

  offerVr(): void {
    this.title.offerVr();
    this.panel.offerVr();
  }

  showButtons(shown: boolean): void {
    this.compass.hidden = !shown;
  }

  showTalk(shown: boolean): void {
    if (!shown) this.interrupted = holdsFocus(this.element);
    this.front.inert = !shown;
    this.front.classList.toggle('is-shown', shown);
    if (shown && this.interrupted && nothingFocused()) this.resume();
  }

  /** After something that lay in front of everything else has been closed. */
  goOn(): void {
    if (nothingFocused()) this.resume();
  }

  /** Gives whoever works with the keyboard somewhere to go on from, after what they were using has gone. */
  private resume(): void {
    if (this.title.open) this.title.focus();
    else if (this.talking) this.talk.resume();
  }
}
