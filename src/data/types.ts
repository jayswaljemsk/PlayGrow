import type { BandId } from '../content/types';
import type { GameFeedback } from '../domain/review';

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

/** Which families a founder counts: tests never count, and recruited ones can stand alone. */
export type Cohort = 'unsorted' | 'recruited' | 'test';
export type ResultScope = 'all' | 'recruited';
export type AdminRecordAction = 'whatsapp_opened' | 'confirmation_email_sent' | 'password_email_sent';

/** What a founder sees of a child: never birth dates, Moment Notes or feedback. */
export interface AdminChild {
  id: string;
  nickname: string;
  band: BandId;
  addedOn: string;
  daysDone: number;
  lastPlayedOn: string | null;
}

export interface AdminFamily {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  language: Language;
  reminderTime: string;
  joinedAt: string;
  emailConfirmed: boolean;
  lastSignInAt: string | null;
  signInMethods: string[];
  consented: boolean;
  research: boolean;
  isAdmin: boolean;
  cohort: Cohort;
  lastContactAt: string | null;
  lastContactKind: string | null;
  children: AdminChild[];
}

export interface AdminLogEntry {
  at: string;
  adminEmail: string | null;
  action: string;
  familyName: string | null;
  detail: string | null;
}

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
  /** The parent's heart: true or false once chosen, empty until then (see isFavourite). */
  favourite?: boolean | null;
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
export type PushPurpose = 'parent' | 'founder';

export interface PushSubscriptionInput {
  purpose: PushPurpose;
  endpoint: string;
  p256dh: string;
  auth: string;
  /** The phone's time zone, e.g. Asia/Kolkata, so reminders arrive at the parent's own time. */
  timeZone: string;
}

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
  setFavourite(playId: string, favourite: boolean): Promise<void>;
  logSkip(input: { childId: string; skippedOn: string; reason: SkipReason }): Promise<void>;

  track(name: EventName, props?: Record<string, string | number | boolean>): void;
  /** Phone notifications for this device: a parent's daily reminder, or a founder's alerts. */
  savePushSubscription(input: PushSubscriptionInput): Promise<void>;
  forgetPushSubscription(purpose: PushPurpose, endpoint: string): Promise<void>;
  /** The devices this account has turned notifications on for. */
  pushSubscriptions(): Promise<{ purpose: PushPurpose; endpoint: string }[]>;
  exportData(): Promise<unknown>;
  deleteAccount(): Promise<void>;
  /** Aggregate pilot numbers. Founders only (checked in the database). */
  /** Founder portal. Everything below is refused unless the caller is a founder. */
  isAdmin(): Promise<boolean>;
  adminFamilies(): Promise<AdminFamily[]>;
  adminSetCohort(familyId: string, cohort: Cohort): Promise<void>;
  /** Logs what a founder did for a family. `kind` says which message or email. */
  adminRecord(familyId: string, action: AdminRecordAction, kind?: string): Promise<void>;
  adminActivity(): Promise<AdminLogEntry[]>;
  pilotSummary(scope?: ResultScope): Promise<Record<string, unknown>>;
  /**
   * Combined family feedback per game id. Founders only. Throws NotSetUpError
   * until the database update that adds it has been run.
   */
  pilotGameFeedback(scope?: ResultScope): Promise<Record<string, GameFeedback>>;
  /** Anonymous plays and surveys of research opt-ins. Founders only. */
  pilotExport(
    scope?: ResultScope,
  ): Promise<{ plays: Record<string, unknown>[]; surveys: Record<string, unknown>[] }>;
}

export class UserFacingError extends Error {
  /** When the server asked to wait before trying again, how many seconds. */
  readonly retryAfterSeconds?: number;

  constructor(message: string, retryAfterSeconds?: number) {
    super(message);
    if (retryAfterSeconds !== undefined) this.retryAfterSeconds = retryAfterSeconds;
  }
}

/** A founder feature whose database update hasn't been run yet. */
export class NotSetUpError extends UserFacingError {}
