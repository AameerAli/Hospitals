import { useState } from 'react';
import { X } from 'lucide-react';
import type { GalleryItem, SiteConfig } from '../types/config';
import PageHeader from '../components/common/PageHeader';
import SmartImage from '../components/common/SmartImage';

export default function GalleryPage({ config }: { config: SiteConfig }) {
  const { gallery, branding } = config;
  const [activeCategory, setActiveCategory] = useState('All');
  const [lightbox, setLightbox] = useState<GalleryItem | null>(null);

  const items =
    activeCategory === 'All'
      ? gallery.items
      : gallery.items.filter((i) => i.category === activeCategory);

  return (
    <>
      <PageHeader
        eyebrow={gallery.eyebrow}
        title={gallery.title}
        description={gallery.description}
        breadcrumb="Gallery"
      />
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-wrap gap-2 mb-8">
          {gallery.categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`px-4 py-2 text-xs font-semibold rounded-full border transition ${
                activeCategory === cat
                  ? 'bg-slate-950 text-white border-slate-950'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLightbox(item)}
              className="group text-left brand-card overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                <SmartImage
                  src={item.src}
                  alt={item.alt}
                  fallback={branding.fallbackImage}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--brand-primary)' }}>
                  {item.category}
                </div>
                <div className="font-bold text-sm text-slate-950 mt-0.5">{item.title}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="relative max-w-4xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightbox(null)}
              aria-label="Close image preview"
              className="absolute -top-10 right-0 text-white hover:text-slate-300"
            >
              <X className="h-6 w-6" />
            </button>
            <img
              src={lightbox.src}
              alt={lightbox.alt}
              className="w-full max-h-[80vh] object-contain rounded-xl"
            />
            <p className="text-white text-sm font-semibold mt-3 text-center">{lightbox.title}</p>
          </div>
        </div>
      )}
    </>
  );
}
