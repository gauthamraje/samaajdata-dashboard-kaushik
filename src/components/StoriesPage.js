import React, { useEffect } from 'react';
import BrandMark from './BrandMark';

const BASE = process.env.PUBLIC_URL === '/' ? '' : process.env.PUBLIC_URL || '';
const cover = (file) => `${BASE}/story-covers/${file}`;
const terraso = (path) => `https://app.terraso.org/tools/story-maps/${path}`;

/**
 * Citizen stories. Full versions open on Terraso.
 * Covers live in public/story-covers/ (not /stories — that path is the page route).
 * `tryIt` is the one thing a reader can copy. `credit` is only for images with a known source.
 */
const LEAD_STORY = {
  id: 'shrirampur',
  title: 'A village that cleared its own lanes',
  summary:
    'In Shrirampur, volunteers surveyed the village and went to 325 homes. Then 45 of them removed 27 encroachments and unblocked 15 drains.',
  tryIt: 'Walk your area with friends and list every problem before you start fixing.',
  place: 'Shrirampur, Bihar',
  author: 'Ritika Gupta',
  image: cover('shrirampur-before-after.jpg'),
  alt: 'The same village lane before, flooded and muddy, and after, clear enough to walk',
  url: terraso('6e326af2/reimagining-community-the-shrirampur-village-transformation'),
};

const DID_STORIES = [
  {
    id: 'stubble-punjab',
    title: 'Turning farmers away from stubble burning',
    summary:
      'Hardeep used street plays and community meetings to promote mulching. The story credits this with keeping 10,500 acres from being burned.',
    tryIt: 'Show people what they can do instead, not only the harm.',
    place: 'Punjab',
    author: 'Gauthamraj Elango',
    image: cover('punjab-map.svg'),
    alt: 'Outline map of Punjab',
    credit: 'Map: Natural Earth',
    url: terraso('653453c0/from-smoke-to-solutions-tackling-stubble-burning-in-punjab'),
  },
  {
    id: 'tap-aerators',
    title: 'How 22 students could save 9 lakh litres a year',
    summary:
      'They fitted tap aerators in 22 homes and 2 schools. The yearly saving is an estimate, based on 30 minutes of tap use a day.',
    tryIt: 'Time how long a tap takes to fill a 1-litre bottle, before and after.',
    place: 'Chennai',
    author: 'Ritika Gupta',
    image: cover('tap-aerators-closeup.jpg'),
    alt: 'Two hands holding small round tap aerators',
    url: terraso('48a5308a/how-22-students-saved-9-lakh-litres-in-chennai-by-installing-tap-aerators'),
  },
  {
    id: 'dengue-bengaluru',
    title: 'Four students took on dengue',
    summary:
      'After more than 20 cases at their school in Agara, they went to 20 homes in three villages to explain how to stop mosquitoes breeding.',
    tryIt: 'Write a short script and start with the homes around your school.',
    place: 'Bengaluru',
    author: 'Gauthamraj Elango',
    image: cover('dengue-poster.jpg'),
    alt: 'Hand-drawn dengue poster with a mosquito over a globe',
    url: terraso('d500d536/unraveling-the-web-climate-urbanization-and-the-dengue-crisis-in-bangalore'),
  },
];

const PROBLEM_STORIES = [
  {
    id: 'forgotten-rivers',
    title: 'Where does Bengaluru’s rain go?',
    summary: 'It flows into two rivers that many people never notice. See how they became drains, and how another city brought its river back.',
    place: 'Bengaluru',
    author: 'Paani Earth Foundation',
    image: cover('rivers-arkavathi.jpg'),
    alt: 'Two boys beside the Arkavathi river',
    credit: 'Photo: Paani Earth Foundation',
    url: terraso('8361a12f/the-story-of-forgotten-rivers'),
  },
  {
    id: 'meri-bhi-awaaz',
    title: 'Why welfare schemes don’t reach people',
    summary: 'Villagers used a simple phone line to say what went wrong: missing ration cards, late pensions and trouble with work and wages.',
    place: 'Bihar, UP, MP and other states',
    author: 'Ritika Gupta',
    image: cover('schemes-mobile-vaani.jpg'),
    alt: 'A woman in a field pointing to a chart about the Mobile Vaani phone service',
    url: terraso('da76a223/meri-bhi-awaaz-suno-unheard-voices-from-the-ground-on-schemes'),
  },
  {
    id: 'chennai-rains',
    title: 'Chennai’s floods, October 2024',
    summary: 'How 168 relief centres were mapped while the city was under water. This is a past event, so don’t rely on its contact numbers.',
    place: 'Chennai',
    author: 'Ritika Gupta',
    image: cover('chennai-flood-map.jpg'),
    alt: 'Map of past flooding in Chennai, 2003 to 2020',
    credit: 'Map: @theurbanismguy',
    url: terraso('a01001ad/chennais-heavy-rains-relief-efforts-mapping-support-amidst-the-crisis-october-2024'),
  },
];

const STREET_CHECK = {
  whatsapp: 'https://api.whatsapp.com/send?phone=918095500118&text=streetaudit',
  story: terraso('197ec4ed/street-audit-saving-one-street-at-a-time'),
};

function StoryCard({ story, lead }) {
  return (
    <article className={`sd-story${lead ? ' sd-story-lead' : ''}`}>
      <img src={story.image} alt={story.alt} width={lead ? 1200 : 800} height={lead ? 1000 : 600} loading="lazy" decoding="async" />
      <div className="sd-story-copy">
        <p className="sd-story-meta">{story.place}</p>
        <h3>
          <a href={story.url} target="_blank" rel="noopener noreferrer">{story.title}</a>
        </h3>
        <p className="sd-story-sum">{story.summary}</p>
        {story.tryIt ? <p className="sd-story-try"><b>Try it:</b> {story.tryIt}</p> : null}
        <p className="sd-story-go" aria-hidden>Read the story ↗</p>
        <p className="sd-story-by">
          Story by {story.author}{story.credit ? ` · ${story.credit}` : ''}
        </p>
      </div>
    </article>
  );
}

/** Stories: what is happening now, what people did, and problems worth understanding. */
export default function StoriesPage({ onHome, onExplore, onCompare, onData }) {
  useEffect(() => {
    document.body.classList.add('landing-active');
    return () => document.body.classList.remove('landing-active');
  }, []);

  const goHome = (e) => {
    e?.preventDefault?.();
    onHome?.();
  };

  return (
    <div className="sd-home">
      <a className="sd-skip" href="#sd-content">Skip to content</a>

      <header className="sd-top">
        <BrandMark onClick={goHome} />
        <nav className="sd-nav-desktop" aria-label="Main">
          <button type="button" className="sd-nav-link" onClick={goHome}>Home</button>
          <button type="button" className="sd-nav-link" onClick={() => onExplore?.()}>Explore map</button>
          <button type="button" className="sd-nav-link" onClick={() => onCompare?.()}>Compare wards</button>
          <button type="button" className="sd-nav-link" onClick={() => onData?.()}>Use the data</button>
          <span className="sd-nav-current">Stories</span>
        </nav>
      </header>

      <main id="sd-content" className="sd-page">
        <section className="sd-hero" aria-labelledby="sd-stories-title">
          <h1 id="sd-stories-title" className="sd-display">Stories of impact</h1>
          <p className="sd-lead">
            What people did about a problem where they live, and how you can do the same.
          </p>
        </section>

        {/* Live story: keep one at a time. Remove when it is over. */}
        <section className="sd-news sd-news-wide" aria-labelledby="sd-live-title">
          <img className="sd-news-map" src={`${BASE}/home/bengaluru-wards.svg`} alt="" width={1000} height={979} decoding="async" />
          <div className="sd-news-copy">
            <p className="sd-news-tag">Happening now · Bengaluru</p>
            <h2 id="sd-live-title">Putting 9,008 booths on the ward map</h2>
            <p className="sd-news-text">
              Voters know their booth, but not their ward. Sarthak and the Nukkad team used public
              data to place 7,400 booths. The other 1,608 are not placed yet.
            </p>
            <a className="sd-btn sd-btn-act sd-news-btn" href="/bengaluru-voter-list/">See the map</a>
            <p className="sd-news-note">Estimates, not the official list</p>
          </div>
        </section>

        <section className="sd-sec" aria-labelledby="sd-stories-did">
          <h2 id="sd-stories-did">What people did</h2>
          <StoryCard story={LEAD_STORY} lead />
          <div className="sd-story-grid">
            {DID_STORIES.map((s) => <StoryCard key={s.id} story={s} />)}
          </div>
        </section>

        <section className="sd-sec" aria-labelledby="sd-stories-diy">
          <h2 id="sd-stories-diy">Do it yourself</h2>
          <article className="sd-story sd-story-lead sd-story-diy">
            <img src={cover('street-check-phone.jpg')} alt="A phone showing the street check chat on WhatsApp" width={976} height={732} loading="lazy" decoding="async" />
            <div className="sd-story-copy">
              <h3>Check your street in 15 minutes</h3>
              <p className="sd-story-sum">
                Walk your street and report potholes, garbage or broken lights on WhatsApp. Your
                check goes on the SamaajData map.
              </p>
              <p className="sd-story-actions">
                <a className="sd-btn sd-btn-act" href={STREET_CHECK.whatsapp} target="_blank" rel="noopener noreferrer">Start on WhatsApp</a>
                <a className="sd-linkbtn" href={STREET_CHECK.story} target="_blank" rel="noopener noreferrer">How street checks work ↗</a>
              </p>
              <p className="sd-story-by">Story by Ritika Gupta and Lalith</p>
            </div>
          </article>
        </section>

        <section className="sd-sec" aria-labelledby="sd-stories-why">
          <h2 id="sd-stories-why">Understand a problem</h2>
          <div className="sd-story-grid">
            {PROBLEM_STORIES.map((s) => <StoryCard key={s.id} story={s} />)}
          </div>
          <p className="sd-small">
            Full stories open on Terraso, where they were written. Images come from the stories
            unless credited.
          </p>
        </section>

        <section className="sd-first">
          <h2>Did you fix something where you live?</h2>
          <p>Tell us the problem, what you did and what changed. Add a photo if you can.</p>
          <a className="sd-btn sd-btn-act sd-news-btn" href="mailto:hello@samaajdata.org?subject=My%20story%20for%20SamaajData">
            Send your story
          </a>
        </section>

        <footer className="sd-foot">
          <p>
            SamaajData: data for active citizens. Street checks by Reap Benefit and partners, next to
            government records.
          </p>
        </footer>
      </main>

      <nav className="sd-tabs sd-tabs-5" aria-label="Main mobile">
        <button type="button" className="sd-tab" onClick={goHome}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
          </svg>
          <span>Home</span>
        </button>
        <button type="button" className="sd-tab" onClick={() => onExplore?.()}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z" />
            <path d="M9 4v14M15 6v14" />
          </svg>
          <span>Map</span>
        </button>
        <button type="button" className="sd-tab" onClick={() => onCompare?.()}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M5 20V10M12 20V4M19 20v-7" />
          </svg>
          <span>Compare</span>
        </button>
        <button type="button" className="sd-tab" onClick={() => onData?.()}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M4 5h16v14H4z" />
            <path d="M8 9h8M8 13h6" />
          </svg>
          <span>Data</span>
        </button>
        <span className="sd-tab" aria-current="page">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M5 4h14v16H5z" />
            <path d="M8 8h8M8 12h8M8 16h5" />
          </svg>
          <span>Stories</span>
        </span>
      </nav>
    </div>
  );
}
