import type { BandId } from '../content/types';

export type Language = 'hi' | 'en';
export type Who = 'mummy' | 'papa' | 'grandparent' | 'sibling' | 'other';
export type Enjoyment = 'happy' | 'neutral' | 'sad';
export type LevelFit = 'easy' | 'right' | 'hard';
export type SkipReason = 'no_time' | 'not_interested' | 'missing_items' | 'forgot' | 'other';
export type EventName =
  | 'onboarding_completed'
  | 'game_viewed'
  | 'audio_played'
  | 'phone_down_started'
  | 'phone_down_completed'
  | 'play_logged'
  | 'feedback_submitted'
  | 'busy_sos_opened'
  | 'calm_corner_opened'
  | 'share_card_sent'
  | 'reminder_opened'
  | 'level_changed';

export const POLICY_VERSION = '2026-11';

// Must match Supabase → Authentication → Email → Minimum password length.
export const MIN_PASSWORD = 8;

export interface Account {
  id: string;
  email: string;
  /** Joined with Google and has never used a PlayGrow password. */
  googleOnly?: boolean;
}

export interface Profile {
  id: string;
  displayName: string;
  language: Language;
  reminderTime: string;
  /** Optional WhatsApp number in international form, such as +919876543210. */
  phone?: string | null;
}

export interface Child {
  id: string;
  nickname: string;
  birthYear: number;
  birthMonth: number;
  band: BandId;
  createdAt: string;
}

export interface Play {
  id: string;
  childId: string;
  day: number;
  gameId: string;
  playedOn: string;
  version: 'full' | 'short';
  who: Who | null;
  enjoyment: Enjoyment | null;
  levelFit: LevelFit | null;
  note: string | null;
}

export interface Feedback {
  who: Who | null;
  enjoyment: Enjoyment | null;
  levelFit: LevelFit | null;
  note: string | null;
}

export interface NewChild {
  nickname: string;
  birthYear: number;
  birthMonth: number;
  band: BandId;
}

export interface ConsentState {
  consented: boolean;
  researchOptIn: boolean;
}

export interface ConsentInput {
  isAdult: true;
  isParentOrGuardian: true;
  pilotResearch: boolean;
}

/** Everything the app needs from a backend. Two implementations: Supabase and in-browser demo. */
export interface Store {
  readonly mode: 'live' | 'demo';
  getAccount(): Promise<Account | null>;
  onAccountChange(cb: (account: Account | null) => void): () => void;
  signUp(input: {
    email: string;
    password: string;
    displayName: string;
  }): Promise<{ needsEmailConfirm: boolean }>;
  signIn(input: { email: string; password: string }): Promise<void>;
  /**
   * Leaves for Google's screen and returns to /welcome. There is no separate sign-up:
   * a new parent gets an account, and one with the same email keeps theirs.
   */
  signInWithGoogle(): Promise<void>;
  sendPasswordReset(email: string): Promise<void>;
  /** Sends a fresh confirmation link to a parent who hasn't confirmed their email yet. */
  resendConfirmation(email: string): Promise<void>;
  /** Sets a new password for the signed-in parent (used after a reset link). */
  updatePassword(password: string): Promise<void>;
  /** Changes the password of a signed-in parent who knows the current one. Signs out other devices. */
  changePassword(input: { currentPassword: string; newPassword: string }): Promise<void>;
  signOut(): Promise<void>;

  getProfile(): Promise<Profile | null>;
  updateProfile(patch: Partial<Omit<Profile, 'id'>>): Promise<void>;
  getConsentState(): Promise<ConsentState>;
  recordConsent(input: ConsentInput): Promise<void>;
  /** Appends a new consent row with the parent's latest research choice. */
  setResearchOptIn(optIn: boolean): Promise<void>;

  /** Which surveys this parent has already answered. */
  listSurveys(): Promise<string[]>;
  submitSurvey(kind: string, answers: Record<string, unknown>): Promise<void>;

  listChildren(): Promise<Child[]>;
  addChild(input: NewChild): Promise<Child>;
  renameChild(id: string, nickname: string): Promise<void>;
  removeChild(id: string): Promise<void>;

  listPlays(): Promise<Play[]>;
  logPlay(input: {
    /** Optional client-made id, so a game finished offline keeps its id when synced. */
    id?: string;
    childId: string;
    day: number;
    gameId: string;
    playedOn: string;
    version: 'full' | 'short';
  }): Promise<Play>;
  saveFeedback(playId: string, feedback: Feedback): Promise<void>;
  logSkip(input: { childId: string; skippedOn: string; reason: SkipReason }): Promise<void>;

  track(name: EventName, props?: Record<string, string | number | boolean>): void;
  exportData(): Promise<unknown>;
  deleteAccount(): Promise<void>;
  /** Aggregate pilot numbers. Founders only (checked in the database). */
  pilotSummary(): Promise<Record<string, unknown>>;
  /** Anonymous plays and surveys of research opt-ins. Founders only. */
  pilotExport(): Promise<{ plays: Record<string, unknown>[]; surveys: Record<string, unknown>[] }>;
}

export class UserFacingError extends Error {}
