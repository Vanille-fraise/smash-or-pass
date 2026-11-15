export const SWIPE_THRESHOLD_PX = 120;
export const SWIPE_THRESHOLD_CARD_WIDTH_RATIO = 0.28;
export const PHONE_SWIPE_MAX_WIDTH_PX = 768;
export const PUBLIC_DECK_STARTUP_TIMEOUT_MS = 8000;
// Nav bar brand logo edge length in px (square). The dev tuning panel's
// throwable Logo Size slider steers it live through the --logo-size CSS var and
// writes the tuned value back here on "Set as default".
export const LOGO_SIZE_PX = 48;
// Before measurement, allow for the logo plus TopNav's vertical padding.
export const NAVBAR_OUTER_HEIGHT = `var(--navbar-outer-height, calc(${LOGO_SIZE_PX}px + 1.5rem))`;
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
export const GRAB_BUBBLE_SCALE = 1.0649;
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
// Device-tilt driver (phone viewports): the phone rotation at which the card
// body saturates. On phone this is BOTH the saturation angle and the card's own
// max tilt, so the card counter-rotates 1:1 with the phone and appears "frozen
// in space". The parallax slope is STRENGTH_HOVER * PARALLAX_SHIFT_X / sat
// (= 3.2 / sat) and its peak coincides with max card tilt at psi = sat, so a
// larger sat softens the parallax per degree and widens the card's tilt range
// together. Desktop hover is unaffected: it keeps DEFAULT_MOTION_PARAMS.maxTilt.
export const DEVICE_TILT_SATURATION_DEG = 10;
// If the phone is held truly still (absolute orientation drift stays under
// STILL_EPS_DEG over the window) for STILL_RECAL_MS while the current tilt is
// above STILL_DEADZONE (normalized), re-capture the neutral pose so the card
// eases back to flat. STILL_EPS_DEG is the max drift over the window that still
// counts as still, not a per-event delta, so gentle tilting never re-centers.
export const DEVICE_TILT_STILL_RECAL_MS = 3000;
export const DEVICE_TILT_STILL_EPS_DEG = 1;
export const DEVICE_TILT_STILL_DEADZONE = 0.05;
// Shake-to-reset: a single rapid back-and-forth — a fast swing above
// SHAKE_MIN_SPEED_DEG_S followed within SHAKE_WINDOW_MS by a fast swing in the
// opposite direction — snaps the card flat and suppresses tilting for
// SHAKE_COOLDOWN_MS so the user can reposition the phone, then re-captures the
// neutral pose from wherever it has settled. Derived from the same
// deviceorientation stream (no separate devicemotion permission needed).
export const DEVICE_TILT_SHAKE_MIN_SPEED_DEG_S = 150;
export const DEVICE_TILT_SHAKE_WINDOW_MS = 500;
export const DEVICE_TILT_SHAKE_COOLDOWN_MS = 1500;
// Ambient page background (DynamicBackground). The brand purple is the default so
// every page with no list to derive a color from still reads as the app's own.
export const DEFAULT_BACKGROUND_COLORS = ["#561289", "#240850"];
// Gradients cannot be interpolated by CSS, so a palette change is blended frame by
// frame over this long. The spots keep their place and the drift keeps its phase:
// only the colors move.
export const AMBIENT_COLOR_TRANSITION_MS = 600;
// How long a departing screen's palette stays on screen before the default takes
// over. Long enough for the arriving screen to claim (or reserve) the background
// first, so navigation never passes through the default on its way somewhere else.
export const AMBIENT_RELEASE_GRACE_MS = 120;
// Enhancement progress estimate for the card-image pipeline. Measured on a real
// Modal L4 (local-work/bench/20261023-182008/report.json): a fixed ~23.5 s cold
// cost that every list pays identically (~12 s of scheduling queue + container
// boot, ~11.6 s of model load), plus a marginal ~0.38 s per card now that the
// source fetches and R2 uploads overlap with the GPU. STARTUP adds ~6.5 s of slack
// for the presign, the /accept call, per-row persistence and the 4-5 s of poll
// quantization that this clock covers but the pipeline measurement does not;
// PER_CARD carries the remaining headroom. Together they land within ~1 s of the
// observed wall clock at 3, 20 and 100 cards. The card count over-counts a
// re-verify, because the pipeline skips cards whose images are already `ready`
// (src/lib/cardImagePipeline.ts), so that bar can finish low and snap away -
// acceptable for an estimate, and a first creation run is exact.
export const ENHANCE_ESTIMATE_STARTUP_MS = 30_000;
export const ENHANCE_ESTIMATE_PER_CARD_MS = 450;
// Only a real `verified` status means done, so the fill parks just short of full
// and leaves with the indicator instead of sitting at 100% while cards process.
export const ENHANCE_PROGRESS_CAP = 0.95;
// Must match the .barFill/.ringArc transition duration in ModerationStatus.module.css.
export const ENHANCE_PROGRESS_TICK_MS = 200;
