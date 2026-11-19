export type SceneContext =
  | "nature"
  | "finance"
  | "technology"
  | "science"
  | "health"
  | "learning"
  | "food"
  | "city"
  | "cave"
  | "classroom"
  | "mall"
  | "home"
  | "office"
  | "park"
  | "studio";

export type SceneTransition =
  | "cut"
  | "dissolve"
  | "wipe-left"
  | "wipe-right"
  | "match-left"
  | "match-right";

export type StyleTreatment =
  | "ink"
  | "pop"
  | "prehistoric"
  | "cozy"
  | "parchment"
  | "noir"
  | "rubber"
  | "classroom"
  | "everyday"
  | "reaction"
  | "minimal"
  | "hand-drawn"
  | "crt"
  | "thriller"
  | "infographic"
  | "meme"
  | "pixel"
  | "storybook"
  | "street"
  | "cinematic";

export type VideoStyleProfile = {
  prompt: string;
  defaultContext: SceneContext;
  cameraMoves: readonly string[];
  defaultTransition: SceneTransition;
  cameraStrength: number;
  motionStrength: number;
  textPulse: number;
  treatment: StyleTreatment;
  pixelScale?: number;
};

export const VIDEO_STYLE_PROFILES: Record<string, VideoStyleProfile> = {
  A1: {
    prompt: "A monochrome ink-and-paper short: high-contrast black linework, lively hand-drawn contours, economical crosshatching, and one bold visual focal point. Keep backgrounds spare and make each pose instantly readable.",
    defaultContext: "studio",
    cameraMoves: ["slow push-in", "pan left"],
    defaultTransition: "dissolve",
    cameraStrength: 0.055,
    motionStrength: 0.9,
    textPulse: 0.01,
    treatment: "ink",
  },
  A2: {
    prompt: "A polished modern-pop explainer: clean silhouettes, bright color blocking, tidy contemporary sets, graphic depth, and confident editorial framing. Use crisp, deliberate gestures and varied medium and close shots.",
    defaultContext: "studio",
    cameraMoves: ["push-in", "pan right"],
    defaultTransition: "wipe-left",
    cameraStrength: 0.09,
    motionStrength: 1.05,
    textPulse: 0.025,
    treatment: "pop",
  },
  A3: {
    prompt: "A prehistoric cave-life comedy: warm ochre stone, torchlit pools, rough charcoal marks, simple handmade tools, and playful discoveries. Let shadows and cave walls frame the action without obscuring faces.",
    defaultContext: "cave",
    cameraMoves: ["reveal", "pan right"],
    defaultTransition: "dissolve",
    cameraStrength: 0.075,
    motionStrength: 1.05,
    textPulse: 0.014,
    treatment: "prehistoric",
  },
  A4: {
    prompt: "A cozy, intimate story: soft warm light, gentle domestic detail, inviting close-ups, calm gestures, and quiet visual reactions. Use a slow camera drift and leave breathing room around the subject.",
    defaultContext: "home",
    cameraMoves: ["slow push-in", "pan left"],
    defaultTransition: "dissolve",
    cameraStrength: 0.05,
    motionStrength: 0.72,
    textPulse: 0.008,
    treatment: "cozy",
  },
  A5: {
    prompt: "A playful historical cartoon: parchment and ink textures, era-neutral props, layered tableaux, warm sepia light, and clear character-led staging. Avoid specific real-world historical claims unless supplied in the source.",
    defaultContext: "studio",
    cameraMoves: ["pan left", "slow push-in"],
    defaultTransition: "wipe-right",
    cameraStrength: 0.065,
    motionStrength: 0.9,
    textPulse: 0.012,
    treatment: "parchment",
  },
  A6: {
    prompt: "An amber-noir miniature film: deep shadow, restrained gold highlights, silhouette-friendly composition, pools of light, and suspenseful slow reveals. Keep important faces and text legible in the dark.",
    defaultContext: "office",
    cameraMoves: ["slow push-in", "reveal"],
    defaultTransition: "dissolve",
    cameraStrength: 0.055,
    motionStrength: 0.82,
    textPulse: 0.008,
    treatment: "noir",
  },
  A7: {
    prompt: "A vintage rubber-hose cartoon: elastic poses, squash-and-stretch timing, springy steps, broad gestures, and theatrical staging. Keep the motion bouncy but smooth, with brief holds before comic beats.",
    defaultContext: "studio",
    cameraMoves: ["push-in", "pan right"],
    defaultTransition: "wipe-left",
    cameraStrength: 0.08,
    motionStrength: 1.42,
    textPulse: 0.035,
    treatment: "rubber",
  },
  A8: {
    prompt: "A bright schoolday series: a recurring teacher and students interact with desks, books, chalkboard, and classroom props. Use clear lesson demonstrations, attentive reactions, and consistent cast colors in every shot.",
    defaultContext: "classroom",
    cameraMoves: ["push-in", "pan left"],
    defaultTransition: "match-left",
    cameraStrength: 0.075,
    motionStrength: 1.1,
    textPulse: 0.025,
    treatment: "classroom",
  },
  A9: {
    prompt: "A warm everyday-adventure series: a recurring family or friend group moves through home, shops, and neighborhood settings. Make relationships visible through handoffs, glances, reactions, and small purposeful actions.",
    defaultContext: "home",
    cameraMoves: ["pan right", "push-in"],
    defaultTransition: "match-right",
    cameraStrength: 0.07,
    motionStrength: 1.02,
    textPulse: 0.02,
    treatment: "everyday",
  },
  A10: {
    prompt: "A reaction-comedy trio: distinctive recurring personalities, expressive faces, readable action/reaction timing, strong poses, and short emphasis captions. Vary wide setup shots with quick close-up reaction beats.",
    defaultContext: "studio",
    cameraMoves: ["push-in", "pan left"],
    defaultTransition: "cut",
    cameraStrength: 0.13,
    motionStrength: 1.35,
    textPulse: 0.045,
    treatment: "reaction",
  },
  B1: {
    prompt: "Minimal line-art cinema: fine clean strokes, generous negative space, a small number of purposeful shapes, and one controlled camera move. Keep the drawing uncluttered and the central action easy to follow.",
    defaultContext: "studio",
    cameraMoves: ["slow push-in", "pan left"],
    defaultTransition: "dissolve",
    cameraStrength: 0.045,
    motionStrength: 0.76,
    textPulse: 0.008,
    treatment: "minimal",
  },
  B2: {
    prompt: "Colorful hand-drawn animation: visible pencil character, layered watercolor-like color, imperfect paper edges, lively props, and organic movement. Use a warm, handcrafted composition rather than a sterile flat diagram.",
    defaultContext: "park",
    cameraMoves: ["pan right", "push-in"],
    defaultTransition: "wipe-left",
    cameraStrength: 0.07,
    motionStrength: 1.08,
    textPulse: 0.022,
    treatment: "hand-drawn",
  },
  B3: {
    prompt: "A retro television short: restrained broadcast colors, composed stage-like blocking, classic title-card typography, subtle analog texture, and measured camera pushes. Keep scanline treatment light enough for clear captions.",
    defaultContext: "studio",
    cameraMoves: ["pan left", "pull back"],
    defaultTransition: "dissolve",
    cameraStrength: 0.05,
    motionStrength: 0.8,
    textPulse: 0.012,
    treatment: "crt",
  },
  B4: {
    prompt: "A survival-thriller vignette: tense high-contrast composition, enclosing shadows, a visible obstacle, cautious movement, and a clear reveal. Keep the mood suspenseful but non-graphic, with the subject readable.",
    defaultContext: "cave",
    cameraMoves: ["slow push-in", "pan left"],
    defaultTransition: "wipe-right",
    cameraStrength: 0.085,
    motionStrength: 0.92,
    textPulse: 0.01,
    treatment: "thriller",
  },
  B5: {
    prompt: "A character-led visual explainer: a host demonstrates one idea at a time with clear props, simple diagrams, connected visual metaphors, and purposeful camera reframing. Keep diagrams large and avoid decorative clutter.",
    defaultContext: "technology",
    cameraMoves: ["push-in", "pan right"],
    defaultTransition: "match-left",
    cameraStrength: 0.07,
    motionStrength: 0.94,
    textPulse: 0.018,
    treatment: "infographic",
  },
  B6: {
    prompt: "A dynamic meme-cartoon short: bold reaction poses, snappy but readable timing, strong punch-in emphasis, comic speed accents, and high-contrast caption beats. Keep text concise and on-screen long enough to read.",
    defaultContext: "studio",
    cameraMoves: ["push-in", "pan left"],
    defaultTransition: "cut",
    cameraStrength: 0.14,
    motionStrength: 1.4,
    textPulse: 0.05,
    treatment: "meme",
  },
  B7: {
    prompt: "A pixel-theater scene: consistent chunky pixel-art geometry, limited retro palette, stepped movement, game-like staging, and deliberate visual transitions. Avoid smooth gradients and preserve crisp block edges.",
    defaultContext: "technology",
    cameraMoves: ["push-in", "pan right"],
    defaultTransition: "wipe-left",
    cameraStrength: 0.06,
    motionStrength: 0.95,
    textPulse: 0.018,
    treatment: "pixel",
    pixelScale: 8,
  },
  B8: {
    prompt: "A hand-drawn storybook ensemble: a consistent recurring cast, layered illustrated props, expressive but gentle movement, warm page-like colors, and a setting that changes with the story.",
    defaultContext: "park",
    cameraMoves: ["pan right", "slow push-in"],
    defaultTransition: "dissolve",
    cameraStrength: 0.06,
    motionStrength: 0.88,
    textPulse: 0.014,
    treatment: "storybook",
  },
  B9: {
    prompt: "A lively street-corner cartoon series led by a recurring host and guest: city storefronts, interview gestures, lively side-character reactions, expressive poses, and animated emphasis-text moments.",
    defaultContext: "city",
    cameraMoves: ["pan left", "push-in"],
    defaultTransition: "match-left",
    cameraStrength: 0.08,
    motionStrength: 1.12,
    textPulse: 0.028,
    treatment: "street",
  },
  B10: {
    prompt: "A cinematic 2D adventure series: a recurring shaded cast, layered photographic cave or city locations when relevant, foreground/background depth, measured camera movement, and clear coordinated action. Keep title contrast high and omit frame counters and duration labels.",
    defaultContext: "city",
    cameraMoves: ["slow push-in", "pull back"],
    defaultTransition: "dissolve",
    cameraStrength: 0.085,
    motionStrength: 1.05,
    textPulse: 0.02,
    treatment: "cinematic",
  },
};

export const MULTI_CHARACTER_STYLE_IDS = new Set(["A8", "A9", "A10", "B8", "B9", "B10"]);

export function videoStyleProfile(styleId: string): VideoStyleProfile {
  return VIDEO_STYLE_PROFILES[styleId] ?? VIDEO_STYLE_PROFILES.A2!;
}

export function localizedCameraMove(styleId: string, index: number, language: "en" | "am" | "ar"): string {
  const move = videoStyleProfile(styleId).cameraMoves[index % videoStyleProfile(styleId).cameraMoves.length]!;
  if (language === "en") return move;

  const translations: Record<string, { am: string; ar: string }> = {
    "slow push-in": {
      am: "ወደ ፊት ቀስ ብሎ መቅረብ",
      ar: "اقتراب بطيء بالكاميرا",
    },
    "push-in": {
      am: "ካሜራው ወደ ፊት ይቅረብ",
      ar: "تقريب الكاميرا إلى الداخل",
    },
    "pan left": {
      am: "ካሜራው ወደ ግራ ይንቀሳቀስ",
      ar: "تحريك الكاميرا إلى اليسار",
    },
    "pan right": {
      am: "ካሜራው ወደ ቀኝ ይንቀሳቀስ",
      ar: "تحريك الكاميرا إلى اليمين",
    },
    reveal: {
      am: "ትዕይንቱን ለማሳየት ካሜራው ወደ ኋላ ይጎትት",
      ar: "سحب الكاميرا للخلف لإظهار المشهد",
    },
    "pull back": {
      am: "ካሜራው ቀስ ብሎ ወደ ኋላ ይራቅ",
      ar: "إبعاد الكاميرا ببطء إلى الخلف",
    },
  };
  return translations[move]?.[language] ?? move;
}
