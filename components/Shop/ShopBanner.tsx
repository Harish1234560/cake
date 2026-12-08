export type HeroSlide = { src: string; focus?: string };

export function ShopBanner({ slides, onExplore }: { slides: HeroSlide[]; onExplore: () => void }) {
  const firstSlide = slides[0];

  return (
    <section className="relative mx-auto min-h-[280px] max-w-content overflow-hidden rounded-[24px] bg-[#f6efe2] md:min-h-[360px]">
      {firstSlide && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={firstSlide.src}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: firstSlide.focus || 'center' }}
        />
      )}
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(90deg, rgba(251,244,236,.96), rgba(251,244,236,.78) 44%, rgba(251,244,236,.08))' }}
      />
      <div className="relative z-10 flex min-h-[280px] flex-col items-start justify-center px-6 py-10 md:min-h-[360px] md:px-12">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.28em] text-[#6a0f26] md:text-xs">
          Our Collection
        </p>
        <h2 className="font-display text-5xl leading-none text-[#3b1119] md:text-7xl">The Shop</h2>
        <p className="mt-3 font-display text-lg italic text-[#5a4038] md:text-2xl">
          Choose your cake, your size, your message.
        </p>
        <button
          type="button"
          onClick={onExplore}
          className="mt-6 inline-flex h-11 items-center gap-3 rounded-full bg-[#6a0f26] px-6 text-sm font-medium text-[#fff8ec] transition hover:bg-[#4d0b1d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b08a4a]"
        >
          Explore Collection
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  );
}
