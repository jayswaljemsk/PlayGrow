import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { BandId } from '../content/types';
import { formatEmail, formatName } from '../domain/names';
import type { GameFeedback } from '../domain/review';
import { config } from '../lib/env';
import { ACCOUNT_EXISTS, friendlyMessage, retryAfterSeconds, WRONG_CURRENT_PASSWORD } from './friendlyError';
import {
  type Account,
  type AdminFamily,
  type Child,
  NotSetUpError,
  type Play,
  POLICY_VERSION,
  type Profile,
  type Store,
  UserFacingError,
} from './types';

interface ChildRow {
  id: string;
  nickname: string;
  birth_year: number;
  birth_month: number;
  band: BandId;
  created_at: string;
}
interface PlayRow {
  id: string;
  child_id: string;
  day: number;
  game_id: string;
  played_on: string;
  version: 'full' | 'short';
  who: Play['who'];
  enjoyment: Play['enjoyment'];
  level_fit: Play['levelFit'];
  note: string | null;
  favourite: boolean | null;
}

const toChild = (r: ChildRow): Child => ({
  id: r.id,
  nickname: r.nickname,
  birthYear: r.birth_year,
  birthMonth: r.birth_month,
  band: r.band,
  createdAt: r.created_at,
});
const toPlay = (r: PlayRow): Play => ({
  id: r.id,
  childId: r.child_id,
  day: r.day,
  gameId: r.game_id,
  playedOn: r.played_on,
  version: r.version,
  who: r.who,
  enjoyment: r.enjoyment,
  levelFit: r.level_fit,
  note: r.note,
  favourite: r.favourite,
});

/** Turn database/auth errors into short, kind messages. Raw details stay in the console. */
function friendly(error: { message: string } | null): never | void {
  if (!error) return;
  console.error('[supabase]', error.message);
  throw new UserFacingError(friendlyMessage(error.message), retryAfterSeconds(error.message));
}

function founderOnly(error: { message: string } | null) {
  if (error && /Not allowed/.test(error.message)) {
    throw new UserFacingError('This page is for the PlayGrow team only.');
  }
  friendly(error);
}

interface AdminLogRow {
  at: string;
  admin_email: string | null;
  action: string;
  family_name: string | null;
  detail: string | null;
}
interface AdminFamilyRow {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  language: AdminFamily['language'];
  reminder_time: string;
  joined_at: string;
  email_confirmed: boolean;
  last_sign_in_at: string | null;
  sign_in_methods: string[];
  consented: boolean;
  research: boolean;
  is_admin: boolean;
  cohort: AdminFamily['cohort'];
  last_contact_at: string | null;
  last_contact_kind: string | null;
  children: {
    id: string;
    nickname: string;
    band: BandId;
    added_on: string;
    days_done: number;
    last_played_on: string | null;
  }[];
}

const toAdminFamily = (r: AdminFamilyRow): AdminFamily => ({
  id: r.id,
  name: r.name,
  email: r.email ?? '',
  phone: r.phone,
  language: r.language,
  reminderTime: r.reminder_time,
  joinedAt: r.joined_at,
  emailConfirmed: r.email_confirmed,
  lastSignInAt: r.last_sign_in_at,
  signInMethods: r.sign_in_methods,
  consented: r.consented,
  research: r.research,
  isAdmin: r.is_admin,
  cohort: r.cohort,
  lastContactAt: r.last_contact_at,
  lastContactKind: r.last_contact_kind,
  children: r.children.map((c) => ({
    id: c.id,
    nickname: c.nickname,
    band: c.band,
    addedOn: c.added_on,
    daysDone: c.days_done,
    lastPlayedOn: c.last_played_on,
  })),
});

export function createSupabaseStore(): Store {
  const sb: SupabaseClient = createClient(config.supabaseUrl, config.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });

  const uid = async () => {
    const { data } = await sb.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new UserFacingError('Please sign in again.');
    return id;
  };
  const toAccount = (
    u: { id: string; email?: string; app_metadata?: { providers?: string[] } } | null | undefined,
  ): Account | null => {
    if (!u) return null;
    const providers = u.app_metadata?.providers ?? [];
    return {
      id: u.id,
      email: u.email ?? '',
      googleOnly: providers.includes('google') && !providers.includes('email'),
    };
  };

  return {
    mode: 'live',
    async getAccount() {
      const { data } = await sb.auth.getSession();
      return toAccount(data.session?.user);
    },
    onAccountChange(cb) {
      const { data } = sb.auth.onAuthStateChange((_e, session) => cb(toAccount(session?.user)));
      return () => data.subscription.unsubscribe();
    },
    async signUp({ email, password, displayName }) {
      const { data, error } = await sb.auth.signUp({
        email: formatEmail(email),
        password,
        options: {
          data: { display_name: formatName(displayName) },
          emailRedirectTo: `${location.origin}/welcome`,
        },
      });
      friendly(error);
      // For an email already in use, Supabase sends nothing and returns a user with
      // no identities. Without this, the parent would wait for an email that never comes.
      if (data.user?.identities?.length === 0) throw new UserFacingError(ACCOUNT_EXISTS);
      return { needsEmailConfirm: !data.session };
    },
    async signIn({ email, password }) {
      const { error } = await sb.auth.signInWithPassword({ email: formatEmail(email), password });
      friendly(error);
    },
    async signInWithGoogle() {
      const { error } = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${location.origin}/welcome`,
          // A family phone may hold several Google accounts, so always ask which one.
          queryParams: { prompt: 'select_account' },
        },
      });
      friendly(error);
    },
    async sendPasswordReset(email) {
      const { error } = await sb.auth.resetPasswordForEmail(formatEmail(email), {
        redirectTo: `${location.origin}/reset-password`,
      });
      friendly(error);
    },
    async resendConfirmation(email) {
      const { error } = await sb.auth.resend({
        type: 'signup',
        email: formatEmail(email),
        options: { emailRedirectTo: `${location.origin}/welcome` },
      });
      friendly(error);
    },
    async signOut() {
      // Only this device. Supabase's default ('global') ends every session for the
      // account, which signed founders and parents out on their other phones and browsers.
      await sb.auth.signOut({ scope: 'local' });
    },
    async getProfile() {
      const { data, error } = await sb.from('profiles').select('*').maybeSingle();
      friendly(error);
      if (!data) return null;
      return {
        id: data.id,
        displayName: data.display_name,
        language: data.language,
        reminderTime: String(data.reminder_time).slice(0, 5),
        phone: data.phone ?? null,
      } satisfies Profile;
    },
    async updateProfile(patch) {
      const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (patch.displayName !== undefined) row.display_name = formatName(patch.displayName);
      if (patch.language !== undefined) row.language = patch.language;
      if (patch.reminderTime !== undefined) row.reminder_time = patch.reminderTime;
      if (patch.phone !== undefined) row.phone = patch.phone;
      const { error } = await sb
        .from('profiles')
        .update(row)
        .eq('id', await uid());
      friendly(error);
      // Keep the login account's name in step, so Supabase → Authentication →
      // Users shows the same name the parent sees in the app.
      if (patch.displayName !== undefined) {
        const { error: authError } = await sb.auth.updateUser({
          data: { display_name: formatName(patch.displayName) },
        });
        friendly(authError);
      }
    },
    async updatePassword(password) {
      const { error } = await sb.auth.updateUser({ password });
      friendly(error);
    },
    async changePassword({ currentPassword, newPassword }) {
      const { data } = await sb.auth.getSession();
      const email = data.session?.user.email;
      if (!email) throw new UserFacingError('Please sign in again.');
      // Signing in is how to check a password here. A wrong one leaves the current session alone.
      const { error: checkError } = await sb.auth.signInWithPassword({ email, password: currentPassword });
      if (checkError && /Invalid login credentials/i.test(checkError.message)) {
        throw new UserFacingError(WRONG_CURRENT_PASSWORD);
      }
      friendly(checkError);
      const { error } = await sb.auth.updateUser({ password: newPassword });
      friendly(error);
      // Anyone else using the old password loses access. The change has already
      // succeeded, so a failure here is not reported as a failed change.
      await sb.auth.signOut({ scope: 'others' });
    },
    async getConsentState() {
      // Consents are append-only, so the newest row holds the current choice.
      const { data, error } = await sb
        .from('consents')
        .select('pilot_research')
        .order('accepted_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(1);
      friendly(error);
      const latest = data?.[0];
      return { consented: Boolean(latest), researchOptIn: Boolean(latest?.pilot_research) };
    },
    async setResearchOptIn(optIn) {
      const { error } = await sb.from('consents').insert({
        user_id: await uid(),
        policy_version: POLICY_VERSION,
        is_adult: true,
        is_parent_or_guardian: true,
        pilot_research: optIn,
      });
      friendly(error);
    },
    async listSurveys() {
      const { data, error } = await sb.from('surveys').select('kind');
      friendly(error);
      return (data ?? []).map((r) => r.kind as string);
    },
    async submitSurvey(kind, answers) {
      const { error } = await sb.from('surveys').insert({ user_id: await uid(), kind, answers });
      // Already answered (e.g. a double tap or a second device) counts as done.
      if (error?.code === '23505') return;
      friendly(error);
    },
    async recordConsent({ pilotResearch }) {
      const { error } = await sb.from('consents').insert({
        user_id: await uid(),
        policy_version: POLICY_VERSION,
        is_adult: true,
        is_parent_or_guardian: true,
        pilot_research: pilotResearch,
      });
      friendly(error);
    },
    async listChildren() {
      const { data, error } = await sb
        .from('children')
        .select('id, nickname, birth_year, birth_month, band, created_at')
        .order('created_at');
      friendly(error);
      return (data as ChildRow[]).map(toChild);
    },
    async addChild(input) {
      const { data, error } = await sb
        .from('children')
        .insert({
          user_id: await uid(),
          nickname: formatName(input.nickname),
          birth_year: input.birthYear,
          birth_month: input.birthMonth,
          band: input.band,
        })
        .select('id, nickname, birth_year, birth_month, band, created_at')
        .single();
      friendly(error);
      return toChild(data as ChildRow);
    },
    async renameChild(id, nickname) {
      const { error } = await sb
        .from('children')
        .update({ nickname: formatName(nickname) })
        .eq('id', id);
      friendly(error);
    },
    async removeChild(id) {
      const { error } = await sb.from('children').delete().eq('id', id);
      friendly(error);
    },
    async listPlays() {
      const { data, error } = await sb
        .from('plays')
        .select('id, child_id, day, game_id, played_on, version, who, enjoyment, level_fit, note, favourite')
        .order('day');
      friendly(error);
      return (data as PlayRow[]).map(toPlay);
    },
    async logPlay(input) {
      const { data, error } = await sb
        .from('plays')
        .insert({
          ...(input.id ? { id: input.id } : {}),
          user_id: await uid(),
          child_id: input.childId,
          day: input.day,
          game_id: input.gameId,
          played_on: input.playedOn,
          version: input.version,
        })
        .select('id, child_id, day, game_id, played_on, version, who, enjoyment, level_fit, note, favourite')
        .single();
      friendly(error);
      return toPlay(data as PlayRow);
    },
    async saveFeedback(playId, f) {
      // Ask for the updated row back: row-level security silently skips rows it
      // blocks, so "no error" alone would not prove the feedback was stored.
      const { data, error } = await sb
        .from('plays')
        .update({ who: f.who, enjoyment: f.enjoyment, level_fit: f.levelFit, note: f.note?.trim() || null })
        .eq('id', playId)
        .select('id');
      friendly(error);
      if (data?.length !== 1) {
        console.error('[supabase] feedback update matched', data?.length ?? 0, 'rows');
        throw new UserFacingError('Your feedback could not be saved. Please try again.');
      }
    },
    async setFavourite(playId, favourite) {
      const { data, error } = await sb.from('plays').update({ favourite }).eq('id', playId).select('id');
      friendly(error);
      if (data?.length !== 1) throw new UserFacingError('That didn’t save. Please try again.');
    },
    async logSkip(input) {
      const { error } = await sb.from('skips').upsert(
        {
          user_id: await uid(),
          child_id: input.childId,
          skipped_on: input.skippedOn,
          reason: input.reason,
        },
        { onConflict: 'child_id,skipped_on', ignoreDuplicates: true },
      );
      friendly(error);
    },
    track(name, props = {}) {
      // Fire-and-forget; analytics must never break the app.
      void (async () => {
        try {
          const { data } = await sb.auth.getSession();
          const user = data.session?.user.id;
          if (user) await sb.from('events').insert({ user_id: user, name, props });
        } catch {
          /* ignore */
        }
      })();
    },
    async savePushSubscription({ purpose, endpoint, p256dh, auth, timeZone }) {
      const { error } = await sb.rpc('save_push_subscription', {
        purpose,
        endpoint,
        p256dh,
        auth,
        time_zone: timeZone,
      });
      if (error && /save_push_subscription|schema cache/i.test(error.message)) {
        throw new NotSetUpError('Notifications are not set up yet. Please try again later.');
      }
      friendly(error);
    },
    async forgetPushSubscription(purpose, endpoint) {
      const { error } = await sb.rpc('forget_push_subscription', { purpose, endpoint });
      // Nothing to forget if notifications were never set up.
      if (error && /forget_push_subscription|schema cache/i.test(error.message)) return;
      friendly(error);
    },
    async pushSubscriptions() {
      const { data, error } = await sb.from('push_subscriptions').select('purpose, endpoint');
      if (error) return [];
      return (data ?? []) as { purpose: 'parent' | 'founder'; endpoint: string }[];
    },
    async exportData() {
      const [account, profile, children, plays, consents, skips] = await Promise.all([
        this.getAccount(),
        this.getProfile(),
        this.listChildren(),
        this.listPlays(),
        sb.from('consents').select('policy_version, pilot_research, accepted_at'),
        sb.from('skips').select('child_id, skipped_on, reason'),
      ]);
      return {
        exportedAt: new Date().toISOString(),
        account,
        profile,
        consents: consents.data,
        children,
        plays,
        skips: skips.data,
      };
    },
    async deleteAccount() {
      const { error } = await sb.rpc('delete_my_account');
      friendly(error);
      await sb.auth.signOut({ scope: 'local' });
    },
    async isAdmin() {
      // A failed check means "not a founder": parents must never see an error for this.
      const { data, error } = await sb.rpc('is_admin');
      return !error && data === true;
    },
    async adminFamilies() {
      const { data, error } = await sb.rpc('admin_families');
      founderOnly(error);
      return ((data ?? []) as AdminFamilyRow[]).map(toAdminFamily);
    },
    async adminSetCohort(familyId, cohort) {
      const { error } = await sb.rpc('admin_set_cohort', { family: familyId, new_cohort: cohort });
      founderOnly(error);
    },
    async adminRecord(familyId, action, kind) {
      const { error } = await sb.rpc('admin_record', { family: familyId, what: action, kind: kind ?? null });
      founderOnly(error);
    },
    async adminActivity() {
      const { data, error } = await sb.rpc('admin_activity');
      founderOnly(error);
      return ((data ?? []) as AdminLogRow[]).map((r) => ({
        at: r.at,
        adminEmail: r.admin_email,
        action: r.action,
        familyName: r.family_name,
        detail: r.detail,
      }));
    },
    async pilotExport(scope = 'all') {
      const { data, error } = await sb.rpc('pilot_export', { scope });
      founderOnly(error);
      return data as { plays: Record<string, unknown>[]; surveys: Record<string, unknown>[] };
    },
    async pilotSummary(scope = 'all') {
      const { data, error } = await sb.rpc('pilot_summary', { scope });
      founderOnly(error);
      return data as Record<string, unknown>;
    },
    async pilotGameFeedback(scope = 'all') {
      const { data, error } = await sb.rpc('pilot_game_feedback', { scope });
      // PostgREST's answer when the function doesn't exist yet.
      if (error && /PGRST202|Could not find the function/i.test(`${error.code ?? ''} ${error.message}`)) {
        throw new NotSetUpError('This needs a one-time database update.');
      }
      founderOnly(error);
      return (data ?? {}) as Record<string, GameFeedback>;
    },
  };
}
