import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { QueryClient, QueryClientProvider, useIsMutating, useQueryClient } from '@tanstack/react-query';
import { Route, Switch, Router as WouterRouter, useLocation } from 'wouter';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BadgeCheck, Check, ChevronDown, Clapperboard, Download, ExternalLink, Eye, FileText, Film, FolderOpen, Layers3, Lightbulb, LockKeyhole, LogOut, Menu, Mic2, Plus, Search, Settings2, Shield, Sparkles, Trash2, UserRound, WandSparkles, X } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { VideoShareDialog } from '@/components/video-share-dialog';
import {
  getGetCurrentUserQueryKey, getListAdminUsersQueryKey, getListDownloadedVideosQueryKey, getListProjectsQueryKey, getListRenderJobsQueryKey, getListSocialConnectionsQueryKey, getListSocialProvidersQueryKey, getRenderVideoMutationKey,
  useAuthenticateTelegram, useCreateProject, useDeleteDownloadedVideo, useDeleteProject, useGenerateStoryboard, useGetCurrentUser,
  useCancelRenderJob, useListAdminUsers, useListDownloadedVideos, useListProjects, useListRenderJobs, useListSocialProviders, useLogOut, useRenderVideo,
  useRunTelegramDataCutover, useUpdateProject, useApproveProject,
  useDisconnectSocialAccount, useListSocialConnections, useUpdateSocialProviderProfile, useUpdateUserPreferences,
} from '@workspace/api-client-react';
import type { AdminUser, CartoonCastMember, DataCutoverResult, DownloadedVideo, Project, ProjectInput, RenderJob, Scene, SessionUser, SocialConnection, SocialProviderStatus } from '@workspace/api-client-react';
import type { VideoIdea } from '@workspace/api-client-react';
import { LanguageProvider, LanguageSwitcher, translateActive, useI18n, type LanguageCode } from '@/lib/i18n';
import { IdeasPage } from '@/pages/ideas-page';
import './workspace.css';
import './downloads.css';
import './youtube-channels.css';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false } } });
type Style = { id: string; name: string; engine: 'model' | 'code'; renderMode: '2d' | '3d'; image?: string; desc: string; featureTags?: string[] };
const styles: Style[] = [
  {id:'A1',name:'A1 Ink & Paper 3D',engine:'model',renderMode:'3d',image:'style-3d/a1.jpg',desc:'Sculpted monochrome characters, dramatic ink-like shading, and restrained sets.'},
  {id:'A2',name:'A2 Modern Pop 3D',engine:'model',renderMode:'3d',image:'style-3d/a2.jpg',desc:'Polished dimensional characters, bright color blocking, and contemporary environments.'},
  {id:'A3',name:'A3 Prehistoric Cave 3D',engine:'model',renderMode:'3d',image:'style-3d/a3.jpg',desc:'Expressive characters explore torchlit stone spaces with warm cinematic shadows.'},
  {id:'A4',name:'A4 Cozy Story 3D',engine:'model',renderMode:'3d',image:'style-3d/a4.jpg',desc:'Soft-lit homes, inviting materials, intimate close-ups, and gentle character acting.'},
  {id:'A5',name:'A5 Historical Story 3D',engine:'model',renderMode:'3d',image:'style-3d/a5.jpg',desc:'Layered storybook sets, era-neutral props, and warm sculpted character designs.'},
  {id:'A6',name:'A6 Amber Noir 3D',engine:'model',renderMode:'3d',image:'style-3d/a6.jpg',desc:'Deep cinematic shadows, amber rim light, suspenseful reveals, and expressive faces.'},
  {id:'A7',name:'A7 Elastic Cartoon 3D',engine:'model',renderMode:'3d',image:'style-3d/a7.jpg',desc:'Smooth squash-and-stretch, springy steps, broad gestures, and comic timing.'},
  {id:'A8',name:'A8 Schoolday Ensemble 3D',engine:'model',renderMode:'3d',image:'style-3d/a8.jpg',desc:'A recurring teacher-and-student cast interacts across detailed classroom sets.',featureTags:['Recurring cast','Classroom staging','Expressive reactions']},
  {id:'A9',name:'A9 Everyday Adventures 3D',engine:'model',renderMode:'3d',image:'style-3d/a9.jpg',desc:'A consistent family or friend group moves through homes, shops, and neighborhoods.',featureTags:['Recurring cast','Scene-aware sets','Story-driven motion']},
  {id:'A10',name:'A10 Reaction Comedy 3D',engine:'model',renderMode:'3d',image:'style-3d/a10.jpg',desc:'Expressive 3D performances, comic timing, big gestures, and fast reaction shots.',featureTags:['Dialogue and reactions','Animated captions','Comic timing']},
  {id:'B1',name:'B1 Minimal Form 3D',engine:'code',renderMode:'3d',image:'style-3d/b1.jpg',desc:'Clean sculpted forms, soft shadows, generous negative space, and readable staging.'},
  {id:'B2',name:'B2 Handcrafted Clay 3D',engine:'code',renderMode:'3d',image:'style-3d/b2.jpg',desc:'Tactile clay-like materials, layered color, handmade props, and organic motion.'},
  {id:'B3',name:'B3 Retro Broadcast 3D',engine:'code',renderMode:'3d',image:'style-3d/b3.jpg',desc:'Stage-lit sets, vintage broadcast color, measured camera moves, and clear titles.'},
  {id:'B4',name:'B4 Survival Thriller 3D',engine:'code',renderMode:'3d',image:'style-3d/b4.jpg',desc:'Atmospheric environments, directional light, cautious movement, and cinematic reveals.'},
  {id:'B5',name:'B5 Visual Explainer 3D',engine:'code',renderMode:'3d',image:'style-3d/b5.jpg',desc:'Characters demonstrate ideas with dimensional props, diagrams, and purposeful framing.'},
  {id:'B6',name:'B6 Dynamic Meme 3D',engine:'code',renderMode:'3d',image:'style-3d/b6.jpg',desc:'Bold reactions, energetic motion, dramatic punch-ins, and animated emphasis text.'},
  {id:'B7',name:'B7 Voxel Theater 3D',engine:'code',renderMode:'3d',image:'style-3d/b7.jpg',desc:'Chunky voxel characters, game-like sets, stepped motion, and a limited retro palette.'},
  {id:'B8',name:'B8 Storybook Ensemble 3D',engine:'code',renderMode:'3d',image:'style-3d/b8.jpg',desc:'A recurring cast explores warm, layered storybook environments with gentle motion.',featureTags:['Recurring cast','Storybook sets','Gentle motion']},
  {id:'B9',name:'B9 Street-Corner 3D',engine:'code',renderMode:'3d',image:'style-3d/b9.jpg',desc:'Hosts, guests, and passersby meet in colorful city sets with lively interactions.',featureTags:['Host and guest','Urban sets','Animated emphasis text']},
  {id:'B10',name:'B10 Cinematic Adventure 3D',engine:'code',renderMode:'3d',image:'style-3d/b10.jpg',desc:'A recurring dimensional cast moves through detailed cave and city environments.',featureTags:['3D environments','Recurring cast','Cinematic motion']},
  {id:'A1-2D',name:'A1 Classic Black & White',engine:'model',renderMode:'2d',image:'a1-classic.jpg',desc:'Expressive inked linework, textured paper, and lively hand-drawn acting.'},
  {id:'A2-2D',name:'A2 Modern Pop',engine:'model',renderMode:'2d',image:'a2-modern-pop.jpg',desc:'Bright contemporary cartoon characters, crisp outlines, and clean graphic sets.'},
  {id:'A3-2D',name:'A3 Prehistoric Cave',engine:'model',renderMode:'2d',image:'a3-cave.jpg',desc:'Earthy cave-life comedy with hand-drawn texture, firelight, and curious characters.'},
  {id:'A4-2D',name:'A4 Cozy Storytelling',engine:'model',renderMode:'2d',image:'a4-cozy.jpg',desc:'Gentle everyday scenes with warm color, soft shadows, and thoughtful expressions.'},
  {id:'A5-2D',name:'A5 Historical Cartoon',engine:'model',renderMode:'2d',image:'a5-history.jpg',desc:'Playful storybook history with era-inspired props and character-led action.'},
  {id:'A6-2D',name:'A6 Amber Noir',engine:'model',renderMode:'2d',image:'a6-amber.jpg',desc:'Cinematic drawn silhouettes, amber highlights, dramatic shadows, and mystery.'},
  {id:'A7-2D',name:'A7 Rubber Hose Animation',engine:'model',renderMode:'2d',image:'a7-rubber-hose.jpg',desc:'Bouncy vintage cartoon motion with elastic poses and playful timing.'},
  {id:'A8-2D',name:'A8 Schoolday Cartoon Series',engine:'model',renderMode:'2d',image:'a8-schoolday-cartoon.svg',desc:'A recurring teacher-and-student cast in expressive, animated classroom stories.',featureTags:['Recurring cast','Classroom staging','Expressive reactions']},
  {id:'A9-2D',name:'A9 Everyday Adventures',engine:'model',renderMode:'2d',image:'a9-everyday-adventures.svg',desc:'A colorful recurring cast in animated home, shop, and neighborhood stories.',featureTags:['Recurring cast','Scene-aware sets','Story-driven motion']},
  {id:'A10-2D',name:'A10 Reaction Comedy Trio',engine:'model',renderMode:'2d',image:'a10-reaction-comedy.svg',desc:'Quick cartoon exchanges with expressive poses, reaction beats, and big captions.',featureTags:['Dialogue and reactions','Animated captions','Comic timing']},
  {id:'B1-2D',name:'B1 Minimal Line Art',engine:'code',renderMode:'2d',image:'b1-minimal.jpg',desc:'Crisp animated sketch lines, simple staging, and plenty of breathing room.'},
  {id:'B2-2D',name:'B2 Colorful Hand-Drawn',engine:'code',renderMode:'2d',image:'b2-colorful.jpg',desc:'Handmade scenes with layered color, lively props, and expressive movement.'},
  {id:'B3-2D',name:'B3 Retro TV',engine:'code',renderMode:'2d',image:'b3-retro-tv.jpg',desc:'Broadcast-era panels, restrained colors, scan-line texture, and bold captions.'},
  {id:'B4-2D',name:'B4 Survival Thriller',engine:'code',renderMode:'2d',image:'b4-survival.jpg',desc:'Tense illustrated panels with dramatic shadows and a clear story obstacle.'},
  {id:'B5-2D',name:'B5 Character Explainer',engine:'code',renderMode:'2d',image:'b5-character.jpg',desc:'Character-led visual metaphors that make complex ideas easy to follow.'},
  {id:'B6-2D',name:'B6 Dynamic Meme Animation',engine:'code',renderMode:'2d',image:'b6-meme.jpg',desc:'Punchy cartoon panels, expressive movement, and a fast visual rhythm.'},
  {id:'B7-2D',name:'B7 Pixel Theater',engine:'code',renderMode:'2d',image:'b7-pixel.jpg',desc:'Retro pixel-art scenes with stepped character movement and game-like staging.'},
  {id:'B8-2D',name:'B8 Storybook Ensemble',engine:'code',renderMode:'2d',image:'b8-storybook-ensemble.svg',desc:'Hand-drawn storybook settings with a small, expressive animated ensemble.',featureTags:['Recurring cast','Storybook settings','Gentle motion']},
  {id:'B9-2D',name:'B9 Street-Corner Shorts',engine:'code',renderMode:'2d',image:'b9-street-corner.svg',desc:'Colorful city stories led by a host and guest with lively side-character reactions.',featureTags:['Host and guest','Urban settings','Animated emphasis text']},
  {id:'B10-2D',name:'B10 Cinematic 2D Adventures',engine:'code',renderMode:'2d',image:'b10-cinematic-adventure.svg',desc:'A recurring, richly shaded cast moves through cinematic cave and city scenes.',featureTags:['Cinematic backgrounds','Recurring cast','Coordinated motion']},
];
const CARTOON_STYLE_IDS = new Set(styles.map(style=>style.id));
const isTwoDStyle = (styleId:string) => styleId.toLowerCase().endsWith('-2d');
const styleIdForEngine = (styleId:string, engine:'model'|'code') => {
  const suffix = isTwoDStyle(styleId) ? '-2D' : '';
  const base = styleId.replace(/-2d$/i,'');
  const fallback = engine === 'model' ? 'A2' : 'B1';
  return `${base.startsWith(engine === 'model' ? 'A' : 'B') ? base : fallback}${suffix}`;
};
const defaultCartoonCast = (): CartoonCastMember[] => [
  {id:'cast-lead',name:'Mika',role:'Lead',personality:'Curious and expressive',shirtColor:'#e9784f',skinTone:'#ffd65f',hairStyle:'short',accessory:'cap'},
  {id:'cast-friend',name:'Lumi',role:'Friend',personality:'Thoughtful and warm',shirtColor:'#4b84ae',skinTone:'#fff5e8',hairStyle:'curly',accessory:'glasses'},
  {id:'cast-helper',name:'Tobi',role:'Helper',personality:'Playful and quick to react',shirtColor:'#6d9b78',skinTone:'#efbd91',hairStyle:'long',accessory:'backpack'},
];
const castForProject = (cast?: CartoonCastMember[]) => cast && cast.length >= 2 ? cast : defaultCartoonCast();
const imageUrl = (file?: string) => file ? `${import.meta.env.BASE_URL}images/${file}` : '';
const formatRuntime = (seconds:number) => {const minutes=Math.floor(seconds/60);const remainder=seconds%60;return minutes?`${minutes}m${remainder?` ${remainder}s`:''}`:`${seconds}s`;};
const MIN_TARGET_DURATION_SECONDS = 120;
const MAX_TARGET_DURATION_SECONDS = 180;
const normalizeTargetDuration = (seconds: number) =>
  Math.min(MAX_TARGET_DURATION_SECONDS, Math.max(MIN_TARGET_DURATION_SECONDS, Math.round(seconds / 5) * 5));
const blankProject = (contentLanguage: LanguageCode = 'en'): ProjectInput => ({ title: 'Untitled video', topic: '', script: '', hook: '', takeaway: '', engine: 'model', styleId: 'A2', aspectRatio: '16:9', durationSeconds: 150, voiceover: true, subtitles: true, soundEffects: false, contentLanguage, cartoonCast: [], scenes: [] });
const btnBase = 'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed';

function App() {
  return <LanguageProvider><QueryClientProvider client={queryClient}><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><AppRoutes /></WouterRouter></QueryClientProvider></LanguageProvider>;
}

function AppRoutes() {
  const { locale, setLocale, t } = useI18n();
  const [location, setLocation] = useLocation();
  const routeHistory = useRef<string[]>([]);
  const cache = useQueryClient();
  const session = useGetCurrentUser({ query: { queryKey: getGetCurrentUserQueryKey(), retry: false } });
  const user = session.data as SessionUser | undefined;
  const renderJobsQuery = useListRenderJobs({ query: {
    queryKey: getListRenderJobsQueryKey(),
    enabled: !!user,
    refetchInterval: query => query.state.data?.some(job => job.status === 'queued' || job.status === 'rendering' || job.status === 'uploading') ? 2500 : false,
  } });
  const renderJobs = (renderJobsQuery.data ?? []) as RenderJob[];
  const activeRenderJobs = renderJobs.filter(job => job.status === 'queued' || job.status === 'rendering' || job.status === 'uploading');
  const recentTerminalRender = renderJobs.find(job =>
    (job.status === 'completed' || job.status === 'failed')
    && Date.now() - new Date(job.updatedAt).getTime() < 10 * 60 * 1000,
  );
  const visibleRenderJob = activeRenderJobs[0] ?? recentTerminalRender;
  const [dismissedRenderJobId, setDismissedRenderJobId] = useState('');
  const handledRenderCompletions = useRef(new Set<string>());
  const telegramLogin = useAuthenticateTelegram();
  const telegramInitData = window.Telegram?.WebApp?.initData ?? '';
  const telegramLoginAttempted = useRef(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [toast, setToast] = useState('');
  const [current, setCurrent] = useState<Project | null>(null);
  const projectsQuery = useListProjects({ query: { queryKey: getListProjectsQueryKey(), enabled: !!user } });
  const projects = (projectsQuery.data ?? []) as Project[];
  const rootCreate = useCreateProject();
  const rootUpdate = useUpdateProject();
  const [ideaHandoffPending, setIdeaHandoffPending] = useState(false);
  const ideaHandoffBusy = useRef(false);
  const logout = useLogOut();
  const savePreferences = useUpdateUserPreferences();
  const notify = (message: string) => setToast(t(message));
  const cancelRender = useCancelRenderJob({
    mutation: {
      onSuccess: () => {
        cache.invalidateQueries({ queryKey: getListRenderJobsQueryKey() });
        notify('Queued render cancelled.');
      },
      onError: error => {
        cache.invalidateQueries({ queryKey: getListRenderJobsQueryKey() });
        notify(errorText(error));
      },
    },
  });
  useEffect(() => {
    for (const job of renderJobs) {
      if (job.status === 'completed' && !handledRenderCompletions.current.has(job.id)) {
        handledRenderCompletions.current.add(job.id);
        cache.invalidateQueries({ queryKey: getListDownloadedVideosQueryKey() });
      }
    }
  }, [renderJobs, cache]);
  useEffect(() => {
    const webApp = window.Telegram?.WebApp;
    if (!webApp) return;
    webApp.ready();
    webApp.expand();
    const applyTelegramTheme = () => {
      const root = document.documentElement;
      const theme = webApp.themeParams;
      if (theme.bg_color) root.style.setProperty('--tg-theme-bg-color', theme.bg_color);
      if (theme.text_color) root.style.setProperty('--tg-theme-text-color', theme.text_color);
      if (theme.secondary_bg_color) root.style.setProperty('--tg-theme-secondary-bg-color', theme.secondary_bg_color);
      if (theme.button_color) root.style.setProperty('--tg-theme-button-color', theme.button_color);
      if (theme.button_text_color) root.style.setProperty('--tg-theme-button-text-color', theme.button_text_color);
      if (webApp.viewportHeight) root.style.setProperty('--tg-viewport-height', `${webApp.viewportHeight}px`);
      if (webApp.contentSafeAreaInset) {
        root.style.setProperty('--tg-content-safe-area-top', `${webApp.contentSafeAreaInset.top}px`);
        root.style.setProperty('--tg-content-safe-area-right', `${webApp.contentSafeAreaInset.right}px`);
        root.style.setProperty('--tg-content-safe-area-bottom', `${webApp.contentSafeAreaInset.bottom}px`);
        root.style.setProperty('--tg-content-safe-area-left', `${webApp.contentSafeAreaInset.left}px`);
      } else if (webApp.safeAreaInset) {
        root.style.setProperty('--tg-content-safe-area-top', `${webApp.safeAreaInset.top}px`);
        root.style.setProperty('--tg-content-safe-area-right', `${webApp.safeAreaInset.right}px`);
        root.style.setProperty('--tg-content-safe-area-bottom', `${webApp.safeAreaInset.bottom}px`);
        root.style.setProperty('--tg-content-safe-area-left', `${webApp.safeAreaInset.left}px`);
      }
    };
    applyTelegramTheme();
    webApp.onEvent('themeChanged', applyTelegramTheme);
    webApp.onEvent('viewportChanged', applyTelegramTheme);
    return () => {
      webApp.offEvent('themeChanged', applyTelegramTheme);
      webApp.offEvent('viewportChanged', applyTelegramTheme);
    };
  }, []);
  useEffect(() => {
    const history = routeHistory.current;
    if (history[history.length - 1] !== location) {
      history.push(location);
      if (history.length > 30) history.shift();
    }
  }, [location]);
  useEffect(() => {
    const webApp = window.Telegram?.WebApp;
    if (
      !webApp ||
      typeof webApp.isVersionAtLeast !== 'function' ||
      !webApp.isVersionAtLeast('6.1')
    ) return;
    const onBack = () => {
      const history = routeHistory.current;
      if (history[history.length - 1] === location) history.pop();
      setLocation(history[history.length - 1] ?? '/');
    };
    if (user && location !== '/') {
      webApp.BackButton.show();
      webApp.BackButton.onClick(onBack);
    } else {
      webApp.BackButton.hide();
    }
    return () => webApp.BackButton.offClick(onBack);
  }, [user?.id, location, setLocation]);
  useEffect(() => {
    if (!telegramInitData || user || session.isLoading || telegramLoginAttempted.current) return;
    telegramLoginAttempted.current = true;
    telegramLogin.mutate(
      { data: { initData: telegramInitData } },
      {
        onSuccess: verifiedUser => {
          setLocale(verifiedUser.locale);
          cache.setQueryData(getGetCurrentUserQueryKey(), verifiedUser);
          cache.invalidateQueries({ queryKey: getListProjectsQueryKey() });
          setLocation('/studio');
        },
      },
    );
  }, [telegramInitData, user?.id, session.isLoading]);
  useEffect(() => {
    if (user && user.locale !== locale) setLocale(user.locale);
  }, [user?.id, user?.locale]);
  const changeInterfaceLanguage = (next: LanguageCode) => {
    const previous = locale;
    setLocale(next);
    if (!user) return;
    savePreferences.mutate(
      { data: { locale: next, contentLanguage: user.contentLanguage } },
      {
        onSuccess: updated => cache.setQueryData(getGetCurrentUserQueryKey(), updated),
        onError: error => {
          setLocale(previous);
          notify(errorText(error));
        },
      },
    );
  };
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(''), 2800); return () => window.clearTimeout(timer); }, [toast]);
  useEffect(() => {
    if (!projects.length) { setCurrent(null); return; }
    setCurrent(existing => {
      const latest = existing && projects.find(p => p.id === existing.id);
      if (!latest) return projects[0];
      return latest.approvedAt !== existing.approvedAt ? { ...existing, approvedAt: latest.approvedAt } : existing;
    });
  }, [projects]);
  const signOut = () => logout.mutate(undefined, { onSuccess: () => { cache.clear(); setCurrent(null); setLocation('/'); notify('Signed out securely'); }, onError: () => notify('Could not sign out. Try again.') });
  const isAdmin = user?.role === 'admin';
  return <div className="app-shell grain" dir={locale === 'ar' ? 'rtl' : 'ltr'} lang={locale === 'am' ? 'am-ET' : locale}>
    {user && <aside className={`sidebar ${mobileNav ? 'nav-open' : ''}`}>
      <div className="brand"><div className="brand-mark"><Clapperboard size={19}/></div><div><div className="brand-name">STICKMAN<span> / DIRECTOR</span></div><div className="brand-kicker">{t('A STORYBOARD WORKSPACE')}</div></div><button className="mobile-close" data-testid="button-close-nav" onClick={()=>setMobileNav(false)} aria-label={t('Close navigation')}><X size={18}/></button></div>
      <div className="workspace-label mono">{t('YOUR STUDIO')} <span>01</span></div>
      <nav className="nav-links">
        <NavButton active={location==='/studio'} click={()=>{setLocation('/studio');setMobileNav(false)}} icon={<Layers3 size={17}/>} label="Studio"/>
        <NavButton active={location==='/ideas'} click={()=>{setLocation('/ideas');setMobileNav(false)}} icon={<Lightbulb size={17}/>} label="Idea Finder"/>
        <NavButton active={location==='/projects'} click={()=>{setLocation('/projects');setMobileNav(false)}} icon={<FolderOpen size={17}/>} label="Projects" count={projects.length}/>
        <NavButton active={location==='/downloads'} click={()=>{setLocation('/downloads');setMobileNav(false)}} icon={<Download size={17}/>} label="Downloaded videos"/>
        <NavButton active={location==='/styles'} click={()=>{setLocation('/styles');setMobileNav(false)}} icon={<Film size={17}/>} label="Style library"/>
        <NavButton active={location==='/settings'} click={()=>{setLocation('/settings');setMobileNav(false)}} icon={<Settings2 size={17}/>} label="Settings"/>
        {isAdmin && <NavButton active={location==='/admin'} click={()=>{setLocation('/admin');setMobileNav(false)}} icon={<Shield size={17}/>} label="Admin desk"/>}
      </nav>
      <button className="new-project" data-testid="button-new-project-nav" onClick={()=>createNew()}><Plus size={16}/> {t('New project')}</button>
      <div className="side-divider"/>
      <div className="side-note"><div className="side-note-icon"><WandSparkles size={16}/></div><div><strong>{t('Make the brief first.')}</strong><p>{t('Shape a clear story, then direct each frame before the render.')}</p></div></div>
      <div className="sidebar-bottom"><div className="avatar">{initials(user.fullName)}</div><div><strong data-testid="text-current-user">{user.fullName}</strong><span>@{user.telegramUsername ?? user.telegramUserId} · {t(user.role)}</span></div><button className="side-logout" data-testid="button-sign-out" onClick={signOut} aria-label={t('Sign out securely')} title={t('Sign out securely')}><LogOut size={15}/></button></div>
    </aside>}
    {user && mobileNav && <button className="mobile-scrim" onClick={()=>setMobileNav(false)} aria-label={t('Close navigation')}/>}
    <main className={`main-area ${!user ? 'public-main' : ''}`}>
       {user && <header className="topbar"><button className="hamburger" data-testid="button-open-nav" onClick={()=>setMobileNav(true)} aria-label={t('Open menu')}><Menu size={20}/></button><div className="crumb"><span>Stickman Director</span><span className="crumb-slash">/</span><strong>{routeLabel(location)}</strong></div><div className="top-actions">{location==='/studio' && <span className="local-save" data-testid="status-private-workspace"><i className="saved-dot"/>{t('Private workspace')}</span>}<LanguageSwitcher onChange={changeInterfaceLanguage}/></div></header>}
        {user && visibleRenderJob && visibleRenderJob.id !== dismissedRenderJobId && <div className={`render-progress background-render-banner ${visibleRenderJob.status==='failed'?'render-status-failed':''} ${visibleRenderJob.status==='completed'?'render-status-complete':''}`} role="status" aria-live="polite" data-testid="status-background-render">
          <i/>
          <span>{visibleRenderJob.status==='queued'
            ? t('Render queued for {{title}}. You can leave this page; it will continue in the background.',{title:visibleRenderJob.title})
            : visibleRenderJob.status==='rendering'
              ? t('Rendering {{title}} in the background… {{progress}}%',{title:visibleRenderJob.title,progress:visibleRenderJob.progress})
              : visibleRenderJob.status==='uploading'
                ? t('Saving {{title}} to your video library…',{title:visibleRenderJob.title})
                : visibleRenderJob.status==='completed'
                  ? t('MP4 ready: {{title}}. It is saved in your video library.',{title:visibleRenderJob.title})
                  : t(visibleRenderJob.errorMessage ?? 'The render stopped before the MP4 could be saved. Your project is unchanged; try again.')}</span>
          {visibleRenderJob.status==='completed'&&<button className="text-link" type="button" onClick={()=>setLocation('/downloads')}>{t('Open video library')} <ArrowRight size={13}/></button>}
          {visibleRenderJob.status==='failed'&&<button className="text-link" type="button" onClick={()=>setLocation('/studio')}>{t('Open studio')} <ArrowRight size={13}/></button>}
          {visibleRenderJob.status==='queued'&&<button className="text-link" type="button" data-testid="button-cancel-queued-render" disabled={cancelRender.isPending} onClick={()=>cancelRender.mutate({id:visibleRenderJob.id})}>{cancelRender.isPending?t('Cancelling…'):t('Cancel render')}</button>}
          <button className="render-status-dismiss" type="button" aria-label={t('Dismiss render status')} onClick={()=>setDismissedRenderJobId(visibleRenderJob.id)}><X size={14}/></button>
        </div>}
      <div className={user?'content':'public-content'}>
        <Switch>
          <Route path="/"><Landing user={user} onStudio={()=>setLocation('/studio')} onLocation={setLocation}/></Route>
          <Route path="/studio">{user ? <Editor user={user} projects={projects} projectsLoading={projectsQuery.isLoading} projectsError={projectsQuery.isError} retryProjects={()=>projectsQuery.refetch()} current={current} setCurrent={setCurrent} notify={notify} renderJobs={renderJobs} cancelRender={(jobId)=>cancelRender.mutate({id:jobId})} cancelRenderPending={cancelRender.isPending} onProjects={()=>setLocation('/projects')} onStyles={()=>setLocation('/styles')} onDownloads={()=>setLocation('/downloads')}/> : <TelegramSignIn loading={session.isLoading||telegramLogin.isPending} error={telegramLogin.error}/>}</Route>
          <Route path="/ideas">{user ? <IdeasPage contentLanguage={user.contentLanguage} locale={locale} isUsingIdea={ideaHandoffPending} onUseIdea={useIdeaInStudio}/> : <TelegramSignIn loading={session.isLoading||telegramLogin.isPending} error={telegramLogin.error}/>}</Route>
          <Route path="/projects">{user ? <ProjectsPage projects={projects} defaultLanguage={user.contentLanguage} loading={projectsQuery.isLoading} error={projectsQuery.isError} retry={()=>projectsQuery.refetch()} open={p=>{setCurrent(p);setLocation('/studio');}} notify={notify} onBack={()=>setLocation('/studio')}/> : <TelegramSignIn loading={session.isLoading||telegramLogin.isPending} error={telegramLogin.error}/>}</Route>
          <Route path="/downloads">{user ? <DownloadsPage user={user} onBack={()=>setLocation('/studio')} notify={notify}/> : <TelegramSignIn loading={session.isLoading||telegramLogin.isPending} error={telegramLogin.error}/>}</Route>
          <Route path="/styles">{user ? <StylesPage selected={current?.styleId??'A2'} engine={current?.engine??'model'} onChoose={style=>{if(current)setCurrent({...current,styleId:style.id,engine:style.engine,approvedAt:null});setLocation('/studio');notify(`${style.name} selected`);}} onBack={()=>setLocation('/studio')}/> : <TelegramSignIn loading={session.isLoading||telegramLogin.isPending} error={telegramLogin.error}/>}</Route>
          <Route path="/settings">{user ? <SettingsPage user={user} notify={notify} onBack={()=>setLocation('/studio')}/> : <TelegramSignIn loading={session.isLoading||telegramLogin.isPending} error={telegramLogin.error}/>}</Route>
           <Route path="/admin">{isAdmin ? <AdminPage notify={notify} onBack={()=>setLocation('/settings')}/> : <NotFound back={()=>setLocation(user?'/studio':'/')}/>}</Route>
          <Route><NotFound back={()=>setLocation(user?'/studio':'/')}/></Route>
        </Switch>
      </div>
    </main>
    {toast&&<div className="toast" role="status" data-testid="status-toast"><Check size={16}/>{toast}</div>}
  </div>;

  function createNew() {
    rootCreate.mutate({data:blankProject(user?.contentLanguage ?? locale)},{onSuccess:p=>{setCurrent(p);cache.invalidateQueries({queryKey:getListProjectsQueryKey()});setLocation('/studio');notify('New project created');},onError:e=>notify(errorText(e))});
    setMobileNav(false);
  }

  function useIdeaInStudio(idea: VideoIdea) {
    if (ideaHandoffBusy.current) return;
    ideaHandoffBusy.current = true;
    setIdeaHandoffPending(true);
    const createIdeaProject = () => rootCreate.mutate(
      { data: { ...blankProject(user?.contentLanguage ?? locale), title: idea.title, topic: idea.title, script: `${idea.concept}\n\n${idea.whyNow}`, hook: idea.hook, takeaway: idea.whyNow } },
      {
        onSuccess: project => {
          setCurrent(project);
          cache.invalidateQueries({queryKey:getListProjectsQueryKey()});
          setLocation('/studio');
          notify('New project ready');
          ideaHandoffBusy.current = false;
          setIdeaHandoffPending(false);
        },
        onError: error => {
          notify(errorText(error));
          ideaHandoffBusy.current = false;
          setIdeaHandoffPending(false);
        },
      },
    );
    const savedProject = current ? projects.find(project => project.id === current.id) ?? undefined : undefined;
    if (current && projectHasUnsavedChanges(current, savedProject)) {
      rootUpdate.mutate(
        { id: current.id, data: projectInput(current) },
        {
          onSuccess: saved => {
            setCurrent(saved);
            cache.invalidateQueries({queryKey:getListProjectsQueryKey()});
            createIdeaProject();
          },
          onError: error => {
            notify(errorText(error));
            ideaHandoffBusy.current = false;
            setIdeaHandoffPending(false);
          },
        },
      );
      return;
    }
    createIdeaProject();
  }
}

function NavButton({active,click,icon,label,count}:{active:boolean;click:()=>void;icon:ReactNode;label:string;count?:number}) {
  return <button className={`nav-item ${active?'active':''}`} onClick={click} data-testid={`nav-${label.toLowerCase().replaceAll(' ','-')}`}>{icon}{translateActive(label)}{count!==undefined&&<span className="nav-count">{count}</span>}</button>;
}
function PageBack({onClick,label}:{onClick:()=>void;label:string}) {
  return <button className="page-back" type="button" onClick={onClick} data-testid={`button-${label.toLowerCase().replaceAll(' ','-')}`}><ArrowLeft size={14}/>{translateActive(label)}</button>;
}

function initials(name:string){return name.split(/\s+/).slice(0,2).map(s=>s[0]?.toUpperCase()??'').join('')||'SD';}
function routeLabel(path:string){return translateActive(({'/studio':'Studio','/ideas':'Idea Finder','/projects':'Projects','/downloads':'Downloaded videos','/styles':'Style library','/settings':'Account settings','/admin':'Admin desk'} as Record<string,string>)[path]??'Welcome');}
function errorText(error:unknown){return translateActive(error instanceof Error?error.message:'Something went wrong. Please try again.');}
const TELEGRAM_LAUNCH_URL = 'https://t.me/myfemflowbot?startapp';

function TelegramSignIn({loading,error}:{loading:boolean;error:unknown}) {
  const t=translateActive;
  return <div className="telegram-gate fade-in">
    <span className="eyebrow"><span className="eyebrow-line"/>STICKMAN / DIRECTOR</span>
    <h1 className="display">{t('Continue in Telegram.')}</h1>
    <p>{t('This private workspace uses verified Telegram identity. Open it from @myfemflowbot to continue.')}</p>
    {loading&&<div className="telegram-login-status" role="status">{t('Checking your Telegram session…')}</div>}
    {error ? <div className="form-error" role="alert">{errorText(error)}</div> : null}
    <a className="btn btn-primary" href={TELEGRAM_LAUNCH_URL} data-testid="link-open-telegram">{t('Open @myfemflowbot')} <ArrowRight size={15}/></a>
  </div>;
}

function Landing({user,onStudio,onLocation}:{user?:SessionUser;onStudio:()=>void;onLocation:(path:string)=>void}) {
  const t=translateActive;
  return <div className="landing-page">
    <header className="landing-nav"><button className="landing-brand" onClick={()=>onLocation('/')} data-testid="link-brand-home"><span className="brand-mark"><Clapperboard size={18}/></span>STICKMAN <i>/</i> DIRECTOR</button><div className="landing-nav-links"><a href="#method" data-testid="link-method">{t('The method')}</a><a href="#deliverables" data-testid="link-deliverables">{t('What you make')}</a><LanguageSwitcher/>{user?<button className="btn btn-primary" data-testid="button-enter-studio" onClick={onStudio}>{t('Enter the studio')} <ArrowRight size={15}/></button>:<a className="btn btn-primary" data-testid="link-open-telegram" href={TELEGRAM_LAUNCH_URL}>{t('Open in Telegram')} <ArrowRight size={15}/></a>}</div></header>
    <section className="landing-hero"><div className="hero-copy"><span className="eyebrow"><span className="eyebrow-line"/>{t('A SMALL STUDIO FOR BIG IDEAS')}</span><h1 className="display">{t('From rough thought')}<br/><em>{t('to ready-to-render.')}</em></h1><p>{t('Create animated 2D cartoons or cinematic 3D storyboards — editable scene by scene and ready to render as an MP4.')}</p><div className="hero-actions">{user?<button className="btn btn-primary hero-cta" onClick={onStudio} data-testid="button-start-making">{t('Open your studio')} <ArrowRight size={16}/></button>:<a className="btn btn-primary hero-cta" href={TELEGRAM_LAUNCH_URL} data-testid="button-start-making">{t('Start making in Telegram')} <ArrowRight size={16}/></a>}</div><div className="hero-proof"><span><BadgeCheck size={15}/> {t('Your projects stay yours')}</span><span><Layers3 size={15}/> {t('Editable scene direction')}</span></div></div>
      <div className="hero-board" aria-label={t('Illustrated storyboard sample')}><div className="board-top"><span className="mono">{t("DIRECTOR'S BOARD / 01")}</span><span className="board-live"><i/> {t('IN DEVELOPMENT')}</span></div><div className="board-scene scene-one"><span className="frame-label mono">{t('FRAME 01 · THE HOOK')}</span><div className="sketch-sun"/><div className="sketch-character"><i/><i/><i/><i/></div><div className="sketch-object">?</div><div className="sketch-ground"/></div><div className="board-caption"><span>01</span><p>{t('“Why does your phone battery hate the cold?”')}</p><span className="mono">06 SEC</span></div><div className="board-timeline"><i/><i/><i/><i/><i/><span>01:00</span></div><div className="board-stamp">{t('A STORY')}<br/>{t('IN MOTION')}</div></div>
    </section>
    <section className="landing-stats"><div><span className="mono">01 / {t('FIND THE POINT')}</span><strong>{t('One idea, clearly told.')}</strong></div><div><span className="mono">02 / {t('DIRECT THE FRAMES')}</span><strong>{t('Every scene stays editable.')}</strong></div><div><span className="mono">03 / {t('MAKE THE FILE')}</span><strong>{t('Render an MP4 to download.')}</strong></div></section>
    <section className="landing-method" id="method"><div className="section-side"><span className="eyebrow"><span className="eyebrow-line"/>{t('THE WORKFLOW')}</span><h2 className="display">{t('A director’s desk,')}<br/>{t('not a prompt box.')}</h2><p>{t('Good explainers are built on decisions. Keep those decisions visible, deliberate, and yours.')}</p></div><div className="method-steps"><article><span className="mono">01</span><div><h3>{t('Find the story spine')}</h3><p>{t('Set the topic, shape the script, name the hook and takeaway.')}</p></div><ArrowRight size={17}/></article><article><span className="mono">02</span><div><h3>{t('Direct each beat')}</h3><p>{t('Choose a visual language, then refine narration, framing, movement, and sound.')}</p></div><ArrowRight size={17}/></article><article><span className="mono">03</span><div><h3>{t('Take it to picture')}</h3><p>{t('Generate a first pass, edit it into shape, then render a downloadable MP4.')}</p></div><ArrowRight size={17}/></article></div></section>
    <section className="landing-deliverables" id="deliverables"><div className="deliverable-art"><div className="mini-frame"><span className="mono">{t('SHOT / MEDIUM')}</span><div className="little-stick"><i/><i/><i/><i/></div><div className="mini-sun"/></div><div className="deliverable-tag mono">{t('VISUAL METAPHOR')}<br/><b>{t('THE IDEA, MADE VISIBLE')}</b></div></div><div><span className="eyebrow"><span className="eyebrow-line"/>{t('FROM IDEA TO EXPORT')}</span><h2 className="display">{t('A working storyboard')}<br/>{t('with a real finish line.')}</h2><p>{t('Nothing gets flattened into a one-shot output. Your script, scenes, style, sound and timing remain in a production-ready project you can keep refining.')}</p>{user?<button className="btn btn-primary" onClick={onStudio} data-testid="button-build-storyboard">{t('Build a storyboard')} <ArrowRight size={15}/></button>:<a className="btn btn-primary" href={TELEGRAM_LAUNCH_URL} data-testid="button-build-storyboard">{t('Build in Telegram')} <ArrowRight size={15}/></a>}</div></section>
    <section className="landing-account"><div><Shield size={20}/><span className="mono">{t('ACCOUNT BOUNDARIES')}</span></div><h2>{t('Private by design.')}<br/><em>{t('Clear when it matters.')}</em></h2><p>{t('Sign in with your verified Telegram identity. Your Telegram account stays linked to your projects, and administrator access is tied to its stable Telegram user ID.')}</p>{user?<button className="text-link" onClick={()=>onLocation('/settings')} data-testid="link-account-details">{t('Manage account')} <ArrowRight size={14}/></button>:<a className="text-link" href={TELEGRAM_LAUNCH_URL} data-testid="link-account-details">{t('Open your Telegram account')} <ArrowRight size={14}/></a>}</section>
    <footer className="landing-footer"><span>STICKMAN / DIRECTOR</span><span className="mono">{t('IDEAS INTO FRAME-BY-FRAME DIRECTION')}</span><a href={TELEGRAM_LAUNCH_URL} data-testid="link-footer-sign-in">{t('Open in Telegram')} <ArrowRight size={13}/></a></footer>
  </div>;
}

type ActionDialogConfig = {
  title: string;
  message: string;
  confirmLabel: string;
  inputLabel?: string;
  initialValue?: string;
  tone?: 'danger';
  onConfirm: (value: string) => void;
};

function ActionDialog({config,onClose}:{config:ActionDialogConfig|null;onClose:()=>void}) {
  const [value,setValue]=useState('');
  const inputRef=useRef<HTMLInputElement>(null);
  useEffect(()=>{setValue(config?.initialValue??'');},[config]);
  useEffect(()=>{if(config?.inputLabel)inputRef.current?.focus();},[config?.inputLabel]);
  const submit=(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    if(!config)return;
    const cleaned=value.trim();
    if(config.inputLabel&&!cleaned){inputRef.current?.focus();return;}
    config.onConfirm(cleaned);
    onClose();
  };
  return <Dialog open={!!config} onOpenChange={open=>{if(!open)onClose();}}>
    {config&&<DialogContent className="director-dialog" data-testid="dialog-action">
      <DialogHeader className="director-dialog-header"><DialogTitle className="director-dialog-title">{translateActive(config.title)}</DialogTitle><DialogDescription className="director-dialog-copy">{translateActive(config.message)}</DialogDescription></DialogHeader>
      <form className="director-dialog-form" onSubmit={submit}>
        {config.inputLabel&&<label className="director-dialog-field">{translateActive(config.inputLabel)}<input ref={inputRef} data-testid="input-dialog-value" autoComplete="off" maxLength={160} required value={value} onChange={event=>setValue(event.target.value)}/></label>}
        <div className="director-dialog-actions"><button className="btn btn-outline" type="button" onClick={onClose} data-testid="button-dialog-back"><ArrowLeft size={14}/>{translateActive('Back')}</button><button className={`btn ${config.tone==='danger'?'dialog-danger':'btn-primary'}`} type="submit" data-testid="button-dialog-confirm">{translateActive(config.confirmLabel)}</button></div>
      </form>
    </DialogContent>}
  </Dialog>;
}

function Editor({user,projects,projectsLoading,projectsError,retryProjects,current,setCurrent,notify,renderJobs,cancelRender,cancelRenderPending,onProjects,onStyles,onDownloads}:{user:SessionUser;projects:Project[];projectsLoading:boolean;projectsError:boolean;retryProjects:()=>void;current:Project|null;setCurrent:(p:Project)=>void;notify:(s:string)=>void;renderJobs:RenderJob[];cancelRender:(jobId:string)=>void;cancelRenderPending:boolean;onProjects:()=>void;onStyles:()=>void;onDownloads:()=>void}) {
  const t=translateActive;
  const create=useCreateProject();const update=useUpdateProject();const generate=useGenerateStoryboard();const render=useRenderVideo({mutation:{onSuccess:()=>{queryClient.invalidateQueries({queryKey:getListRenderJobsQueryKey()});notify('Render queued. You can leave the studio; your MP4 will be saved to the library.');},onError:e=>notify(errorText(e))}});const activeRenderCount=useIsMutating({mutationKey:getRenderVideoMutationKey()});const approve=useApproveProject();
  const [activeTab,setActiveTab]=useState<'idea'|'script'>('idea');
  const [dialog,setDialog]=useState<ActionDialogConfig|null>(null);
  const project=current;
   const projectRenderJob=project?renderJobs.find(job=>job.projectId===project.id):undefined;
   const projectRenderActive=projectRenderJob?.status==='queued'||projectRenderJob?.status==='rendering'||projectRenderJob?.status==='uploading';
   const renderBusy=render.isPending||activeRenderCount>0||projectRenderActive;
   const patch=(updates:Partial<ProjectInput>)=>{if(!project)return;const scenes=updates.scenes;const sceneRuntime=scenes?.reduce((sum,scene)=>sum+scene.seconds,0);const durationSeconds=updates.durationSeconds??(sceneRuntime!==undefined&&sceneRuntime>=MIN_TARGET_DURATION_SECONDS&&sceneRuntime<=MAX_TARGET_DURATION_SECONDS?sceneRuntime:project.durationSeconds);setCurrent({...project,...updates,durationSeconds,approvedAt:null});};
  const save=()=>{if(!project)return;update.mutate({id:project.id,data:projectInput(project)},{onSuccess:p=>{setCurrent(p);queryClient.invalidateQueries({queryKey:getListProjectsQueryKey()});notify('Project saved');},onError:e=>notify(errorText(e))});};
  const newProject=()=>create.mutate({data:blankProject(user.contentLanguage)},{onSuccess:p=>{setCurrent(p);queryClient.invalidateQueries({queryKey:getListProjectsQueryKey()});notify('New project ready');},onError:e=>notify(errorText(e))});
    const gen=()=>{if(!project?.topic.trim()){notify('Add a topic before generating a storyboard');return;}const durationSeconds=normalizeTargetDuration(project.durationSeconds);patch({durationSeconds});generate.mutate({data:{topic:project.topic,sourceScript:project.script||undefined,styleId:project.styleId,aspectRatio:project.aspectRatio,durationSeconds,contentLanguage:project.contentLanguage,cartoonCast:CARTOON_STYLE_IDS.has(project.styleId)?castForProject(project.cartoonCast):undefined}},{onSuccess:d=>{patch({durationSeconds,title:d.title,script:d.script,hook:d.hook,takeaway:d.takeaway,scenes:d.scenes});notify('Storyboard generated — review every scene');},onError:e=>notify(errorText(e))});};
   const requestRender=()=>{if(project)render.mutate({data:{projectId:project.id}});};
  const approveForRender=()=>{if(!project)return;setDialog({title:'Approve this storyboard?',message:'Review the script and every scene before approving. Any later edit will clear approval.',confirmLabel:'Approve for rendering',onConfirm:()=>update.mutate({id:project.id,data:projectInput(project)},{onSuccess:savedProject=>{setCurrent(savedProject);queryClient.invalidateQueries({queryKey:getListProjectsQueryKey()});approve.mutate({id:project.id},{onSuccess:approvedProject=>{setCurrent(approvedProject);queryClient.invalidateQueries({queryKey:getListProjectsQueryKey()});notify('Project approved for rendering');},onError:e=>notify(errorText(e))});},onError:e=>notify(errorText(e))})});};
    const doRender=()=>{if(!project||!project.approvedAt){notify('Approve this project before rendering');return;}if(!project.scenes.length){notify('Add at least one scene before rendering');return;}const plannedSeconds=project.scenes.reduce((sum,scene)=>sum+scene.seconds,0);if(plannedSeconds<MIN_TARGET_DURATION_SECONDS||plannedSeconds>MAX_TARGET_DURATION_SECONDS){notify(t('Videos must be 2–3 minutes. Generate a new storyboard or adjust scene durations to fit this range.'));return;}if(project.voiceover){const shortScene=project.scenes.find(scene=>{const words=scene.narration.trim().split(/\s+/).filter(Boolean).length;return words<Math.ceil(scene.seconds*1.45);});if(shortScene){notify(t('Add more narration to “{{title}}” so it can cover its {{seconds}}-second scene.',{title:shortScene.title,seconds:shortScene.seconds}));return;}const longScene=project.scenes.find(scene=>scene.narration.trim().split(/\s+/).filter(Boolean).length>Math.ceil(scene.seconds*3.2));if(longScene){notify(t('Shorten “{{title}}” or give it more screen time.',{title:longScene.title}));return;}}const message=project.voiceover?'Narration will be generated scene-by-scene and paced across the planned runtime. Animated word-highlight captions are included when Subtitles is on. Voiceover uses Replit AI credits.':'Voiceover is off, so the MP4 will have no audio. Turn it on to include narration and synchronized captions.';setDialog({title:'Render this video?',message,confirmLabel:'Queue MP4 render',onConfirm:requestRender});};
   const replaceScenes=(scenes:Scene[])=>{const durationSeconds=scenes.reduce((sum,scene)=>sum+scene.seconds,0);patch({scenes,...(durationSeconds>=MIN_TARGET_DURATION_SECONDS&&durationSeconds<=MAX_TARGET_DURATION_SECONDS?{durationSeconds}:{})});};
     const addScene=()=>{if((project?.scenes.length??0)>=40)return;const index=project?.scenes.length??0;replaceScenes([...(project?.scenes??[]),{id:crypto.randomUUID(),title:`${t('Scene')} ${index+1}`,narration:'',visualDirection:'',seconds:6}]);};
   const updateScene=(id:string,updates:Partial<Scene>)=>replaceScenes(project!.scenes.map(s=>s.id===id?{...s,...updates}:s));
   const chosen=styles.find(s=>s.id===project?.styleId)||styles[1];
   const cartoonStyle=CARTOON_STYLE_IDS.has(project?.styleId??'');
   const castMembers=castForProject(project?.cartoonCast);
   const updateCastMember=(index:number,updates:Partial<CartoonCastMember>)=>patch({cartoonCast:castMembers.map((member,i)=>i===index?{...member,...updates}:member)});
   const addCastMember=()=>{if(castMembers.length>=5)return;const index=castMembers.length;const colors=['#e9784f','#4b84ae','#6d9b78','#d59c47','#8263ae'];const skins=['#ffd65f','#fff5e8','#efbd91','#d09a6a','#8c5b43'];const names=['Nia','Kito'];patch({cartoonCast:[...castMembers,{id:crypto.randomUUID(),name:names[index-3]??`Character ${index+1}`,role:'Friend',personality:'',shirtColor:colors[index]!,skinTone:skins[index]!,hairStyle:index%2?'curly':'short',accessory:'none'}]});};
   const removeCastMember=(index:number)=>{if(castMembers.length<=2)return;patch({cartoonCast:castMembers.filter((_member,i)=>i!==index)});};
  const goBackToProjects=()=>{if(project&&projectHasUnsavedChanges(project,projects.find(saved=>saved.id===project.id))){setDialog({title:'Leave without saving?',message:'Your latest storyboard edits are not saved and will be discarded if you leave this project.',confirmLabel:'Discard changes',tone:'danger',onConfirm:onProjects});return;}onProjects();};
  if(projectsLoading)return <div className="editor-page fade-in"><div className="page-heading"><div><PageBack onClick={goBackToProjects} label="Back to projects"/><div className="eyebrow"><span className="eyebrow-line"/>{t('YOUR PRIVATE STUDIO')}</div><h1 className="display">{t('Opening the board.')}</h1><p className="page-subtitle">{t('Loading your account projects.')}</p></div></div><div className="loading-skeleton" data-testid="status-studio-loading"><i/><i/></div></div>;
  if(projectsError)return <div className="editor-page fade-in"><PageBack onClick={goBackToProjects} label="Back to projects"/><div className="error-panel" role="alert" data-testid="status-studio-error"><h2>{t('Your studio could not open.')}</h2><p>{t('Your projects remain on your account. Try loading them again.')}</p><button className="btn btn-outline" data-testid="button-retry-studio" onClick={retryProjects}>{t('Try again')}</button><button className="text-link" data-testid="link-studio-projects" onClick={onProjects}>{t('Go to projects')} <ArrowRight size={13}/></button></div></div>;
  if(!project)return <div className="editor-page fade-in"><div className="page-heading"><div><PageBack onClick={goBackToProjects} label="Back to projects"/><div className="eyebrow"><span className="eyebrow-line"/>{t('YOUR PRIVATE STUDIO')}</div><h1 className="display">{t('Start with a blank frame.')}</h1><p className="page-subtitle">{t('Create a project to begin directing.')}</p></div><button className="btn btn-primary" data-testid="button-create-first-project" disabled={create.isPending} onClick={newProject}><Plus size={15}/>{t('New project')}</button></div>{projects.length===0&&<div className="empty-board"><div className="empty-sketch"><div className="sketch-sun"/><div className="sketch-horizon"/><div className="sketch-person"><i/><i/><i/><i/></div></div><span className="mono empty-label">{t('YOUR STUDIO IS READY')}</span><h3>{t('Bring the first idea in.')}</h3><p>{t('Projects are private to your account and editable whenever you return.')}</p><button className="btn btn-primary" data-testid="button-create-first-project-empty" onClick={newProject}><Plus size={15}/>{t('Create a project')}</button><button className="text-link" data-testid="link-browse-projects-empty" onClick={onProjects}>{t('View projects')} <ArrowRight size={13}/></button></div>}</div>;
  const total=project.scenes.reduce((n,s)=>n+s.seconds,0);
  return <div className="editor-page fade-in">
    <div className="page-heading"><div><PageBack onClick={goBackToProjects} label="Back to projects"/><div className="eyebrow"><span className="eyebrow-line"/>{t('PROJECT WORKSPACE')} <span className="eyebrow-id mono">{project.id.slice(0,7).toUpperCase()}</span></div><input className="project-title display" data-testid="input-project-title" value={project.title} onChange={e=>patch({title:e.target.value})} aria-label={t('Project title')}/><p className="page-subtitle">{t('Turn the rough thought into a shootable story.')}</p></div><div className="heading-actions"><div className="heading-stamp"><span className="stamp-dot"/><span className="mono">{t('PRIVATE PROJECT')} · @{user.telegramUsername ?? user.telegramUserId}</span></div><button className="btn btn-outline" data-testid="button-new-project" disabled={create.isPending} onClick={newProject}><Plus size={14}/>{t('New')}</button></div></div>
    <div className="editor-grid"><section className="left-column">
      <div className="panel idea-panel"><div className="section-head"><div className="section-index mono">01</div><div><h2>{t('Start with the idea')}</h2><p>{t('Give the story a point of view.')}</p></div><div className="tabs"><button className={activeTab==='idea'?'tab active':'tab'} data-testid="tab-project-idea" onClick={()=>setActiveTab('idea')}>{t('Idea')}</button><button className={activeTab==='script'?'tab active':'tab'} data-testid="tab-project-script" onClick={()=>setActiveTab('script')}>{t('Script')}</button></div></div>
        {activeTab==='idea'?<div className="field-wrap"><label className="field-label" htmlFor="topic">{t('What are you explaining?')}</label><textarea id="topic" data-testid="input-project-topic" className="idea-input" maxLength={2000} placeholder={t('For example: why your phone battery drains faster in the cold…')} value={project.topic} onChange={e=>patch({topic:e.target.value})}/><div className="field-foot"><span>{t('One clear sentence is plenty to begin.')}</span><span className="mono">{project.topic.length} / 2000</span></div></div>:<div className="field-wrap"><label className="field-label" htmlFor="script">{t('Your narration or working script')}</label><textarea id="script" data-testid="input-project-script" className="idea-input script-input" maxLength={20000} placeholder={t('Paste a script, rough notes, or a voiceover draft…')} value={project.script} onChange={e=>patch({script:e.target.value})}/><div className="field-foot"><span>{t('Use this as source material for your storyboard.')}</span><span className="mono">{project.script.length} {t('chars')}</span></div></div>}
        <div className="project-language-row"><label className="field-label" htmlFor="project-content-language">{t('Video content language')}<select id="project-content-language" data-testid="select-project-content-language" value={project.contentLanguage} onChange={e=>patch({contentLanguage:e.target.value as LanguageCode})}><option value="en">English</option><option value="am">አማርኛ</option><option value="ar">العربية</option></select></label><small>{t('Choose the language used for new storyboards, narration, on-screen text, captions, and social copy.')}</small></div>
        <div className="field-row"><label className="field-label">{t('Story hook')}<input data-testid="input-project-hook" className="text-field" maxLength={1000} value={project.hook} onChange={e=>patch({hook:e.target.value})} placeholder={t('A first line that earns attention')}/></label><label className="field-label">{t('Takeaway')}<input data-testid="input-project-takeaway" className="text-field" maxLength={1000} value={project.takeaway} onChange={e=>patch({takeaway:e.target.value})} placeholder={t('What should viewers remember?')}/></label></div>
        <div className="engine-select"><span className="field-label">{t('Choose a workflow engine')}</span><div className="engine-options"><button className={`engine-choice ${project.engine==='model'?'selected':''}`} data-testid="button-engine-model" onClick={()=>patch({engine:'model',styleId:styleIdForEngine(project.styleId,'model')})}><span className="engine-symbol"><Sparkles size={17}/></span><span><b>{t('Model Engine')}</b><small>{t('Prompt-led visual direction')}</small></span>{project.engine==='model'&&<Check className="engine-check" size={16}/>}</button><button className={`engine-choice ${project.engine==='code'?'selected':''}`} data-testid="button-engine-code" onClick={()=>patch({engine:'code',styleId:styleIdForEngine(project.styleId,'code')})}><span className="engine-symbol code"><FileText size={17}/></span><span><b>{t('Code Engine')}</b><small>{t('Structured scene direction')}</small></span>{project.engine==='code'&&<Check className="engine-check" size={16}/>}</button></div></div>
        <div className="style-row"><div><span className="field-label">{t('Visual style')}</span><button className="style-select" data-testid="button-selected-style" onClick={onStyles}><span className="style-swatch" style={{backgroundImage:chosen.image?`url("${imageUrl(chosen.image)}")`:undefined}}/><span className="style-select-text"><b>{t(chosen.name)}</b><small>{chosen.renderMode==='2d'?t('2D animated renderer'):t('3D animated renderer')}</small></span><ChevronDown size={16}/></button></div><button className="text-link" data-testid="link-browse-styles" onClick={onStyles}>{t('Browse styles')} <ArrowRight size={13}/></button></div>
      </div>
      <div className="panel setup-panel"><div className="section-head compact"><div className="section-index mono">02</div><div><h2>{t('Set the frame')}</h2><p>{t('Production choices for this brief.')}</p></div></div>
         <div className="setup-grid"><div><span className="field-label">{t('Aspect ratio')}</span><div className="ratio-options"><button className={`ratio-choice ${project.aspectRatio==='16:9'?'on':''}`} data-testid="button-ratio-landscape" onClick={()=>patch({aspectRatio:'16:9'})}><span className="ratio-icon wide"/>{t('Landscape')} <small>16:9</small></button><button className={`ratio-choice ${project.aspectRatio==='9:16'?'on':''}`} data-testid="button-ratio-portrait" onClick={()=>patch({aspectRatio:'9:16'})}><span className="ratio-icon vertical"/>{t('Portrait')} <small>9:16</small></button></div></div><div className="duration-setting"><label className="field-label" htmlFor="duration">{t('Target duration')}</label><div className="duration-control"><input id="duration" data-testid="input-duration" type="number" min={MIN_TARGET_DURATION_SECONDS} max={MAX_TARGET_DURATION_SECONDS} value={normalizeTargetDuration(project.durationSeconds)} onChange={e=>patch({durationSeconds:normalizeTargetDuration(Number(e.target.value)||MIN_TARGET_DURATION_SECONDS)})}/><span>{t('seconds')}</span></div><div className="duration-range"><input data-testid="input-duration-range" aria-label={t('Duration in seconds')} type="range" min={MIN_TARGET_DURATION_SECONDS} max={MAX_TARGET_DURATION_SECONDS} step="5" value={normalizeTargetDuration(project.durationSeconds)} onChange={e=>patch({durationSeconds:Number(e.target.value)})}/><div><span>2:00</span><span>3:00</span></div><small className="runtime-note">{t('Selected')} {formatRuntime(normalizeTargetDuration(project.durationSeconds))} · {t('voiceover paced across the scene sequence')}</small></div></div></div>
        <div className="audio-settings"><span className="field-label">{t('Audio & accessibility')}</span><Toggle label="Voiceover" icon={<Mic2 size={16}/>} checked={project.voiceover} onChange={v=>patch({voiceover:v})} testId="toggle-voiceover"/><Toggle label="Subtitles" icon={<FileText size={16}/>} checked={project.subtitles} onChange={v=>patch({subtitles:v})} testId="toggle-subtitles"/>{project.voiceover?<small className="audio-credit-note" data-testid="note-voiceover-credit">{t('Voiceover is split by scene and paced to the sequence’s planned runtime using Replit AI credits.')}</small>:<small className="audio-credit-note" data-testid="note-voiceover-off">{t('Voiceover is off; the MP4 will have no audio.')}</small>}<small className="audio-credit-note" data-testid="note-render-motion">{project.styleId.endsWith('-2D')?t('The 2D renderer animates illustrated characters, scene entrances, group actions, exits, captions, and camera movement.'):t('The 3D renderer animates dimensional characters, scene entrances, group actions, exits, captions, and camera movement.')}</small><small className="audio-credit-note">{t('Subtitles animate with the narration when enabled. Scene sound cues are still not mixed as sound effects.')}</small></div>
       </div>
       {cartoonStyle&&<div className="panel cartoon-cast-panel" data-testid="panel-cartoon-cast"><div className="cast-panel-heading"><div><span className="field-label">{t('RECURRING CARTOON CAST')}</span><h2>{t('Shape your recurring cast')}</h2><p>{t('Names, roles, looks, and personalities stay consistent across scenes.')}</p></div><span className="cast-count mono">{castMembers.length} / 5</span></div><div className="cast-member-grid">{castMembers.map((member,index)=><article className="cast-member-card" key={member.id} data-testid={`card-cast-member-${member.id}`}><div className="cast-member-heading"><span><i style={{backgroundColor:member.shirtColor}}/>{t('Character {{number}}',{number:index+1})}</span>{castMembers.length>2&&<button className="cast-remove" type="button" data-testid={`button-remove-cast-${member.id}`} aria-label={t('Remove {{name}}',{name:member.name})} onClick={()=>removeCastMember(index)}><Trash2 size={13}/></button>}</div><div className="cast-field-grid"><label>{t('Name')}<input data-testid={`input-cast-name-${member.id}`} maxLength={40} value={member.name} onChange={e=>updateCastMember(index,{name:e.target.value})}/></label><label>{t('Role')}<input data-testid={`input-cast-role-${member.id}`} maxLength={60} value={member.role} onChange={e=>updateCastMember(index,{role:e.target.value})}/></label><label className="cast-personality">{t('Personality')}<input data-testid={`input-cast-personality-${member.id}`} maxLength={120} value={member.personality??''} placeholder={t('How they act in the story')} onChange={e=>updateCastMember(index,{personality:e.target.value})}/></label><label>{t('Shirt color')}<span className="color-input-wrap"><input data-testid={`input-cast-shirt-${member.id}`} type="color" value={member.shirtColor} aria-label={t('Shirt color for {{name}}',{name:member.name})} onChange={e=>updateCastMember(index,{shirtColor:e.target.value})}/><code>{member.shirtColor.toUpperCase()}</code></span></label><label>{t('Skin tone')}<span className="color-input-wrap"><input data-testid={`input-cast-skin-${member.id}`} type="color" value={member.skinTone} aria-label={t('Skin tone for {{name}}',{name:member.name})} onChange={e=>updateCastMember(index,{skinTone:e.target.value})}/><code>{member.skinTone.toUpperCase()}</code></span></label><label>{t('Hair')}<select data-testid={`select-cast-hair-${member.id}`} value={member.hairStyle} onChange={e=>updateCastMember(index,{hairStyle:e.target.value as CartoonCastMember['hairStyle']})}><option value="short">{t('Short')}</option><option value="curly">{t('Curly')}</option><option value="long">{t('Long')}</option></select></label><label>{t('Accessory')}<select data-testid={`select-cast-accessory-${member.id}`} value={member.accessory} onChange={e=>updateCastMember(index,{accessory:e.target.value as CartoonCastMember['accessory']})}><option value="none">{t('None')}</option><option value="cap">{t('Cap')}</option><option value="glasses">{t('Glasses')}</option><option value="headband">{t('Headband')}</option><option value="backpack">{t('Backpack')}</option><option value="bow">{t('Bow')}</option></select></label></div></article>)}</div><button className="cast-add-button" type="button" data-testid="button-add-cast-member" disabled={castMembers.length>=5} onClick={addCastMember}><Plus size={14}/>{t('Add character')} <span>{t('up to 5')}</span></button></div>}
     </section>
     <section className="right-column"><div className="storyboard-title"><div><div className="eyebrow"><span className="eyebrow-line"/>{t('STORYBOARD')} <span className="eyebrow-id mono">03</span></div><h2 className="display">{t('Shape the sequence')}</h2><p>{t('A practical plan for what viewers see and hear.')}</p></div><div className="generate-wrap"><button className="draft-button" data-testid="button-generate-storyboard" disabled={generate.isPending||!project.topic.trim()} onClick={gen} aria-busy={generate.isPending}><WandSparkles size={15}/>{generate.isPending?t('Building…'):t('Generate storyboard')}</button><small aria-live="polite">{generate.isPending?t('Creating a draft. Keep this page open.'):t('Uses Replit credits per generation.')}</small></div></div>
      <div className="draft-note"><Sparkles size={14}/><span>{t('AI creates an editable first draft. Review and refine every beat before rendering.')}</span></div>
        <div className="storyboard-meta"><span><b>{String(project.scenes.length).padStart(2,'0')}</b> {t('scenes')}</span><span className="meta-sep">/</span><span><b>{formatRuntime(total)}</b> {t('planned')}</span><span className="meta-spacer"/><span className="format-pill">{project.aspectRatio}</span></div>
       <div className="scene-list">{project.scenes.length===0?<div className="empty-board"><div className="empty-sketch"><div className="sketch-sun"/><div className="sketch-horizon"/><div className="sketch-person"><i/><i/><i/><i/></div><div className="sketch-frame">{t('FRAME 01')}</div></div><span className="mono empty-label">{t('YOUR FIRST FRAME IS A THOUGHT')}</span><h3>{t('Let’s put it on the board.')}</h3><p>{t('Add your own scenes or generate an editable storyboard from your topic.')}</p><button className="btn btn-primary" data-testid="button-empty-generate" disabled={generate.isPending||!project.topic.trim()} onClick={gen}><WandSparkles size={15}/>{t('Generate a starting storyboard')}</button><button className="empty-add" data-testid="button-empty-add-scene" onClick={addScene}><Plus size={15}/>{t('Start with a blank scene instead')}</button></div>:project.scenes.map((scene,i)=><article className="scene-card" key={scene.id} data-testid={`card-scene-${scene.id}`}><div className="scene-rail"><span className="scene-number mono">{String(i+1).padStart(2,'0')}</span><div className="scene-thumb" style={{backgroundImage:chosen.image?`linear-gradient(0deg,rgba(22,30,37,.35),transparent),url("${imageUrl(chosen.image)}")`:undefined}}><span className="thumb-ratio">{project.aspectRatio}</span></div></div><div className="scene-body"><div className="scene-top"><input data-testid={`input-scene-title-${scene.id}`} aria-label={`${t('Scene')} ${i+1} ${t('title')}`} className="scene-name" value={scene.title} onChange={e=>updateScene(scene.id,{title:e.target.value})}/><div className="scene-actions"><div className="reorder"><button data-testid={`button-scene-up-${scene.id}`} disabled={i===0} onClick={()=>{const a=[...project.scenes];[a[i-1],a[i]]=[a[i],a[i-1]];patch({scenes:a});}} aria-label={t('Move scene up')}><ArrowUp size={13}/></button><button data-testid={`button-scene-down-${scene.id}`} disabled={i===project.scenes.length-1} onClick={()=>{const a=[...project.scenes];[a[i+1],a[i]]=[a[i],a[i+1]];patch({scenes:a});}} aria-label={t('Move scene down')}><ArrowDown size={13}/></button></div><button className="icon-button delete-scene" data-testid={`button-delete-scene-${scene.id}`} onClick={()=>patch({scenes:project.scenes.filter(s=>s.id!==scene.id)})} aria-label={t('Delete scene')}><Trash2 size={15}/></button></div></div>
          <label className="mini-label" htmlFor={`narration-${scene.id}`}>{t('NARRATION')}</label><textarea id={`narration-${scene.id}`} data-testid={`input-scene-narration-${scene.id}`} className="scene-text narration" value={scene.narration} onChange={e=>updateScene(scene.id,{narration:e.target.value})}/><small className={`narration-coverage ${(scene.narration.trim().split(/\s+/).filter(Boolean).length<Math.ceil(scene.seconds*1.45))?'needs-words':''}`} data-testid={`note-narration-coverage-${scene.id}`}>{scene.narration.trim().split(/\s+/).filter(Boolean).length} {t('words')} · {t('aim for')} {Math.ceil(scene.seconds*1.45)} {t('or more for this')} {scene.seconds}-{t('second scene')}</small>
         <label className="mini-label" htmlFor={`visual-${scene.id}`}>{t('VISUAL DIRECTION')}</label><textarea id={`visual-${scene.id}`} data-testid={`input-scene-visual-${scene.id}`} className="scene-text" value={scene.visualDirection} onChange={e=>updateScene(scene.id,{visualDirection:e.target.value})}/>
           <div className="scene-extra-grid"><label>{t('Visual metaphor')}<input data-testid={`input-scene-metaphor-${scene.id}`} value={scene.visualMetaphor??''} onChange={e=>updateScene(scene.id,{visualMetaphor:e.target.value})} placeholder={t('The central image')}/></label><label>{t('On-screen text')}<input data-testid={`input-scene-text-${scene.id}`} value={scene.onScreenText??''} onChange={e=>updateScene(scene.id,{onScreenText:e.target.value})} placeholder={t('Caption or label')}/></label><label>{t('Sound cue')}<input data-testid={`input-scene-sound-${scene.id}`} value={scene.soundCue??''} onChange={e=>updateScene(scene.id,{soundCue:e.target.value})} placeholder={t('Optional cue')}/></label></div>
           <div className="scene-auto-direction" data-testid={`scene-auto-direction-${scene.id}`}><WandSparkles size={13}/><span>{t('Automatic directing fits movement, shots, camera, and transitions to this scene and nearby story beats.')}</span></div>
         <div className="scene-foot"><span className="scene-cue"><span/>{t('DIRECTED SCENE')}</span><label className="seconds-label">{t('Duration')} <input data-testid={`input-scene-duration-${scene.id}`} type="number" min="1" max="90" value={scene.seconds} onChange={e=>updateScene(scene.id,{seconds:Math.max(1,Math.min(90,Number(e.target.value)||1))})}/> {t('sec')}</label></div></div></article>)}</div>
        {project.scenes.length>0&&<button className="add-scene" data-testid="button-add-scene" disabled={project.scenes.length>=40} onClick={addScene}><Plus size={16}/>{t('Add a scene')}</button>}
         <div className={`approval-step ${project.approvedAt?'approved':''}`} data-testid="status-project-approval"><div className="approval-copy"><span className="mono">{project.approvedAt?t('APPROVED FOR PRODUCTION'):t('REVIEW GATE · REQUIRED')}</span><strong>{project.approvedAt?t('This version is approved.'):t('Review the board, then approve it.')}</strong><p>{project.approvedAt?`${t('Approved')} ${new Date(project.approvedAt).toLocaleString()}. ${t('Any edits or saves clear approval.')}`:t('Approval saves your current ProjectInput first, then unlocks MP4 rendering.')}</p></div><div className="brief-actions"><button className="btn btn-outline" data-testid="button-save-changes" disabled={update.isPending||approve.isPending} onClick={save} aria-busy={update.isPending}><Check size={15}/>{update.isPending?t('Saving…'):t('Save changes')}</button>{!project.approvedAt&&<button className="btn btn-approve" data-testid="button-approve-project" disabled={update.isPending||approve.isPending||renderBusy||project.scenes.length===0} onClick={approveForRender} aria-busy={approve.isPending}><BadgeCheck size={15}/>{update.isPending||approve.isPending?t('Saving & approving…'):t('Approve for rendering')}</button>}<button className="btn btn-primary" data-testid="button-render-video" disabled={!project.approvedAt||renderBusy||update.isPending||approve.isPending||project.scenes.length===0} onClick={doRender} aria-busy={renderBusy}><Download size={15}/>{renderBusy?t('Rendering…'):!project.approvedAt?t('Approve to unlock render'):t('Render MP4')}</button></div></div>
       {(update.isPending||approve.isPending)&&<div className="render-progress" role="status" aria-live="polite" data-testid="status-approval-progress"><i/>{t('Saving your approved storyboard…')}</div>}
      {approve.isError&&<div className="inline-error" role="alert" data-testid="status-approval-error">{errorText(approve.error)}</div>}
      {render.isError&&<div className="inline-error" role="alert" data-testid="status-render-error">{errorText(render.error)}</div>}
         {projectRenderJob&&<div className={`render-progress project-render-status ${projectRenderJob.status==='failed'?'render-status-failed':''} ${projectRenderJob.status==='completed'?'render-status-complete':''} ${projectRenderJob.status==='cancelled'?'render-status-cancelled':''}`} role="status" aria-live="polite" data-testid="status-project-render-job"><i/><span>{projectRenderJob.status==='queued'?t('Your render is waiting in the queue. You can leave the studio; it will keep working.'):projectRenderJob.status==='rendering'?t('Rendering your MP4 in the background… {{progress}}%',{progress:projectRenderJob.progress}):projectRenderJob.status==='uploading'?t('The render is finished. Saving the MP4 to your library…'):projectRenderJob.status==='completed'?t('Your MP4 is ready in the Downloaded videos library.'):projectRenderJob.status==='cancelled'?t('This render was cancelled before it started.'):t(projectRenderJob.errorMessage??'The render stopped before the MP4 could be saved. Your project is unchanged; try again.')}</span>{projectRenderJob.status==='queued'&&<button className="text-link" type="button" data-testid="button-cancel-studio-render" disabled={cancelRenderPending} onClick={()=>cancelRender(projectRenderJob.id)}>{cancelRenderPending?t('Cancelling…'):t('Cancel render')}</button>}{projectRenderJob.status==='completed'&&<button className="text-link" type="button" onClick={onDownloads}>{t('Open video library')} <ArrowRight size={13}/></button>}{projectRenderJob.status==='failed'&&project.approvedAt&&<button className="text-link" type="button" disabled={renderBusy} onClick={doRender}>{t('Try rendering again')} <ArrowRight size={13}/></button>}</div>}
     </section></div><footer className="editor-footer"><span>{t('Made for the part before the render.')}</span><span className="mono">{t('PRIVATE PROJECT')} · {t(chosen.name)}</span></footer><ActionDialog config={dialog} onClose={()=>setDialog(null)}/>
  </div>;
}
function Toggle({label,icon,checked,onChange,testId}:{label:string;icon:ReactNode;checked:boolean;onChange:(v:boolean)=>void;testId:string}) { return <button className={`toggle-row ${checked?'checked':''}`} data-testid={testId} aria-pressed={checked} onClick={()=>onChange(!checked)}><span className="toggle-icon">{icon}</span><span>{translateActive(label)}</span><span className="toggle-switch"><i/></span></button>; }
function projectInput(project:Project):ProjectInput { const {id,createdAt,updatedAt,approvedAt,...input}=project; void id; void createdAt; void updatedAt; void approvedAt; return input; }
function projectHasUnsavedChanges(current:Project,saved?:Project) {
  if(!saved)return true;
  const currentInput=projectInput(current);
  const savedInput=projectInput(saved);
  return Object.keys(currentInput).some(key=>{
    const field=key as keyof ProjectInput;
    return JSON.stringify(currentInput[field])!==JSON.stringify(savedInput[field]);
  });
}

function ProjectsPage({projects,defaultLanguage,loading,error,retry,open,notify,onBack}:{projects:Project[];defaultLanguage:LanguageCode;loading:boolean;error:boolean;retry:()=>void;open:(p:Project)=>void;notify:(s:string)=>void;onBack:()=>void}) {
  const t=translateActive;
  const create=useCreateProject();const update=useUpdateProject();const remove=useDeleteProject();const cache=useQueryClient();
  const [query,setQuery]=useState('');
  const [dialog,setDialog]=useState<ActionDialogConfig|null>(null);
  const list=useMemo(()=>projects.filter(p=>`${p.title} ${p.topic}`.toLowerCase().includes(query.toLowerCase())),[projects,query]);
  const createOne=()=>create.mutate({data:blankProject(defaultLanguage)},{onSuccess:p=>{cache.invalidateQueries({queryKey:getListProjectsQueryKey()});open(p);},onError:e=>notify(errorText(e))});
  const rename=(p:Project)=>setDialog({title:'Rename this project',message:'Choose a clear title for this video project.',confirmLabel:'Save title',inputLabel:'Project title',initialValue:p.title,onConfirm:value=>{const title=value.trim();if(!title||title===p.title)return;update.mutate({id:p.id,data:{...projectInput(p),title}},{onSuccess:()=>{cache.invalidateQueries({queryKey:getListProjectsQueryKey()});notify('Project renamed');},onError:e=>notify(errorText(e))});}});
  const del=(p:Project)=>setDialog({title:'Delete this project?',message:t('“{{title}}” and its storyboard will be permanently deleted. This cannot be undone.',{title:p.title}),confirmLabel:'Delete project',tone:'danger',onConfirm:()=>remove.mutate({id:p.id},{onSuccess:()=>{cache.invalidateQueries({queryKey:getListProjectsQueryKey()});notify('Project deleted');},onError:e=>notify(errorText(e))})});
  return <div className="library-page fade-in"><div className="library-heading"><div><PageBack onClick={onBack} label="Back to studio"/><div className="eyebrow"><span className="eyebrow-line"/>{t('YOUR PRIVATE WORKSPACE')}</div><h1 className="display">{t('Projects')}<span className="heading-period">.</span></h1><p>{t('Your story files, saved to your account and ready to direct again.')}</p></div><button className="btn btn-primary create-top" data-testid="button-create-project" disabled={create.isPending} onClick={createOne}><Plus size={16}/>{t('New project')}</button></div><div className="library-toolbar"><span className="mono library-total">{projects.length.toString().padStart(2,'0')} {t(projects.length===1?'PROJECT':'PROJECTS')}</span><label className="search-box"><Search size={16}/><input data-testid="input-project-search" placeholder={t('Find a project…')} value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button data-testid="button-clear-project-search" onClick={()=>setQuery('')} aria-label={t('Clear search')}><X size={14}/></button>}</label></div>
    {loading?<div className="loading-skeleton" data-testid="status-projects-loading"><i/><i/><i/></div>:error?<div className="error-panel" role="alert" data-testid="status-projects-error"><h2>{t('Projects did not load.')}</h2><p>{t('Your work is still safe. Check your connection and retry.')}</p><button className="btn btn-outline" data-testid="button-retry-projects" onClick={retry}>{t('Try again')}</button></div>:list.length===0?<div className="library-empty"><div className="empty-stack"><Layers3 size={27}/><Plus size={17}/></div><h2>{t(projects.length?'Nothing matches that search.':'A blank page is a good place to start.')}</h2><p>{t(projects.length?'Try a different project title or topic.':'Create a project to turn your first idea into a directed storyboard.')}</p><button className="btn btn-primary" data-testid="button-create-first-project-library" disabled={create.isPending} onClick={createOne}><Plus size={15}/>{t(projects.length?'Create project':'Create your first project')}</button></div>:<div className="project-list">{list.map((p,index)=>{const style=styles.find(s=>s.id===p.styleId)||styles[0];return <article className="project-card" key={p.id} data-testid={`card-project-${p.id}`}><button className="project-image" data-testid={`button-open-project-art-${p.id}`} onClick={()=>open(p)} style={{backgroundImage:style.image?`url("${imageUrl(style.image)}")`:undefined}}><span className="project-index mono">{String(index+1).padStart(2,'0')}</span><span className="project-image-open"><ArrowRight size={16}/></span></button><div className="project-details"><div className="project-title-row"><button className="project-title-link display" data-testid={`button-open-project-${p.id}`} onClick={()=>open(p)}>{p.title||t('Untitled video')}</button><button className="project-quick" data-testid={`button-rename-project-${p.id}`} onClick={()=>rename(p)} aria-label={t('Rename project')}><span className="mono">{t('RENAME')}</span></button></div><p className="project-topic">{p.topic||t('No idea added yet')}</p><div className="project-tags"><span>{t(style.name)}</span><i/><span>{p.aspectRatio}</span><i/><span>{p.scenes.length} {t('scenes')}</span></div><div className="project-card-foot"><span className="mono">{new Date(p.updatedAt).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</span><button className="open-project" data-testid={`button-open-project-action-${p.id}`} onClick={()=>open(p)}>{t('Open project')} <ArrowRight size={14}/></button><button className="project-delete" data-testid={`button-delete-project-${p.id}`} aria-label={t('Delete project')} title={t('Delete project')} disabled={remove.isPending} onClick={()=>del(p)}><Trash2 size={15}/></button></div></div></article>})}</div>}
      <div className="library-footnote"><span className="local-dot"/>{t('Only you can access these projects while signed in.')}</div><ActionDialog config={dialog} onClose={()=>setDialog(null)}/></div>;
}

function DownloadsPage({user,onBack,notify}:{user:SessionUser;onBack:()=>void;notify:(message:string)=>void}) {
  const t=translateActive;
  const activeRenderCount=useIsMutating({mutationKey:getRenderVideoMutationKey()});
  const query=useListDownloadedVideos({query:{queryKey:[...getListDownloadedVideosQueryKey(),user.id],refetchInterval:activeRenderCount>0?2500:false}});
  const remove=useDeleteDownloadedVideo();
  const cache=useQueryClient();
  const videos=(query.data??[]) as DownloadedVideo[];
  const [selectedVideo,setSelectedVideo]=useState<DownloadedVideo|null>(null);
  const [dialog,setDialog]=useState<ActionDialogConfig|null>(null);
  const formatSize=(bytes:number)=>bytes<1024*1024?`${Math.max(1,Math.round(bytes/1024))} KB`:`${(bytes/(1024*1024)).toFixed(1)} MB`;
  const deleteVideo=(video:DownloadedVideo)=>setDialog({title:'Delete this video?',message:t('“{{title}}” and its stored MP4 will be permanently deleted to free storage space. This cannot be undone.',{title:video.title||t('Untitled video')}),confirmLabel:'Delete video',tone:'danger',onConfirm:()=>remove.mutate({id:video.id},{onSuccess:()=>{cache.invalidateQueries({queryKey:getListDownloadedVideosQueryKey()});setSelectedVideo(current=>current?.id===video.id?null:current);notify('Video deleted and storage freed');},onError:error=>notify(errorText(error))})});
  return <div className="library-page downloads-page fade-in">
    <div className="library-heading"><div><PageBack onClick={onBack} label="Back to studio"/><div className="eyebrow"><span className="eyebrow-line"/>{t('YOUR PRIVATE VIDEO FILES')}</div><h1 className="display">{t('Downloaded videos')}<span className="heading-period">.</span></h1><p>{t('Preview your renders, prepare platform-specific captions, and share them when ready.')}</p></div></div>
    <div className="library-toolbar"><span className="mono library-total" data-testid="text-download-count">{String(videos.length).padStart(2,'0')} MP4 {t(videos.length===1?'FILE':'FILES')}</span><span className="downloads-storage-note"><LockKeyhole size={13}/>{t('Private to your account')}</span></div>
    {query.isLoading?<div className="loading-skeleton" data-testid="status-downloads-loading"><i/><i/></div>:query.isError?<div className="error-panel" role="alert" data-testid="status-downloads-error"><h2>{t('Your downloads did not load.')}</h2><p>{t('Your saved MP4 files are still safe. Check your connection and retry.')}</p><button className="btn btn-outline" data-testid="button-retry-downloads" onClick={()=>query.refetch()}>{t('Try again')}</button></div>:videos.length===0?<div className="library-empty downloads-empty" data-testid="status-downloads-empty"><div className="download-empty-icon"><Download size={24}/></div><h2>{t('Your video library is ready.')}</h2><p>{t('New renders appear here automatically. MP4s downloaded before this library was added cannot be found automatically; render them again to add them.')}</p><button className="btn btn-primary" data-testid="button-open-studio-from-downloads" onClick={onBack}>{t('Open studio')} <ArrowRight size={15}/></button></div>:<div className="download-list">{videos.map((video,index)=><article className="download-card" key={video.id} data-testid={`card-download-${video.id}`}><div className={`download-art ${video.aspectRatio==='9:16'?'portrait':'landscape'}`}><span className="download-art-index mono">{String(videos.length-index).padStart(2,'0')}</span><Film size={27}/><span className="download-format mono">MP4</span></div><div className="download-details"><div className="download-details-top"><span className="mono">{video.aspectRatio} · {formatRuntime(video.durationSeconds)}</span><span className="mono">{formatSize(video.byteSize)}</span></div><h2>{video.title||t('Untitled video')}</h2><p className="download-topic">{video.topic||t('No topic added')}</p><section className="youtube-post-history" aria-label={t('YouTube post history')} data-testid={`youtube-history-${video.id}`}><span className="mono youtube-post-history-title">{t('YouTube post history')}</span>{video.youtubePosts.length===0?<small>{t('Not posted to YouTube yet')}</small>:<div className="youtube-post-history-list">{video.youtubePosts.map((post,postIndex)=><div className="youtube-post-history-item" key={`${post.channelId}-${post.publishedAt}-${postIndex}`}><a href={post.videoUrl} target="_blank" rel="noreferrer">{post.channelName}<ExternalLink size={11}/></a><span className="youtube-post-status">{t('Posted')} · {t(post.privacyStatus==='private'?'Private':post.privacyStatus==='unlisted'?'Unlisted':'Public')}</span><time dateTime={post.publishedAt}>{new Date(post.publishedAt).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})}</time></div>)}</div>}</section><div className="download-card-foot"><span className="mono">{new Date(video.createdAt).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'})}</span><div className="download-card-actions"><button className="btn btn-outline view-share-button" type="button" data-testid={`button-view-share-${video.id}`} onClick={()=>setSelectedVideo(video)}><Eye size={13}/>{t('View & share')}</button><a className="btn btn-primary download-again" data-testid={`button-download-again-${video.id}`} href={`/api/videos/downloads/${video.id}/file`}><Download size={14}/>{t('Download MP4')}</a><button className="btn btn-danger-outline delete-video-button" type="button" data-testid={`button-delete-video-${video.id}`} disabled={remove.isPending} aria-label={`${t('Delete video')}: ${video.title}`} title={t('Delete video')} onClick={()=>deleteVideo(video)}><Trash2 size={14}/></button></div></div></div></article>)}</div>}
    <div className="library-footnote"><span className="local-dot"/>{t('Connect YouTube, TikTok, or Facebook in Settings to publish directly. Instagram remains a guided manual upload.')}</div>
    <VideoShareDialog video={selectedVideo} onClose={()=>setSelectedVideo(null)} notify={notify}/>
    <ActionDialog config={dialog} onClose={()=>setDialog(null)}/>
  </div>;
}

function StylesPage({selected,engine,onChoose,onBack}:{selected:string;engine:'model'|'code';onChoose:(s:Style)=>void;onBack:()=>void}) {
  const t=translateActive;
  const [renderMode,setRenderMode]=useState<'2d'|'3d'>(isTwoDStyle(selected)?'2d':'3d');
  const [filter,setFilter]=useState<'all'|'model'|'code'>('all');const [query,setQuery]=useState('');
  const filtered=styles.filter(s=>s.renderMode===renderMode&&(filter==='all'||s.engine===filter)&&`${s.name} ${t(s.name)} ${s.desc} ${t(s.desc)} ${(s.featureTags??[]).map(tag=>`${tag} ${t(tag)}`).join(' ')}`.toLowerCase().includes(query.toLowerCase()));
  const groups:{key:'model'|'code';title:string;sub:string;code:string}[]=[{key:'model',title:'Model Engine',sub:'Prompt-led visual direction',code:'A SERIES'},{key:'code',title:'Code Engine',sub:'Structured, reproducible scenes',code:'B SERIES'}];
  const modelCount=styles.filter(style=>style.renderMode===renderMode&&style.engine==='model').length;
  const codeCount=styles.filter(style=>style.renderMode===renderMode&&style.engine==='code').length;
  const twoDCount=styles.filter(style=>style.renderMode==='2d').length;
  const threeDCount=styles.filter(style=>style.renderMode==='3d').length;
  return <div className="library-page styles-page fade-in"><div className="library-heading"><div><PageBack onClick={onBack} label="Back to studio"/><div className="eyebrow"><span className="eyebrow-line"/>{t('THE LOOK OF THE STORY')}</div><h1 className="display">{t('Style library')}<span className="heading-period">.</span></h1><p>{t('Choose a 2D or 3D renderer, then select a visual style.')}</p></div><div className="current-style"><span className="current-label mono">{t('CURRENT DIRECTION')}</span><b>{t(styles.find(s=>s.id===selected)?.name ?? '')}</b><small>{t(`${styles.find(s=>s.id===selected)?.renderMode==='2d'?'2D animated renderer':'3D animated renderer'}`)} · {t(engine==='model'?'Model Engine':'Code Engine')}</small></div></div><div className="renderer-mode-picker" role="group" aria-label={t('Choose video renderer')}><button type="button" className={`renderer-mode-option ${renderMode==='2d'?'selected':''}`} data-testid="filter-styles-2d" aria-pressed={renderMode==='2d'} onClick={()=>{setRenderMode('2d');setFilter('all')}}><span className="renderer-mode-art two-d">2D</span><span><b>{t('2D animation')}</b><small>{t('Hand-drawn scenes and expressive cartoon motion')}</small></span><span className="renderer-mode-count mono">{twoDCount}</span></button><button type="button" className={`renderer-mode-option ${renderMode==='3d'?'selected':''}`} data-testid="filter-styles-3d" aria-pressed={renderMode==='3d'} onClick={()=>{setRenderMode('3d');setFilter('all')}}><span className="renderer-mode-art three-d">3D</span><span><b>{t('3D animation')}</b><small>{t('Dimensional characters and cinematic environments')}</small></span><span className="renderer-mode-count mono">{threeDCount}</span></button></div><div className="library-toolbar"><div className="filter-tabs"><button className={filter==='all'?'filter-tab on':''} data-testid="filter-styles-all" onClick={()=>setFilter('all')}>{t('All styles')} <span>{modelCount+codeCount}</span></button><button className={filter==='model'?'filter-tab on':''} data-testid="filter-styles-model" onClick={()=>setFilter('model')}>{t('Model Engine')} <span>{modelCount}</span></button><button className={filter==='code'?'filter-tab on':''} data-testid="filter-styles-code" onClick={()=>setFilter('code')}>{t('Code Engine')} <span>{codeCount}</span></button></div><label className="search-box"><Search size={16}/><input data-testid="input-style-search" placeholder={t('Search the library…')} value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button data-testid="button-clear-style-search" onClick={()=>setQuery('')} aria-label={t('Clear search')}><X size={14}/></button>}</label></div>{groups.map(group=>{const items=filtered.filter(s=>s.engine===group.key);if(!items.length)return null;return <section className="style-group" key={group.key}><div className="group-head"><div><span className="mono group-code">{group.code}</span><h2 className="display">{t(group.title)}</h2><p>{t(group.sub)}</p></div><span className="group-count mono">{String(items.length).padStart(2,'0')} {t('STYLES')}</span></div><div className="style-grid">{items.map((style,i)=><button key={style.id} data-testid={`button-select-style-${style.id}`} className={`style-card ${style.id===selected?'chosen':''}`} onClick={()=>onChoose(style)}><div className="style-image" style={style.image?{backgroundImage:`url("${imageUrl(style.image)}")`}:{}}><span className="style-number mono">{style.id.replace(/-2d$/i,'')}</span><span className={`style-render-badge ${style.renderMode}`}>{style.renderMode.toUpperCase()} {t('RENDER')}</span>{style.id===selected&&<span className="selected-mark"><Check size={14}/> {t('SELECTED')}</span>}<span className="style-image-arrow"><ArrowRight size={16}/></span></div><div className="style-card-copy"><h3>{t(style.name)}</h3><p>{t(style.desc)}</p>{style.featureTags&&<div className="style-feature-tags">{style.featureTags.map(tag=><span key={tag} data-testid={`tag-style-feature-${style.id}-${tag.toLowerCase().replaceAll(' ','-')}`}>{t(tag)}</span>)}</div>}<span className="style-use">{t(style.id===selected?'CURRENT STYLE':'USE THIS STYLE')} <ArrowRight size={13}/></span></div><span className="style-card-num mono">0{i+1}</span></button>)}</div></section>})}{filtered.length===0&&<div className="library-empty compact-empty"><Search size={26}/><h2>{t('No style found.')}</h2><p>{t('Try a shorter search or switch the engine filter.')}</p><button className="text-link" data-testid="button-clear-style-filters" onClick={()=>{setQuery('');setFilter('all')}}>{t('Clear filters')} <X size={13}/></button></div>}<div className="styles-note"><Film size={17}/><span>{t('All styles use their own cinematic look, camera motion, and scene choreography. 2D styles use animated illustrated characters; 3D styles use dimensional characters and environments. Both support a customizable recurring cast.')}</span></div></div>;
}

function SettingsPage({user,notify,onBack}:{user:SessionUser;notify:(s:string)=>void;onBack:()=>void}) {
  const t=translateActive;
  const {locale,setLocale}=useI18n();
  const cache=useQueryClient();
  const providers=useListSocialProviders({query:{queryKey:getListSocialProvidersQueryKey()}});
  const connectionsQuery=useListSocialConnections({query:{queryKey:[...getListSocialConnectionsQueryKey(),user.id]}});
  const saveSocialProfile=useUpdateSocialProviderProfile();
  const disconnectSocial=useDisconnectSocialAccount();
  const savePreferences=useUpdateUserPreferences();
  useEffect(()=>{
    const url=new URL(window.location.href);
    const result=url.searchParams.get('social');
    if(!result)return;
    if(result==='connected'){
      notify('Social account connected');
      cache.invalidateQueries({queryKey:getListSocialProvidersQueryKey()});
      cache.invalidateQueries({queryKey:getListSocialConnectionsQueryKey()});
    }else{
      notify(url.searchParams.get('message')||'Could not connect the social account');
    }
    url.searchParams.delete('social');
    url.searchParams.delete('message');
    window.history.replaceState({},'',`${url.pathname}${url.search}${url.hash}`);
  },[]);
  const persistLanguages=(nextLocale:LanguageCode,nextContentLanguage:LanguageCode)=>{
    const previous=locale;
    setLocale(nextLocale);
    savePreferences.mutate({data:{locale:nextLocale,contentLanguage:nextContentLanguage}},{onSuccess:updated=>{cache.setQueryData(getGetCurrentUserQueryKey(),updated);setLocale(updated.locale);notify('Language preferences saved');},onError:e=>{setLocale(previous);notify(errorText(e));}});
  };
  const persistSocialProfile=(provider:Exclude<SocialProviderStatus['provider'],'facebook'>,profileUrl:string|null)=>{
    saveSocialProfile.mutate({provider,data:{profileUrl}},{onSuccess:()=>{cache.invalidateQueries({queryKey:getListSocialProvidersQueryKey()});notify('Social profile link saved');},onError:error=>notify(errorText(error))});
  };
  const startSocialConnect=(provider:'youtube'|'tiktok'|'facebook')=>window.location.assign(`/api/social/oauth/${provider}/start`);
  const disconnectAccount=(account:SocialConnection)=>{
    if(!window.confirm(t('Disconnect {{account}}? This removes its saved authorization from this app and asks the provider to revoke access where possible.',{account:account.accountName})))return;
    disconnectSocial.mutate({id:account.id},{onSuccess:()=>{cache.invalidateQueries({queryKey:getListSocialConnectionsQueryKey()});cache.invalidateQueries({queryKey:getListSocialProvidersQueryKey()});notify('Social account disconnected');},onError:error=>notify(errorText(error))});
  };
  const status=providers.data as SocialProviderStatus[]|undefined;
  const connections=(connectionsQuery.data??[]) as SocialConnection[];
  const youtubeConnections=connections.filter(account=>account.provider==='youtube');
  const otherConnections=connections.filter(account=>account.provider!=='youtube');
  const youtubeConfigured=status?.find(provider=>provider.provider==='youtube')?.configured??false;
  return <div className="settings-page fade-in">
    <div className="library-heading"><div><PageBack onClick={onBack} label="Back to studio"/><div className="eyebrow"><span className="eyebrow-line"/>{t('ACCOUNT & ACCESS')}</div><h1 className="display">{t('Settings')}<span className="heading-period">.</span></h1><p>{t('Your account is linked to your verified Telegram identity.')}</p></div></div>
    <section className="settings-panel profile-panel"><div className="settings-icon"><UserRound size={20}/></div><div className="settings-panel-content"><span className="mono settings-label">{t('TELEGRAM ACCOUNT')}</span><h2>{t('Your account')}</h2><div className="profile-grid"><div><small>{t('FULL NAME')}</small><strong data-testid="text-profile-full-name">{user.fullName}</strong></div><div><small>{t('TELEGRAM ID')}</small><strong data-testid="text-profile-telegram-id">{user.telegramUserId}</strong></div><div><small>{t('TELEGRAM USERNAME')}</small><strong data-testid="text-profile-telegram-username">{user.telegramUsername ? `@${user.telegramUsername}` : t('Not set')}</strong></div><div><small>{t('ROLE')}</small><strong data-testid="text-profile-role">{t(user.role)}</strong></div></div></div></section>
    <section className="settings-panel"><div className="settings-icon"><Layers3 size={20}/></div><div className="settings-panel-content"><span className="mono settings-label">{t('LANGUAGE PREFERENCES')}</span><h2>{t('Language')}</h2><p className="settings-copy">{t('Choose an interface language and a default language for new video content. Each project can use a different content language.')}</p><div className="language-preference-grid"><label>{t('App language')}<select data-testid="select-account-locale" value={locale} disabled={savePreferences.isPending} onChange={e=>persistLanguages(e.target.value as LanguageCode,user.contentLanguage)}><option value="en">English</option><option value="am">አማርኛ</option><option value="ar">العربية</option></select></label><label>{t('Default video content language')}<select data-testid="select-default-content-language" value={user.contentLanguage} disabled={savePreferences.isPending} onChange={e=>persistLanguages(locale,e.target.value as LanguageCode)}><option value="en">English</option><option value="am">አማርኛ</option><option value="ar">العربية</option></select></label></div>{savePreferences.isPending&&<small className="language-saving">{t('Saving language preferences…')}</small>}</div></section>
    <section className="settings-panel social-panel"><div className="settings-icon"><Layers3 size={20}/></div><div className="settings-panel-content"><span className="mono settings-label">{t('PUBLISHING CONNECTIONS')}</span><h2>{t('Social accounts')}</h2><p className="settings-copy">{t('Connect YouTube, TikTok, and Facebook through their official authorization pages. Profile links remain references only. Provider developer apps and any required review must be set up before connecting.')}</p>{providers.isLoading?<div className="loading-skeleton compact-skeleton" data-testid="status-social-loading"><i/><i/></div>:providers.isError?<div className="error-panel compact-error" role="alert" data-testid="status-social-error"><p>{t('Provider status is unavailable right now.')}</p><button className="text-link" data-testid="button-retry-social" onClick={()=>providers.refetch()}>{t('Retry status')} <ArrowRight size={13}/></button></div>:<div className="provider-list">{(status??[]).map(provider=><ProviderRow key={provider.provider} provider={provider} saving={saveSocialProfile.isPending} onSave={persistSocialProfile} onConnect={startSocialConnect}/>)}</div>}
      <YouTubeChannelSlots accounts={youtubeConnections} configured={youtubeConfigured} saving={disconnectSocial.isPending} onConnect={()=>startSocialConnect('youtube')} onDisconnect={disconnectAccount}/>
      <div className="connected-social-accounts">
        <div className="connected-social-heading"><span className="mono">{t('OTHER AUTHORIZED ACCOUNTS')}</span><button type="button" className="text-link" onClick={()=>{connectionsQuery.refetch();providers.refetch();}}>{t('Refresh')} <ArrowRight size={12}/></button></div>
        {connectionsQuery.isLoading?<div className="loading-skeleton compact-skeleton" data-testid="status-social-connections-loading"><i/></div>:connectionsQuery.isError?<div className="error-panel compact-error" role="alert" data-testid="status-social-connections-error"><p>{t('Connected accounts could not be loaded.')}</p><button className="text-link" onClick={()=>connectionsQuery.refetch()}>{t('Retry')} <ArrowRight size={12}/></button></div>:otherConnections.length===0?<p className="connected-social-empty" data-testid="status-social-connections-empty">{t('No other publishing accounts are connected yet.')}</p>:otherConnections.map(account=><div className="connected-social-account" key={account.id} data-testid={`connected-social-account-${account.id}`}><div><strong>{account.accountName}</strong><span>{t(account.provider==='facebook'?'Facebook Page':'TikTok')}{account.profileUrl&&<> · <a href={account.profileUrl} target="_blank" rel="noreferrer">{t('View profile')}</a></>}</span></div><button type="button" className="btn btn-outline" disabled={disconnectSocial.isPending} onClick={()=>disconnectAccount(account)} data-testid={`button-disconnect-social-${account.id}`}>{disconnectSocial.isPending?t('Disconnecting…'):t('Disconnect')}</button></div>)}
        <small className="connected-social-note">{t('Disconnect removes this account from the app. Provider revocation is requested where supported; remove the app in provider settings if access remains.')}</small>
      </div>
    </div></section>
  </div>;
}

function YouTubeChannelSlots({accounts,configured,saving,onConnect,onDisconnect}:{accounts:SocialConnection[];configured:boolean;saving:boolean;onConnect:()=>void;onDisconnect:(account:SocialConnection)=>void}) {
  const t=translateActive;
  const slots=Array.from({length:4},(_,index)=>accounts[index]??null);
  return <section className="youtube-channel-slots" data-testid="youtube-channel-slots" aria-label={t('YouTube channel slots')}>
    <div className="youtube-slots-heading"><div><span className="mono">{t('YOUTUBE CHANNELS')}</span><p>{t('Authorize up to four channels. Profile URLs are recorded from Google and do not grant upload access by themselves.')}</p></div><strong data-testid="text-youtube-channel-count">{Math.min(accounts.length,4)} / 4</strong></div>
    <div className="youtube-slot-grid">{slots.map((account,index)=><article className={`youtube-channel-slot ${account?'connected':''}`} key={account?.id??`youtube-slot-${index}`} data-testid={`youtube-channel-slot-${index+1}`}>
      <span className="youtube-slot-number mono">0{index+1}</span>
      {account?<div className="youtube-slot-info"><strong>{account.accountName}</strong>{account.profileUrl?<a href={account.profileUrl} target="_blank" rel="noreferrer">{t('View channel')} <ExternalLink size={11}/></a>:<small>{t('Channel URL unavailable')}</small>}</div>:<div className="youtube-slot-info"><strong>{t('Open channel slot')}</strong><small>{t('Connect a Google account to add its YouTube channel.')}</small></div>}
      {account?<button type="button" className="btn btn-outline youtube-slot-action" disabled={saving} onClick={()=>onDisconnect(account)} data-testid={`button-disconnect-youtube-slot-${index+1}`}>{saving?t('Disconnecting…'):t('Disconnect')}</button>:<button type="button" className="btn btn-outline youtube-slot-action" disabled={!configured||saving||accounts.length>=4} onClick={onConnect} data-testid={`button-connect-youtube-slot-${index+1}`}>{t('Connect channel')} <ArrowRight size={12}/></button>}
    </article>)}</div>
    {!configured&&<small className="youtube-slots-note">{t('Google OAuth setup is required before a channel can connect.')}</small>}
    {accounts.length>4&&<><small className="youtube-slots-note">{t('You have more than four previously connected YouTube channels. Disconnect channels until four or fewer remain before posting.')}</small>{accounts.slice(4).map(account=><div className="youtube-overflow-account" key={account.id} data-testid={`youtube-channel-overflow-${account.id}`}><div><strong>{account.accountName}</strong>{account.profileUrl&&<a href={account.profileUrl} target="_blank" rel="noreferrer">{t('View channel')} <ExternalLink size={11}/></a>}</div><button type="button" className="btn btn-outline" disabled={saving} onClick={()=>onDisconnect(account)}>{saving?t('Disconnecting…'):t('Disconnect')}</button></div>)}</>}
  </section>;
}

function ProviderRow({provider,saving,onSave,onConnect}:{provider:SocialProviderStatus;saving:boolean;onSave:(provider:Exclude<SocialProviderStatus['provider'],'facebook'>,profileUrl:string|null)=>void;onConnect:(provider:'youtube'|'tiktok'|'facebook')=>void}) {
  const t=translateActive;
  const [profileUrl,setProfileUrl]=useState(provider.profileUrl??'');
  useEffect(()=>setProfileUrl(provider.profileUrl??''),[provider.profileUrl]);
  const normalized=profileUrl.trim();
  const saved=provider.profileUrl??'';
  const changed=normalized!==saved;
  const connectProvider=provider.provider==='instagram'||provider.provider==='youtube'?null:provider.provider;
  const profileProvider=provider.provider==='facebook'||provider.provider==='youtube'?null:provider.provider;
  return <div className="provider-row" data-testid={`status-provider-${provider.provider}`}>
    <div className={`provider-mark ${provider.provider}`}>{provider.label.slice(0,1)}</div>
    <div className="provider-info"><strong>{provider.label}</strong><span data-testid={`text-provider-state-${provider.provider}`}>{provider.connected?provider.accountName??t('Connected'):provider.profileUrl?t('Profile link saved'):t(provider.note||'Setup required — provider app not configured')}</span></div>
    <span className={`provider-state ${provider.configured?'ready':'setup'}`}>{t(provider.connected?'Connected':provider.configured?'Ready':'Setup required')}</span>
    <div className="provider-row-actions">
      {connectProvider&&<button className="btn btn-outline provider-connect" type="button" disabled={!provider.configured} onClick={()=>onConnect(connectProvider)} data-testid={`button-connect-social-${provider.provider}`}>{t(provider.connected?'Add account':'Connect account')} <ArrowRight size={12}/></button>}
      {profileProvider&&<form className="provider-profile-form" onSubmit={event=>{event.preventDefault();onSave(profileProvider,normalized||null);}}>
        <label className="provider-url-field"><span>{t('Profile URL')}</span><input type="url" inputMode="url" autoComplete="url" maxLength={500} value={profileUrl} onChange={event=>setProfileUrl(event.target.value)} placeholder={provider.provider==='youtube'?'https://youtube.com/@yourchannel':`https://${provider.provider}.com/yourprofile`} aria-label={`${provider.label} ${t('Profile URL')}`} data-testid={`input-social-profile-${provider.provider}`}/></label>
        <button className="btn btn-outline provider-save" type="submit" disabled={!changed||saving} data-testid={`button-save-social-profile-${provider.provider}`}>{saving?t('Saving…'):t(normalized?'Save link':'Remove link')}</button>
      </form>}
    </div>
  </div>;
}

function AdminPage({notify,onBack}:{notify:(s:string)=>void;onBack:()=>void}) {
  const t=translateActive;
  const query=useListAdminUsers({query:{queryKey:getListAdminUsersQueryKey()}});
  const cutover=useRunTelegramDataCutover();
  const cache=useQueryClient();
  const [cutoverResult,setCutoverResult]=useState<DataCutoverResult|null>(null);
  const users=(query.data??[]) as AdminUser[];
  const runCutover=()=>{
    if(!window.confirm(t('Permanently remove every existing account, project, rendered video, stored MP4, and social publishing connection? This cannot be undone.')))return;
    cutover.mutate(undefined,{
      onSuccess:result=>{
        setCutoverResult(result);
        cache.invalidateQueries({queryKey:getListAdminUsersQueryKey()});
        cache.invalidateQueries({queryKey:getListProjectsQueryKey()});
        cache.invalidateQueries({queryKey:getListDownloadedVideosQueryKey()});
        notify(t('Legacy data cutover completed.'));
      },
      onError:error=>{
        const data=(error as {data?:DataCutoverResult}).data;
        if(data?.failedFiles)setCutoverResult(data);
        notify(errorText(error));
      },
    });
  };
  return <div className="admin-page fade-in"><div className="library-heading"><div><PageBack onClick={onBack} label="Back to settings"/><div className="eyebrow"><span className="eyebrow-line"/>{t('RESTRICTED · ADMINISTRATORS ONLY')}</div><h1 className="display">{t('Admin desk')}<span className="heading-period">.</span></h1><p>{t('Review Telegram accounts and remove legacy account data.')}</p></div><div className="admin-shield"><Shield size={18}/> {t('ADMIN ACCESS')}</div></div>
    {query.isLoading?<div className="loading-skeleton" data-testid="status-admin-loading"><i/><i/><i/></div>:query.isError?<div className="error-panel" role="alert" data-testid="status-admin-error"><h2>{t('Accounts did not load.')}</h2><p>{t('Admin account data could not be retrieved.')}</p><button className="btn btn-outline" data-testid="button-retry-admin" onClick={()=>query.refetch()}>{t('Try again')}</button></div>:<div className="admin-table-wrap"><div className="admin-table-heading"><span className="mono">{users.length} {t('TELEGRAM ACCOUNTS')}</span><span className="mono">{t('ROLE IS ID-BOUND')}</span></div><div className="admin-table"><div className="admin-row admin-head"><span>{t('ACCOUNT')}</span><span>{t('TELEGRAM USER ID')}</span><span>{t('PROJECTS')}</span><span>{t('ROLE')}</span></div>{users.map(u=><div className="admin-row" key={u.id} data-testid={`row-admin-user-${u.id}`}><div className="admin-account"><span className="avatar">{initials(u.fullName)}</span><div><strong data-testid={`text-admin-name-${u.id}`}>{u.fullName}</strong><small>{u.telegramUsername?`@${u.telegramUsername}`:t('Telegram user')} · {t('Joined')} {new Date(u.createdAt).toLocaleDateString()}</small></div></div><span className="mono">{u.telegramUserId}</span><span className="admin-project-count" data-testid={`text-admin-project-count-${u.id}`}>{u.projectCount}</span><span className={`admin-user-state ${u.role==='admin'?'active':''}`}>{t(u.role)}</span></div>)}</div></div>}
    <section className="settings-panel cutover-panel"><div className="settings-icon"><Trash2 size={20}/></div><div className="settings-panel-content"><span className="mono settings-label">{t('ONE-TIME LEGACY CLEANUP')}</span><h2>{t('Remove existing user data')}</h2><p className="settings-copy">{t('This permanently deletes previous accounts and sessions, every project and rendered-video record, stored MP4 files, and connected social publishing accounts. Your current Telegram administrator account is kept. If any MP4 cannot be deleted, the database records are retained and the failed file paths are shown so you can retry.')}</p><button type="button" className="btn btn-primary" data-testid="button-run-data-cutover" onClick={runCutover} disabled={cutover.isPending}>{cutover.isPending?t('Removing legacy data…'):t('Run the data cutover')} <Trash2 size={15}/></button></div></section>
    {cutoverResult&&<section className={`cutover-result ${cutoverResult.failedFiles.length?'failed':'success'}`} role="status" data-testid="status-data-cutover"><strong>{cutoverResult.failedFiles.length?t('Cutover incomplete'):t('Cutover complete')}</strong><p>{t('Accounts removed')}: {cutoverResult.removedAccounts} · {t('Projects removed')}: {cutoverResult.removedProjects} · {t('Video records removed')}: {cutoverResult.removedVideos} · {t('MP4 files removed')}: {cutoverResult.removedFiles}</p>{cutoverResult.error&&<p>{cutoverResult.error}</p>}{cutoverResult.failedFiles.length>0&&<ul>{cutoverResult.failedFiles.map(path=><li key={path}><code>{path}</code></li>)}</ul>}</section>}
  </div>;
}

function NotFound({back}:{back:()=>void}) { const t=translateActive;return <div className="not-found"><span className="mono">{t('404 · WRONG SET')}</span><h1 className="display">{t('This scene isn’t in the script.')}</h1><p>{t('Let’s get back to your production desk.')}</p><button className="btn btn-primary" data-testid="button-back-to-studio" onClick={back}><ArrowLeft size={15}/>{t('Back to the studio')}</button></div>; }

export default App;
