import { useRef, useEffect, useState, useCallback } from 'react';
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  MapPin,
  Music,
  Ticket,
  Users,
  Zap,
  Utensils,
  Heart,
  Star,
  Clock,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Camera,
  Handshake,
  Mic2,
  ExternalLink,
  Rocket,
  Globe,
  Code,
  Palette,
  PartyPopper,
  Radio,
  Headphones,
  Disc3,
  Store,
  Play,
  Plus,
  MoreHorizontal,
  Search,
  X,
  Briefcase,
  LayoutGrid,
} from 'lucide-react';
import { useEventStore } from '@/store/eventStore';
import { useAuthStore } from '@/store/authStore';
import { useTranslation } from 'react-i18next';
import NativeGettingStartedChecklist from '@/components/onboarding/NativeGettingStartedChecklist';
import { getEntitySlug } from '@/lib/slug';
import { chinaCities } from '@/data/constants';
import EventCard from '@/components/EventCard';
import ArtistCard from '@/components/ArtistCard';
import AdBanner from '@/components/AdBanner';
import MobileEventCard from '@/components/ui/MobileEventCard';
import MobileListRow from '@/components/ui/MobileListRow';
import MobileSectionHeader from '@/components/ui/MobileSectionHeader';
import MobileFilterPills from '@/components/ui/MobileFilterPills';
import type { DateFilter } from '@/components/ui/MobileFilterPills';

import axios from 'axios';
import type { DJ, EventWithDetails } from '@/store/eventStore';
import { queryCache, isAbortError } from '@/lib/queryCache';

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1';

const resolveServerMedia = (url?: string | null, fallback = '/web-hero/C48A0758.jpg'): string => {
  if (!url || !url.trim()) return fallback;
  const clean = url.trim();
  if (clean.startsWith('/uploads/') || clean.startsWith('/static/')) {
    return `${API_URL.replace(/\/api\/v1\/?$/, '')}${clean}`;
  }
  if (clean.startsWith('http://sounditent.com')) {
    return clean.replace('http://', 'https://');
  }
  return clean;
};

/* Floating music note particles for hero background */
const FloatingNotes = () => {
  const notes = [
    { icon: '♪', left: '10%', top: '20%', delay: 0, duration: 7 },
    { icon: '♫', left: '75%', top: '15%', delay: 1.5, duration: 9 },
    { icon: '♩', left: '25%', top: '60%', delay: 3, duration: 8 },
    { icon: '♬', left: '85%', top: '50%', delay: 0.5, duration: 10 },
    { icon: '♭', left: '50%', top: '35%', delay: 2, duration: 6 },
  ];
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-[1]">
      {notes.map((n, i) => (
        <motion.span
          key={i}
          className="absolute text-white/5 text-2xl font-serif"
          style={{ left: n.left, top: n.top }}
          animate={{
            y: [0, -30, 0],
            x: [0, 10, -10, 0],
            rotate: [0, 10, -5, 0],
            opacity: [0.03, 0.08, 0.03],
          }}
          transition={{
            duration: n.duration,
            repeat: Infinity,
            delay: n.delay,
            ease: 'easeInOut',
          }}
        >
          {n.icon}
        </motion.span>
      ))}
    </div>
  );
};

const Home = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { featuredEvents, fetchFeaturedEvents, isLoading } = useEventStore();
  const { user, profile, selectedCity } = useAuthStore();
  const hour = new Date().getHours();
  const greetingKey = hour < 12 ? 'home.greetingMorning' : hour < 18 ? 'home.greetingAfternoon' : 'home.greetingEvening';
  const [featuredDJs, setFeaturedDJs] = useState<DJ[]>([]);
  const [pastEvents, setPastEvents] = useState<EventWithDetails[]>([]);
  const [pastEventsLoading, setPastEventsLoading] = useState(false);
  const [pastSlideIndex, setPastSlideIndex] = useState(0);

  useEffect(() => {
    if (pastEvents.length <= 1) return;
    const interval = setInterval(() => {
      setPastSlideIndex((prev) => (prev + 1) % pastEvents.length);
    }, 4500);
    return () => clearInterval(interval);
  }, [pastEvents.length]);
  const [mobileDateFilter, setMobileDateFilter] = useState<DateFilter>('all');
  const [mobileCategoryFilter, setMobileCategoryFilter] = useState('');
  const [platformStats, setPlatformStats] = useState({
    total_events: 0,
    total_artists: 0,
    total_users: 0,
    active_cities: 0,
  });

  const [cityGuideCounts, setCityGuideCounts] = useState({
    venues: 0,
    businesses: 0,
    vendors: 0,
    events: 0,
    artists: 0,
  });

  const [trendingReels, setTrendingReels] = useState<Array<{
    id: number;
    title?: string;
    caption?: string;
    thumbnail_url?: string;
    video_url?: string;
    likes_count?: number;
    author?: { name?: string; username?: string; avatar_url?: string };
  }>>([]);
  const [activeStoryPreview, setActiveStoryPreview] = useState<{
    title: string;
    image: string;
    subtitle: string;
    ctaPath: string;
    ctaLabel: string;
  } | null>(null);

  const fetchTrendingReels = useCallback(async () => {
    const cityKey = queryCache.normalizeCity(selectedCity);
    try {
      const params: Record<string, unknown> = { limit: 8 };
      if (cityKey !== 'all') params.city = cityKey;
      const data = await queryCache.fetchJson<unknown>(
        `home:reels:${cityKey}`,
        `${API_URL}/reels`,
        { params, ttlMs: 35_000, scope: 'city:home-reels' }
      );
      const list = Array.isArray(data)
        ? data
        : Array.isArray((data as { reels?: unknown[] })?.reels)
        ? (data as { reels: typeof trendingReels }).reels
        : [];
      setTrendingReels(list);
    } catch (e) {
      if (isAbortError(e)) return;
    }
  }, [selectedCity]);

  const fetchDJs = useCallback(async () => {
    const cityKey = queryCache.normalizeCity(selectedCity);
    try {
      const params: Record<string, unknown> = {};
      if (cityKey !== 'all') params.city = cityKey;
      const data = await queryCache.fetchJson<Array<{ id: number; stage_name?: string; avatar_url?: string; genres?: string[] }>>(
        `home:djs:${cityKey}`,
        `${API_URL}/artists/featured`,
        { params, ttlMs: 45_000, scope: 'city:home-djs' }
      );
      if (Array.isArray(data)) {
        const formattedDJs = data.map((artist) => ({
          id: String(artist.id),
          stage_name: artist.stage_name || 'Artist',
          avatar_url: artist.avatar_url,
          genres: artist.genres || [],
        }));
        setFeaturedDJs(formattedDJs);
      }
    } catch (e) {
      if (isAbortError(e)) return;
      console.error('Failed to fetch DJs:', e);
    }
  }, [selectedCity]);

  const fetchPlatformStats = useCallback(async () => {
    try {
      const data = await queryCache.fetchJson<typeof platformStats>(
        'platform-stats:global',
        `${API_URL}/dashboard/platform-stats`,
        { ttlMs: 60_000 }
      );
      if (data) setPlatformStats(data);
    } catch (e) {
      console.error('Failed to fetch platform stats:', e);
    }
  }, []);

  const fetchCityGuideCounts = useCallback(async () => {
    const cityKey = queryCache.normalizeCity(selectedCity);
    try {
      const data = await queryCache.fetchJson<Record<string, number>>(
        `city-counts:${cityKey}`,
        `${API_URL}/cities/${encodeURIComponent(cityKey)}/counts`,
        { ttlMs: 60_000, scope: 'city:home-counts' }
      );
      if (data && typeof data.events === 'number') {
        setCityGuideCounts({
          venues: data.venues || 0,
          businesses: data.businesses || 0,
          vendors: data.vendors || 0,
          events: data.events || 0,
          artists: data.artists || 0,
        });
      }
    } catch (e) {
      if (isAbortError(e)) return;
      console.error('Failed to fetch city guide counts:', e);
    }
  }, [selectedCity]);

  useEffect(() => {
    fetchFeaturedEvents(selectedCity && selectedCity !== 'all' ? selectedCity : undefined);
    fetchDJs();
    fetchPlatformStats();
    fetchCityGuideCounts();
    fetchTrendingReels();
  }, [fetchFeaturedEvents, selectedCity, fetchDJs, fetchPlatformStats, fetchCityGuideCounts, fetchTrendingReels]);

  useEffect(() => {
    let cancelled = false;
    const cityKey = queryCache.normalizeCity(selectedCity);
    const cacheKey = `home:past-events:${cityKey}`;
    const cached = queryCache.get<EventWithDetails[]>(cacheKey);
    if (cached !== null) {
      setPastEvents(cached);
      setPastEventsLoading(false);
      return;
    }

    const loadPastEvents = async () => {
      setPastEventsLoading(true);
      try {
        const params: Record<string, unknown> = { limit: 12 };
        if (cityKey !== 'all') params.city = cityKey;
        const data = await queryCache.fetchJson<EventWithDetails[]>(
          cacheKey,
          `${API_URL}/events/past`,
          { params, ttlMs: 45_000, scope: 'city:home-past-events' }
        );
        if (!cancelled) setPastEvents(Array.isArray(data) ? data : []);
      } catch (error) {
        if (isAbortError(error)) return;
        console.error('Failed to fetch past events:', error);
        if (!cancelled) setPastEvents([]);
      } finally {
        if (!cancelled) setPastEventsLoading(false);
      }
    };
    loadPastEvents();
    return () => { cancelled = true; };
  }, [selectedCity]);

  const userCity = selectedCity && selectedCity !== 'all' ? (chinaCities.find(c => c.id === selectedCity)?.name || selectedCity) : 'China';

  const heroRef = useRef<HTMLDivElement>(null);
  const upcomingScrollRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const heroY = useTransform(scrollYProgress, [0, 1], ['0%', '25%']);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.65], [1, 0]);

  // Hero background slideshow using the curated WEB HERO photography
  const HERO_SLIDES = [
    '/web-hero/C48A0758.jpg',
    '/web-hero/C48A0916.jpg',
    '/web-hero/C48A0775.jpg',
    '/web-hero/C48A0889.jpg',
    '/web-hero/C48A0779.jpg',
  ];
  const [heroSlide, setHeroSlide] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setHeroSlide((s) => (s + 1) % HERO_SLIDES.length), 6000);
    return () => clearInterval(timer);
  }, [HERO_SLIDES.length]);

  const platformFeatures = [
    { icon: Calendar, title: 'Discover Events', path: '/events', color: '#b81104' },
    { icon: Ticket, title: 'Buy Tickets', path: '/events', color: '#b81104' },
    { icon: Music, title: 'Book DJs', path: '/artists', color: '#00E5FF' },
    { icon: Mic2, title: 'Find Artists', path: '/artists', color: '#C8A000' },
    { icon: Handshake, title: 'Connect with Businesses', path: '/city-guide', color: '#b81104' },
    { icon: Camera, title: 'Hire Photographers', path: '/artists', color: '#00E5FF' },
    { icon: Star, title: 'Discover Dancers', path: '/artists', color: '#C8A000' },
  ];

  // 6 photo-backed cards matching the reference design (informational only — no external links)
  const whatWeDo = [
    {
      icon: Calendar,
      iconColor: '#00E5FF',
      title: 'Live Events & Festivals',
      description: 'Curated parties, cultural showcases, nightlife experiences, and premium festival concepts.',
      image: '/web-hero/C48A0775.jpg',
    },
    {
      icon: Music,
      iconColor: '#b81104',
      title: 'Music & Cultural Experiences',
      description: 'Signature event series like RNB & Slow Sessions that celebrate timeless music and culture.',
      image: '/web-hero/C48A0758.jpg',
    },
    {
      icon: Users,
      iconColor: '#b81104',
      title: 'Artist & DJ Collaborations',
      description: 'Bookings and collaborations with artists and DJs across Africa, China, and international markets.',
      image: '/web-hero/C48A0916.jpg',
    },
    {
      icon: Palette,
      iconColor: '#a855f7',
      title: 'Creative Services',
      description: 'Graphic design, branding, and creative production for events and experiences.',
      image: '/web-hero/C48A0903.jpg',
    },
    {
      icon: Users,
      iconColor: '#00E5FF',
      title: 'Community & Cultural Initiatives',
      description: 'Community-focused events and programs that connect and celebrate culture.',
      image: '/web-hero/C48A0779.jpg',
    },
    {
      icon: Globe,
      iconColor: '#a855f7',
      title: 'Brand Partnerships & International Collaborations',
      description: 'Partnerships with brands, venues, and international entertainment personalities.',
      image: '/web-hero/C48A0811.jpg',
    },
  ];

  const joinItems = [
    { icon: Heart, title: 'Join Ladidaa', description: 'Create a free account and become part of the community.', action: 'Join Now', path: '/register' },
    { icon: Mic2, title: 'Become an Artist', description: 'Showcase your talent, get booked, and grow your audience.', action: 'Get Started', path: '/register' },
    { icon: Calendar, title: 'Become an Organizer', description: 'Host events, sell tickets, and manage your events with our tools.', action: 'Get Started', path: '/register' },
    { icon: Handshake, title: 'Partner With Us', description: 'Collaborate with Ladidaa and our partners.', action: 'Contact Us', path: '/contact' },
    { icon: Ticket, title: 'Attend an Event', description: 'Discover upcoming events and get your tickets.', action: 'Explore Events', path: '/events' },
  ];

  const statusLabels: Record<string, string> = {
    active: t('home.brand.statusActive') || 'Active',
    development: t('home.brand.statusDevelopment') || 'In Development',
    planned: t('home.brand.statusPlanned') || 'Planned',
    prelaunch: t('home.brand.statusPrelaunch') || 'Pre-launch',
    partner: t('home.brand.statusPartner') || 'Partner Project',
  };

  const statusStyles: Record<string, string> = {
    active: 'bg-[#b81104]/10 text-[#b81104]',
    development: 'bg-purple-500/10 text-purple-400',
    prelaunch: 'bg-blue-500/10 text-blue-400',
    planned: 'bg-white/5 text-gray-400',
    partner: 'bg-blue-500/10 text-blue-400',
  };

  const stats = [
    { value: `${(platformStats.total_events || 0).toLocaleString()}+`, label: t('home.stats.events') || 'Events', icon: Calendar },
    { value: `${(platformStats.total_artists || 0).toLocaleString()}+`, label: t('home.stats.artists') || 'Artists', icon: Music },
    { value: `${(platformStats.total_users || 0).toLocaleString()}+`, label: t('home.stats.community') || 'Community', icon: Users },
    { value: `${platformStats.active_cities || 0}`, label: t('home.stats.cities') || 'Cities', icon: MapPin },
  ];

  const sectionVariants = {
    hidden: { opacity: 0, y: 40 },
    visible: (i: number) => ({
      opacity: 1,
      y: 0,
      transition: { delay: i * 0.1, duration: 0.6, ease: [0.16, 1, 0.3, 1] as const },
    }),
  };

  // Use the archive endpoint for past events; featured events are upcoming-only.
  const timelineSource = mobileDateFilter === 'past' ? pastEvents : featuredEvents;
  const filteredMobileEvents = timelineSource.filter((event) => {
    const now = new Date();
    const eventDate = new Date(event.start_date);
    const eventEnd = event.end_date ? new Date(event.end_date) : new Date(eventDate.getTime() + 4 * 60 * 60 * 1000);
    const isCompleted = event.status === 'completed' || (eventEnd < now && event.status !== 'live');

    let passDate = true;
    if (mobileDateFilter === 'current') {
      const isToday = eventDate.toDateString() === now.toDateString();
      const isLiveNow = eventDate <= now && eventEnd >= now;
      passDate = (isToday || isLiveNow || event.status === 'live') && !isCompleted;
    } else if (mobileDateFilter === 'upcoming') {
      const isToday = eventDate.toDateString() === now.toDateString();
      passDate = eventDate > now && !isToday && !isCompleted;
    } else if (mobileDateFilter === 'past') {
      passDate = isCompleted;
    } else {
      // 'all' shows active events
      passDate = !isCompleted;
    }

    let passCat = true;
    if (mobileCategoryFilter && event.category) {
      passCat = event.category.toLowerCase().includes(mobileCategoryFilter.toLowerCase());
    }
    return passDate && passCat;
  });

  const now = new Date();
  const activeUpcomingEvents = (featuredEvents || []).filter((event) => {
    const eventDate = new Date(event.start_date);
    const eventEnd = event.end_date ? new Date(event.end_date) : new Date(eventDate.getTime() + 4 * 60 * 60 * 1000);
    const isCompleted = event.status === 'completed' || (eventEnd < now && event.status !== 'live');
    return !isCompleted;
  });
  const hasActiveUpcoming = activeUpcomingEvents.length > 0;

  const displayListEvents = mobileDateFilter === 'past'
    ? pastEvents
    : (filteredMobileEvents.length > 0 ? filteredMobileEvents : pastEvents);

  return (
    <div className="relative">

      {/* ==================== MOBILE HOME (hidden on desktop) ==================== */}
      <section className="md:hidden pb-0">
        {/* 1. Hero Banner (matching uploaded design) */}
        <div className="px-4 pt-2 mb-3">
          <div className="relative rounded-2xl overflow-hidden min-h-[195px] flex flex-col justify-center p-5 border border-[#b81104]/30 dark:border-white/10 shadow-lg bg-black">
            <img
              src={HERO_SLIDES[heroSlide]}
              alt="Ladidaa Live Events"
              className="absolute inset-0 w-full h-full object-cover object-center opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/75 to-[#b81104]/30" />
            <div className="relative z-10 max-w-[16.5rem]">
              <h1 className="text-white font-display font-extrabold text-[1.75rem] leading-[1.04] tracking-tight mb-1.5">
                Find Your Next Experience.
              </h1>
              <p className="text-gray-300 text-xs font-medium mb-4">
                Events • Artists • Venues • Businesses
              </p>
              <button
                type="button"
                onClick={() => navigate("/events")}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#b81104] text-[#fffacd] font-bold text-xs shadow-md active:scale-95 transition-transform"
              >
                <span>Explore Events</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* 3-dot slide indicators */}
          <div className="flex items-center justify-center gap-1.5 mt-2.5">
            {[0, 1, 2].map((dot) => (
              <button
                key={dot}
                type="button"
                aria-label={`Hero slide ${dot + 1}`}
                onClick={() => setHeroSlide(dot)}
                className={`h-1.5 rounded-full transition-all ${
                  heroSlide % 3 === dot
                    ? "w-4 bg-[#b81104]"
                    : "w-1.5 bg-black/20 dark:bg-white/25"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Native-Only First-Time User Getting Started Checklist */}
        <div className="px-4 mb-3 empty:hidden">
          <NativeGettingStartedChecklist />
        </div>

        {/* 2. Search bar + Location Filter */}
        <div className="px-4 mb-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate("/events")}
            className="flex-1 min-w-0 flex items-center gap-2.5 h-11 px-3.5 bg-[#f7f0be] dark:bg-[#111111] border border-[#b81104]/15 dark:border-white/10 rounded-xl shadow-xs text-left active:scale-[0.99] transition-transform"
          >
            <Search className="w-4 h-4 text-black/50 dark:text-gray-400 flex-shrink-0" />
            <span className="flex-1 text-black/55 dark:text-gray-400 text-sm truncate">
              {t("home.searchPlaceholder", "Search events, artists, venues...")}
            </span>
          </button>

          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("open-city-picker"))}
            aria-label="Filter by location"
            className="flex items-center gap-1.5 h-11 px-3 rounded-xl bg-[#f7f0be] dark:bg-[#111111] border border-[#b81104]/15 dark:border-white/10 text-xs font-bold text-black dark:text-white shrink-0 active:scale-95 transition-transform shadow-xs cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-[#b81104] dark:text-[#fffacd] shrink-0" />
            <span className="max-w-[4.6875rem] truncate">
              {(chinaCities.find((c) => c.id === selectedCity) || chinaCities[0]).name.split(" ")[0]}
            </span>
            <ChevronDown className="w-3 h-3 text-black/50 dark:text-gray-400 shrink-0" />
          </button>
        </div>

        {/* 3. 5 Rounded-Square Category Icon Tiles */}
        <div className="px-4 mb-5 grid grid-cols-5 gap-2">
          {[
            { label: "Events", icon: Calendar, path: "/events", active: true },
            { label: "Artists", icon: Mic2, path: "/discovery?tab=artists", active: false },
            { label: "Venues", icon: MapPin, path: "/discovery?tab=venues", active: false },
            { label: "Businesses", icon: Briefcase, path: "/discovery?tab=businesses", active: false },
            { label: "More", icon: LayoutGrid, path: "/discovery", active: false },
          ].map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.label}
                type="button"
                onClick={() => navigate(tile.path)}
                className={`flex flex-col items-center justify-center py-2.5 px-1 rounded-xl border transition-all active:scale-95 ${
                  tile.active
                    ? "bg-[#b81104] border-[#b81104] text-[#fffacd] shadow-sm"
                    : "bg-[#f7f0be] dark:bg-[#141414] border-[#b81104]/15 dark:border-white/10 text-black dark:text-white"
                }`}
              >
                <Icon className="w-5 h-5 mb-1" />
                <span className="text-[0.5625rem] sm:text-[0.625rem] font-semibold leading-none tracking-tight whitespace-nowrap">
                  {tile.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* 4. This Weekend (full-bleed cards with red date pill & heart) */}
        {!isLoading && (
          <div className="mb-5">
            <div className="px-4 mb-2.5 flex items-center justify-between">
              <h2 className="text-black dark:text-white font-bold text-base tracking-tight">
                This Weekend
              </h2>
              <button
                type="button"
                onClick={() => navigate("/events")}
                className="text-black/75 dark:text-white text-xs font-semibold flex items-center gap-1"
              >
                See All <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {featuredEvents.length > 0 && (
              <div className="flex gap-3 overflow-x-auto hide-scrollbar px-4 pb-1">
                {featuredEvents.slice(0, 8).map((ev) => {
                  const evSlug = getEntitySlug(ev);
                  const d = ev.start_date ? new Date(ev.start_date) : new Date();
                  const dateBadge = d
                    .toLocaleDateString("en-US", {
                      weekday: "short",
                      day: "2-digit",
                      month: "short",
                    })
                    .toUpperCase();
                  const cityLabel = ev.city_name || (ev.city ? ev.city.replace(/^\w/, (c) => c.toUpperCase()) : userCity);
                  const img = ev.flyer_image || ev.cover_image || ev.banner_url || "/web-hero/C48A0758.jpg";

                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => navigate(`/events/${evSlug}`)}
                      className="relative w-[11.75rem] h-[142px] flex-shrink-0 rounded-2xl overflow-hidden border border-black/10 dark:border-white/15 text-left shadow-md active:scale-[0.98] transition-transform group"
                    >
                      <img
                        src={resolveServerMedia(img, "/web-hero/C48A0758.jpg")}
                        alt={ev.title}
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-black/15" />

                      {/* Top row: red date pill + heart icon */}
                      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded-md bg-[#b81104] text-[#fffacd] text-[0.5625rem] font-extrabold tracking-wider uppercase">
                          {dateBadge}
                        </span>
                        <span className="w-7 h-7 rounded-full bg-black/50 backdrop-blur-sm border border-white/15 flex items-center justify-center text-white">
                          <Heart className="w-3.5 h-3.5" />
                        </span>
                      </div>

                      {/* Bottom row: Title + City */}
                      <div className="absolute bottom-2.5 left-3 right-3">
                        <h3 className="text-white font-bold text-sm leading-tight line-clamp-1 mb-0.5">
                          {ev.title}
                        </h3>
                        <div className="flex items-center gap-1 text-gray-300 text-[0.6875rem]">
                          <MapPin className="w-3 h-3 text-gray-400 shrink-0" />
                          <span className="truncate">{cityLabel}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {isLoading && (
          <div className="mb-5 px-4 flex gap-3 overflow-hidden">
            <div className="w-[11.75rem] h-[142px] rounded-2xl shimmer-glass flex-shrink-0" />
            <div className="w-[11.75rem] h-[142px] rounded-2xl shimmer-glass flex-shrink-0" />
          </div>
        )}

        {/* 5. Discover Ecosystem (4-column compact photo tiles) */}
        <div className="mb-5">
          <div className="px-4 mb-2.5 flex items-center justify-between">
            <h2 className="text-black dark:text-white font-bold text-base tracking-tight">
              Discover Ecosystem
            </h2>
            <button
              type="button"
              onClick={() => navigate("/discovery")}
              className="text-[#b81104] dark:text-[#b81104] text-xs font-semibold flex items-center gap-1"
            >
              See All <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-2.5 px-4">
            {[
              { title: "Events", icon: Calendar, image: "/web-hero/C48A0758.jpg", path: "/events" },
              { title: "Artists", icon: Mic2, image: "/web-hero/C48A0916.jpg", path: "/discovery?tab=artists" },
              { title: "Venues", icon: MapPin, image: "/web-hero/C48A0889.jpg", path: "/discovery?tab=venues" },
              { title: "Businesses", icon: Briefcase, image: "/party_crowd_bg.jpg", path: "/discovery?tab=businesses" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  to={item.path}
                  className="group relative aspect-square rounded-2xl overflow-hidden border border-black/10 dark:border-white/10 active:scale-[0.96] transition-transform flex flex-col items-center justify-center text-center p-1.5"
                >
                  <img src={item.image} alt={item.title} className="absolute inset-0 w-full h-full object-cover" loading="lazy" />
                  <div className="absolute inset-0 bg-black/55 group-hover:bg-black/45 transition-colors" />
                  <Icon className="relative z-10 w-5 h-5 text-white mb-1" />
                  <span className="relative z-10 text-white font-bold text-[0.6875rem] leading-tight">
                    {item.title}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* 6. Create & Promote Your Events on Ladidaa Promo Banner */}
        <div className="px-4 mb-1">
          <div className="rounded-2xl bg-gradient-to-br from-[#b81104] via-[#9e0e03] to-[#6b0801] p-4 border border-[#fffacd]/15 shadow-lg flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="text-white font-extrabold text-base leading-snug mb-1">
                Create &amp; Promote Your Events on Ladidaa
              </h3>
              <p className="text-[#fffacd]/85 text-[0.6875rem] leading-snug">
                Reach more people. Sell tickets. Grow your brand.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate(profile ? "/dashboard/business/create-event" : "/register?role=organizer")}
              className="flex-shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#fffacd] text-black font-bold text-xs shadow-md active:scale-95 transition-transform"
            >
              <span>Get Started</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Story Preview Modal */}
        {activeStoryPreview && (
          <div className="fixed inset-0 z-[80] bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
            <div className="relative w-full max-w-sm rounded-3xl overflow-hidden border border-white/15 bg-[#091206] shadow-2xl">
              <div className="relative h-80">
                <img
                  src={activeStoryPreview.image}
                  alt={activeStoryPreview.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#091206] via-black/30 to-black/40" />
                <button
                  type="button"
                  onClick={() => setActiveStoryPreview(null)}
                  className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center border border-white/15"
                >
                  <X className="w-4 h-4" />
                </button>
                <div className="absolute bottom-4 left-4 right-4">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#b81104] text-[#fffacd] text-[0.625rem] font-extrabold uppercase tracking-wider mb-2">
                    <Radio className="w-3 h-3" /> Sound It Story
                  </span>
                  <h3 className="text-white font-bold text-xl">{activeStoryPreview.title}</h3>
                  <p className="text-gray-300 text-xs mt-1">{activeStoryPreview.subtitle}</p>
                </div>
              </div>
              <div className="p-4 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const target = activeStoryPreview.ctaPath;
                    setActiveStoryPreview(null);
                    navigate(target);
                  }}
                  className="flex-1 py-3 rounded-full bg-[#b81104] text-[#fffacd] font-extrabold text-xs uppercase tracking-wider"
                >
                  {activeStoryPreview.ctaLabel}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveStoryPreview(null)}
                  className="px-4 py-3 rounded-full bg-white/10 text-white font-semibold text-xs"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ==================== DESKTOP WEB LANDING PAGE (hidden on mobile/PWA) ==================== */}
      <div className="hidden md:block bg-[#fffacd] dark:bg-black text-black dark:text-white transition-colors duration-200">
        {/* ==================== 1. HERO SECTION ==================== */}
        <section ref={heroRef} className="relative min-h-[84dvh] flex items-center overflow-hidden border-b border-[#b81104]/15 dark:border-white/10">
          {/* Subtle atmospheric photography in dark mode, clean warm gradient in light mode */}
          <div className="absolute inset-0 opacity-0 dark:opacity-35 transition-opacity duration-300">
            {HERO_SLIDES.map((src, i) => (
              <motion.div
                key={src}
                className="absolute inset-0 bg-cover bg-center"
                style={{ y: heroY, backgroundImage: `url('${src}')` }}
                initial={false}
                animate={{ opacity: heroSlide === i ? 1 : 0 }}
                transition={{ duration: 1.2, ease: 'easeInOut' }}
              />
            ))}
          </div>
          <div className="absolute inset-0 bg-gradient-to-br from-[#fffacd] via-[#fffacd]/95 to-[#f7edb0] dark:from-black dark:via-black/85 dark:to-[#120302]" />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle at 78% 42%, rgba(184,17,4,0.12) 0%, rgba(0,0,0,0) 55%)',
            }}
          />

          <motion.div
            className="relative z-10 w-full max-w-7xl mx-auto px-6 lg:px-10 pt-24 pb-16"
            style={{ opacity: heroOpacity }}
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              {/* Left Column: Ladidaa Brand & App Pitch */}
              <div className="lg:col-span-7">
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45 }}
                  className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#b81104]/10 dark:bg-[#fffacd]/10 border border-[#b81104]/25 dark:border-[#fffacd]/25 text-[#b81104] dark:text-[#fffacd] text-xs font-bold tracking-[0.2em] uppercase mb-6"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{t('home.brand.heroBadge', 'Ladidaa Mobile App & Portal')}</span>
                </motion.div>

                <motion.h1
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1, duration: 0.55 }}
                  className="text-5xl md:text-6xl lg:text-7xl font-display font-extrabold tracking-tight leading-[0.98] mb-5"
                >
                  <span className="block text-black dark:text-white">Ladidaa</span>
                  <span className="block text-[#b81104] dark:text-[#fffacd] mt-1">
                    {t('home.brand.heroTagline', 'Layf na Enjɔymɛnt')}
                  </span>
                </motion.h1>

                <motion.p
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2, duration: 0.55 }}
                  className="text-black/75 dark:text-gray-300 text-lg leading-relaxed max-w-xl mb-8"
                >
                  Your all-in-one nightlife, live events, DJs, and venue discovery app. Attendees explore events, book tables, and get QR tickets in the Ladidaa mobile app or PWA — while organizers, artists, and venues manage everything from their desktop dashboard.
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3, duration: 0.55 }}
                  className="flex flex-wrap items-center gap-4"
                >
                  <Link
                    to="/download"
                    className="inline-flex items-center gap-2.5 px-8 py-4 rounded-full bg-[#b81104] text-[#fffacd] dark:bg-[#fffacd] dark:text-black font-bold text-base hover:opacity-90 transition-all shadow-lg group"
                  >
                    <span>{t('home.brand.downloadApp', 'Get the App')}</span>
                    <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex items-center justify-center px-8 py-4 rounded-full border-2 border-black/25 dark:border-[#fffacd]/35 bg-[#f5eeb8]/70 dark:bg-white/5 text-black dark:text-white font-semibold text-base hover:border-[#b81104] hover:text-[#b81104] dark:hover:border-[#fffacd] dark:hover:text-[#fffacd] transition-all"
                  >
                    {t('nav.login', 'Login')}
                  </Link>
                </motion.div>
              </div>

              {/* Right Column: Dual Phone App Preview */}
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.2, duration: 0.6 }}
                className="lg:col-span-5 relative flex items-center justify-center min-h-[420px]"
              >
                <div className="absolute w-72 h-72 rounded-full bg-[#b81104]/15 dark:bg-[#fffacd]/15 blur-[80px] pointer-events-none" />
                <Link
                  to="/download"
                  className="relative z-20 w-[min(100%,13.5rem)] xl:w-[min(100%,15rem)] -rotate-6 hover:rotate-0 hover:scale-105 transition-all duration-500 rounded-[2.25rem] p-2 bg-[#141414] border-2 border-white/15 shadow-[0_25px_55px_rgba(0,0,0,0.6)]"
                >
                  <div className="relative rounded-[1.85rem] overflow-hidden bg-black">
                    <img
                      src="/web-hero/ladidaa-phone-home.jpg"
                      alt="Ladidaa App Home Screen"
                      className="w-full h-auto object-cover"
                    />
                  </div>
                </Link>
                <Link
                  to="/download"
                  className="relative z-10 w-[min(100%,12.5rem)] xl:w-[min(100%,14rem)] -ml-10 mt-10 rotate-6 hover:rotate-0 hover:scale-105 transition-all duration-500 rounded-[2.25rem] p-2 bg-[#141414] border-2 border-white/15 shadow-[0_25px_55px_rgba(0,0,0,0.6)]"
                >
                  <div className="relative rounded-[1.85rem] overflow-hidden bg-black">
                    <img
                      src="/web-hero/ladidaa-phone-events.jpg"
                      alt="Ladidaa App Events Screen"
                      className="w-full h-auto object-cover"
                    />
                  </div>
                </Link>
              </motion.div>
            </div>
          </motion.div>
        </section>

        {/* ==================== 2. WHAT LADIDA IS ABOUT ==================== */}
        <section className="py-16 lg:py-20 border-b border-[#b81104]/10 dark:border-white/10">
          <div className="max-w-7xl mx-auto px-6 lg:px-10">
            <div className="max-w-2xl mb-12">
              <span className="inline-block text-[#b81104] dark:text-[#fffacd] text-xs font-bold tracking-[0.25em] uppercase mb-2.5">
                INSIDE THE APP
              </span>
              <h2 className="text-3xl lg:text-4xl font-extrabold text-black dark:text-white tracking-tight mb-3">
                Everything happens in the Ladidaa App
              </h2>
              <p className="text-black/70 dark:text-gray-400 text-base">
                Built for nightlife, music, and cultural communities. Open Ladidaa on your phone or install the PWA for the full experience.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  icon: Ticket,
                  title: 'Events & QR Tickets',
                  description: 'Browse curated parties, live shows, and festivals with instant in-app ticket checkout and QR entry.',
                },
                {
                  icon: Disc3,
                  title: 'DJs & Artists',
                  description: 'Discover top DJs, MCs, and performers, stream their mixes, and book talent directly.',
                },
                {
                  icon: MapPin,
                  title: 'Venues & Tables',
                  description: 'Explore clubs, lounges, and bars across cities and reserve VIP tables straight from your phone.',
                },
                {
                  icon: Camera,
                  title: 'Recaps & Community',
                  description: 'Relive event highlights through photo galleries, reels, and community updates.',
                },
              ].map((feature, idx) => {
                const Icon = feature.icon;
                return (
                  <motion.div
                    key={feature.title}
                    custom={idx}
                    initial="hidden"
                    whileInView="visible"
                    viewport={{ once: true }}
                    variants={sectionVariants}
                    className="rounded-2xl bg-[#f5eeb8]/80 dark:bg-[#0d0d0d] border border-black/10 dark:border-white/10 p-6 shadow-sm dark:shadow-none hover:border-[#b81104] dark:hover:border-[#fffacd]/40 transition-colors"
                  >
                    <div className="w-11 h-11 rounded-xl bg-[#b81104]/10 dark:bg-[#fffacd]/10 flex items-center justify-center mb-4">
                      <Icon className="w-5 h-5 text-[#b81104] dark:text-[#fffacd]" />
                    </div>
                    <h3 className="text-lg font-bold text-black dark:text-white mb-2">
                      {feature.title}
                    </h3>
                    <p className="text-sm text-black/70 dark:text-gray-400 leading-relaxed">
                      {feature.description}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ==================== 3. WHERE TO DOWNLOAD ==================== */}
        <section className="py-16 lg:py-20 border-b border-[#b81104]/15 dark:border-white/10 bg-[#b81104] text-[#fffacd] dark:bg-[#070707] dark:text-white">
          <div className="max-w-7xl mx-auto px-6 lg:px-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-6">
                <span className="inline-block text-[#fffacd]/90 dark:text-[#fffacd] text-xs font-bold tracking-[0.25em] uppercase mb-2.5">
                  DOWNLOAD Ladidaa
                </span>
                <h2 className="text-3xl lg:text-5xl font-extrabold text-[#fffacd] dark:text-white tracking-tight mb-4">
                  Get Ladidaa on Your Phone
                </h2>
                <p className="text-[#fffacd]/90 dark:text-gray-300 text-base leading-relaxed mb-6 max-w-lg">
                  Attendees use the Ladidaa mobile app or mobile PWA to discover events, buy tickets, and connect. Install in seconds on Android or iPhone.
                </p>
                <div className="flex flex-wrap gap-4">
                  <Link
                    to="/download"
                    className="inline-flex items-center gap-3 px-7 py-3.5 rounded-xl bg-[#fffacd] text-black font-bold text-sm hover:opacity-90 transition-opacity shadow-md"
                  >
                    <span>Download Android APK / iOS PWA</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-[#fffacd] text-black dark:bg-[#111111] dark:text-white border border-black/10 dark:border-white/10 p-6 shadow-md">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#b81104] dark:text-[#fffacd] mb-2">
                    Android
                  </div>
                  <h3 className="text-lg font-bold mb-2">
                    Google Play &amp; Direct APK
                  </h3>
                  <p className="text-sm text-black/75 dark:text-gray-400">
                    Download the latest Ladidaa Android build directly or join our Google Play testing track.
                  </p>
                </div>
                <div className="rounded-2xl bg-[#fffacd] text-black dark:bg-[#111111] dark:text-white border border-black/10 dark:border-white/10 p-6 shadow-md">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#b81104] dark:text-[#fffacd] mb-2">
                    iPhone &amp; Mobile Web
                  </div>
                  <h3 className="text-lg font-bold mb-2">
                    Instant PWA
                  </h3>
                  <p className="text-sm text-black/75 dark:text-gray-400">
                    Open on your phone browser or tap Share → Add to Home Screen on Safari for the full app experience.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== 4. FOR ORGANIZERS, ARTISTS & VENUES ==================== */}
        <section className="py-16 lg:py-20">
          <div className="max-w-4xl mx-auto px-6 text-center">
            <span className="inline-block text-[#b81104] dark:text-[#fffacd] text-xs font-bold tracking-[0.25em] uppercase mb-3">
              CREATORS &amp; ORGANIZERS
            </span>
            <h2 className="text-3xl md:text-4xl font-extrabold text-black dark:text-white mb-4">
              Organizing Events, Performing, or Running a Venue?
            </h2>
            <p className="text-black/70 dark:text-gray-400 text-base mb-8 max-w-xl mx-auto">
              Log in on your laptop to create events, manage ticket sales, track analytics, and run your artist, organizer, or venue dashboard.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-8 py-4 rounded-full bg-[#b81104] text-[#fffacd] dark:bg-[#fffacd] dark:text-black font-bold text-sm hover:opacity-90 transition-all shadow-md"
              >
                <span>{t('nav.login', 'Login')}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-8 py-4 rounded-full border-2 border-black/25 dark:border-white/25 text-black dark:text-white font-semibold text-sm hover:border-[#b81104] hover:text-[#b81104] dark:hover:border-[#fffacd] dark:hover:text-[#fffacd] transition-all"
              >
                Create Account
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Home;
