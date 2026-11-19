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
    prompt: "A monochrome ink-and-paper 3D short: sculpted characters with high-contrast ink-like shading, lively contour accents, economical crosshatching, and one bold visual focal point. Use dimensional minimal sets and keep each face and action instantly readable.",
    defaultContext: "studio",
    cameraMoves: ["slow push-in", "pan left"],
    defaultTransition: "dissolve",
    cameraStrength: 0.055,
    motionStrength: 0.9,
    textPulse: 0.01,
    treatment: "ink",
  },
  A2: {
    prompt: "A polished modern-pop 3D explainer: expressive character models, bright color blocking, tidy contemporary sets, layered graphic depth, and confident editorial framing. Use crisp deliberate gestures and varied medium and close shots.",
    defaultContext: "studio",
    cameraMoves: ["push-in", "pan right"],
    defaultTransition: "wipe-left",
    cameraStrength: 0.09,
    motionStrength: 1.05,
    textPulse: 0.025,
    treatment: "pop",
  },
  A3: {
    prompt: "A prehistoric cave-life 3D comedy: warm ochre rock materials, torchlit pools, carved textures, simple handmade tools, and playful discoveries. Let dimensional shadows and cave walls frame the action without obscuring faces.",
    defaultContext: "cave",
    cameraMoves: ["reveal", "pan right"],
    defaultTransition: "dissolve",
    cameraStrength: 0.075,
    motionStrength: 1.05,
    textPulse: 0.014,
    treatment: "prehistoric",
  },
  A4: {
    prompt: "A cozy, intimate 3D story: soft warm light, tactile domestic details, inviting close-ups, calm gestures, and quiet facial reactions. Use a slow camera drift and leave breathing room around the characters.",
    defaultContext: "home",
    cameraMoves: ["slow push-in", "pan left"],
    defaultTransition: "dissolve",
    cameraStrength: 0.05,
    motionStrength: 0.72,
    textPulse: 0.008,
    treatment: "cozy",
  },
  A5: {
    prompt: "A playful historical 3D story: parchment-inspired materials, era-neutral props, layered sets, warm sepia light, and clear character-led staging. Avoid specific real-world historical claims unless supplied in the source.",
    defaultContext: "studio",
    cameraMoves: ["pan left", "slow push-in"],
    defaultTransition: "wipe-right",
    cameraStrength: 0.065,
    motionStrength: 0.9,
    textPulse: 0.012,
    treatment: "parchment",
  },
  A6: {
    prompt: "An amber-noir 3D miniature film: deep shadow, restrained gold highlights, sculpted silhouettes, dramatic pools of light, and suspenseful slow reveals. Keep important faces and text legible in the dark.",
    defaultContext: "office",
    cameraMoves: ["slow push-in", "reveal"],
    defaultTransition: "dissolve",
    cameraStrength: 0.055,
    motionStrength: 0.82,
    textPulse: 0.008,
    treatment: "noir",
  },
  A7: {
    prompt: "A vintage rubber-hose 3D cartoon: elastic poses, squash-and-stretch timing, springy steps, broad gestures, and theatrical dimensional staging. Keep the motion bouncy but smooth, with brief holds before comic beats.",
    defaultContext: "studio",
    cameraMoves: ["push-in", "pan right"],
    defaultTransition: "wipe-left",
    cameraStrength: 0.08,
    motionStrength: 1.42,
    textPulse: 0.035,
    treatment: "rubber",
  },
  A8: {
    prompt: "A bright schoolday 3D series: a recurring teacher and students interact with desks, books, chalkboard, and classroom props. Use clear lesson demonstrations, attentive facial reactions, and consistent cast colors in every shot.",
    defaultContext: "classroom",
    cameraMoves: ["push-in", "pan left"],
    defaultTransition: "match-left",
    cameraStrength: 0.075,
    motionStrength: 1.1,
    textPulse: 0.025,
    treatment: "classroom",
  },
  A9: {
    prompt: "A warm everyday-adventure 3D series: a recurring family or friend group moves through detailed homes, shops, and neighborhood sets. Show relationships through handoffs, glances, reactions, and small purposeful actions.",
    defaultContext: "home",
    cameraMoves: ["pan right", "push-in"],
    defaultTransition: "match-right",
    cameraStrength: 0.07,
    motionStrength: 1.02,
    textPulse: 0.02,
    treatment: "everyday",
  },
  A10: {
    prompt: "A 3D reaction-comedy trio: distinctive recurring personalities, expressive faces, readable action/reaction timing, strong poses, and short emphasis captions. Vary wide setup shots with quick close-up reaction beats.",
    defaultContext: "studio",
    cameraMoves: ["push-in", "pan left"],
    defaultTransition: "cut",
    cameraStrength: 0.13,
    motionStrength: 1.35,
    textPulse: 0.045,
    treatment: "reaction",
  },
  B1: {
    prompt: "Minimal-form 3D cinema: finely sculpted clean shapes, generous negative space, a small number of purposeful objects, and one controlled camera move. Keep the dimensional scene uncluttered and the central action easy to follow.",
    defaultContext: "studio",
    cameraMoves: ["slow push-in", "pan left"],
    defaultTransition: "dissolve",
    cameraStrength: 0.045,
    motionStrength: 0.76,
    textPulse: 0.008,
    treatment: "minimal",
  },
  B2: {
    prompt: "Colorful handcrafted 3D animation: clay-like characters, layered watercolor-inspired color, softly imperfect materials, lively props, and organic movement. Use a warm handmade composition rather than a sterile diagram.",
    defaultContext: "park",
    cameraMoves: ["pan right", "push-in"],
    defaultTransition: "wipe-left",
    cameraStrength: 0.07,
    motionStrength: 1.08,
    textPulse: 0.022,
    treatment: "hand-drawn",
  },
  B3: {
    prompt: "A retro television 3D short: restrained broadcast colors, composed dimensional stage blocking, classic title-card typography, subtle analog texture, and measured camera pushes. Keep scanline treatment light enough for clear captions.",
    defaultContext: "studio",
    cameraMoves: ["pan left", "pull back"],
    defaultTransition: "dissolve",
    cameraStrength: 0.05,
    motionStrength: 0.8,
    textPulse: 0.012,
    treatment: "crt",
  },
  B4: {
    prompt: "A survival-thriller 3D vignette: tense high-contrast composition, enclosing environment shadows, a visible obstacle, cautious character movement, and a clear reveal. Keep the mood suspenseful but non-graphic, with faces readable.",
    defaultContext: "cave",
    cameraMoves: ["slow push-in", "pan left"],
    defaultTransition: "wipe-right",
    cameraStrength: 0.085,
    motionStrength: 0.92,
    textPulse: 0.01,
    treatment: "thriller",
  },
  B5: {
    prompt: "A character-led 3D visual explainer: a host demonstrates one idea at a time with dimensional props, simple diagrams, connected visual metaphors, and purposeful camera reframing. Keep diagrams large and avoid decorative clutter.",
    defaultContext: "technology",
    cameraMoves: ["push-in", "pan right"],
    defaultTransition: "match-left",
    cameraStrength: 0.07,
    motionStrength: 0.94,
    textPulse: 0.018,
    treatment: "infographic",
  },
  B6: {
    prompt: "A dynamic meme-cartoon 3D short: bold reaction poses, snappy but readable timing, strong punch-in emphasis, comic speed accents, and high-contrast caption beats. Keep text concise and on-screen long enough to read.",
    defaultContext: "studio",
    cameraMoves: ["push-in", "pan left"],
    defaultTransition: "cut",
    cameraStrength: 0.14,
    motionStrength: 1.4,
    textPulse: 0.05,
    treatment: "meme",
  },
  B7: {
    prompt: "A voxel-theater 3D scene: consistent chunky voxel geometry, limited retro palette, stepped movement, game-like staging, and deliberate visual transitions. Avoid smooth gradients and preserve crisp block edges.",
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
    prompt: "A sculpted storybook 3D ensemble: a consistent recurring cast, layered storybook props, expressive but gentle movement, warm page-like colors, and a dimensional setting that changes with the story.",
    defaultContext: "park",
    cameraMoves: ["pan right", "slow push-in"],
    defaultTransition: "dissolve",
    cameraStrength: 0.06,
    motionStrength: 0.88,
    textPulse: 0.014,
    treatment: "storybook",
  },
  B9: {
    prompt: "A lively street-corner 3D series led by a recurring host and guest: dimensional storefronts, interview gestures, lively side-character reactions, expressive poses, and animated emphasis-text moments.",
    defaultContext: "city",
    cameraMoves: ["pan left", "push-in"],
    defaultTransition: "match-left",
    cameraStrength: 0.08,
    motionStrength: 1.12,
    textPulse: 0.028,
    treatment: "street",
  },
  B10: {
    prompt: "A cinematic 3D adventure series: a recurring shaded cast, detailed procedural cave or city locations, foreground/background depth, measured camera movement, and clear coordinated action. Keep title contrast high and omit frame counters and duration labels.",
    defaultContext: "city",
    cameraMoves: ["slow push-in", "pull back"],
    defaultTransition: "dissolve",
    cameraStrength: 0.085,
    motionStrength: 1.05,
    textPulse: 0.02,
    treatment: "cinematic",
  },
};

export const MULTI_CHARACTER_STYLE_IDS = new Set(Object.keys(VIDEO_STYLE_PROFILES));

export function baseVideoStyleId(styleId: string): string {
  return styleId.replace(/-2d$/i, "");
}

export function isTwoDVideoStyle(styleId: string): boolean {
  return /-2d$/i.test(styleId);
}

export function supportsMultiCharacterStyle(styleId: string): boolean {
  return MULTI_CHARACTER_STYLE_IDS.has(baseVideoStyleId(styleId));
}

export function videoStyleProfile(styleId: string): VideoStyleProfile {
  return VIDEO_STYLE_PROFILES[baseVideoStyleId(styleId)] ?? VIDEO_STYLE_PROFILES.A2!;
}

export function videoStylePrompt(styleId: string): string {
  const prompt = videoStyleProfile(styleId).prompt;
  if (!isTwoDVideoStyle(styleId)) return prompt;
  return `${prompt
    .replace(/\b3D\b/gi, "2D illustrated")
    .replace(/\bdimensional\b/gi, "layered drawn")
    .replace(/\bsculpted\b/gi, "expressively drawn")
    .replace(/\bmaterials?\b/gi, "paper texture")
    .replace(/\bgeometry\b/gi, "clean outlines")} Render as frame-by-frame 2D cartoon illustration with crisp contours, expressive character acting, and visible motion in every scene.`;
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
