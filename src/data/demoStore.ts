// In-browser store for design work and testing (VITE_DEMO_MODE=true).
// Mirrors the database rules so the app behaves the same as in production.
// Passwords are not checked or stored: demo data never leaves this browser.
import { journeyState } from '../domain/journey';
import { formatEmail, formatName } from '../domain/names';
import { combineGameFeedback } from '../domain/review';
import { ACCOUNT_EXISTS, WRONG_LOGIN } from './friendlyError';
import {
  type Account,
  type AdminFamily,
  type Child,
  type Cohort,
  type Play,
  POLICY_VERSION,
  type Profile,
  type Store,
  UserFacingError,
} from './types';

interface DemoFamily {
  account: Account;
  profile: Profile;
  consents: { policyVersion: string; pilotResearch: boolean; acceptedAt: string }[];
  children: Child[];
  plays: Play[];
  skips: { childId: string; skippedOn: string; reason: string }[];
  surveys?: Record<string, Record<string, unknown>>;
  /** Details only the founder portal shows. Tests set these to stage a family. */
  joinedAt?: string;
  emailConfirmed?: boolean;
  cohort?: Cohort;
  /** Devices with notifications on. Demo mode never sends any. */
  push?: { purpose: 'parent' | 'founder'; endpoint: string }[];
}

interface DemoLog {
  at: string;
  action: string;
  familyEmail: string | null;
  detail: string | null;
}

interface DemoDb {
  families: Record<string, DemoFamily>;
  currentEmail: string | null;
  adminLog?: DemoLog[];
}

const KEY = 'playgrow-demo-v1';
const DEMO_GOOGLE_EMAIL = 'meera@gmail.example';

function load(): DemoDb {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DemoDb;
  } catch {
    /* fall through */
  }
  return { families: {}, currentEmail: null };
}

function save(db: DemoDb) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    /* storage full or blocked: demo keeps working in memory */
  }
}

export function createDemoStore(): Store {
  const db = load();
  const listeners = new Set<(a: Account | null) => void>();
  const emit = () => {
    const a = current()?.account ?? null;
    for (const l of listeners) l(a);
  };
  const current = () => (db.currentEmail ? db.families[db.currentEmail] : undefined);
  const family = () => {
    const f = current();
    if (!f) throw new UserFacingError('Please sign in again.');
    return f;
  };
  const commit = () => save(db);
  const delay = () => new Promise((r) => setTimeout(r, 120));
  /** Browser tests opt in to being a founder, as an entry in the admins table does on the real site. */
  const demoFounder = () => {
    try {
      return localStorage.getItem('playgrow-demo-founder') === '1';
    } catch {
      return false;
    }
  };
  const requireFounder = () => {
    if (!demoFounder()) throw new UserFacingError('This page is for the PlayGrow team only.');
  };
  const familyById = (id: string) => Object.values(db.families).find((f) => f.account.id === id);
  const log = (action: string, familyEmail: string | null, detail: string | null) => {
    db.adminLog = [...(db.adminLog ?? []), { at: new Date().toISOString(), action, familyEmail, detail }];
  };
  const counted = (scope: 'all' | 'recruited') =>
    Object.values(db.families).filter((f) =>
      scope === 'recruited' ? f.cohort === 'recruited' : f.cohort !== 'test',
    );
  const toAdminFamily = (f: DemoFamily): AdminFamily => {
    const contact = [...(db.adminLog ?? [])]
      .reverse()
      .find((l) => l.action === 'whatsapp_opened' && l.familyEmail === f.account.email);
    return {
      id: f.account.id,
      name: f.profile.displayName,
      email: f.account.email,
      phone: f.profile.phone ?? null,
      language: f.profile.language,
      reminderTime: f.profile.reminderTime,
      joinedAt: f.joinedAt ?? new Date().toISOString(),
      emailConfirmed: f.emailConfirmed ?? true,
      lastSignInAt: null,
      signInMethods: f.account.googleOnly ? ['google'] : ['email'],
      consented: f.consents.length > 0,
      research: f.consents.at(-1)?.pilotResearch ?? false,
      isAdmin: false,
      cohort: f.cohort ?? 'unsorted',
      lastContactAt: contact?.at ?? null,
      lastContactKind: contact?.detail ?? null,
      children: f.children.map((c) => {
        const plays = f.plays.filter((p) => p.childId === c.id);
        return {
          id: c.id,
          nickname: c.nickname,
          band: c.band,
          addedOn: c.createdAt.slice(0, 10),
          daysDone: plays.length,
          lastPlayedOn:
            plays
              .map((p) => p.playedOn)
              .sort()
              .at(-1) ?? null,
        };
      }),
    };
  };
  const addFamily = (email: string, displayName: string, googleOnly: boolean) => {
    const id = crypto.randomUUID();
    db.families[email] = {
      account: { id, email, googleOnly },
      profile: {
        id,
        displayName: formatName(displayName) || 'Parent',
        language: 'hi',
        reminderTime: '18:30',
      },
      consents: [],
      children: [],
      plays: [],
      skips: [],
    };
  };
  /** Lets browser tests see how a screen copes when a save fails, as it can with no signal. */
  const failIfAsked = () => {
    if (sessionStorage.getItem('playgrow-demo-fail')) {
      throw new UserFacingError('No internet connection. Please try again.');
    }
  };

  return {
    mode: 'demo',
    async getAccount() {
      return current()?.account ?? null;
    },
    onAccountChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    async signUp({ email, displayName }) {
      await delay();
      const key = formatEmail(email);
      if (db.families[key]) throw new UserFacingError(ACCOUNT_EXISTS);
      addFamily(key, displayName, false);
      // Tests set this to see the "check your email" step a real sign-up shows.
      if (sessionStorage.getItem('playgrow-demo-confirm')) {
        commit();
        return { needsEmailConfirm: true };
      }
      db.currentEmail = key;
      commit();
      emit();
      return { needsEmailConfirm: false };
    },
    // No trip to Google here: it signs in straight away as one fixed Google account.
    async signInWithGoogle() {
      await delay();
      failIfAsked();
      if (!db.families[DEMO_GOOGLE_EMAIL]) addFamily(DEMO_GOOGLE_EMAIL, 'Meera', true);
      db.currentEmail = DEMO_GOOGLE_EMAIL;
      commit();
      emit();
    },
    async signIn({ email }) {
      await delay();
      const key = formatEmail(email);
      if (!db.families[key]) throw new UserFacingError(WRONG_LOGIN);
      db.currentEmail = key;
      commit();
      emit();
    },
    async sendPasswordReset() {
      await delay();
    },
    async resendConfirmation() {
      await delay();
    },
    async signOut() {
      db.currentEmail = null;
      commit();
      emit();
    },
    async getProfile() {
      return current()?.profile ?? null;
    },
    async updateProfile(patch) {
      Object.assign(
        family().profile,
        patch,
        patch.displayName === undefined ? {} : { displayName: formatName(patch.displayName) },
      );
      commit();
    },
    async updatePassword() {
      await delay();
    },
    async changePassword() {
      await delay();
      failIfAsked();
    },
    async getConsentState() {
      const c = current()?.consents ?? [];
      return { consented: c.length > 0, researchOptIn: c[c.length - 1]?.pilotResearch ?? false };
    },
    async setResearchOptIn(optIn) {
      family().consents.push({
        policyVersion: POLICY_VERSION,
        pilotResearch: optIn,
        acceptedAt: new Date().toISOString(),
      });
      commit();
    },
    async listSurveys() {
      return Object.keys(current()?.surveys ?? {});
    },
    async submitSurvey(kind, answers) {
      const f = family();
      f.surveys = { ...f.surveys, [kind]: answers };
      commit();
    },
    async recordConsent({ pilotResearch }) {
      family().consents.push({
        policyVersion: POLICY_VERSION,
        pilotResearch,
        acceptedAt: new Date().toISOString(),
      });
      commit();
    },
    async listChildren() {
      return [...(current()?.children ?? [])];
    },
    async addChild(input) {
      const f = family();
      if (f.consents.length === 0) throw new UserFacingError('Please accept the consent step first.');
      const child: Child = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        ...input,
        nickname: formatName(input.nickname),
      };
      f.children.push(child);
      commit();
      return child;
    },
    async renameChild(id, nickname) {
      const c = family().children.find((x) => x.id === id);
      if (c) c.nickname = formatName(nickname);
      commit();
    },
    async removeChild(id) {
      failIfAsked();
      const f = family();
      f.children = f.children.filter((c) => c.id !== id);
      f.plays = f.plays.filter((p) => p.childId !== id);
      commit();
    },
    async listPlays() {
      return [...(current()?.plays ?? [])];
    },
    async logPlay(input) {
      await delay();
      const f = family();
      const child = f.children.find((c) => c.id === input.childId);
      if (!child) throw new UserFacingError('Child not found.');
      const childPlays = f.plays.filter((p) => p.childId === input.childId);
      const state = journeyState(childPlays, input.playedOn);
      if (input.gameId !== `P-${child.band}-${String(input.day).padStart(2, '0')}`) {
        throw new UserFacingError('This game does not match the child’s age band.');
      }
      if (state.playedToday)
        throw new UserFacingError('Today’s new game is already done. Come back tomorrow!');
      if (input.day !== state.nextDay) throw new UserFacingError(`Day ${input.day} is not open yet.`);
      const play: Play = {
        id: input.id ?? crypto.randomUUID(),
        who: null,
        enjoyment: null,
        levelFit: null,
        note: null,
        ...input,
      };
      f.plays.push(play);
      commit();
      return play;
    },
    async setFavourite(playId, favourite) {
      const p = family().plays.find((x) => x.id === playId);
      if (p) p.favourite = favourite;
      commit();
    },
    async saveFeedback(playId, feedback) {
      const p = family().plays.find((x) => x.id === playId);
      if (p) Object.assign(p, feedback);
      commit();
    },
    async logSkip(input) {
      const f = family();
      if (!f.skips.some((s) => s.childId === input.childId && s.skippedOn === input.skippedOn))
        f.skips.push(input);
      commit();
    },
    track() {
      /* demo: no analytics */
    },
    async savePushSubscription({ purpose, endpoint }) {
      await delay();
      if (purpose === 'founder' && !demoFounder()) throw new UserFacingError('Not allowed');
      const f = family();
      f.push = [
        ...(f.push ?? []).filter((s) => s.endpoint !== endpoint || s.purpose !== purpose),
        { purpose, endpoint },
      ];
      commit();
    },
    async forgetPushSubscription(purpose, endpoint) {
      const f = family();
      f.push = (f.push ?? []).filter((s) => s.endpoint !== endpoint || s.purpose !== purpose);
      commit();
    },
    async pushSubscriptions() {
      return current()?.push ?? [];
    },
    async exportData() {
      failIfAsked();
      const f = family();
      return { exportedAt: new Date().toISOString(), ...f };
    },
    async deleteAccount() {
      const f = family();
      delete db.families[f.account.email];
      db.currentEmail = null;
      commit();
      emit();
    },
    async isAdmin() {
      return demoFounder();
    },
    async adminFamilies() {
      requireFounder();
      failIfAsked();
      log('viewed_families', null, null);
      commit();
      return Object.values(db.families).map(toAdminFamily);
    },
    async adminSetCohort(familyId, cohort) {
      requireFounder();
      failIfAsked();
      const f = familyById(familyId);
      if (f) f.cohort = cohort;
      log('cohort_changed', f?.account.email ?? null, cohort);
      commit();
    },
    async adminRecord(familyId, action, kind) {
      requireFounder();
      log(action, familyById(familyId)?.account.email ?? null, kind ?? null);
      commit();
    },
    async adminActivity() {
      requireFounder();
      return [...(db.adminLog ?? [])].reverse().map((l) => ({
        at: l.at,
        adminEmail: db.currentEmail,
        action: l.action,
        familyName: l.familyEmail ? (db.families[l.familyEmail]?.profile.displayName ?? null) : null,
        detail: l.detail,
      }));
    },
    async pilotExport(scope = 'all') {
      requireFounder();
      const fams = counted(scope);
      return {
        plays: fams.flatMap((f) => f.plays) as unknown as Record<string, unknown>[],
        surveys: fams.flatMap((f) =>
          Object.entries(f.surveys ?? {}).map(([kind, answers]) => ({ kind, answers })),
        ),
      };
    },
    async pilotSummary(scope = 'all') {
      requireFounder();
      const fams = counted(scope);
      const plays = fams.flatMap((f) => f.plays);
      const count = (xs: (string | null)[]) => {
        const out: Record<string, number> = {};
        for (const x of xs) if (x) out[x] = (out[x] ?? 0) + 1;
        return out;
      };
      return {
        families: fams.length,
        children_by_band: count(fams.flatMap((f) => f.children.map((c) => c.band))),
        plays_by_day: count(plays.map((p) => String(p.day))),
        plays_by_date: count(plays.map((p) => p.playedOn)),
        metrics: { children: fams.flatMap((f) => f.children).length, plays: plays.length },
        enjoyment: count(plays.map((p) => p.enjoyment)),
        level_fit: count(plays.map((p) => p.levelFit)),
        skip_reasons: count(fams.flatMap((f) => f.skips.map((s) => s.reason))),
      };
    },
    async pilotGameFeedback(scope = 'all') {
      requireFounder();
      failIfAsked();
      return combineGameFeedback(counted(scope).flatMap((f) => f.plays));
    },
  };
}

/** Test helper: wipe demo data. */
export function resetDemoStore() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  // Force a reload of the module-level copy on next creation.
  return load();
}
