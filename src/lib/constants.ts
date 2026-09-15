export const SWIPE_THRESHOLD_PX = 120;
export const SWIPE_THRESHOLD_CARD_WIDTH_RATIO = 0.28;
export const PHONE_SWIPE_MAX_WIDTH_PX = 768;
export const ROTATION_MAX_DEG = 15;
export const ANIMATION_DURATION_MS = 220;
export const SWIPE_ANIMATION_MAX_DURATION_MS = 520;
export const SWIPE_ANIMATION_DISTANCE = 1000;
export const SWIPE_ANIMATION_MIN_SPEED_PX_PER_MS =
  SWIPE_ANIMATION_DISTANCE / ANIMATION_DURATION_MS;
export const SWIPE_SPEED_REFERENCE_SCREEN_WIDTH_PX = 1920;
export const SWIPE_SPEED_BASE_MULTIPLIER = 1;
export const SWIPE_SPEED_MAX_SLOWDOWN_HEIGHT_WIDTH_RATIO = 3;
export const SWIPE_SPEED_MAX_SLOWDOWN_RATIO = 0.8;
export const SWIPE_EXIT_PADDING_RATIO = 0.12;
export const STAMP_DURATION_MS = 290;
export const STAMP_OFFSET_PX = 50;
export const ROTATION_REFERENCE_DISTANCE_PX = 200;
export const DRAG_INTENSITY_REFERENCE_DISTANCE_PX = 300;
export const DRAG_VELOCITY_MAX_PX_PER_MS = 1.8;
// Bubbly grab pop: the card body scale eases to this while the card is held
// (pointer down) and settles back to 1 on release.
export const GRAB_BUBBLE_SCALE = 1.1;
// Press-and-hold to drag (list editor on touch): a card must be held still for
// HOLD_DURATION_MS before it lifts and becomes draggable, so a finger that
// starts on a card can still scroll the grid. Movement beyond the tolerance
// during the hold is treated as a scroll and aborts the drag.
export const HOLD_DURATION_MS = 500;
export const HOLD_DRAG_TOLERANCE_PX = 8;
// Little bump that pops the card past its grabbed scale the instant the hold
// completes, then settles back, paired with a short haptic vibration.
export const HOLD_BUMP_OVERSHOOT = 1.06;
export const HOLD_BUMP_MS = 140;
export const HOLD_VIBRATE_MS = 12;
export const STACKED_CARD_REST_SCALE = 0.98;
export const STACKED_CARD_FULL_SCALE = 1;
export const SWIPE_PROGRESS_MIN = 0;
export const SWIPE_PROGRESS_MAX = 1;
export const STACK_DEPTH_THRESHOLD = 2;
export const NOTIFICATION_DURATION_MS = 3000;
