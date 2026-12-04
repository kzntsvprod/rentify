import { useEffect, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';

export const RevealOnScroll = ({ children, direction = 'up', delay = 0, className = '' }) => {
  const ref = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(node);
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const hiddenTransform = {
    up: 'translate-y-10 opacity-0',
    left: '-translate-x-10 opacity-0',
    right: 'translate-x-10 opacity-0',
    scale: 'scale-95 opacity-0',
  };

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out will-change-transform ${
        isVisible
          ? 'translate-x-0 translate-y-0 scale-100 opacity-100'
          : hiddenTransform[direction] || hiddenTransform.up
      } ${className}`}
    >
      {children}
    </div>
  );
};

export const ScrollControls = () => {
  const [progress, setProgress] = useState(0);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, (scrollTop / docHeight) * 100) : 0;
      setProgress(pct);
      setShowTop(scrollTop > 420);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <div className="pointer-events-none fixed left-0 top-0 z-50 h-[3px] w-full bg-white/5">
        <div
          style={{ width: `${progress}%` }}
          className="h-full bg-gradient-to-r from-cyan-400 via-violet-500 to-[#B8FF29] shadow-[0_0_12px_rgba(184,255,41,0.8)] transition-[width] duration-150"
        />
      </div>

      <button
        type="button"
        onClick={scrollToTop}
        aria-label="Повернутися вгору"
        className={`fixed bottom-6 right-6 z-40 flex h-12 w-12 cursor-pointer items-center justify-center rounded-sm border border-[#B8FF29]/50 bg-[#0B0D18]/90 text-[#B8FF29] shadow-[0_0_25px_rgba(184,255,41,0.28)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:bg-[#B8FF29] hover:text-[#080910] ${
          showTop ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0'
        }`}
      >
        <ArrowUp className="h-5 w-5" />
      </button>
    </>
  );
};
