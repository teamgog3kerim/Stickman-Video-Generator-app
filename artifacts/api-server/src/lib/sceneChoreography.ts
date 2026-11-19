import {
  localizedCameraMove,
  supportsMultiCharacterStyle,
  videoStyleProfile,
  type SceneTransition,
} from "./videoStyleProfiles";

export type ContentLanguage = "en" | "am" | "ar";

export type ChoreographySceneInput = {
  title: string;
  narration: string;
  visualDirection: string;
  visualMetaphor?: string;
  onScreenText?: string;
  shotType?: string;
  cameraMove?: string;
  entrance?: "already-on-stage" | "walk-in-left" | "walk-in-right" | "run-in-left" | "run-in-right" | "pop-in";
  groupAction?: "story-directed" | "talk-and-react" | "walk-together" | "point-together" | "celebrate-together";
  exit?: "hold" | "walk-off-left" | "walk-off-right" | "run-off-left" | "run-off-right" | "exit-together";
  transitionToNext?: SceneTransition;
};

export type DirectedChoreography = Pick<
  ChoreographySceneInput,
  "shotType" | "cameraMove" | "entrance" | "groupAction" | "exit" | "transitionToNext"
>;

type Beat = {
  text: string;
  setting: string | null;
  urgent: boolean;
  reveal: boolean;
  celebratory: boolean;
  reflective: boolean;
  dialogue: boolean;
  explanatory: boolean;
  travelling: boolean;
  detail: boolean;
  comedic: boolean;
};

const CUES = {
  urgent: [
    "urgent", "danger", "emergency", "chase", "escape", "hurry", "rush", "race",
    "quickly", "at once", "ሩጥ", "ፈጥን", "አደጋ", "አስቸኳይ", "አምልጥ",
    "خطر", "طارئ", "مطاردة", "اهرب", "بسرعة", "اركض",
  ],
  reveal: [
    "discover", "discovered", "discovers", "reveal", "revealed", "reveals", "secret", "suddenly", "realize", "realized",
    "uncover", "aha", "surprise", "surprised", "finds", "found",
    "ድንገት", "አገኘ", "ገለጠ", "ሚስጥር", "ግኝት", "አስገራሚ",
    "اكتشف", "كشف", "سر", "فجأة", "مفاجأة", "وجد",
  ],
  celebrate: [
    "success", "solved", "win", "won", "achieve", "achievement", "celebrate", "congratulations",
    "finally", "breakthrough", "result", "victory",
    "ተሳካ", "አሸነፈ", "ስኬት", "ደስታ", "መፍትሔ", "ውጤት",
    "نجح", "نجاح", "فاز", "إنجاز", "احتفل", "الحل", "النتيجة",
  ],
  reflective: [
    "reflect", "remember", "quiet", "calm", "think", "consider", "understand", "meaning",
    "imagine", "breathe", "pause",
    "አስብ", "ማስታወስ", "ጸጥ", "ረጋ", "ትርጉም", "አረጋጋ",
    "تأمل", "تذكر", "هادئ", "فكر", "المعنى", "استراحة",
  ],
  dialogue: [
    "asks", "asked", "says", "said", "replies", "responds", "answered", "conversation", "dialogue", "interview",
    "question", "discuss", "tell", "explains to",
    "ጠየቀ", "ተናገረ", "መልስ", "ውይይት", "ጥያቄ", "አብራራ",
    "سأل", "قال", "أجاب", "حوار", "سؤال", "إجابة", "مقابلة",
  ],
  explain: [
    "explain", "explains", "teaches", "teach", "show", "shows", "shows how", "demonstrate", "demonstrates", "step", "example",
    "guide", "compare", "point out", "introduce", "lesson",
    "አስረዳ", "አስተምር", "አሳይ", "ምሳሌ", "ደረጃ", "መመሪያ", "አነጻጽር",
    "اشرح", "يشرح", "علّم", "أظهر", "مثال", "خطوة", "دليل", "قارن",
  ],
  travel: [
    "travel", "travels", "traveling", "travelling", "journey", "walk", "walks", "walking", "runs toward",
    "arrives", "arrive", "enter", "enters", "leaves", "leave", "crosses", "crossing", "moves to", "heads to",
    "on the way", "road", "path",
    "ጉዞ", "መንገድ", "ገባ", "ወጣ", "ደረሰ", "ተሻገረ", "ወደ ሌላ",
    "رحلة", "طريق", "وصل", "دخل", "غادر", "عبر", "يتجه إلى",
  ],
  detail: [
    "close-up", "close up", "detail", "looks at", "examines", "examining", "tiny", "small mark",
    "key", "map", "phone", "letter", "book", "symbol", "screen", "tool", "number",
    "ዝርዝር", "ቁልፍ", "ካርታ", "ስልክ", "ደብዳቤ", "መጽሐፍ", "ምልክት", "ማያ",
    "تفصيل", "مفتاح", "خريطة", "هاتف", "رسالة", "كتاب", "رمز", "شاشة",
  ],
  comedic: [
    "joke", "punchline", "funny", "comic", "comedy", "reaction", "awkward", "oops", "embarrassed",
    "ቀልድ", "አስቂኝ", "ሳቅ", "ድንጋጤ", "ስህተት",
    "نكتة", "مضحك", "كوميديا", "ردة فعل", "محرج", "خطأ",
  ],
  settingShift: [
    "later that day", "the next morning", "meanwhile", "back at", "arrives at", "inside the",
    "outside the", "across town", "at the station", "in a new place", "the scene shifts",
    "በኋላ በዚያው ቀን", "በማግስቱ", "ወደ ሌላ ቦታ", "በዚያ ጊዜ", "ወደ ውስጥ",
    "في وقت لاحق", "في صباح اليوم التالي", "في هذه الأثناء", "يصل إلى", "داخل", "خارج",
  ],
} as const;

const SETTINGS: Array<[string, string[]]> = [
  ["cave", ["cave", "cavern", "tunnel", "underground", "rock chamber", "ዋሻ", "የድንጋይ", "نفق", "كهف", "تحت الأرض"]],
  ["classroom", ["classroom", "school", "chalkboard", "teacher", "student", "desk", "መማሪያ ክፍል", "ትምህርት ቤት", "ክፍል", "مدرسة", "صف", "معلم", "سبورة"]],
  ["city", ["city", "street", "market", "mall", "shop", "store", "station", "sidewalk", "downtown", "ከተማ", "ገበያ", "መንገድ", "ሱቅ", "የገበያ ማዕከል", "مدينة", "شارع", "سوق", "متجر", "محطة"]],
  ["office", ["office", "workplace", "meeting room", "boardroom", "coworker", "ቢሮ", "የሥራ ቦታ", "مكتب", "مكان العمل", "اجتماع"]],
  ["home", ["home", "house", "kitchen", "bedroom", "living room", "family room", "ቤት", "ወጥ ቤት", "መኝታ", "منزل", "بيت", "مطبخ", "غرفة"]],
  ["nature", ["park", "forest", "garden", "beach", "river", "mountain", "field", "woods", "ፓርክ", "ጫካ", "ወንዝ", "ተራራ", "ባህር", "حديقة", "غابة", "نهر", "جبل", "شاطئ"]],
  ["studio", ["studio", "stage", "set", "backdrop", "ስቱዲዮ", "መድረክ", "استوديو", "منصة"]],
];

function containsAny(text: string, words: readonly string[]): boolean {
  return words.some((word) => {
    if (/^[a-z0-9 _'-]+$/i.test(word)) {
      const expression = word
        .split(/\s+/)
        .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join("\\s+");
      return new RegExp(`(^|[^a-z0-9])${expression}(?=$|[^a-z0-9])`, "i").test(text);
    }
    return text.includes(word);
  });
}

function normalize(value: string): string {
  return value.toLocaleLowerCase().normalize("NFC");
}

function settingOf(text: string): string | null {
  for (const [setting, terms] of SETTINGS) {
    if (containsAny(text, terms)) return setting;
  }
  return null;
}

function analyze(scene: ChoreographySceneInput, topic: string): Beat {
  const sceneText = [scene.title, scene.narration, scene.visualDirection, scene.visualMetaphor, scene.onScreenText]
    .filter(Boolean)
    .join(" ");
  const text = normalize(sceneText || topic);
  return {
    text,
    setting: settingOf(normalize([scene.title, scene.visualDirection].join(" "))),
    urgent: containsAny(text, CUES.urgent),
    reveal: containsAny(text, CUES.reveal),
    celebratory: containsAny(text, CUES.celebrate),
    reflective: containsAny(text, CUES.reflective),
    dialogue: containsAny(text, CUES.dialogue),
    explanatory: containsAny(text, CUES.explain),
    travelling: containsAny(text, CUES.travel),
    detail: containsAny(text, CUES.detail),
    comedic: containsAny(text, CUES.comedic),
  };
}

function shotLabel(kind: "wide" | "medium" | "close" | "detail", language: ContentLanguage): string {
  const labels: Record<typeof kind, Record<ContentLanguage, string>> = {
    wide: {
      en: "Wide establishing shot",
      am: "ሰፊ የቦታ መግቢያ ቀረጻ",
      ar: "لقطة تأسيسية واسعة",
    },
    medium: {
      en: "Medium action shot",
      am: "መካከለኛ የእርምጃ ቀረጻ",
      ar: "لقطة حركة متوسطة",
    },
    close: {
      en: "Close reaction shot",
      am: "የቅርብ ምላሽ ቀረጻ",
      ar: "لقطة قريبة لردة الفعل",
    },
    detail: {
      en: "Detail insert",
      am: "የዝርዝር ቅርብ ቀረጻ",
      ar: "لقطة تفصيلية قريبة",
    },
  };
  return labels[kind][language];
}

function localizedMove(move: string, language: ContentLanguage): string {
  if (language === "en") return move;
  const labels: Record<string, Record<Exclude<ContentLanguage, "en">, string>> = {
    "slow push-in": {
      am: "ወደ ፊት ቀስ ብሎ መቅረብ",
      ar: "اقتراب بطيء بالكاميرا",
    },
    "gentle pull-back reveal": {
      am: "ትዕይንቱን ለማሳየት ካሜራው ወደ ኋላ ይጎትት",
      ar: "سحب الكاميرا للخلف لإظهار المشهد",
    },
    "pan left": {
      am: "ካሜራው ወደ ግራ ይንቀሳቀስ",
      ar: "تحريك الكاميرا إلى اليسار",
    },
    "pan right": {
      am: "ካሜራው ወደ ቀኝ ይንቀሳቀስ",
      ar: "تحريك الكاميرا إلى اليمين",
    },
    "steady hold": {
      am: "ቋሚ የካሜራ ቀረጻ",
      ar: "لقطة كاميرا ثابتة",
    },
  };
  return labels[move]?.[language] ?? localizedCameraMove("A2", 0, language);
}

function transitionFor(
  current: Beat,
  next: Beat | undefined,
  index: number,
  styleId: string,
): SceneTransition {
  if (!next) return "cut";
  const locationChanges = Boolean(current.setting && next.setting && current.setting !== next.setting);
  const sceneBreak = locationChanges || containsAny(next.text, CUES.settingShift);

  if (current.comedic || current.urgent) return "cut";
  if (current.reveal || (current.reflective && next.urgent) || (next.reveal && !next.urgent)) return "dissolve";
  if (sceneBreak) {
    const preferred = videoStyleProfile(styleId).defaultTransition;
    if (preferred === "dissolve" || preferred === "cut") return preferred;
    if (preferred === "match-left" || preferred === "match-right") {
      return index % 2 === 0 ? "match-right" : "match-left";
    }
    return index % 2 === 0 ? "wipe-right" : "wipe-left";
  }
  if (current.travelling || next.travelling) {
    return index % 2 === 0 ? "match-right" : "match-left";
  }
  if (current.dialogue && next.dialogue) return "cut";
  return videoStyleProfile(styleId).defaultTransition;
}

function directOne(
  beat: Beat,
  nextBeat: Beat | undefined,
  previousBeat: Beat | undefined,
  index: number,
  count: number,
  styleId: string,
  language: ContentLanguage,
): DirectedChoreography {
  const locationChangesIn = Boolean(
    beat.setting && previousBeat?.setting && beat.setting !== previousBeat.setting,
  );
  const newSetting = index === 0 || locationChangesIn || containsAny(beat.text, CUES.settingShift);
  const intro = newSetting || beat.reveal;
  const movement = beat.urgent;
  const ensemble = supportsMultiCharacterStyle(styleId);

  const entrance = beat.reveal
    ? "pop-in"
    : movement && intro
      ? "run-in-left"
      : intro
        ? "walk-in-left"
        : "already-on-stage";

  const groupAction = beat.celebratory
    ? "celebrate-together"
    : beat.dialogue
      ? "talk-and-react"
      : beat.travelling
        ? "walk-together"
        : beat.explanatory
          ? "point-together"
          : "story-directed";

  const nextBeatHasNewSetting = Boolean(
    nextBeat?.setting && beat.setting && nextBeat.setting !== beat.setting,
  );
  const exits = index < count - 1 && (nextBeatHasNewSetting || containsAny(nextBeat?.text ?? "", CUES.settingShift));
  const exit = exits
    ? ensemble
      ? "exit-together"
      : beat.urgent
        ? "run-off-right"
        : "walk-off-right"
    : "hold";

  const shotKind = newSetting
    ? "wide"
    : beat.detail
      ? "detail"
      : beat.reveal || beat.dialogue
        ? "close"
        : "medium";
  const cameraMove = beat.reflective
    ? localizedMove("steady hold", language)
    : beat.urgent
      ? localizedMove(index % 2 === 0 ? "pan right" : "pan left", language)
      : shotKind === "wide"
        ? localizedMove("gentle pull-back reveal", language)
        : shotKind === "close" || shotKind === "detail"
          ? localizedMove("slow push-in", language)
          : beat.travelling
            ? localizedMove(index % 2 === 0 ? "pan right" : "pan left", language)
            : localizedCameraMove(styleId, index, language);

  return {
    entrance,
    groupAction,
    exit,
    transitionToNext: transitionFor(beat, nextBeat, index, styleId),
    shotType: shotLabel(shotKind, language),
    cameraMove,
  };
}

export function directStoryboardChoreography<T extends ChoreographySceneInput>(
  scenes: T[],
  styleId: string,
  language: ContentLanguage,
  topic = "",
): Array<T & DirectedChoreography> {
  const beats = scenes.map((scene) => analyze(scene, topic));
  return scenes.map((scene, index) => ({
    ...scene,
    ...directOne(
      beats[index]!,
      beats[index + 1],
      beats[index - 1],
      index,
      scenes.length,
      styleId,
      language,
    ),
  }));
}
