"use client";

import SubscriptionBanner from "@/components/SubscriptionBanner";

type Props = {
  subject: { id: string; name: string; tagline?: string; description?: string; trailerUrl?: string; posterUrl?: string; images?: string[]; icon?: string };
  image?: string;
  accent: string;
  accentLight: string;
  onBack: () => void;
  onTryPreview: () => void;
};

function isEmbed(url: string) {
  return /iframe\.mediadelivery\.net\/embed\//.test(url);
}

// Shown when someone who isn't subscribed taps a subject: hero + trailer + what's inside + plans.
export default function SubjectDetail({ subject, image, accent, accentLight, onBack, onTryPreview }: Props) {
  const poster = subject.posterUrl || image;
  return (
    <div className="pb-16 max-w-2xl lg:max-w-3xl mx-auto">
      <button onClick={onBack} className="text-sm text-ink/50 mb-4">← Subjects</button>

      <div className="rounded-3xl overflow-hidden shadow-xl mb-6" style={{ background: accentLight }}>
        {subject.trailerUrl ? (
          <div className="relative aspect-video bg-black">
            {isEmbed(subject.trailerUrl) ? (
              <iframe
                src={subject.trailerUrl}
                title={`${subject.name} trailer`}
                allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
                className="absolute inset-0 w-full h-full border-0"
              />
            ) : (
              <video src={subject.trailerUrl} poster={poster} controls playsInline preload="metadata" className="absolute inset-0 w-full h-full object-cover" />
            )}
          </div>
        ) : poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={poster} alt="" className="w-full aspect-video object-cover" onError={(e) => ((e.currentTarget.style.display = "none"))} />
        ) : (
          <div className="aspect-video flex items-center justify-center text-7xl" style={{ background: `linear-gradient(155deg, ${accentLight}, ${accent})` }}>
            {subject.icon ?? "⭐"}
          </div>
        )}
        <div className="p-6">
          <h1 className="font-display text-3xl font-bold">{subject.name}</h1>
          {subject.tagline && <p className="text-ink/70 mt-1">{subject.tagline}</p>}
          {subject.description && <p className="text-sm text-ink/70 mt-3 leading-relaxed whitespace-pre-line">{subject.description}</p>}
        </div>
      </div>

      {Array.isArray(subject.images) && subject.images.length > 0 && (
        <div className="-mx-4 md:mx-0 mb-6">
          <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory px-4 md:px-0 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {subject.images.slice(0, 6).map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={src} alt={`${subject.name} ${i + 1}`} loading="lazy" className="snap-center h-56 md:h-64 w-auto max-w-[85%] rounded-2xl object-cover flex-shrink-0 shadow" />
            ))}
          </div>
        </div>
      )}

      <h2 className="font-display text-xl font-semibold mb-2">Sign up to unlock {subject.name}</h2>
      <p className="text-sm text-ink/60 mb-3">Every masterclass in every subject. Choose weekly or annual, cancel any time.</p>
      <SubscriptionBanner />
      <button onClick={onTryPreview} className="w-full text-center text-sm underline text-ink/60 py-3">
        Or try 10 free minutes of {subject.name}
      </button>
    </div>
  );
}
