import type {
  CommercialSceneRole,
  CommercialSceneSlide,
  RealisticAdCastTheme,
  VideoVisualStyle,
} from '../types';

export const VIDEO_STYLE_OPTIONS: ReadonlyArray<{
  id: VideoVisualStyle;
  label: string;
  description: string;
}> = [
  {
    id: 'cinematic-full-frame',
    label: 'Cinematic Full-Frame Commercial',
    description: 'Bright 100% full-screen visuals with sleek TV lower-third caption bar & smooth zoom/pan',
  },
  {
    id: 'split-screen-storyteller',
    label: 'Split-Screen Storyteller',
    description: '65% crisp bright visual stage + 35% vibrant solid brand card with kinetic text & stickers',
  },
  {
    id: 'reels-pop-cut',
    label: 'Dynamic Reels / Shorts Pop-Cut',
    description: 'Fast snap zoom-in cuts, floating white/gold pill captions, offer stamp & story progress bars',
  },
  {
    id: 'floating-3d-showcase',
    label: '3D Floating Showcase Frame',
    description: 'Colorful blurred backdrop with tilted foreground photo/video cards sliding across 4 scenes',
  },
];

export const AD_CAST_THEME_OPTIONS: ReadonlyArray<{
  id: RealisticAdCastTheme;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'all-in-one',
    label: '🎬 All-in-One Realistic Ad Mix (Human + Animal + Utility + Classroom)',
    shortLabel: 'All-in-One Ad Mix',
    description:
      '4-scene commercial story: Utility close-up → Human & cute pet reaction → Teacher & live classroom → Smiling achiever & Brand Outro',
  },
  {
    id: 'teacher-classroom',
    label: '👨‍🏫 Teacher & Live Classroom',
    shortLabel: 'Teacher & Classroom',
    description:
      '4 inspiring instructor & student classroom scenes with smart screens, mentorship & graduation',
  },
  {
    id: 'human-students',
    label: '🧑 Realistic Human & Students',
    shortLabel: 'Human & Students',
    description:
      '4 relatable Indian student, parent & young professional lifestyle moments from curiosity to confidence',
  },
  {
    id: 'animal-mascot',
    label: '🐾 Cute Animal / Mascot Reaction',
    shortLabel: 'Cute Animal / Pet',
    description:
      '4 expressive puppy & pet reactions interacting playfully around laptops, phones & study setups',
  },
  {
    id: 'utility-gadgets',
    label: '🛠️ Utility, Gadgets & Daily Objects',
    shortLabel: 'Utility & Gadgets',
    description:
      '4 crisp close-up commercial shots of laptops, phones, notebooks, tea & modern workspace gear',
  },
  {
    id: 'custom-prompt-only',
    label: '🎨 Custom Prompt Only',
    shortLabel: 'Custom Prompt Only',
    description:
      '4 bespoke photorealistic scenes guided directly by your Custom Visual & Video Prompt',
  },
];

// Built-in studio photographs generated via AI asset pipeline (pure root-relative URLs)
export const STUDIO_COMMERCIAL_PHOTOS = {
  utility: '/src/assets/images/ad_scene_utility_1796275857726.jpg',
  humanPet: '/src/assets/images/ad_scene_human_pet_1796275857865.jpg',
  classroom: '/src/assets/images/ad_scene_classroom_1796275860101.jpg',
  achiever: '/src/assets/images/ad_scene_achiever_1796275858648.jpg',
} as const;

export interface ScenePromptSpec {
  sceneNumber: number;
  role: CommercialSceneRole;
  title: string;
  defaultCaption: string;
  fallbackImageUrl: string;
  visualDirection: string;
}

export function buildCommercialSceneSpecs(params: {
  topic: string;
  customPrompt?: string;
  businessName: string;
  category: string;
  tone: string;
  adCastTheme: RealisticAdCastTheme;
  variationSeed: number;
}): ScenePromptSpec[] {
  const { topic, customPrompt, businessName, category, tone, adCastTheme, variationSeed } =
    params;
  const cleanTopic = topic.trim() || `${businessName} ${category}`;
  const customDir = customPrompt?.trim()
    ? `Additional User Direction (follow faithfully; interpret English/Bengali/Hindi accurately): ${customPrompt.trim()}.`
    : '';

  const basePhotoRules = `Bright, vivid, sunlit, high-contrast full-frame Indian commercial advertising photography, clean luminous colors, natural daylight and shallow depth of field, 35mm/50mm DSLR cinema lens, expressive realistic faces and crisp details, zero dark muddy wash, zero text overlays, zero watermarks, Variation #${variationSeed}.`;

  switch (adCastTheme) {
    case 'teacher-classroom':
      return [
        {
          sceneNumber: 1,
          role: 'hook',
          title: 'Scene 1 · Smart Desk & Curriculum',
          defaultCaption: `Upgrade your future with ${cleanTopic}`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.utility,
          visualDirection: `${basePhotoRules} Close-up commercial shot of a modern Indian training desk with crisp computer screen, course workbook, pen, and warm daylight preparing for "${cleanTopic}". ${customDir}`,
        },
        {
          sceneNumber: 2,
          role: 'moment',
          title: 'Scene 2 · 1-on-1 Mentor Guidance',
          defaultCaption: 'Personal attention from experienced mentors',
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.classroom,
          visualDirection: `${basePhotoRules} Warm candid shot of an experienced Indian teacher sitting beside an inquisitive student, pointing thoughtfully at a laptop/monitor screen explaining practical skills for "${cleanTopic}". ${customDir}`,
        },
        {
          sceneNumber: 3,
          role: 'solution',
          title: 'Scene 3 · Live Classroom Practice',
          defaultCaption: `100% practical hands-on lab at ${businessName}`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.classroom,
          visualDirection: `${basePhotoRules} Wide editorial classroom photograph of an inspiring Indian computer/coaching teacher guiding a batch of engaged college students at sleek desktop computers inside a bright modern lab. ${customDir}`,
        },
        {
          sceneNumber: 4,
          role: 'outro',
          title: 'Scene 4 · Confident Graduate & Brand Outro',
          defaultCaption: `Join ${businessName} · Start your career today`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.achiever,
          visualDirection: `${basePhotoRules} Smiling confident young Indian graduate holding a completion folder and sleek laptop in a warm golden-lit smart studio office. ${customDir}`,
        },
      ];

    case 'human-students':
      return [
        {
          sceneNumber: 1,
          role: 'hook',
          title: 'Scene 1 · Everyday Study Setup',
          defaultCaption: `Ready to level up your skills?`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.utility,
          visualDirection: `${basePhotoRules} Morning sunlight on an Indian student study table with laptop, notebook, smartphone, and cup of tea related to "${cleanTopic}". ${customDir}`,
        },
        {
          sceneNumber: 2,
          role: 'moment',
          title: 'Scene 2 · Relatable Student Discovery',
          defaultCaption: `Finding the right career path made simple`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.humanPet,
          visualDirection: `${basePhotoRules} Expressive realistic young Indian college student in a cozy home living room reading a smartphone announcement for "${cleanTopic}" with genuine excitement and curiosity. ${customDir}`,
        },
        {
          sceneNumber: 3,
          role: 'solution',
          title: 'Scene 3 · Focused Training & Teamwork',
          defaultCaption: `Hands-on learning with supportive peers`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.classroom,
          visualDirection: `${basePhotoRules} Realistic shot of two Indian students smiling and collaborating on practical exercises on modern desktop computers in a bright studio. ${customDir}`,
        },
        {
          sceneNumber: 4,
          role: 'outro',
          title: 'Scene 4 · Career Ready Achiever',
          defaultCaption: `Build real confidence with ${businessName}`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.achiever,
          visualDirection: `${basePhotoRules} Confident smiling young Indian professional/student holding laptop and certificate folder in sunlit studio, warm rim light. ${customDir}`,
        },
      ];

    case 'animal-mascot':
      return [
        {
          sceneNumber: 1,
          role: 'hook',
          title: 'Scene 1 · Desk Setup & Curiosity',
          defaultCaption: `Something exciting is open on the screen!`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.utility,
          visualDirection: `${basePhotoRules} Photorealistic close-up of a cute golden retriever puppy resting its paws playfully near a laptop and notebook on a sunlit wooden study desk. ${customDir}`,
        },
        {
          sceneNumber: 2,
          role: 'moment',
          title: 'Scene 2 · Adorable Pet Reaction',
          defaultCaption: `Even your buddy can't miss this offer!`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.humanPet,
          visualDirection: `${basePhotoRules} Expressive young Indian student on a bright sofa looking at a smartphone while a super adorable golden retriever puppy tilts its head curiously right at the screen. ${customDir}`,
        },
        {
          sceneNumber: 3,
          role: 'solution',
          title: 'Scene 3 · Smart Learning Companion',
          defaultCaption: `Practical training tailored for your goals`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.classroom,
          visualDirection: `${basePhotoRules} Warm lifestyle shot of a cheerful Indian learner at a modern desk accompanied by an alert cute cat or puppy watching calmly beside study materials for "${cleanTopic}". ${customDir}`,
        },
        {
          sceneNumber: 4,
          role: 'outro',
          title: 'Scene 4 · Happy Achiever Finale',
          defaultCaption: `Enroll with ${businessName} today!`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.achiever,
          visualDirection: `${basePhotoRules} Joyful young Indian achiever smiling proudly with laptop and certificate in golden sunlit studio. ${customDir}`,
        },
      ];

    case 'utility-gadgets':
      return [
        {
          sceneNumber: 1,
          role: 'hook',
          title: 'Scene 1 · Morning Desk & Gadgets',
          defaultCaption: `Modern tools for modern careers`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.utility,
          visualDirection: `${basePhotoRules} Photorealistic macro overhead shot of an authentic Indian desk with laptop, crisp spreadsheet charts, smartphone, pen, notebook, and steaming tea cup in morning sunbeams. ${customDir}`,
        },
        {
          sceneNumber: 2,
          role: 'moment',
          title: 'Scene 2 · Precision Screen Close-Up',
          defaultCaption: `Real-world workflows, charts & software`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.utility,
          visualDirection: `${basePhotoRules} Shallow depth-of-field close-up of clean hands typing on a backlit laptop keyboard displaying colorful business analytics and "${cleanTopic}" workflow screens. ${customDir}`,
        },
        {
          sceneNumber: 3,
          role: 'solution',
          title: 'Scene 3 · Smart Lab Hardware',
          defaultCaption: `Learn directly on industry-grade systems`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.classroom,
          visualDirection: `${basePhotoRules} Crisp architectural interior view of sleek modern desktop monitors, keyboards, and illuminated workspace desks inside a tidy high-tech Indian training center. ${customDir}`,
        },
        {
          sceneNumber: 4,
          role: 'outro',
          title: 'Scene 4 · Empowered Workspace Outro',
          defaultCaption: `${businessName} · Practical Skills That Work`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.achiever,
          visualDirection: `${basePhotoRules} Confident Indian professional holding sleek silver laptop and portfolio in sunlit studio, warm bokeh. ${customDir}`,
        },
      ];

    case 'custom-prompt-only': {
      const promptSubject = customPrompt?.trim() || cleanTopic;
      return [
        {
          sceneNumber: 1,
          role: 'hook',
          title: 'Scene 1 · Opening Hook',
          defaultCaption: cleanTopic,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.utility,
          visualDirection: `${basePhotoRules} Scene 1 Establishing Hero Close-Up for "${businessName}" (${category}), Tone: ${tone}. Strictly follow: ${promptSubject}.`,
        },
        {
          sceneNumber: 2,
          role: 'moment',
          title: 'Scene 2 · Story & Emotion',
          defaultCaption: `Designed for ambitious learners & owners`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.humanPet,
          visualDirection: `${basePhotoRules} Scene 2 Expressive Mid-Shot Storytelling Frame for "${businessName}". Strictly follow: ${promptSubject}.`,
        },
        {
          sceneNumber: 3,
          role: 'solution',
          title: 'Scene 3 · Action & Demonstration',
          defaultCaption: `Hands-on quality with ${businessName}`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.classroom,
          visualDirection: `${basePhotoRules} Scene 3 Dynamic Action & Demonstration Frame for "${businessName}". Strictly follow: ${promptSubject}.`,
        },
        {
          sceneNumber: 4,
          role: 'outro',
          title: 'Scene 4 · Success & Brand Outro',
          defaultCaption: `Connect with ${businessName} today`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.achiever,
          visualDirection: `${basePhotoRules} Scene 4 Inspiring Wide Finale Portrait for "${businessName}". Strictly follow: ${promptSubject}.`,
        },
      ];
    }

    case 'all-in-one':
    default:
      return [
        {
          sceneNumber: 1,
          role: 'hook',
          title: 'Scene 1 · Everyday Utility & Workspace',
          defaultCaption: `Upgrade from everyday tools to real mastery`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.utility,
          visualDirection: `${basePhotoRules} Close-up photorealistic commercial shot of everyday utilities—open modern laptop with clean charts/software, books, smartphone, and warm chai cup—on a sunlit authentic Indian wooden desk tailored for "${cleanTopic}". ${customDir}`,
        },
        {
          sceneNumber: 2,
          role: 'moment',
          title: 'Scene 2 · Human & Cute Pet Reaction',
          defaultCaption: `Big dreams start with a curious spark!`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.humanPet,
          visualDirection: `${basePhotoRules} Expressive young Indian student or young professional sitting on a bright living room sofa holding a smartphone next to an adorable curious golden retriever puppy tilting its head playfully at the screen, reacting to "${cleanTopic}". ${customDir}`,
        },
        {
          sceneNumber: 3,
          role: 'solution',
          title: 'Scene 3 · Teacher & Live Classroom',
          defaultCaption: `Expert mentorship & live practical training`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.classroom,
          visualDirection: `${basePhotoRules} Warm, inspiring commercial shot of an Indian teacher smiling and guiding engaged students on modern desktop computers in a bright smart classroom or training studio for "${cleanTopic}". ${customDir}`,
        },
        {
          sceneNumber: 4,
          role: 'outro',
          title: 'Scene 4 · Confident Achiever & Brand Outro',
          defaultCaption: `Join ${businessName} · Build your bright future`,
          fallbackImageUrl: STUDIO_COMMERCIAL_PHOTOS.achiever,
          visualDirection: `${basePhotoRules} Confident smiling young Indian achiever holding a crisp certificate folder and sleek laptop inside a modern sunlit studio office with warm golden rim light, clean framing for brand outro. ${customDir}`,
        },
      ];
  }
}

export function getDefaultCommercialScenes(params: {
  topic: string;
  customPrompt?: string;
  businessName: string;
  category: string;
  tone: string;
  adCastTheme?: RealisticAdCastTheme;
  variationSeed?: number;
}): CommercialSceneSlide[] {
  const specs = buildCommercialSceneSpecs({
    topic: params.topic,
    customPrompt: params.customPrompt,
    businessName: params.businessName,
    category: params.category,
    tone: params.tone,
    adCastTheme: params.adCastTheme || 'all-in-one',
    variationSeed: params.variationSeed || 101,
  });

  return specs.map((spec) => ({
    sceneNumber: spec.sceneNumber,
    role: spec.role,
    title: spec.title,
    lowerThirdCaption: spec.defaultCaption,
    imageUrl: spec.fallbackImageUrl,
    sourceType: 'studio-photo',
  }));
}
