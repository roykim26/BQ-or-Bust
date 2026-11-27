export interface InputHandlers {
  canChangeLane: () => boolean;
  onLane: (delta: -1 | 1) => void;
  onPhoto: () => void;
  onPause: () => void;
  onMute: () => void;
  isPhotoActive: () => boolean;
  isEventActive: () => boolean;
  onEventChoice: (index: number) => void;
}

const SWIPE_THRESHOLD_PX = 28;
const LANE_THROTTLE_MS = 110;
const TAP_MAX_MS = 420;

export class InputManager {
  private pointerId: number | null = null;
  private startX = 0;
  private startY = 0;
  private startTime = 0;
  private swiped = false;
  private lastLaneAt = 0;

  constructor(
    private readonly element: HTMLElement,
    private readonly handlers: InputHandlers,
  ) {
    element.addEventListener('pointerdown', this.handlePointerDown);
    element.addEventListener('pointermove', this.handlePointerMove);
    element.addEventListener('pointerup', this.handlePointerUp);
    element.addEventListener('pointercancel', this.handlePointerCancel);
    window.addEventListener('keydown', this.handleKeyDown);
  }

  dispose(): void {
    this.element.removeEventListener('pointerdown', this.handlePointerDown);
    this.element.removeEventListener('pointermove', this.handlePointerMove);
    this.element.removeEventListener('pointerup', this.handlePointerUp);
    this.element.removeEventListener('pointercancel', this.handlePointerCancel);
    window.removeEventListener('keydown', this.handleKeyDown);
  }

  private handlePointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    this.pointerId = event.pointerId;
    this.startX = event.clientX;
    this.startY = event.clientY;
    this.startTime = performance.now();
    this.swiped = false;
    try {
      this.element.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture can fail if the pointer is already released.
    }
  };

  private handlePointerMove = (event: PointerEvent): void => {
    if (this.pointerId !== event.pointerId || this.swiped) return;
    const deltaX = event.clientX - this.startX;
    const deltaY = event.clientY - this.startY;
    if (Math.abs(deltaX) < SWIPE_THRESHOLD_PX) return;
    if (Math.abs(deltaX) < Math.abs(deltaY) * 1.2) return;
    if (this.tryLane(deltaX < 0 ? -1 : 1)) {
      this.swiped = true;
    }
  };

  private handlePointerUp = (event: PointerEvent): void => {
    if (this.pointerId !== event.pointerId) return;
    const elapsed = performance.now() - this.startTime;
    if (!this.swiped && elapsed <= TAP_MAX_MS) {
      this.handleTap(event.clientX);
    }
    this.pointerId = null;
    this.swiped = false;
  };

  private handlePointerCancel = (): void => {
    this.pointerId = null;
    this.swiped = false;
  };

  private handleTap(clientX: number): void {
    if (this.handlers.isPhotoActive()) {
      this.handlers.onPhoto();
      return;
    }
    if (!this.handlers.canChangeLane()) return;
    const rect = this.element.getBoundingClientRect();
    if (rect.width <= 0) return;
    const relativeX = (clientX - rect.left) / rect.width;
    if (relativeX < 0.38) {
      this.tryLane(-1);
    } else if (relativeX > 0.62) {
      this.tryLane(1);
    }
  }

  private tryLane(delta: -1 | 1): boolean {
    const now = performance.now();
    if (now - this.lastLaneAt < LANE_THROTTLE_MS) return false;
    if (!this.handlers.canChangeLane()) return false;
    this.lastLaneAt = now;
    this.handlers.onLane(delta);
    return true;
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement | null;
    if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;

    if (/^[1-9]$/.test(event.key) && this.handlers.isEventActive()) {
      event.preventDefault();
      this.handlers.onEventChoice(Number(event.key) - 1);
      return;
    }

    switch (event.key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        event.preventDefault();
        this.tryLane(-1);
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        event.preventDefault();
        this.tryLane(1);
        break;
      case 'p':
      case 'P':
      case 'Escape':
        event.preventDefault();
        this.handlers.onPause();
        break;
      case 'm':
      case 'M':
        event.preventDefault();
        this.handlers.onMute();
        break;
      default:
        break;
    }
  };
}
