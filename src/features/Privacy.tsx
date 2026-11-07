import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { cx, Logo } from '../components/ui';
import { config } from '../lib/env';

// Plain-language notice built from research Doc 09 §2.2 (data inventory).
// Must be reviewed by an Indian privacy lawyer before public launch, and the
// Hindi by a native reviewer (see docs/PILOT_ROLLOUT.md).

type Lang = 'en' | 'hi';

const TEXT = {
  en: {
    title: 'Privacy notice',
    meta: 'PlayGrow community pilot · Version 2026-11',
    intro:
      'PlayGrow helps parents play with their young children. The app is used by the parent; children do not use it. We collect as little as possible, explain why, and let you take it with you or delete it at any time.',
    keepTitle: 'What we keep',
    columns: ['Data', 'Why', 'How long'],
    rows: [
      ['Your name and email', 'To sign you in', 'While your account is open, then deleted'],
      [
        'Your WhatsApp number, only if you share it',
        'To send your reminder or today’s game on WhatsApp, and to help you',
        'Until you remove it from the Family tab or close your account',
      ],
      [
        'Your consent record',
        'Proof of what you agreed to and when',
        'For the life of the account, and as long as the law requires after',
      ],
      [
        'Child’s nickname and birth month/year',
        'To choose games for their age',
        'While your account is open',
      ],
      [
        'Language and preferred game time',
        'To show the right voice note and set your reminder',
        'While your account is open',
      ],
      [
        'Played days and quick feedback',
        'To open the next game, suggest the right level, and improve PlayGrow',
        'While your account is open; only totals are kept after',
      ],
      [
        'Moment Notes',
        'Your private journal. We don’t read them for any other purpose',
        'Until you delete them or your account',
      ],
      [
        'Survey answers (only if you join the pilot research)',
        'To learn whether PlayGrow helps families',
        'Identifiable answers deleted within 12 months of the pilot ending',
      ],
      [
        'App usage events (e.g. “voice note played”)',
        'To see which features help, at family level only',
        'While your account is open',
      ],
    ],
    neverTitle: 'What we never collect or do',
    never: [
      'No child photos, videos, voice recordings, full names or exact birth dates.',
      'No ads, no advertising IDs, no third-party trackers, and we never sell data.',
      'No profiling of your child’s behaviour. The only per-child logic is which game comes next and whether to suggest an easier or harder way.',
    ],
    storedTitle: 'Where it’s stored',
    stored:
      'Your account and play data are stored with our database provider (Supabase), encrypted in transit and at rest. The app is served by Cloudflare. If you choose Continue with Google, Google shares your name, email and profile picture link with us; we never see your Google password, contacts or anything else in your Google account. So that we can help you and run the pilot, the PlayGrow team can see your name, email, WhatsApp number and sign-in status, and each child’s nickname, age group and days played. Every time they use these details it is recorded. They can’t see your Moment Notes, survey answers, feedback or your child’s birth date in this view. Each family’s data is protected so no other family can ever see it. A copy of your family’s data is also kept on your own phone so the app works offline; signing out removes it.',
    choicesTitle: 'Your choices',
    choices: [
      ['Download', 'everything from Family → Privacy & your data.'],
      ['Correct', 'your name, language and children’s nicknames in the Family tab.'],
      ['Delete', 'a child or your whole account from the Family tab. Deletion is immediate.'],
      [
        'Pilot research',
        'is optional, and you can switch it on or off in the Family tab. Reports show only combined results, never your family.',
      ],
    ],
    contact: 'Questions or a complaint? Reach us:',
  },
  hi: {
    title: 'प्राइवेसी नोटिस',
    meta: 'PlayGrow कम्युनिटी पायलट · संस्करण 2026-11',
    intro:
      'PlayGrow माता-पिता को अपने छोटे बच्चों के साथ खेलने में मदद करता है। ऐप माता-पिता इस्तेमाल करते हैं, बच्चे नहीं। हम कम से कम जानकारी लेते हैं, बताते हैं कि क्यों लेते हैं, और आप इसे कभी भी डाउनलोड या डिलीट कर सकते हैं।',
    keepTitle: 'हम क्या रखते हैं',
    columns: ['जानकारी', 'क्यों', 'कब तक'],
    rows: [
      ['आपका नाम और ईमेल', 'आपको साइन इन कराने के लिए', 'जब तक अकाउंट खुला है, फिर डिलीट'],
      [
        'आपका WhatsApp नंबर, सिर्फ़ अगर आप दें',
        'WhatsApp पर रिमाइंडर या आज का खेल भेजने और आपकी मदद करने के लिए',
        'जब तक आप इसे Family टैब से हटा न दें या अकाउंट बंद न करें',
      ],
      [
        'आपकी सहमति का रिकॉर्ड',
        'आपने किस बात पर और कब सहमति दी, इसका प्रमाण',
        'अकाउंट रहने तक, और उसके बाद जितना कानून ज़रूरी बताए',
      ],
      ['बच्चे का निकनेम और जन्म का महीना/साल', 'उम्र के हिसाब से खेल चुनने के लिए', 'जब तक अकाउंट खुला है'],
      ['भाषा और खेलने का पसंदीदा समय', 'सही वॉइस नोट दिखाने और रिमाइंडर सेट करने के लिए', 'जब तक अकाउंट खुला है'],
      [
        'खेले गए दिन और आपका छोटा फ़ीडबैक',
        'अगला खेल खोलने, सही लेवल सुझाने और PlayGrow को बेहतर बनाने के लिए',
        'जब तक अकाउंट खुला है; उसके बाद सिर्फ़ कुल संख्या',
      ],
      ['मोमेंट नोट्स', 'आपकी निजी डायरी। हम इन्हें किसी और काम के लिए नहीं पढ़ते', 'जब तक आप इन्हें या अकाउंट डिलीट न करें'],
      [
        'सर्वे के जवाब (सिर्फ़ अगर आप पायलट रिसर्च में शामिल हों)',
        'यह जानने के लिए कि PlayGrow परिवारों की मदद करता है या नहीं',
        'पहचान वाले जवाब पायलट खत्म होने के 12 महीने के अंदर डिलीट',
      ],
      [
        'ऐप इस्तेमाल की जानकारी (जैसे “वॉइस नोट चलाया”)',
        'यह देखने के लिए कि कौन-से फ़ीचर काम आते हैं, सिर्फ़ परिवार के स्तर पर',
        'जब तक अकाउंट खुला है',
      ],
    ],
    neverTitle: 'हम यह कभी नहीं करते',
    never: [
      'बच्चे की फ़ोटो, वीडियो, आवाज़, पूरा नाम या जन्म की सही तारीख़ नहीं लेते।',
      'कोई विज्ञापन नहीं, कोई विज्ञापन आईडी नहीं, कोई बाहरी ट्रैकर नहीं, और हम डेटा कभी नहीं बेचते।',
      'बच्चे के व्यवहार की प्रोफ़ाइलिंग नहीं करते। बच्चे के लिए सिर्फ़ इतना तय होता है कि अगला खेल कौन-सा है और उसे आसान या मुश्किल तरीके से खेलने का सुझाव दिया जाए या नहीं।',
    ],
    storedTitle: 'जानकारी कहाँ रहती है',
    stored:
      'आपका अकाउंट और खेल की जानकारी हमारे डेटाबेस प्रदाता (Supabase) के पास एन्क्रिप्टेड रहती है। ऐप Cloudflare से चलता है। अगर आप Continue with Google चुनते हैं, तो Google हमें आपका नाम, ईमेल और प्रोफ़ाइल फ़ोटो का लिंक देता है; आपका Google पासवर्ड, कॉन्टैक्ट या Google अकाउंट की कोई और जानकारी हम कभी नहीं देखते। आपकी मदद करने और पायलट चलाने के लिए PlayGrow टीम आपका नाम, ईमेल, WhatsApp नंबर और साइन-इन की स्थिति, और हर बच्चे का निकनेम, आयु समूह और खेले गए दिन देख सकती है। जब भी वे इस जानकारी का इस्तेमाल करते हैं, उसका रिकॉर्ड रहता है। इस व्यू में वे आपके मोमेंट नोट्स, सर्वे के जवाब, फ़ीडबैक या बच्चे की जन्मतिथि नहीं देख सकते। हर परिवार की जानकारी सुरक्षित है, कोई दूसरा परिवार इसे नहीं देख सकता। ऐप बिना इंटरनेट भी चले, इसलिए आपके परिवार की जानकारी की एक कॉपी आपके फ़ोन पर भी रहती है; साइन आउट करने पर वह हट जाती है।',
    choicesTitle: 'आपके विकल्प',
    choices: [
      ['डाउनलोड करें:', 'सारी जानकारी Family → Privacy & your data से।'],
      ['ठीक करें:', 'अपना नाम, भाषा और बच्चों के निकनेम Family टैब में।'],
      ['डिलीट करें:', 'किसी बच्चे की प्रोफ़ाइल या पूरा अकाउंट Family टैब से। यह तुरंत होता है।'],
      [
        'पायलट रिसर्च:',
        'यह आपकी मर्ज़ी है, और इसे Family टैब में कभी भी चालू या बंद कर सकते हैं। रिपोर्ट में सिर्फ़ मिले-जुले नतीजे होते हैं, आपके परिवार का नाम कभी नहीं।',
      ],
    ],
    contact: 'कोई सवाल या शिकायत? हमसे संपर्क करें:',
  },
} as const;

export function Privacy() {
  const navigate = useNavigate();
  const [lang, setLang] = useState<Lang>('en');
  const t = TEXT[lang];
  return (
    <div className="mx-auto max-w-2xl px-5 py-6" lang={lang}>
      <div className="flex items-center justify-between">
        <Link to="/">
          <Logo />
        </Link>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="tap inline-flex items-center gap-1 text-sm font-semibold text-ink-2"
        >
          <ArrowLeft className="size-4" /> Back
        </button>
      </div>
      <article className="mt-8 space-y-6 text-[15px] leading-relaxed text-ink-2">
        <header>
          <div className="mb-4 inline-flex rounded-full bg-paper-2 p-1 text-sm font-semibold">
            {(
              [
                ['en', 'English'],
                ['hi', 'हिन्दी'],
              ] as const
            ).map(([v, l]) => (
              <button
                key={v}
                type="button"
                aria-pressed={lang === v}
                onClick={() => setLang(v)}
                className={cx(
                  'tap',
                  'rounded-full px-4 py-1.5',
                  lang === v ? 'bg-card text-ink shadow-card' : 'text-ink-3',
                )}
              >
                {l}
              </button>
            ))}
          </div>
          <h1 className="text-4xl font-semibold text-ink">{t.title}</h1>
          <p className="mt-2 text-sm text-ink-3">{t.meta}</p>
        </header>
        <p>{t.intro}</p>
        <section>
          <h2 className="mb-3 text-2xl font-semibold text-ink">{t.keepTitle}</h2>
          <div className="overflow-hidden rounded-2xl border border-line">
            <table className="w-full text-left text-sm">
              <thead className="bg-paper-2 text-ink">
                <tr>
                  <th className="p-3">{t.columns[0]}</th>
                  <th className="p-3">{t.columns[1]}</th>
                  <th className="hidden p-3 sm:table-cell">{t.columns[2]}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-card">
                {t.rows.map(([d, w, h]) => (
                  <tr key={d}>
                    <td className="p-3 align-top font-semibold text-ink">{d}</td>
                    <td className="p-3 align-top">
                      {w}
                      <span className="mt-1 block text-ink-3 sm:hidden">{h}</span>
                    </td>
                    <td className="hidden p-3 align-top sm:table-cell">{h}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="space-y-2">
          <h2 className="text-2xl font-semibold text-ink">{t.neverTitle}</h2>
          <ul className="list-disc space-y-1 pl-5">
            {t.never.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </section>
        <section className="space-y-2">
          <h2 className="text-2xl font-semibold text-ink">{t.storedTitle}</h2>
          <p>{t.stored}</p>
        </section>
        <section className="space-y-2">
          <h2 className="text-2xl font-semibold text-ink">{t.choicesTitle}</h2>
          <ul className="list-disc space-y-1 pl-5">
            {t.choices.map(([a, b]) => (
              <li key={a}>
                <strong className="text-ink">{a}</strong> {b}
              </li>
            ))}
          </ul>
          {config.supportWhatsApp || config.supportEmail ? (
            <p className="pt-2">
              {t.contact}{' '}
              {config.supportWhatsApp ? (
                <a
                  href={`https://wa.me/${config.supportWhatsApp}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-neel underline"
                >
                  WhatsApp +{config.supportWhatsApp}
                </a>
              ) : null}
              {config.supportWhatsApp && config.supportEmail ? ' · ' : null}
              {config.supportEmail ? (
                <a href={`mailto:${config.supportEmail}`} className="font-semibold text-neel underline">
                  {config.supportEmail}
                </a>
              ) : null}
            </p>
          ) : null}
        </section>
      </article>
    </div>
  );
}
