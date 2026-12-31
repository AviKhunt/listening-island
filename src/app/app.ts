import { PerspectiveCamera, Vector3 } from 'three';
import type { Creature } from '../creature/creature';
import { mayBeGrave } from '../mind/brain';
import { needsCare } from '../mind/care';
import { mend } from '../mind/mend';
import { changedElsewhere, forgetDiary, loadDiary, saveDiary } from '../mind/diary';
import { arrive, emptyBook, type Book } from '../mind/memory';
import { OfflineCopy } from '../offline/copy';
import { surroundings } from '../offline/surroundings';
import { MODELS } from '../shared/models';
import { once } from '../shared/once';
import { practiceIn } from '../practice/asking';
import { Practice, type PracticeView } from '../practice/practice';
import type { PracticeKind } from '../practice/questions';
import { carve } from '../sculpt/carve';
import { h } from '../ui/dom';
import { SONG } from '../ui/captions';
import { Overlay } from '../ui/overlay';
import type { Settings } from '../ui/panel';
import type { EarState } from '../ui/talk';
import { Ears, type Span } from '../voice/ears';
import { whyNoMicrophone } from '../voice/microphone';
import { Keepsakes } from '../world/keepsakes';
import { WIDEST } from '../world/starwriting';
import { apply, applyAll, describeWorld, hush, initialWorld, MAX_SAPLINGS, type Wish, type World } from '../world/state';
import { Headset } from '../xr/headset';
import { Abilities, FOR_TALKING } from './abilities';
import { Bookkeeper } from './bookkeeper';
import { Controls, type ControlEvents, type Gaze } from './controls';
import { Conversation, type Company } from './conversation';
import { Graphics } from './graphics';
import { Guide } from './guide';
import { HEAVY_OR_NOT, hintsFor } from './hints';
import { browserShelf } from './keeping';
import { Offers } from './offers';
import { stepsOf } from './pace';
import { describePicture } from './picture';
import { targetAlong, type Target } from './pointing';
import type { Quality } from './quality';
import { defaultSettings, loadSettings, saveSettings } from './settings';
import { inSight, layOut } from './sight';
import { sayQuietly } from './silence';
import { Sound } from './sound';
import { Stage } from './stage';
import { awaken } from './story';
import { Storeroom } from './storeroom';
import type { Strain } from './strain';
import { Timeline } from './timeline';
import { Views } from './views';
import { Walker, type Steering } from './walker';

const FADE_SECONDS = 2.6;
const FIRST_STEP = 1 / 60;
const IDLE_SECONDS = 50;
const MOST_REMARKS = 3;
const ORBIT_SPEED = 0.0052;
/** Radians a second while a key is held, and for each press of a button. */
const [TURN_SPEED, TILT_SPEED] = [1.5, 0.8];
const [TURN_STEP, TILT_STEP, STEP_SECONDS] = [Math.PI / 6, Math.PI / 12, 0.4];
const STAR_FONT = '700 68px "Alegreya Sans"';
const PROBLEM_SECONDS = 40;
const OFFER_AFTER_SECONDS = 9;
const PASSAGE_SHAKE = 0.02;
const PASSAGE_RUMBLE = 0.45;
/** Standalone headsets draw a little below full sharpness, which nobody notices, to keep up with their screens. */
const HEADSET_SHARPNESS = { headset: 0.88, simple: 0.7, low: 0.88, medium: 1, high: 1 } as const;
const SHAKING = 'The island is shaking. Something very large is waking up.';
const PRESS_AGAIN = 'Everything is ready. Press “Enter in VR” once more to step inside.';
const UNPLUGGED = 'The microphone was unplugged or switched off. Connect it and try again, or type instead.';
const NO_SOUND = 'This browser would not open its sound system. You can type instead.';
const NO_ANSWER = 'The headset did not answer. Check that it is switched on and connected, then press again.';

/** Whether it comes before everything else, also when it was typed in a hurry. */
const isGrave = (text: string): boolean => needsCare(mend(text));

export interface AppOptions {
  /** Asked for in the address, or null to choose by the device. */
  readonly quality: Quality['name'] | null;
  readonly strain: Strain;
  /** Why the language model cannot run here, or null if it can. */
  readonly mindBlocked: string | null;
  /** Whether a headset can be used from this browser. */
  readonly headset: boolean;
  /** What to practice as soon as Mossback is awake, asked for in the address. */
  readonly practice: PracticeKind | null;
}

/** What the board in the headset says about the microphone. */
function noteFor(ear: EarState, learned: number): string {
  if (ear === 'off') return 'The microphone is off. Point at a suggestion to say it.';
  if (ear === 'learning') return `Learning to hear, ${Math.round(learned * 100)}%. Point at a suggestion for now.`;
  return { listening: 'Listening', hearing: 'I can hear you', covered: '' }[ear];
}

/** Runs a visit from the first look at the island to the last thing said. */
export class App {
  private readonly graphics: Graphics;
  private readonly camera = new PerspectiveCamera(58, 1, 0.1, 6000);
  private readonly timeline = new Timeline();
  private readonly views = new Views();
  private readonly shelf = browserShelf();
  private readonly books: Bookkeeper;
  private readonly stage: Stage;
  private readonly walker: Walker;
  private readonly keepsakes: Keepsakes;
  private readonly abilities: Abilities;
  private readonly storeroom: Storeroom;
  private readonly conversation: Conversation;
  private readonly practice: Practice;
  private readonly overlay: Overlay;
  private readonly ears: Ears;
  private readonly headset: Headset;
  private readonly guide: Guide;
  private readonly offers: Offers;
  private sound: Sound | null = null;
  private readonly soundSystem = once(async (): Promise<Sound> => {
    // The larger the steps the sound is made in, the fewer of them a busy computer misses. Every one that is missed crackles.
    const context = new AudioContext({ latencyHint: 'playback' });
    await context.resume();
    const sound = new Sound(context);
    sound.room.mute(!this.settings.sound);
    sound.room.setVolumes(this.settings);
    this.sound = sound;
    return sound;
  });
  private world: World = initialWorld;
  private settings: Settings;
  private state: 'asleep' | 'waking' | 'awake' = 'asleep';
  private sculpted: Promise<Creature> | null = null;
  /** Settles once the visitor has come down from the opening view. */
  private landing: Promise<void> | null = null;
  private steering: Steering = { forward: 0, side: 0, hurry: false };
  private gaze: Gaze = { left: 0, up: 0 };
  /** What was said before Mossback was awake enough to answer. */
  private first: readonly string[] = [];
  private tried: ReadonlySet<string> = new Set();
  private hearingNow = false;
  private remarks = 0;
  private last = 0;
  private readonly hasHeadset: boolean;
  private readonly toPractice: PracticeKind | null;

  constructor(private readonly root: HTMLElement, { quality, strain, mindBlocked, headset, practice }: AppOptions) {
    this.graphics = new Graphics(quality, headset, strain);
    this.books = new Bookkeeper(this.shelf, {
      changed: (book) => this.showBook(book),
      forgotten: () => {
        this.letGoToo();
        this.clearStars();
      },
      refused: () => this.overlay.notice.show('This browser is not saving anything, so the turtle will forget you when you leave.'),
    });
    this.settings = loadSettings(this.shelf, defaultSettings(matchMedia('(prefers-reduced-motion: reduce)').matches));
    this.stage = new Stage(this.graphics.renderer, this.graphics.quality, this.world, {
      thunder: (seconds, strength) => this.sound?.ambience.thunder(seconds, strength),
      burst: (at) => this.sound?.ambience.burst(at.distanceTo(this.camera.position)),
      written: () => this.state === 'awake' && this.guide.lookUp(),
    });
    this.walker = new Walker(this.stage.forest.trunks);
    this.walker.onStep = (surface) => this.sound?.ambience.step(surface);
    this.guide = new Guide(this.stage, this.walker, this.views, this.timeline);
    this.keepsakes = new Keepsakes(this.stage.env, this.stage.forest.trunks);
    this.stage.scene.add(this.keepsakes.mesh);
    this.abilities = new Abilities(this.shelf, mindBlocked, () => this.showAbilities());
    this.storeroom = new Storeroom(this.abilities, new OfflineCopy(surroundings('../')), { putsAway: false, caches: window.caches, onChange: () => this.showAbilities() });
    this.conversation = new Conversation(this.company(), loadDiary(this.shelf));
    this.practice = new Practice({
      say: (text) => this.conversation.tell(text),
      hush: () => this.sound?.speaker.hush(),
      now: () => this.ears.now,
      mayBeGrave: (text) => mayBeGrave(text, this.abilities.helpers().grasp),
      settled: () => this.ears.settled(),
      show: (view) => this.showPractice(view),
      counted: (words) => this.overlay.practice.setCount(words),
      light: (wishes) => this.light(wishes),
      chance: Math.random,
    });
    this.ears = new Ears(this.abilities.hearing, {
      heard: (text, spoken) => this.hear(text, spoken),
      sound: () => this.hearNoise(),
      hearing: (now) => (this.hearingNow = now),
      lost: () => this.explain(UNPLUGGED),
    });
    this.headset = new Headset(this.graphics.renderer, this.stage.scene, this.stage.env, this.timeline, {
      seek: (eye, direction) => this.seek(eye, direction),
      choose: (target) => this.choose(target),
      over: (id) => this.keepsakes.highlight(id),
      say: (text) => this.hear(text),
      putAway: () => this.overlay.notice.hide(),
      left: () => this.returnToScreen(),
    });
    this.overlay = new Overlay(
      {
        title: { speak: () => void this.chooseToSpeak(), type: () => void this.chooseToType(), enterVr: () => void this.enterVr() },
        talk: { send: (text) => this.hear(text), toggleMicrophone: () => void this.toggleMicrophone() },
        panel: { forget: (id) => this.forget(id), forgetEverything: () => this.forgetEverything(), forgetTalk: () => this.letGo(), fetch: (name) => void this.storeroom.fetch(name), flip: (name, on) => this.change({ [name]: on }), tune: (name, volume) => this.change({ [name]: volume }), enterVr: () => void this.enterVr() },
        turn: (left, up) => this.turnBy(left * TURN_STEP, up * TILT_STEP),
      },
      { name: this.books.book.name, megabytes: this.abilities.megabytesToTalk, practice: practice !== null },
      this.settings,
    );
    this.offers = new Offers(this.abilities, this.overlay.notice);
    this.hasHeadset = headset;
    this.toPractice = practice;
    this.calmDown();
  }

  async start(): Promise<void> {
    const { graphics, stage, overlay } = this;
    const canvas = graphics.renderer.domElement;
    canvas.setAttribute('role', 'img');
    this.root.replaceChildren(h('main', { class: 'sight' }, canvas, overlay.element));
    this.watchGraphics(canvas);
    new Controls(canvas, this.controls(), () => this.settings.letters);
    addEventListener('resize', () => this.fit());
    visualViewport?.addEventListener('resize', () => this.fit());
    visualViewport?.addEventListener('scroll', () => layOut(inSight()));
    window.addEventListener('storage', (change) => {
      this.books.reread(change.key);
      const what = changedElsewhere(change);
      if (what === 'forgotten') this.letGoToo();
      else if (what === 'continued') this.follow();
    });
    document.addEventListener('visibilitychange', () => this.sound?.pause(document.hidden && !this.headset.present));
    this.fit();
    this.showBook(this.books.book);
    overlay.panel.showTalk(loadDiary(this.shelf));
    this.showAbilities();
    this.refresh();
    // Puts everything where the first picture will show it.
    this.step(FIRST_STEP);
    const prepared = stage.prepare();
    this.sculpted = Promise.all([carve(graphics.quality.detail), prepared]).then(([carvings]) => stage.populate(carvings, () => this.headset.rest()));
    this.sculpted.catch((error: unknown) => {
      console.error('Mossback could not be sculpted.', error);
      overlay.notice.show('Something went wrong while shaping the island. Reload the page to try again.', PROBLEM_SECONDS);
    });
    void this.abilities.recall();
    void this.storeroom.look();
    await prepared;
    this.last = performance.now();
    graphics.renderer.setAnimationLoop(this.frame);
    // Not before, because a headset brings a clock of its own, and nothing would be drawn by it yet.
    if (this.hasHeadset) overlay.offerVr();
    void this.timeline.tween(FADE_SECONDS, (t) => (stage.pipeline.fade.value = 1 - t));
  }

  /** Graphics cards run out of room, reset and get swapped. The island comes back when they do. */
  private watchGraphics(canvas: HTMLCanvasElement): void {
    let withdraw = (): void => undefined;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.graphics.gaveUp();
      canvas.style.visibility = 'hidden';
      withdraw = this.overlay.notice.offer('The graphics card stopped drawing. The island should come back in a moment. If it does not, reload the page.', { label: 'Reload the page', act: () => location.reload() }, PROBLEM_SECONDS);
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.graphics.recover(this.stage);
      canvas.style.visibility = '';
      withdraw();
    });
  }

  // The first few minutes

  private async chooseToSpeak(): Promise<void> {
    const sound = await this.openSound();
    if (!sound) {
      this.explain(NO_SOUND);
      return;
    }
    try {
      await this.ears.start(sound.context);
    } catch (error) {
      this.explain(whyNoMicrophone(error));
      return;
    }
    this.overlay.title.listening();
    this.landing ??= this.views.descend();
    void this.abilities.fetchAll(FOR_TALKING);
  }

  private async chooseToType(): Promise<void> {
    await this.openSound();
    if (this.state !== 'asleep') return;
    this.landing ??= this.views.descend();
    this.overlay.title.leave();
    this.overlay.showTalk(true);
    this.suggest(['Hello?']);
    this.overlay.talk.focus();
  }

  /** Says what went wrong where the visitor is looking: on the title while it is there. */
  private explain(problem: string): void {
    const { title, notice } = this.overlay;
    if (title.open) title.explain(problem);
    else notice.show(problem, PROBLEM_SECONDS);
  }

  /** The microphone is asked for first, because nobody can answer a question on a screen they are no longer looking at. */
  private async enterVr(): Promise<void> {
    const sound = await this.openSound();
    if (sound && !this.ears.open) {
      await this.ears.start(sound.context).catch((error: unknown) => console.warn('Going in without a microphone.', error));
      if (this.ears.open) void this.abilities.fetchAll(FOR_TALKING);
    }
    try {
      await this.headset.enter(HEADSET_SHARPNESS[this.graphics.quality.name]);
    } catch (error) {
      console.warn('The headset stayed dark.', error);
      this.explain(error instanceof DOMException && error.name === 'SecurityError' ? PRESS_AGAIN : NO_ANSWER);
      return;
    }
    if (this.sound) this.sound.speaker.surround = true;
    if (this.state === 'asleep') {
      this.suggest(['Hello?']);
      this.headset.say('Say hello.');
    }
    if (this.overlay.panel.isOpen) this.overlay.panel.close();
    // Nobody should be flown about while wearing a headset.
    this.views.still = true;
    this.landing ??= this.views.descend();
  }

  private returnToScreen(): void {
    // Whatever the thumbstick was doing ends with the session.
    this.walker.steer(this.steering);
    if (this.sound) this.sound.speaker.surround = false;
    this.calmDown();
    this.fit();
    this.stage.catchUp();
  }

  private async wake(): Promise<void> {
    if (this.state !== 'asleep' || !this.sculpted) return;
    this.state = 'waking';
    // Before the title goes, so that whoever pressed its button gets the keyboard back afterwards.
    this.overlay.showTalk(false);
    this.overlay.title.leave();
    this.overlay.herald.tell(SHAKING);
    this.suggest([]);
    this.headset.settle();
    this.books.keep(arrive(this.books.book, Date.now()));
    this.landing ??= this.views.descend();
    try {
      await Promise.all([this.sculpted, this.landing]);
    } catch {
      // `start` has already told the visitor that there is nobody to wake.
      return;
    }
    const { stage, timeline, walker, views } = this;
    await awaken({ stage, timeline, walker, views, ambience: this.sound?.ambience ?? null, score: this.sound?.score ?? null });
    this.state = 'awake';
    this.refresh();
    this.suggest([]);
    this.overlay.showTalk(true);
    const kind = this.toPractice ?? this.first.map(practiceIn).find((asked) => asked !== null) ?? null;
    await (kind && !this.first.some(isGrave) ? this.practice.begin(kind) : this.conversation.greet(this.first));
  }

  // Talking

  /** `spoken` is null for something that was typed. */
  private hear(said: string, spoken: Span | null = null): void {
    const whole = this.practice.completing(said);
    const text = isGrave(whole) && !isGrave(said) ? whole : said;
    const needsHelp = isGrave(text);
    if (needsHelp) this.offerHelp();
    this.remarks = 0;
    // An answer is measured and nothing else, and a screen reader would talk into it.
    if (this.state === 'awake' && !needsHelp && this.practice.hear({ text, spoken })) {
      if (this.practice.listening) this.stage.creature?.act('nod');
      return;
    }
    if (spoken) this.overlay.herald.tell(`You said: ${said}`);
    if (this.state !== 'awake') {
      this.first = [...this.first, text];
      void this.wake();
      return;
    }
    this.tried = new Set([...this.tried, text]);
    const kind = needsHelp ? null : practiceIn(text);
    void (kind ? this.practice.begin(kind) : this.conversation.hear(text));
  }

  // Practicing

  private showPractice(view: PracticeView | null): void {
    const { overlay, sound, practice } = this;
    const isListening = view?.state === 'listening';
    overlay.practice.show(view);
    overlay.talk.expectAnswers(view !== null && view.state !== 'review');
    this.ears.speech = isListening;
    sound?.room.speaking(isListening);
    if (isListening) overlay.herald.tell('Your turn. Speak or type your answer, and then choose “I am done”.');
    if (view?.state === 'review') overlay.herald.tell('The results are in the region called Practice.');
    this.suggest(view ? practice.choices : hintsFor(this.world, this.tried, Math.random));
  }

  /** Changes the sky without a word, because somebody is speaking. */
  private light(wishes: readonly Wish[]): void {
    if (wishes.length === 0) return;
    this.world = applyAll(this.world, wishes);
    this.refresh();
  }

  /** A voice, but no way yet to know what it said. */
  private hearNoise(): void {
    if (this.state === 'asleep') void this.wake();
    else if (this.state === 'awake' && !this.practice.active) this.overlay.notice.show('The turtle heard you, but is still learning to understand speech. Type your answer for now.');
  }

  private company(): Company {
    return {
      book: () => this.books.book,
      world: () => this.world,
      helpers: () => this.abilities.helpers(),
      keep: (book) => this.books.keep(book),
      grant: (wishes) => void this.grant(wishes),
      feel: (feeling) => this.stage.creature?.feel(feeling),
      act: (gesture) => this.stage.creature?.act(gesture),
      say: (sentences) => {
        const show = (sentence: string): void => this.show(sentence);
        return this.sound ? this.sound.speaker.say(sentences, this.abilities.speak, show) : sayQuietly(sentences, this.timeline, show);
      },
      sing: async () => {
        this.stage.creature?.feel('sleepy');
        if (this.sound) this.show(SONG);
        await this.sound?.sing();
      },
      showVisitor: (text) => {
        this.sound?.speaker.hush();
        [this.overlay.captions, this.headset].forEach((place) => place.hear(text));
        this.suggest([]);
      },
      quiet: () => {
        [this.overlay.captions, this.headset].forEach((place) => place.settle());
        this.refresh();
        if (this.overlay.notice.helping) return;
        if (this.practice.active) {
          this.suggest(this.practice.choices);
          return;
        }
        const { waitingForName, waitingForAnswer } = this.conversation;
        this.suggest(waitingForName ? ['I would rather not say'] : waitingForAnswer ? HEAVY_OR_NOT : hintsFor(this.world, this.tried, Math.random));
        if (!waitingForAnswer) void this.timeline.wait(OFFER_AFTER_SECONDS).then(() => this.conversation.talking || this.practice.active || this.offers.make(this.sound !== null));
      },
      offerHelp: () => this.offerHelp(),
      puzzled: () => this.offers.puzzled(),
      forgotten: (rest) => {
        forgetDiary(this.shelf, rest);
        this.overlay.panel.showTalk(rest);
        this.wipe();
      },
      noted: (history) => {
        saveDiary(this.shelf, history);
        this.overlay.panel.showTalk(history);
      },
    };
  }

  /** Puts words where they can be read, on the screen and in the headset. */
  private show(sentence: string): void {
    [this.overlay.captions, this.headset].forEach((place) => place.say(sentence));
  }

  /** The numbers come before waking up, before any answer, and before whatever was open. Until they are put away, nothing else asks for attention. */
  private offerHelp(): void {
    this.practice.leave();
    if (this.overlay.panel.isOpen) this.overlay.panel.close();
    this.overlay.notice.help();
    this.world = hush(this.world);
    this.refresh();
    this.suggest([]);
  }

  /** Makes wishes come true. */
  private async grant(wishes: readonly Wish[]): Promise<void> {
    const text = wishes.find((w) => w.kind === 'write')?.text;
    // The stars trace the letters of a font, which has to be here first.
    if (text) await document.fonts.load(STAR_FONT, text).catch((error: unknown) => console.warn('Writing in a different hand.', error));
    const trees = Math.min(wishes.filter((w) => w.kind === 'grow').length, MAX_SAPLINGS - this.world.saplings);
    if (trees > 0) this.guide.plant(trees, this.keepsakes.places);
    const visit = wishes.find((w) => w.kind === 'visit');
    if (visit) this.guide.visit(visit.place, this.headset);
    const trip = wishes.find((w) => w.kind === 'travel');
    if (trip && trip.realm !== this.world.realm) this.guide.setOut(this.world.realm, trip.realm);
    if (wishes.some((w) => w.kind === 'summon' && w.wonder === 'whale' && w.on)) void this.guide.watchWhale();
    const before = describeWorld(this.world);
    this.world = applyAll(this.world, wishes);
    this.refresh();
    const now = describeWorld(this.world);
    if (now !== before) this.overlay.herald.tell(`Around you now: ${now}.`);
  }

  // What is remembered

  private showBook(book: Book): void {
    this.keepsakes.show(book.memories);
    this.overlay.panel.showBook(book);
    this.overlay.title.greet(book.name);
  }

  private forget(id: string): void {
    const { book } = this.books;
    this.letGo();
    this.books.keep({ ...book, memories: book.memories.filter((m) => m.id !== id) });
  }

  private forgetEverything(): void {
    this.letGo();
    this.clearStars();
    this.books.keep(emptyBook);
  }

  /** What was written in the stars is often a name. */
  private clearStars(): void {
    this.world = apply(this.world, { kind: 'write', text: '' });
    this.refresh();
  }

  /** Something was forgotten from outside the conversation, so the conversation has to let go of it too. */
  private letGo(): void {
    this.sound?.speaker.hush();
    this.practice.leave();
    this.conversation.forget();
  }

  /** Another tab let go of something. What is still kept there is all that is left here as well. */
  private letGoToo(): void {
    const rest = loadDiary(this.shelf);
    this.sound?.speaker.hush();
    this.practice.leave();
    this.conversation.letGo(rest);
    this.overlay.panel.showTalk(rest);
    this.wipe();
  }

  /** Another tab went on with the conversation. */
  private follow(): void {
    const history = loadDiary(this.shelf);
    this.conversation.follow(history);
    this.overlay.panel.showTalk(history);
  }

  /** Nothing that was said stays on a screen. */
  private wipe(): void {
    this.tried = new Set();
    [this.overlay.captions, this.overlay.herald, this.headset].forEach((place) => place.clear());
  }

  // Things to download

  private showAbilities(): void {
    this.overlay?.panel.showAbilities(this.storeroom.view());
  }

  private async toggleMicrophone(): Promise<void> {
    if (this.ears.open) {
      this.ears.stop();
      return;
    }
    const sound = await this.openSound();
    if (!sound) {
      this.explain(NO_SOUND);
      return;
    }
    try {
      await this.ears.start(sound.context);
    } catch (error) {
      this.explain(whyNoMicrophone(error));
      return;
    }
    if (this.abilities.stateOf('hearing') === 'ready') return;
    this.overlay.notice.show(`Learning to hear takes one download of ${MODELS.hearing.megabytes} MB. Type until it is here.`);
    void this.abilities.fetchAll(FOR_TALKING);
  }

  private openSound(): Promise<Sound | null> {
    return this.soundSystem().catch((error: unknown) => {
      console.warn('There will be no sound.', error);
      return null;
    });
  }

  private change(changed: Partial<Settings>): void {
    this.settings = { ...this.settings, ...changed };
    saveSettings(this.shelf, this.settings);
    this.sound?.room.mute(!this.settings.sound);
    this.sound?.room.setVolumes(this.settings);
    this.overlay.captions.setVisible(this.settings.captions);
    this.overlay.showButtons(this.settings.buttons);
    this.calmDown();
  }

  private calmDown(): void {
    this.views.still = this.stage.gentle = this.settings.stillness;
  }

  // Moving about

  private controls(): ControlEvents {
    return {
      look: (dx, dy) => {
        // On the ground the world follows the finger exactly.
        const perPixel = this.views.flying ? ORBIT_SPEED : (this.camera.fov * Math.PI) / 180 / inSight().height;
        this.lookAround(dx * perPixel, dy * perPixel);
      },
      gaze: (gaze) => (this.gaze = gaze),
      tap: (x, y) => this.touch(x, y),
      hover: (x, y) => this.hover(x, y),
      zoom: (factor) => this.views.flying && this.views.zoom(factor),
      steer: (steering) => {
        this.steering = steering;
        this.walker.steer(steering);
      },
    };
  }

  /** Turns the visitor's head, or carries them round the island when they are floating outside it. */
  private lookAround(left: number, up: number): void {
    (this.views.flying ? this.views : this.walker).look(left, up);
  }

  /** One press of a button turns by a fixed amount: smoothly, or at once for people who get dizzy. */
  private turnBy(left: number, up: number): void {
    if (this.settings.stillness) {
      this.lookAround(left, up);
      return;
    }
    let turned = 0;
    void this.timeline.tween(STEP_SECONDS, (share) => {
      this.lookAround(left * (share - turned), up * (share - turned));
      turned = share;
    });
  }

  private lineThrough(px: number, py: number): Vector3 {
    const { camera } = this;
    // Measured on the picture itself. While a keyboard covers the page, browsers disagree about where the page begins.
    const { left, top, width, height } = this.graphics.renderer.domElement.getBoundingClientRect();
    return new Vector3(((px - left) / width) * 2 - 1, 1 - ((py - top) / height) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
  }

  /** What can be touched along a line of sight. Before Mossback wakes, only the ground. */
  private seek(eye: Vector3, direction: Vector3): Target | null {
    const awake = this.state === 'awake';
    return targetAlong(eye, direction, {
      head: (awake && this.stage.creature?.gazePoint()) || null,
      memoryAlong: (from, towards) => (awake ? this.keepsakes.along(from, towards) : null),
    });
  }

  private choose(target: Target): void {
    // Whoever is speaking should not be spoken to.
    if (this.practice.busy && (target.kind === 'head' || target.kind === 'memory')) return;
    if (target.kind === 'head') void this.conversation.touched();
    else if (target.kind === 'memory') void this.conversation.recall(target.memory);
    else if (target.kind === 'water') {
      this.stage.pond.touch(target.x, target.z);
      this.sound?.ambience.step('water');
    } else this.walker.walkTo(target.x, target.z);
  }

  private touch(px: number, py: number): void {
    const target = this.seek(this.camera.position, this.lineThrough(px, py));
    if (target && (target.kind === 'head' || !this.views.flying)) this.choose(target);
  }

  private hover(px: number, py: number): void {
    const target = this.views.flying ? null : this.seek(this.camera.position, this.lineThrough(px, py));
    this.keepsakes.highlight(target?.kind === 'memory' ? target.memory.id : null);
    this.graphics.renderer.domElement.classList.toggle('over-memory', target?.kind === 'memory' || target?.kind === 'head');
  }

  private fit(): void {
    const sight = inSight();
    layOut(sight);
    // A headset decides its own size.
    if (this.headset.present) return;
    this.views.fit(this.camera, sight.width, sight.height);
    this.graphics.resize(this.stage);
    const { fov, aspect } = this.camera;
    this.stage.stars.widest = Math.min(WIDEST, 1.7 * Math.atan(Math.tan((fov * Math.PI) / 360) * aspect));
  }

  // Every frame

  private readonly frame = (now: number): void => {
    const { graphics, headset, stage } = this;
    const passed = Math.max(0, (now - this.last) / 1000);
    this.last = now;
    if (!headset.present && graphics.keepPace(passed)) graphics.resize(stage);
    if (headset.present) headset.keepPace(passed);
    stepsOf(passed).forEach((dt) => this.step(dt));
    this.listen();
    if (headset.present) graphics.renderForHeadset(headset.camera, stage, headset.blind);
    else graphics.render(this.camera, stage);
  };

  private step(dt: number): void {
    this.move(dt);
    this.live(dt);
  }

  private move(dt: number): void {
    const { steering, gaze, views, walker, headset } = this;
    this.timeline.update(dt);
    if (!headset.present && (gaze.left !== 0 || gaze.up !== 0)) this.lookAround(gaze.left * TURN_SPEED * dt, gaze.up * TILT_SPEED * dt);
    if (headset.present) headset.update(dt, { walker, outside: this.world.view === 'fly', shaking: views.shake });
    else if (!views.flying) walker.update(dt);
    else {
      if (steering.side) views.look(-steering.side * dt * 0.9, 0);
      if (steering.forward) views.zoom(1 - steering.forward * dt * 0.7);
    }
    views.update(dt, this.world.view === 'fly', walker, this.camera);
  }

  private live(dt: number): void {
    const { stage, sound, views, world, headset } = this;
    const [camera, eye] = headset.present ? [headset.camera, headset.eye] : [this.camera, this.camera.position];
    const { creature } = stage;
    if (creature) {
      if (this.state === 'awake') creature.stance = world.view === 'fly' ? 'swimming' : 'listening';
      creature.voice = sound?.speaker.level ?? 0;
    }
    if (this.state === 'awake') {
      views.shake = stage.passage.depth * PASSAGE_SHAKE;
      if (sound) sound.ambience.rumble = stage.passage.depth * PASSAGE_RUMBLE;
    }
    camera.updateMatrixWorld();
    stage.seenThroughLenses(headset.present ? headset.detail : null);
    stage.update(dt, world, eye);
    this.keepsakes.update(dt);
    sound?.update(dt, {
      air: stage.air, world, night: stage.env.uniforms.uStars.value, moving: views.flying ? 1 : 0.25, camera,
      mouth: creature?.gazePoint() ?? eye,
    });
  }

  private listen(): void {
    const { ears, overlay, sound } = this;
    ears.covered = this.state === 'waking' || (sound?.speaker.speaking ?? false);
    if (this.state === 'asleep') overlay.title.setLevel(ears.level);
    const [ear, learned] = [this.earState(), this.abilities.shareOf('hearing')];
    if (overlay.talking) {
      overlay.talk.setLevel(ears.level);
      overlay.talk.setEar(ear, learned);
    }
    if (this.practice.active) overlay.practice.setEar(ear, learned);
    this.headset.tell(noteFor(ear, learned));
    this.headset.pin(overlay.notice.helping);
    this.remark();
  }

  private earState(): EarState {
    if (!this.ears.open) return 'off';
    if (this.abilities.stateOf('hearing') !== 'ready') return 'learning';
    if (this.ears.covered) return 'covered';
    return this.hearingNow ? 'hearing' : 'listening';
  }

  /** Breaks a long silence, a few times at most. */
  private remark(): void {
    const { conversation, overlay } = this;
    if (this.state !== 'awake' || this.remarks >= MOST_REMARKS || this.practice.active || conversation.talking || conversation.waitingForAnswer) return;
    if (overlay.panel.isOpen || overlay.talk.composing || overlay.notice.helping) return;
    if (Date.now() - conversation.lastWords < IDLE_SECONDS * 1000 * (this.remarks + 1)) return;
    this.remarks++;
    void conversation.idle();
  }

  /** Describes the picture for anyone who cannot see it. */
  private refresh(): void {
    this.graphics.renderer.domElement.setAttribute('aria-label', describePicture(this.world, this.state === 'awake'));
  }

  private suggest(hints: readonly string[]): void {
    this.overlay.talk.setHints(hints);
    this.headset.suggest(hints);
  }
}
