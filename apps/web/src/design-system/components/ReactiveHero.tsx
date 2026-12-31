import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { ArrowRight, CalendarCheck, MapPin, Phone, ShieldCheck } from 'lucide-react';
import type { Certificate, Tenant } from '@hospitalos/domain';
import {
  DEFAULT_MOTION_SETTINGS,
  MOTION_EASE,
  MOTION_SPRING,
  getLineRevealVariant,
  getPresetMultiplier,
  type MotionSettings,
} from '../animations/motion';

interface ReactiveHeroProps {
  tenant: Tenant;
  doctorCount: number;
  departmentCount: number;
  primaryCert?: Certificate;
  motionSettings?: Partial<MotionSettings>;
}

export default function ReactiveHero({
  tenant,
  doctorCount,
  departmentCount,
  primaryCert,
  motionSettings,
}: ReactiveHeroProps) {
  const settings: MotionSettings = { ...DEFAULT_MOTION_SETTINGS, ...motionSettings };
  const prefersReduced = useReducedMotion();
  const [isDesktop, setIsDesktop] = useState(false);
  const heroRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px) and (pointer: fine)');
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const animateHero = settings.heroAnimation && !prefersReduced;
  const enablePointer = animateHero && settings.pointerParallax && isDesktop;
  const scale = getPresetMultiplier(settings.preset) * settings.durationScale;

  // Pointer-reactive motion values (zero React re-renders on mousemove!)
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

  const lines = (tenant.tagline || tenant.name).split(',').map((s) => s.trim()).filter(Boolean);
  const heroImage =
    tenant.heroBannerUrl ||
    'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=85';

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
            backgroundImage: 'linear-gradient(to right, #0f172a 1px, transparent 1px), linear-gradient(to bottom, #0f172a 1px, transparent 1px)',
            backgroundSize: '64px 64px',
          }}
        />
        <motion.div
          style={{ y: bgY, background: 'linear-gradient(125deg, var(--brand-primary), transparent 65%)' }}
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
            <span>{primaryCert?.name ?? tenant.hospitalType ?? 'Accredited Multispeciality Care'}</span>
          </motion.div>

          <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight leading-[1.06] text-slate-950">
            {lines.map((line, idx) => (
              <motion.span
                key={idx}
                className="block"
                {...getLineRevealVariant(animateHero, 0.1 + idx * 0.09, scale)}
              >
                {line}{idx < lines.length - 1 ? ',' : ''}
              </motion.span>
            ))}
          </h1>

          <motion.p
            {...getLineRevealVariant(animateHero, 0.24, scale)}
            className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl"
          >
            {tenant.description}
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
                to={`/h/${tenant.slug}/book`}
                className="brand-btn inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-teal-600"
              >
                <CalendarCheck className="h-4 w-4" />
                Book Appointment
              </Link>
            </motion.div>

            <motion.div
              whileHover={settings.buttonMicroInteractions && !prefersReduced ? { x: 2 } : undefined}
              whileTap={settings.buttonMicroInteractions && !prefersReduced ? { scale: 0.98 } : undefined}
              transition={MOTION_SPRING.tactile}
            >
              <a
                href="#services"
                className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-semibold text-slate-900 border border-slate-300 bg-white hover:border-slate-900 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-900"
                style={{ borderRadius: 'var(--brand-radius)' }}
              >
                Explore Services <ArrowRight className="h-4 w-4" />
              </a>
            </motion.div>
          </motion.div>

          {/* Supporting Trust Strip */}
          <motion.div
            {...getLineRevealVariant(animateHero, 0.42, scale)}
            className="pt-6 border-t border-slate-200 grid grid-cols-3 gap-6 max-w-lg"
          >
            <div>
              <div className="text-2xl font-extrabold text-slate-950">{tenant.bedCount ?? 180}+</div>
              <div className="text-[11px] font-medium text-slate-500 mt-0.5">Inpatient Beds</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-slate-950">{doctorCount}</div>
              <div className="text-[11px] font-medium text-slate-500 mt-0.5">Specialists</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold text-slate-950">{departmentCount}</div>
              <div className="text-[11px] font-medium text-slate-500 mt-0.5">Departments</div>
            </div>
          </motion.div>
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
            <motion.img
              src={heroImage}
              alt={`${tenant.name} campus`}
              loading="eager"
              style={{ scale: scrollImgScale }}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-slate-950/10 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-3 text-white">
              <div>
                <div className="text-xs font-medium text-white/80 flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {tenant.city}, {tenant.state}
                </div>
                <div className="text-lg font-bold leading-snug">{tenant.displayName || tenant.name}</div>
              </div>
              {tenant.emergencyPhone && (
                <a
                  href={`tel:${tenant.emergencyPhone}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/95 text-rose-700 text-xs font-bold shadow hover:bg-white transition"
                >
                  <Phone className="h-3.5 w-3.5" /> Emergency: {tenant.emergencyPhone}
                </a>
              )}
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
