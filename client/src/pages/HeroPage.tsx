import React, { useRef, useLayoutEffect, MouseEvent, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Users, Shield, Zap, Clock, Globe } from 'lucide-react';
import gsap from 'gsap';

export function HeroPage() {
  const navigate = useNavigate();
  const heroRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  // Mouse tracking for ambient lighting and magnetic button
  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (heroRef.current) {
      const rect = heroRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      heroRef.current.style.setProperty('--mouse-x', `${x}px`);
      heroRef.current.style.setProperty('--mouse-y', `${y}px`);
    }
  };

  const handleBtnMouseMove = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation(); // Avoid triggering parent ambient light jump if needed, though they can coexist
    const btn = btnRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    gsap.to(btn, { x: x * 0.4, y: y * 0.4, duration: 0.3, ease: 'power2.out' });
  };

  const handleBtnMouseLeave = () => {
    gsap.to(btnRef.current, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.3)' });
  };

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power4.out', duration: 1.2 } });
      tl.fromTo('.gsap-hero-title', { y: 60, opacity: 0, filter: 'blur(10px)' }, { y: 0, opacity: 1, filter: 'blur(0px)', stagger: 0.1 }, 0.2)
        .fromTo('.gsap-hero-sub', { y: 40, opacity: 0 }, { y: 0, opacity: 1 }, 0.6)
        .fromTo('.gsap-hero-btn', { y: 30, opacity: 0, scale: 0.9 }, { y: 0, opacity: 1, scale: 1 }, 0.8)
        .fromTo('.gsap-orb-layer', { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 3, ease: 'power2.out', stagger: 0.2 }, 0);
    }, heroRef);
    return () => ctx.revert();
  }, []);

  // Scroll reveal observer
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('animate-stagger-fade');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });

    document.querySelectorAll('.bento-reveal').forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={heroRef}
      onMouseMove={handleMouseMove}
      className="min-h-screen relative overflow-hidden bg-editor-bg transition-colors duration-500 text-editor-text noise-bg ambient-light"
    >
      {/* Complex Rotating Aurora Orb (Mesh Gradient) */}
      <div className="fixed top-[-10%] left-1/2 -translate-x-1/2 pointer-events-none z-0 flex items-center justify-center w-full max-w-[1000px] h-[800px] opacity-60 dark:opacity-40 mix-blend-multiply dark:mix-blend-screen transition-opacity duration-1000">
        <div className="gsap-orb-layer absolute w-[600px] h-[600px] bg-editor-accent rounded-full blur-[120px] animate-[spin_15s_linear_infinite]" style={{ transformOrigin: '40% 40%' }} />
        <div className="gsap-orb-layer absolute w-[500px] h-[500px] bg-purple-500 rounded-full blur-[100px] animate-[spin_20s_linear_infinite_reverse]" style={{ transformOrigin: '60% 60%' }} />
        <div className="gsap-orb-layer absolute w-[700px] h-[700px] bg-blue-400 rounded-full blur-[130px] animate-[spin_25s_linear_infinite]" style={{ transformOrigin: '50% 50%' }} />
      </div>

      {/* Navbar */}
      <nav className="relative z-10 max-w-7xl mx-auto px-6 py-6 flex items-center justify-between glass-panel sticky top-4 rounded-[2rem] mx-4 lg:mx-auto mt-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-editor-accent to-purple-600 flex items-center justify-center shadow-lg shadow-editor-accent/30 relative overflow-hidden">
            <div className="absolute inset-0 bg-white/20 animate-pulse-slow" />
            <FileText className="w-5 h-5 text-white relative z-10" />
          </div>
          <span className="text-xl font-extrabold tracking-tight text-editor-text">C-Docs</span>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/login')} className="text-sm font-semibold text-editor-muted hover:text-editor-text px-4 py-2 transition-colors">Log in</button>
          <button onClick={() => navigate('/signup')} className="text-sm font-bold bg-editor-text text-editor-bg px-6 py-2.5 rounded-xl shadow-lg hover:shadow-editor-text/20 transition-all hover:scale-105 active:scale-95">Sign up</button>
        </div>
      </nav>

      {/* Hero Content */}
      <main className="relative z-20 max-w-5xl mx-auto px-6 pt-24 md:pt-32 pb-40 text-center flex flex-col items-center justify-center">
        <div className="gsap-hero-title inline-flex items-center gap-2 px-5 py-2.5 rounded-full glass-panel border-editor-accent/40 text-editor-accent text-xs font-bold uppercase tracking-widest mb-8 shadow-[0_0_30px_rgba(var(--color-accent),0.2)]">
          <Zap className="w-4 h-4 animate-pulse" /> Next-Gen Collaboration
        </div>

        <h1 className="gsap-hero-title text-5xl md:text-8xl font-black tracking-tighter leading-[1.05] mb-8 text-editor-text drop-shadow-2xl relative inline-block">
          Write together, <br />
          <div className="relative inline-block">
            <div className="absolute inset-0 bg-gradient-to-br from-editor-accent via-purple-500 to-cyan-400 opacity-30 blur-[24px] animate-pulse-glow pointer-events-none translate-y-2" />
            <span className="relative bg-gradient-to-br from-editor-accent via-purple-600 to-cyan-500 bg-clip-text text-transparent inline-block pb-2">in real time.</span>
          </div>
        </h1>

        <p className="gsap-hero-sub text-lg md:text-2xl text-editor-muted max-w-2xl mx-auto mb-12 leading-relaxed font-medium">
          A deeply immersive, conflict-free editor powered by CRDTs, featuring time-travel history and live multiplayer presence.
        </p>

        <div className="gsap-hero-btn flex items-center justify-center">
          <button
            ref={btnRef}
            onMouseMove={handleBtnMouseMove}
            onMouseLeave={handleBtnMouseLeave}
            onClick={() => navigate('/signup')}
            className="group relative bg-editor-accent text-white px-10 py-5 rounded-[2rem] text-lg font-bold shadow-2xl shadow-editor-accent/40 overflow-hidden transition-all hover:shadow-editor-accent/60"
            style={{ backgroundImage: 'linear-gradient(90deg, var(--color-accent), var(--color-accent-hover), var(--color-accent))', backgroundSize: '200% auto' }}
          >
            <div className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/30 to-transparent -translate-x-[150%] skew-x-[30deg] transition-all duration-700 ease-out group-hover:translate-x-[150%]" />
            <div className="absolute inset-0 animate-sweep-glow mix-blend-overlay opacity-50" style={{ backgroundImage: 'linear-gradient(to right, transparent, rgba(255,255,255,0.8), transparent)' }} />
            <span className="relative z-10 flex items-center gap-3">Start Building <Zap className="w-5 h-5 group-hover:scale-125 transition-transform" /></span>
          </button>
        </div>
      </main>

      {/* Bento Grid Features */}
      <section className="relative z-20 max-w-6xl mx-auto px-6 pb-40">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 auto-rows-[250px]">
          {/* Large Card Span 2x2 */}
          <div className="bento-reveal opacity-0 [animation-delay:0ms] md:col-span-2 md:row-span-2 glass-panel p-10 rounded-[2.5rem] flex flex-col justify-between group hover:border-editor-accent/60 transition-all duration-500 hover:shadow-2xl hover:shadow-editor-accent/10 hover:-translate-y-2 overflow-hidden relative">
            <div className="absolute top-0 right-0 w-64 h-64 bg-editor-accent/10 rounded-full blur-[80px] group-hover:bg-editor-accent/20 transition-colors duration-700 -translate-y-1/2 translate-x-1/2" />

            <div className="w-16 h-16 rounded-2xl glass-panel bg-gradient-to-br from-editor-bg to-editor-surface flex items-center justify-center text-editor-accent mb-6 shadow-xl relative z-10 group-hover:scale-110 transition-transform duration-500">
              <Users className="w-8 h-8" />
            </div>
            <div className="relative z-10">
              <h3 className="text-3xl font-black mb-4 text-editor-text tracking-tight">Multiplayer Presence</h3>
              <p className="text-editor-muted text-xl leading-relaxed font-medium">Experience fluid co-creation with high-performance cursor tracking and section soft-locking, powered by seamless WebSockets.</p>
            </div>
          </div>

          {/* Standard Cards */}
          <FeatureCard delay="100ms" className="bento-reveal opacity-0 md:col-span-2" icon={<Clock />} title="Time Travel" desc="Rewind history with snapshot playback. See exactly how the document evolved." />
          <FeatureCard delay="200ms" className="bento-reveal opacity-0 md:col-span-2 lg:col-span-1" icon={<Zap />} title="CRDT Engine" desc="Zero-conflict merging guarantees no data loss." />
          <FeatureCard delay="300ms" className="bento-reveal opacity-0 md:col-span-2 lg:col-span-1" icon={<Shield />} title="Soft Locks" desc="Intelligent semantic locking for focused writing." />
          <FeatureCard delay="400ms" className="bento-reveal opacity-0 md:col-span-2" icon={<Globe />} title="Local First" desc="Work fully offline. Changes instantly sync the moment you reconnect." />
        </div>
      </section>
    </div>
  );
}

function FeatureCard({ icon, title, desc, className = '', delay = '0ms' }: { icon: React.ReactNode; title: string; desc: string; className?: string, delay?: string }) {
  return (
    <div className={`glass-panel p-8 rounded-[2rem] flex flex-col justify-between group hover:border-editor-accent/50 transition-all duration-500 hover:shadow-xl hover:shadow-editor-accent/5 hover:-translate-y-1 overflow-hidden relative ${className}`} style={{ animationDelay: delay }}>
      <div className="absolute bottom-0 right-0 w-32 h-32 bg-editor-surface/30 rounded-full blur-[40px] group-hover:bg-editor-accent/10 transition-colors duration-500" />
      <div className="w-14 h-14 rounded-2xl bg-editor-surface border border-editor-border/50 flex items-center justify-center text-editor-text mb-4 group-hover:text-editor-accent group-hover:scale-110 group-hover:-rotate-6 transition-all duration-500 shadow-md relative z-10">
        {icon}
      </div>
      <div className="relative z-10">
        <h3 className="text-2xl font-bold mb-2 text-editor-text tracking-tight">{title}</h3>
        <p className="text-editor-muted font-medium leading-relaxed">{desc}</p>
      </div>
    </div>
  );
}
