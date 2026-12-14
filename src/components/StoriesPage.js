import React, { useEffect, useMemo, useState } from 'react';
import BrandMark from './BrandMark';

const TOPICS = [
  { id: 'all', label: 'All' },
  { id: 'streets', label: 'Streets' },
  { id: 'water', label: 'Water' },
  { id: 'rivers', label: 'Rivers' },
  { id: 'health', label: 'Health' },
  { id: 'rain', label: 'Rain & relief' },
  { id: 'farms', label: 'Farms & air' },
  { id: 'schemes', label: 'Schemes' },
  { id: 'village', label: 'Village' },
];

/** Always visible chips; the rest sit behind “More” on small screens. */
const PRIMARY_TOPIC_IDS = ['all', 'streets', 'water', 'health', 'rain', 'village'];

/** Curated citizen stories — open on Terraso.
 * Covers live in public/story-covers/ (not /stories — that path is the page route).
 */
const STORIES = [
  {
    id: 'street-audit',
    title: 'Saving one street at a time',
    summary: 'How street checks helped neighbours see problems clearly and push for fixes.',
    place: 'City streets',
    topic: 'streets',
    image: `${process.env.PUBLIC_URL || ''}/story-covers/street-audit.jpg`,
    url: 'https://app.terraso.org/tools/story-maps/197ec4ed/street-audit-saving-one-street-at-a-time',
  },
  {
    id: 'forgotten-rivers',
    title: 'The story of forgotten rivers',
    summary: 'People mapping and remembering rivers that cities almost forgot.',
    place: 'Rivers',
    topic: 'rivers',
    image: `${process.env.PUBLIC_URL || ''}/story-covers/forgotten-rivers.jpg`,
    url: 'https://app.terraso.org/tools/story-maps/8361a12f/the-story-of-forgotten-rivers',
  },
  {
    id: 'meri-bhi-awaaz',
    title: 'Meri bhi awaaz suno',
    summary: 'Unheard voices from the ground on schemes meant to help people.',
    place: 'Across India',
    topic: 'schemes',
    image: `${process.env.PUBLIC_URL || ''}/story-covers/meri-bhi-awaaz.jpg`,
    url: 'https://app.terraso.org/tools/story-maps/da76a223/meri-bhi-awaaz-suno-unheard-voices-from-the-ground-on-schemes',
  },
  {
    id: 'shrirampur',
    title: 'Reimagining community in Shrirampur',
    summary: 'How a village came together to change everyday life where they live.',
    place: 'Shrirampur',
    topic: 'village',
    image: `${process.env.PUBLIC_URL || ''}/story-covers/shrirampur.jpg`,
    url: 'https://app.terraso.org/tools/story-maps/6e326af2/reimagining-community-the-shrirampur-village-transformation',
  },
  {
    id: 'chennai-rains',
    title: 'Chennai’s heavy rains — mapping support',
    summary: 'Relief and support mapped while the city faced the October 2024 rains.',
    place: 'Chennai',
    topic: 'rain',
    image: `${process.env.PUBLIC_URL || ''}/story-covers/chennai-rains.jpg`,
    url: 'https://app.terraso.org/tools/story-maps/a01001ad/chennais-heavy-rains-relief-efforts-mapping-support-amidst-the-crisis-october-2024',
  },
  {
    id: 'dengue-bengaluru',
    title: 'Dengue in Bengaluru',
    summary: 'How climate, city growth and health meet — and what people found on the ground.',
    place: 'Bengaluru',
    topic: 'health',
    image: `${process.env.PUBLIC_URL || ''}/story-covers/dengue-bengaluru.jpg`,
    url: 'https://app.terraso.org/tools/story-maps/d500d536/unraveling-the-web-climate-urbanization-and-the-dengue-crisis-in-bangalore',
  },
  {
    id: 'tap-aerators',
    title: 'How 22 students saved 9 lakh litres',
    summary: 'Students in Chennai installing tap aerators — small fixes, big water savings.',
    place: 'Chennai',
    topic: 'water',
    image: `${process.env.PUBLIC_URL || ''}/story-covers/tap-aerators.jpg`,
    url: 'https://app.terraso.org/tools/story-maps/48a5308a/how-22-students-saved-9-lakh-litres-in-chennai-by-installing-tap-aerators',
  },
  {
    id: 'stubble-punjab',
    title: 'From smoke to solutions',
    summary: 'Tackling stubble burning in Punjab with people, data and practical options.',
    place: 'Punjab',
    topic: 'farms',
    image: `${process.env.PUBLIC_URL || ''}/story-covers/stubble-punjab.jpg`,
    url: 'https://app.terraso.org/tools/story-maps/653453c0/from-smoke-to-solutions-tackling-stubble-burning-in-punjab',
  },
];

const topicLabel = (id) => TOPICS.find((t) => t.id === id)?.label || id;

/**
 * Stories of impact — citizen write-ups that open on Terraso.
 * Same calm Home/Data chrome; plain language only.
 */
export default function StoriesPage({ onHome, onExplore, onCompare, onData }) {
  const [topic, setTopic] = useState('all');
  const [moreTopics, setMoreTopics] = useState(false);
  const [wideChips, setWideChips] = useState(false);

  useEffect(() => {
    document.body.classList.add('landing-active');
    return () => document.body.classList.remove('landing-active');
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(min-width: 800px)');
    const sync = () => setWideChips(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const list = useMemo(
    () => (topic === 'all' ? STORIES : STORIES.filter((s) => s.topic === topic)),
    [topic]
  );

  const featured = list[0] || null;
  const rest = list.slice(1);

  const primaryTopics = TOPICS.filter((t) => PRIMARY_TOPIC_IDS.includes(t.id));
  const extraTopics = TOPICS.filter((t) => !PRIMARY_TOPIC_IDS.includes(t.id));
  const topicInExtra = extraTopics.some((t) => t.id === topic);
  const showExtra = wideChips || moreTopics || topicInExtra;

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

      <main id="sd-content" className="sd-page sd-page-narrow">
        <section className="sd-hero" aria-labelledby="sd-stories-title">
          <h1 id="sd-stories-title" className="sd-display">Stories of impact</h1>
          <p className="sd-lead">
            Citizens who fixed a problem where they live, written up so you can do it too.
          </p>
        </section>

        <section className="sd-sec" aria-label="Filter by topic">
          <div className="sd-topic-chips" role="list">
            {primaryTopics.map((t) => (
              <button
                key={t.id}
                type="button"
                role="listitem"
                className={`sd-topic-chip${topic === t.id ? ' is-on' : ''}`}
                onClick={() => setTopic(t.id)}
                aria-pressed={topic === t.id}
              >
                {t.label}
              </button>
            ))}
            {showExtra
              ? extraTopics.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="listitem"
                    className={`sd-topic-chip${topic === t.id ? ' is-on' : ''}`}
                    onClick={() => setTopic(t.id)}
                    aria-pressed={topic === t.id}
                  >
                    {t.label}
                  </button>
                ))
              : (
                <button
                  type="button"
                  className="sd-topic-chip sd-topic-more"
                  onClick={() => setMoreTopics(true)}
                  aria-expanded={false}
                >
                  More
                </button>
              )}
          </div>
          <p className="sd-muted sd-stories-count" role="status">
            {list.length === 1 ? '1 story' : `${list.length} stories`}
          </p>
        </section>

        {featured ? (
          <section className="sd-sec" aria-labelledby="sd-stories-featured">
            <h2 id="sd-stories-featured" className="sd-vh">Featured story</h2>
            <a
              className="sd-story-featured"
              href={featured.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {featured.image ? (
                <img
                  className="sd-story-featured-img"
                  src={featured.image}
                  alt=""
                  loading="eager"
                  width={720}
                  height={405}
                />
              ) : null}
              <span className="sd-story-featured-copy">
                <span className="sd-story-meta">
                  {topicLabel(featured.topic)}
                  {' · '}
                  {featured.place}
                </span>
                <span className="sd-story-featured-title">{featured.title}</span>
                <span className="sd-story-sum">{featured.summary}</span>
                <span className="sd-story-go">Read the story</span>
              </span>
            </a>
          </section>
        ) : null}

        <section className="sd-sec" aria-labelledby="sd-stories-list-title">
          <h2 id="sd-stories-list-title" className={rest.length ? undefined : 'sd-vh'}>
            {rest.length ? 'More stories' : 'Story list'}
          </h2>
          {list.length === 0 ? (
            <p className="sd-muted">No story matches. Try another topic.</p>
          ) : rest.length === 0 ? (
            <p className="sd-muted sd-stories-only-one">That is the only story in this topic.</p>
          ) : (
            <ul className="sd-story-list">
              {rest.map((s) => (
                <li key={s.id}>
                  <a
                    className="sd-story-row"
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {s.image ? (
                      <img
                        className="sd-story-thumb"
                        src={s.image}
                        alt=""
                        loading="lazy"
                        width={112}
                        height={84}
                      />
                    ) : null}
                    <span className="sd-story-copy">
                      <span className="sd-story-meta">
                        {topicLabel(s.topic)}
                        {' · '}
                        {s.place}
                      </span>
                      <span className="sd-story-title">{s.title}</span>
                      <span className="sd-story-sum">{s.summary}</span>
                    </span>
                    <span className="sd-story-go">Read the story</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
          <p className="sd-small">
            Stories open on Terraso, where they were written.
          </p>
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
