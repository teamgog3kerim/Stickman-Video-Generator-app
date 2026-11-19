import { useState, type FormEvent } from 'react';
import { ArrowRight, ArrowUpRight, Check, Clipboard, ExternalLink, Lightbulb, Radio, RefreshCw, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { IdeaResearchInputPlatform, IdeaResearchInputRegion, useGenerateVideoIdeas } from '@workspace/api-client-react';
import type { IdeaResearchInputPlatform as Platform, IdeaResearchInputRegion as Region, IdeaResearchResult, VideoIdea } from '@workspace/api-client-react';
import { translateActive } from '@/lib/i18n';
import './ideas-page.css';

const regions: { code: Region; label: string }[] = [
  { code: IdeaResearchInputRegion.ET, label: 'Ethiopia' },
  { code: IdeaResearchInputRegion.US, label: 'United States' },
  { code: IdeaResearchInputRegion.GB, label: 'United Kingdom' },
  { code: IdeaResearchInputRegion.CA, label: 'Canada' },
  { code: IdeaResearchInputRegion.AU, label: 'Australia' },
  { code: IdeaResearchInputRegion.IN, label: 'India' },
  { code: IdeaResearchInputRegion.NG, label: 'Nigeria' },
  { code: IdeaResearchInputRegion.KE, label: 'Kenya' },
  { code: IdeaResearchInputRegion.ZA, label: 'South Africa' },
  { code: IdeaResearchInputRegion.AE, label: 'United Arab Emirates' },
  { code: IdeaResearchInputRegion.DE, label: 'Germany' },
  { code: IdeaResearchInputRegion.FR, label: 'France' },
  { code: IdeaResearchInputRegion.BR, label: 'Brazil' },
  { code: IdeaResearchInputRegion.JP, label: 'Japan' },
];

const platforms: { value: Platform; label: string }[] = [
  { value: IdeaResearchInputPlatform.any, label: 'Any platform' },
  { value: IdeaResearchInputPlatform['youtube-shorts'], label: 'YouTube Shorts' },
  { value: IdeaResearchInputPlatform.tiktok, label: 'TikTok' },
  { value: IdeaResearchInputPlatform['instagram-reels'], label: 'Instagram Reels' },
  { value: IdeaResearchInputPlatform['facebook-reels'], label: 'Facebook Reels' },
];

type IdeasPageProps = {
  contentLanguage: 'en' | 'am' | 'ar';
  locale: 'en' | 'am' | 'ar';
  isUsingIdea: boolean;
  onUseIdea: (idea: VideoIdea) => void;
};

export function IdeasPage({ contentLanguage, locale, isUsingIdea, onUseIdea }: IdeasPageProps) {
  const t = translateActive;
  const research = useGenerateVideoIdeas();
  const [niche, setNiche] = useState('');
  const [region, setRegion] = useState<Region>(IdeaResearchInputRegion.ET);
  const [language, setLanguage] = useState<'en' | 'am' | 'ar'>(contentLanguage);
  const [platform, setPlatform] = useState<Platform>(IdeaResearchInputPlatform.any);
  const [count, setCount] = useState<10 | 15 | 20>(10);
  const [result, setResult] = useState<IdeaResearchResult | null>(null);
  const [copiedId, setCopiedId] = useState('');
  const [copyErrorId, setCopyErrorId] = useState('');

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanNiche = niche.trim();
    if (cleanNiche.length < 2) return;
    setResult(null);
    research.mutate(
      { data: { niche: cleanNiche, region, contentLanguage: language, platform, count } },
      { onSuccess: response => setResult(response), onError: () => setResult(null) },
    );
  };

  const copyTitle = async (idea: VideoIdea) => {
    try {
      await navigator.clipboard.writeText(idea.title);
      setCopiedId(idea.id);
      setCopyErrorId('');
      window.setTimeout(() => setCopiedId(current => current === idea.id ? '' : current), 1800);
    } catch {
      setCopyErrorId(idea.id);
      setCopiedId('');
    }
  };

  const formatDate = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString(locale === 'am' ? 'am-ET' : locale, { dateStyle: 'medium', timeStyle: 'short' });
  };
  const resultRegionName = result
    ? t(regions.find(item => item.code === result.region)?.label ?? result.regionName)
    : '';
  const resultPlatformName = result
    ? t(platforms.find(item => item.value === result.platform)?.label ?? result.platform)
    : '';

  return <div className="ideas-page fade-in">
    <section className="ideas-intro">
      <div className="ideas-intro-copy">
        <div className="eyebrow"><span className="eyebrow-line"/>{t('RESEARCH DESK')} <span className="ideas-id mono">01 / 03</span></div>
        <h1 className="display">{t('Find the story')}<br/><em>{t('inside the signal.')}</em></h1>
        <p>{t('Start with what people are searching for in a specific place. Turn sourced signals into original short-video concepts you can direct in Studio.')}</p>
        <div className="ideas-trust-line"><ShieldCheck size={15}/><span>{t('Sources are cited. Creative concepts are AI-generated.')}</span></div>
      </div>
      <div className="ideas-intro-art" aria-hidden="true">
        <div className="ideas-art-index mono">SEARCH / STORY</div>
        <div className="signal-orbit orbit-one"/><div className="signal-orbit orbit-two"/>
        <div className="signal-core"><Search size={28}/></div>
        <div className="signal-label signal-label-top mono">{t('LIVE SEARCH')}</div>
        <div className="signal-label signal-label-bottom mono">{t('STORY IDEA')}</div>
        <span className="signal-connector connector-one"/><span className="signal-connector connector-two"/>
      </div>
    </section>

    <form className="ideas-form panel" onSubmit={submit}>
      <div className="ideas-form-heading">
        <div className="section-index mono">01</div>
        <div><h2>{t('Set the search brief')}</h2><p>{t('Choose the lens. We’ll bring back current regional signals and creative directions.')}</p></div>
        <span className="ideas-form-note mono"><Radio size={12}/>{t('LIVE RESEARCH')}</span>
      </div>
      <div className="ideas-fields">
        <label className="ideas-field ideas-niche"><span>{t('Niche or subject')}</span><input data-testid="input-ideas-niche" required minLength={2} maxLength={120} value={niche} onChange={event=>setNiche(event.target.value)} placeholder={t('e.g. everyday science, local food, personal finance')}/><small>{t('A focused subject makes more useful story angles.')}</small></label>
        <label className="ideas-field"><span>{t('Region')}</span><select data-testid="select-ideas-region" value={region} onChange={event=>setRegion(event.target.value as Region)}>{regions.map(item=><option key={item.code} value={item.code}>{t(item.label)}</option>)}</select></label>
        <label className="ideas-field"><span>{t('Content language')}</span><select data-testid="select-ideas-language" value={language} onChange={event=>setLanguage(event.target.value as 'en'|'am'|'ar')}><option value="en">{t('English')}</option><option value="am">{t('Amharic')}</option><option value="ar">{t('Arabic')}</option></select></label>
        <label className="ideas-field"><span>{t('Target platform')}</span><select data-testid="select-ideas-platform" value={platform} onChange={event=>setPlatform(event.target.value as Platform)}>{platforms.map(item=><option key={item.value} value={item.value}>{t(item.label)}</option>)}</select></label>
        <fieldset className="ideas-count-field"><legend>{t('Number of ideas')}</legend><div className="ideas-count-options">{([10,15,20] as const).map(value=><button key={value} type="button" data-testid={`button-ideas-count-${value}`} className={count===value?'ideas-count active':'ideas-count'} aria-pressed={count===value} onClick={()=>setCount(value)}>{value}</button>)}</div></fieldset>
      </div>
      <div className="ideas-form-footer">
        <p><ShieldCheck size={14}/>{t('Search signals reflect the cited source data, not a prediction of video performance.')}</p>
        <button className="btn btn-primary ideas-submit" type="submit" data-testid="button-generate-ideas" disabled={research.isPending || niche.trim().length<2}>{research.isPending?<><RefreshCw className="ideas-spin" size={15}/>{t('Researching…')}</>:<><Sparkles size={15}/>{t('Generate ideas')}<ArrowRight size={15}/></>}</button>
      </div>
    </form>

    {research.isPending&&<section className="ideas-loading" aria-live="polite" data-testid="status-ideas-loading">
      <div className="ideas-results-head"><div><div className="eyebrow"><span className="eyebrow-line"/>{t('WORKING THE SIGNAL')}</div><h2>{t('Looking for the useful angle.')}</h2><p>{t('Checking current search interest, then shaping original video concepts.')}</p></div><span className="research-pulse"><i/><i/><i/></span></div>
      <div className="ideas-skeleton-grid">{[1,2,3].map(item=><div className="idea-skeleton" key={item}><i/><i/><i/><i/></div>)}</div>
    </section>}

    {research.isError&&!research.isPending&&<section className="ideas-state ideas-error" role="alert" data-testid="status-ideas-error"><div className="ideas-state-icon"><Search size={20}/></div><div><span className="mono">{t('RESEARCH INTERRUPTED')}</span><h2>{t('We couldn’t complete this search.')}</h2><p>{t('The research service did not return a result. Check your connection, then try again.')}</p></div><button type="button" className="btn btn-outline" data-testid="button-retry-ideas" onClick={()=>research.mutate({data:{niche:niche.trim(),region,contentLanguage:language,platform,count}},{onSuccess:response=>setResult(response)})}><RefreshCw size={14}/>{t('Try again')}</button></section>}

    {!research.isPending&&!research.isError&&!result&&<section className="ideas-empty" data-testid="status-ideas-empty">
      <div className="ideas-empty-mark"><Lightbulb size={24}/><span/></div><div className="mono ideas-empty-kicker">{t('A SIGNAL IS ONLY A STARTING POINT')}</div><h2>{t('Make a story from what’s moving.')}</h2><p>{t('Choose a niche and region above. We’ll show the search source separately from the AI-generated creative suggestions.')}</p>
    </section>}

    {result&&<section className="ideas-results fade-in" data-testid="section-ideas-results">
      <div className="ideas-results-head">
        <div><div className="eyebrow"><span className="eyebrow-line"/>{t('RESEARCH REPORT')} <span className="ideas-id mono">{result.region} / {resultPlatformName}</span></div><h2>{t('Your story angles')}<span className="ideas-heading-period">.</span></h2><p>{t('{{count}} ideas for {{niche}} in {{region}}', {count:result.ideas.length,niche:result.niche,region:resultRegionName})}</p></div>
        <div className="research-stamp"><span className="research-stamp-icon"><Check size={14}/></span><div><strong>{t('Sources checked')}</strong><small>{t('Generated {{date}}', {date:formatDate(result.generatedAt)})}</small></div></div>
      </div>
      <div className="research-source panel">
        <div className="research-source-mark"><Radio size={17}/></div>
        <div className="research-source-copy"><span className="mono">{t('LIVE SEARCH SOURCE')}</span><p>{result.sourceDescription}</p></div>
        <a className="research-source-link" href={result.sourceUrl} target="_blank" rel="noreferrer" data-testid="link-ideas-primary-source">{t('View source')}<ArrowUpRight size={14}/></a>
      </div>
      <div className="ideas-results-layout">
        <aside className="trend-rail">
          <div className="trend-rail-head"><div><span className="mono">{t('01 / LIVE DATA')}</span><h3>{t('Trend signals')}</h3></div><span className="trend-count mono">{String(result.trendSignals.length).padStart(2,'0')}</span></div>
          <p className="trend-rail-note">{t('Search context from the source above. Signals are not creative recommendations.')}</p>
          <div className="trend-list">{result.trendSignals.map((signal,index)=><article className="trend-card" key={`${signal.title}-${index}`} data-testid={`card-trend-signal-${index}`}>
            <div className="trend-card-top"><span className="trend-index mono">{String(index+1).padStart(2,'0')}</span><span className="trend-live"><i/>{t('SOURCED')}</span></div>
            <h4>{signal.title}</h4>
            {signal.approximateTraffic&&<div className="trend-traffic"><span className="mono">{t('APPROX. SEARCH INTEREST')}</span><strong>{signal.approximateTraffic}</strong></div>}
            {signal.publishedAt&&<div className="trend-published">{t('Published')} · {formatDate(signal.publishedAt)}</div>}
            {!!signal.newsSources?.length&&<div className="trend-citations"><span className="mono">{t('NEWS SOURCES')}</span>{signal.newsSources.map((source,sourceIndex)=><a key={`${source.url}-${sourceIndex}`} href={source.url} target="_blank" rel="noreferrer" data-testid={`link-trend-source-${index}-${sourceIndex}`}><span>{source.publisher}</span><strong>{source.title}</strong><ExternalLink size={12}/></a>)}</div>}
          </article>)}</div>
        </aside>
        <div className="idea-list">
          <div className="idea-list-head"><div><span className="mono">{t('02 / AI CREATIVE')}</span><h3>{t('Video concepts')}</h3></div><div className="creative-badge"><Sparkles size={12}/>{t('SUGGESTIONS, NOT FACTS')}</div></div>
          <p className="idea-list-note">{t('Original story directions inspired by the signals. Verify claims independently before publishing.')}</p>
          <div className="idea-cards">{result.ideas.map((idea,index)=><IdeaCard key={idea.id} idea={idea} index={index} trendSignals={result.trendSignals} sourceUrl={result.sourceUrl} onUse={()=>onUseIdea(idea)} onCopy={()=>copyTitle(idea)} copied={copiedId===idea.id} copyError={copyErrorId===idea.id} isUsingIdea={isUsingIdea}/>)}</div>
        </div>
      </div>
      <div className="ideas-disclaimer"><ShieldCheck size={15}/><p>{t('Trend data is sourced from the linked research. The titles, hooks, concepts, and hashtags are AI-generated drafts. Search interest can change and is not a promise of reach or virality.')}</p></div>
    </section>}
  </div>;
}

function IdeaCard({idea,index,trendSignals,sourceUrl,onUse,onCopy,copied,copyError,isUsingIdea}:{idea:VideoIdea;index:number;trendSignals:IdeaResearchResult['trendSignals'];sourceUrl:string;onUse:()=>void;onCopy:()=>void;copied:boolean;copyError:boolean;isUsingIdea:boolean}) {
  const t=translateActive;
  const citedSignals=[...new Set(idea.trendSignalIndices)].map(signalIndex=>({signal:trendSignals[signalIndex],signalIndex})).filter(item=>item.signal);
  return <article className="idea-card" data-testid={`card-video-idea-${idea.id}`}>
    <div className="idea-card-top"><span className="idea-number mono">{String(index+1).padStart(2,'0')}</span><span className="idea-generated"><Sparkles size={12}/>{t('AI SUGGESTION')}</span><button type="button" className="idea-copy" data-testid={`button-copy-idea-title-${idea.id}`} onClick={onCopy} aria-label={t('Copy title')} title={t('Copy title')}>{copied?<Check size={14}/>:<Clipboard size={14}/>}<span>{copied?t('Copied'):copyError?t('Copy unavailable'):t('Copy title')}</span></button></div>
    <h4>{idea.title}</h4>
    <div className="idea-content-grid"><div className="idea-copy-block"><span className="mono">{t('THE HOOK')}</span><p className="idea-hook">{idea.hook}</p></div><div className="idea-copy-block"><span className="mono">{t('THE CONCEPT')}</span><p>{idea.concept}</p></div></div>
    <div className="idea-why"><span className="mono">{t('WHY THIS, WHY NOW')}</span><p>{idea.whyNow}</p></div>
    {!!citedSignals.length&&<div className="idea-citations"><span className="mono">{t('INSPIRED BY THESE SIGNALS')}</span><div>{citedSignals.map(({signal,signalIndex})=><a href={signal.newsSources?.[0]?.url||sourceUrl} target="_blank" rel="noreferrer" key={signalIndex} data-testid={`link-idea-signal-${idea.id}-${signalIndex}`}><span>{String(signalIndex+1).padStart(2,'0')}</span>{signal.title}<ExternalLink size={11}/></a>)}</div></div>}
    {!!idea.hashtags.length&&<div className="idea-hashtags">{idea.hashtags.map((tag,tagIndex)=><span key={`${tag}-${tagIndex}`}>{tag.startsWith('#')?tag:`#${tag}`}</span>)}</div>}
     <button type="button" className="btn btn-primary idea-use" data-testid={`button-use-idea-${idea.id}`} onClick={onUse} disabled={isUsingIdea} aria-busy={isUsingIdea}>{isUsingIdea?t('Adding to Studio…'):t('Use in Studio')}<ArrowRight size={14}/></button>
  </article>;
}
