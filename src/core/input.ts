export interface IntentState {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  firing: boolean;
  dash: boolean;
  skill: boolean;
  ultimate: boolean;
  pause: boolean;
  pointerNdcX: number;
  pointerNdcY: number;
  usingPointerAim: boolean;
}

export class InputController {
  readonly intent: IntentState = {
    moveX: 0,
    moveY: 0,
    aimX: 0,
    aimY: 1,
    firing: false,
    dash: false,
    skill: false,
    ultimate: false,
    pause: false,
    pointerNdcX: 0,
    pointerNdcY: 0,
    usingPointerAim: true,
  };

  private keys = new Set<string>();
  private mouseFire = false;
  private dashQueued = false;
  private skillQueued = false;
  private ultQueued = false;
  private pauseQueued = false;
  leftStick = { x: 0, y: 0, active: false };
  rightStick = { x: 0, y: 0, active: false };
  touchDash = false;
  touchSkill = false;
  touchUlt = false;
  touchPause = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  consumeEdges(): void {
    this.intent.dash = this.dashQueued || this.touchDash;
    this.intent.skill = this.skillQueued || this.touchSkill;
    this.intent.ultimate = this.ultQueued || this.touchUlt;
    this.intent.pause = this.pauseQueued || this.touchPause;
    this.dashQueued = false;
    this.skillQueued = false;
    this.ultQueued = false;
    this.pauseQueued = false;
    this.touchDash = false;
    this.touchSkill = false;
    this.touchUlt = false;
    this.touchPause = false;
  }

  sample(): IntentState {
    let mx = 0;
    let my = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my -= 1;
    if (this.leftStick.active) {
      mx = this.leftStick.x;
      my = this.leftStick.y;
    }
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    this.intent.moveX = mx;
    this.intent.moveY = my;

    if (this.rightStick.active) {
      this.intent.usingPointerAim = false;
      const mag = Math.hypot(this.rightStick.x, this.rightStick.y);
      if (mag > 0.18) {
        this.intent.aimX = this.rightStick.x / mag;
        this.intent.aimY = this.rightStick.y / mag;
        this.intent.firing = mag > 0.28;
      } else {
        this.intent.firing = false;
      }
    } else {
      this.intent.usingPointerAim = true;
      this.intent.firing = this.mouseFire;
    }
    return this.intent;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    this.keys.add(e.code);
    if (e.code === 'Space') {
      e.preventDefault();
      this.dashQueued = true;
    }
    if (e.code === 'KeyQ') this.skillQueued = true;
    if (e.code === 'KeyR') this.ultQueued = true;
    if (e.code === 'Escape') this.pauseQueued = true;
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onPointerMove = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.intent.pointerNdcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.intent.pointerNdcY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.onPointerMove(e);
    if (e.pointerType === 'mouse') {
      if (e.button === 0) this.mouseFire = true;
      if (e.button === 2) this.skillQueued = true;
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && e.button === 0) this.mouseFire = false;
  };
}
