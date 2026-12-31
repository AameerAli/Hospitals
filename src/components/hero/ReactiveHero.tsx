import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import { ArrowRight, CalendarCheck, MapPin, Phone, ShieldCheck } from 'lucide-react';
import type { SiteConfig } from '../../types/config';
import { handleImageError, resolveImageSrc } from '../../services/imageLoader';
import {
  DEFAULT_MOTION_SETTINGS,
  MOTION_EASE,
  MOTION_SPRING,
  getLineRevealVariant,
  getPresetMultiplier,
} from '../animations/motion';

interface ReactiveHeroProps {
  config: SiteConfig;
}

export default function ReactiveHero({ config }: ReactiveHeroProps) {
  const { hospital, homepage, theme, branding } = config;
  const { hero } = homepage;
  const settings = { ...DEFAULT_MOTION_SETTINGS, ...theme.motionSettings };
  const prefersReduced = useReducedMotion();
  const [isDesktop, setIsDesktop] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const heroRef = useRef<HTMLElement>(null);

  const images =
    hero.images && hero.images.length > 0
      ? hero.images
      : [{ src: branding.fallbackImage, alt: `${hospital.name} campus` }];

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px) and (pointer: fine)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (images.length <= 1 || prefersReduced) return;
    const interval = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % images.length);
    }, hero.slideIntervalMs ?? 6500);
    return () => window.clearInterval(interval);
  }, [images.length, hero.slideIntervalMs, prefersReduced]);

  const animateHero = settings.heroAnimation && !prefersReduced;
  const enablePointer = animateHero && settings.pointerParallax && isDesktop;
  const scale = getPresetMultiplier(settings.preset) * settings.durationScale;

  // Pointer-reactive motion values (zero React re-renders on mousemove)
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const springX = useSpring(rawX, MOTION_SPRING.gentle);
  const springY = useSpring(rawY, MOTION_SPRING.gentle);

  const fgX = useTransform(springX, [-0.5, 0.5], enablePointer ? [-12, 12] : [0, 0]);
  const fgY = useTransform(springY, [-0.5, 0.5], enablePointer ? [-10, 10] : [0, 0]);
  const bgX = useTransform(springX, [-0.5, 0.5], enablePointer ? [6, -6] : [0, 0]);
  const bgY = useTransform(springY, [-0.5, 0.5], enablePointer ? [5, -5] : [0, 0]);
  const rotateY = useTransform(springX, [-0.5, 0.5], enablePointer ? [-2, 2] : [0, 0]);
  const rotateX = useTransform(springY, [-0.5, 0.5], enablePointer ? [2, -2] : [0, 0]);

  // Scroll-linked depth parallax (non-hijacking, respects normal scroll)
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const scrollBgY = useTransform(scrollYProgress, [0, 1], animateHero ? [0, 60] : [0, 0]);
  const scrollImgScale = useTransform(scrollYProgress, [0, 1], animateHero ? [1, 1.06] : [1, 1]);
  const scrollTextY = useTransform(scrollYProgress, [0, 1], animateHero ? [0, -28] : [0, 0]);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!enablePointer || !heroRef.current) return;
    const rect = heroRef.current.getBoundingClientRect();
    rawX.set((e.clientX - rect.left) / rect.width - 0.5);
    rawY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handlePointerLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  const lines =
    hero.headlineLines && hero.headlineLines.length > 0
      ? hero.headlineLines
      : (hospital.tagline || hospital.name)
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

  const currentImage = images[activeSlide] ?? images[0];

  return (
    <section
      ref={heroRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative overflow-hidden border-b border-slate-200/80 bg-white"
      style={{ perspective: enablePointer ? 1200 : undefined }}
    >
      {/* Subtle architectural background depth layer */}
      <motion.div
        style={{ x: bgX, y: scrollBgY }}
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
      >
        <div
          className="absolute inset-0 opacity-[0.045]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #0f172a 1px, transparent 1px), linear-gradient(to bottom, #0f172a 1px, transparent 1px)',
            backgroundSize: '64px 64px',
          }}
        />
        <motion.div
          style={{
            y: bgY,
            background: 'linear-gradient(125deg, var(--brand-primary), transparent 65%)',
          }}
          className="absolute right-0 top-0 h-full w-1/2 opacity-[0.06]"
        />
      </motion.div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24 grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* Editorial Copy Column */}
        <motion.div style={{ y: scrollTextY }} className="lg:col-span-6 space-y-6">
          <motion.div
            {...getLineRevealVariant(animateHero, 0.04, scale)}
            className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide uppercase"
            style={{ color: 'var(--brand-primary)' }}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>{hero.badge || branding.accreditationBadge || hospital.hospitalType}</span>
          </motion.div>

          <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight leading-[1.06] text-slate-950">
            {lines.map((line, idx) => (
              <motion.span
                key={idx}
                className="block"
                {...getLineRevealVariant(animateHero, 0.1 + idx * 0.09, scale)}
              >
                {line}
              </motion.span>
            ))}
          </h1>

          <motion.p
            {...getLineRevealVariant(animateHero, 0.24, scale)}
            className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl"
          >
            {hero.subtitle || hospital.description}
          </motion.p>

          <motion.div
            {...getLineRevealVariant(animateHero, 0.34, scale)}
            className="flex flex-wrap items-center gap-3.5 pt-2"
          >
            <motion.div
              whileHover={settings.buttonMicroInteractions && !prefersReduced ? { y: -2 } : undefined}
              whileTap={settings.buttonMicroInteractions && !prefersReduced ? { scale: 0.97 } : undefined}
              transition={MOTION_SPRING.tactile}
            >
              <Link
                to={hero.primaryCta.path}
                className="brand-btn inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-teal-600"
              >
                <CalendarCheck className="h-4 w-4" />
                {hero.primaryCta.label}
              </Link>
            </motion.div>

            <motion.div
              whileHover={settings.buttonMicroInteractions && !prefersReduced ? { x: 2 } : undefined}
              whileTap={settings.buttonMicroInteractions && !prefersReduced ? { scale: 0.98 } : undefined}
              transition={MOTION_SPRING.tactile}
            >
              <Link
                to={hero.secondaryCta.path}
                className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-semibold text-slate-900 border border-slate-300 bg-white hover:border-slate-900 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-900"
                style={{ borderRadius: 'var(--brand-radius)' }}
              >
                {hero.secondaryCta.label} <ArrowRight className="h-4 w-4" />
              </Link>
            </motion.div>
          </motion.div>

          {/* Supporting Trust Strip */}
          {hero.stats.length > 0 && (
            <motion.div
              {...getLineRevealVariant(animateHero, 0.42, scale)}
              className="pt-6 border-t border-slate-200 grid grid-cols-3 gap-6 max-w-lg"
            >
              {hero.stats.map((stat) => (
                <div key={stat.label}>
                  <div className="text-2xl font-extrabold text-slate-950">{stat.value}</div>
                  <div className="text-[11px] font-medium text-slate-500 mt-0.5">{stat.label}</div>
                </div>
              ))}
            </motion.div>
          )}
        </motion.div>

        {/* Layered Reactive Visual Column */}
        <motion.div
          className="lg:col-span-6 relative"
          style={{ x: fgX, y: fgY, rotateX, rotateY, transformStyle: 'preserve-3d' }}
        >
          <motion.div
            initial={animateHero ? { clipPath: 'inset(8% 0% 8% 0% round 20px)', opacity: 0.7 } : false}
            animate={{ clipPath: 'inset(0% 0% 0% 0% round 20px)', opacity: 1 }}
            transition={{ duration: 0.75 * scale, ease: MOTION_EASE.editorial }}
            className="relative overflow-hidden shadow-2xl border border-slate-200/80 aspect-[4/3] bg-slate-100"
            style={{ borderRadius: 'calc(var(--brand-radius) + 6px)' }}
          >
            <AnimatePresence mode="wait">
              <motion.img
                key={currentImage.src}
                src={resolveImageSrc(currentImage.src, branding.fallbackImage)}
                alt={currentImage.alt}
                loading="eager"
                onError={(e) => handleImageError(e, branding.fallbackImage)}
                style={{ scale: scrollImgScale }}
                initial={animateHero ? { opacity: 0.4, scale: 1.03 } : false}
                animate={{ opacity: 1, scale: 1 }}
                exit={animateHero ? { opacity: 0.4 } : undefined}
                transition={{ duration: 0.65, ease: MOTION_EASE.editorial }}
                className="w-full h-full object-cover"
              />
            </AnimatePresence>

            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/15 to-transparent" />

            <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-3 text-white">
              <div>
                <div className="text-xs font-medium text-white/85 flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {hospital.address.city}, {hospital.address.state}
                </div>
                <div className="text-lg font-bold leading-snug">{hospital.name}</div>
              </div>
              {hospital.emergencyPhone && (
                <a
                  href={`tel:${hospital.emergencyPhone}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/95 text-rose-700 text-xs font-bold shadow hover:bg-white transition"
                >
                  <Phone className="h-3.5 w-3.5" /> Emergency: {hospital.emergencyPhone}
                </a>
              )}
            </div>

            {images.length > 1 && (
              <div className="absolute top-4 right-4 flex items-center gap-1.5">
                {images.map((img, idx) => (
                  <button
                    key={img.src}
                    type="button"
                    aria-label={`Show hero image ${idx + 1}`}
                    onClick={() => setActiveSlide(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === activeSlide ? 'w-6 bg-white' : 'w-1.5 bg-white/50 hover:bg-white/80'
                    }`}
                  />
                ))}
              </div>
            )}
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
