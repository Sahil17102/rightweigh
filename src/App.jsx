import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, Menu, X, Play, MapPin, Instagram, Facebook, Youtube, ChevronDown, Search, UserRound, ChevronLeft, ChevronRight } from 'lucide-react';
import SecondaryPage from './SecondaryPage.jsx';
import MemberPortal from './member/MemberPortal.jsx';
import TrainerPortal from './trainer/TrainerPortal.jsx';
import BranchAdminPortal from './admin/BranchAdminPortal.jsx';
import SuperAdminPortal from './super-admin/SuperAdminPortal.jsx';

const photo = (id, width = 1200) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;
const homeSlides = [
  { image: 'photo-1571019613454-1cb2f99b2d8b', eyebrow: 'A BETTER KIND OF STRONG', heading: 'Find your', accent: 'own pace.', copy: 'A place to show up, tune in and feel good in your body. Wherever you’re starting, you belong here.', cta: 'Find your club', href: '#clubs' },
  { image: 'photo-1599058917212-d750089bc07e', eyebrow: 'STRENGTH, YOUR WAY', heading: 'Build your', accent: 'strength.', copy: 'Take it one rep at a time, with room to learn, grow and feel good in your own skin.', cta: 'Explore training', href: '/personal-training' },
  { image: 'photo-1546483875-ad9014c88eba', eyebrow: 'MOVE AT YOUR PACE', heading: 'Make room', accent: 'to feel good.', copy: 'Find a class, reset your routine or simply enjoy moving. Your next step can be a small one.', cta: 'Find your class', href: '/classes' },
];
const memberBenefits = [
  { name: 'Fuel & Flow', offer: '15% off your first order', image: 'photo-1540420773420-3366772f4999', type: 'NUTRITION' },
  { name: 'Built for Athletes', offer: '20% off selected gear', image: 'photo-1534438327276-14e5300c3a48', type: 'TRAINING GEAR' },
  { name: 'Everyday Recovery', offer: 'Member pricing on recovery', image: 'photo-1544367567-0f2fcb009e0b', type: 'WELLBEING' },
  { name: 'Move More', offer: 'Bring a friend for a free class', image: 'photo-1552674605-db6ffd4facb5', type: 'COMMUNITY' },
  { name: 'Rest & Reset', offer: 'Special rates on wellbeing sessions', image: 'photo-1518611012118-696072aa579a', type: 'RECOVERY' },
];
const videoStories = [
  { title: 'Run your own route.', tag: 'RUN / BREATHE / REPEAT', src: '/videos/rightweigh-run.mp4' },
  { title: 'Find your strong.', tag: 'STRENGTH / YOUR PACE', src: '/videos/rightweigh-strength.mp4' },
  { title: 'Show up for you.', tag: 'FOCUS / FORM / FEEL GOOD', src: '/videos/rightweigh-focus.mp4' },
  { title: 'Keep your rhythm.', tag: 'MOVE / RESET / GO AGAIN', src: '/videos/rightweigh-move.mp4' },
];
const memberStories = [
  { name: 'Asha', detail: 'Member / finding her rhythm', goal: 'BUILDING A ROUTINE', quote: 'I stopped waiting for the perfect day to start. Now I come in, do what I can, and leave feeling proud I showed up.', image: 'photo-1581009146145-b5ef050c2e1e', portrait: 'photo-1534528741775-53994a69daeb' },
  { name: 'Rohan', detail: 'Member / getting stronger', goal: 'STRENGTH, ONE STEP AT A TIME', quote: 'The coaches helped me make a plan that fits around work and family. Progress feels steady, doable, and like it belongs to me.', image: 'photo-1534438327276-14e5300c3a48', portrait: 'photo-1500648767791-00dcc994a43e' },
  { name: 'Maya', detail: 'Member / moving with confidence', goal: 'BACK TO MOVING HER WAY', quote: 'I came in looking for a fresh start and found people who remember your name. That little bit of encouragement keeps me going.', image: 'photo-1517836357463-d25dfeac3438', portrait: 'photo-1524504388940-b1c1722653e1' },
];

const classes = [
  { name: 'Strength & conditioning', type: 'BUILD POWER', image: 'photo-1534438327276-14e5300c3a48', color: 'lime' },
  { name: 'Move with intention', type: 'FIND YOUR FLOW', image: 'photo-1544367567-0f2fcb009e0b', color: 'peach' },
  { name: 'Run your own race', type: 'GO THE DISTANCE', image: 'photo-1538805060514-97d9cc17730c', color: 'blue' },
];
const reviews = [
  { quote: 'The first gym where I feel completely at home. Every session leaves me stronger and more confident.', name: 'Priya S.', detail: 'Member since 2023', rating: '5.0', image: 'photo-1534528741775-53994a69daeb' },
  { quote: 'The coaches listen, the space feels welcoming and the classes keep me coming back every week.', name: 'Daniel R.', detail: 'Member since 2022', rating: '5.0', image: 'photo-1500648767791-00dcc994a43e' },
  { quote: 'Rightweigh helped me build a routine that fits real life. Small wins finally feel like progress.', name: 'Maya K.', detail: 'Member since 2024', rating: '5.0', image: 'photo-1524504388940-b1c1722653e1' },
];

const navMenus = {
  clubs: { title: 'Find your place', links: ['Central Club', 'Riverside Club', 'Northside Club', 'East Point Club', 'West End Club', 'All Rightweigh clubs'], feature: 'A space that feels like yours', image: 'photo-1571902943202-507ec2618e8f', actions: [['All clubs', '/clubs'], ['Find your nearest club', '/clubs'], ['Book a visit', '/visit-us']] },
  classes: { title: 'Find a class', categories: ['Performance', 'Cardio', 'Cycle', 'Strength', 'Reformer', 'Mind & Body'], links: ['Strength & conditioning', 'Move with intention', 'Run your own race', 'Small group training'], feature: 'Make time for your kind of movement', image: 'photo-1544367567-0f2fcb009e0b', actions: [['View timetable', '/timetable'], ['Explore all classes', '/classes'], ['Meet the coaches', '/personal-training']] },
  training: { title: 'Personal training', links: ['Find your coach', 'How coaching works', 'One-to-one training', 'Small group coaching'], feature: 'A little guidance goes a long way', image: 'photo-1581009146145-b5ef050c2e1e', actions: [['Explore personal training', '/personal-training'], ['Book a visit', '/visit-us']] },
  able: { title: 'Move well. Feel well.', links: ['Meet the Rightweigh approach', 'Build your strength', 'Move & recover', 'Everyday wellbeing', 'Support for your next step'], feature: 'Good days start with small moves', image: 'photo-1544367567-0f2fcb009e0b', actions: [['Discover Rightweigh', '/able'], ['Find your club', '/clubs']] },
  membership: { title: 'Membership', links: ['Find your membership', 'Everyday access', 'Classes & community', 'Member benefits'], feature: 'Make room for feeling good', image: 'photo-1534438327276-14e5300c3a48', actions: [['Compare memberships', '/membership'], ['Talk to our team', '/visit-us']] },
  blog: { title: 'The journal', links: ['Progress stories', 'Strength', 'Training', 'Wellbeing & recovery', 'Everyday inspiration'], feature: 'Ideas for the way you move', image: 'photo-1517836357463-d25dfeac3438', actions: [['Read the journal', '/blog'], ['Explore classes', '/classes']] },
};

function Brand({ light = false }) {
  return <a className={`brand ${light ? 'brand-light' : ''}`} href="/" aria-label="Rightweigh home"><img className="brand-logo" src="/rightweigh-logo.png" alt="Rightweigh — Move, Lift, Transform"/></a>;
}

function App() {
  const path = window.location.pathname;
  const query = new URLSearchParams(window.location.search);
  const host = window.location.hostname.toLowerCase();
  const panelTitle = host === 'rightweigh-1trainer.onrender.com' ? 'Trainer Portal' : host === 'rightweigh-1branchadmin.onrender.com' ? 'Branch Admin' : host === 'rightweigh-1superadmin.onrender.com' ? 'Super Admin' : path === '/member' || path.startsWith('/member/') || query.get('mode') === 'register' ? 'Member Space' : 'Find your pace';
  document.title = `Rightweigh · ${panelTitle}`;
  if (path === '/member' || path.startsWith('/member/')) return <MemberPortal />;
  if (host === 'rightweigh-1trainer.onrender.com') return <TrainerPortal />;
  if (host === 'rightweigh-1branchadmin.onrender.com') return <BranchAdminPortal />;
  if (host === 'rightweigh-1superadmin.onrender.com') return <SuperAdminPortal />;
  if (path === '/super-admin' || path.startsWith('/super-admin/')) return <SuperAdminPortal />;
  if (path === '/admin' || path.startsWith('/admin/')) return <BranchAdminPortal />;
  if (path === '/trainer' || path.startsWith('/trainer/')) return <TrainerPortal />;
  if (path === '/login') return <MemberPortal />;
  // Keep registration on the root document so static hosts without SPA rewrites do not 404.
  if (query.get('mode') === 'register') return <MemberPortal />;
  const [menuOpen, setMenuOpen] = useState(false);
  const [play, setPlay] = useState(false);
  const [zip, setZip] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [homeSlide, setHomeSlide] = useState(0);
  const [activeStory, setActiveStory] = useState(0);
  const [activeNav, setActiveNav] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const benefitsTrack = useRef(null);
  const videoTrack = useRef(null);
  const closeMenu = () => { setMenuOpen(false); setActiveNav(''); };
  const isHome = window.location.pathname === '/';

  useEffect(() => {
    if (!window.location.hash) window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    if (!isHome) return;
    const updateProgress = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(scrollable > 0 ? (window.scrollY / scrollable) * 100 : 0);
    };
    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);
    return () => { window.removeEventListener('scroll', updateProgress); window.removeEventListener('resize', updateProgress); };
  }, [isHome]);

  useEffect(() => {
    if (!isHome) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => setHomeSlide(current => (current + 1) % homeSlides.length), 6000);
    return () => window.clearInterval(timer);
  }, [isHome]);

  useEffect(() => {
    if (!isHome || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const landing = document.querySelector('.landing-page');
    if (!landing || !('IntersectionObserver' in window)) return;
    const sections = [...landing.children];
    landing.classList.add('motion-ready');
    sections.forEach(section => section.classList.add('scroll-reveal'));
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    }), { threshold: 0.12, rootMargin: '0px 0px -35px 0px' });
    sections.forEach(section => observer.observe(section));
    return () => observer.disconnect();
  }, [isHome]);

  return <>
    <div className="scroll-progress" aria-hidden="true"><i style={{ width: `${scrollProgress}%` }}/></div>
    <div className="announcement">YOUR FIRST WEEK IS ON US <span>—</span> MAKE YOUR NEXT MOVE <a href="/membership">EXPLORE MEMBERSHIP <ArrowRight size={13}/></a></div>
    <header className="header" id="home">
      <Brand />
      <nav className={menuOpen ? 'nav nav-open' : 'nav'} aria-label="Main navigation">
        {[['clubs','Our clubs'],['classes','Classes'],['training','Personal training'],['able','Wellbeing'],['membership','Membership'],['blog','Journal']].map(([key,label]) => <button key={key} className={`nav-trigger ${activeNav === key ? 'selected' : ''}`} aria-expanded={activeNav === key} onMouseEnter={() => setActiveNav(key)} onClick={() => setActiveNav(activeNav === key ? '' : key)}>{label}<ChevronDown size={15}/></button>)}
        <button className="nav-icon" aria-label="Search" onClick={() => { setSearchOpen(!searchOpen); setActiveNav(''); }}><Search size={19}/></button>
        <a className="nav-icon" aria-label="Member login" href="/login" onClick={closeMenu}><UserRound size={19}/></a>
        <a className="nav-join" href="/?mode=register" onClick={closeMenu}>Join now</a>
        <a className="nav-cta" href="/visit-us" onClick={closeMenu}>Book a visit <ArrowUpRight size={15}/></a>
      </nav>
      {activeNav && navMenus[activeNav] && <><button className="mega-backdrop" aria-label="Close menu" onClick={closeMenu}/><section className={`mega-menu mega-${activeNav}`} onMouseLeave={() => setActiveNav('')}><div className="mega-main"><p className="mega-kicker">RIGHTWEIGH / {navMenus[activeNav].title.toUpperCase()}</p>{navMenus[activeNav].categories && <div className="mega-categories">{navMenus[activeNav].categories.map((item, index) => <a className={index === 0 ? 'current' : ''} key={item} href="/classes" onClick={closeMenu}>{item}</a>)}</div>}<div className="mega-links">{navMenus[activeNav].links.map((item, index) => <a key={item} href={activeNav === 'clubs' || item === 'All Rightweigh clubs' ? '/clubs' : activeNav === 'classes' ? '/classes' : activeNav === 'training' ? '/personal-training' : activeNav === 'membership' ? '/membership' : activeNav === 'blog' ? '/blog' : '/able'} onClick={closeMenu}><span>{item}</span><ArrowUpRight size={14}/></a>)}</div></div><div className="mega-feature"><a className="mega-image" href={activeNav === 'clubs' ? '/clubs' : activeNav === 'classes' ? '/classes' : activeNav === 'training' ? '/personal-training' : activeNav === 'membership' ? '/membership' : activeNav === 'blog' ? '/blog' : '/able'} onClick={closeMenu} style={{backgroundImage:`linear-gradient(0deg,#111a 0%,transparent 76%),url(${photo(navMenus[activeNav].image,800)})`}}><span><small>MADE FOR YOUR NEXT MOVE</small><strong>{navMenus[activeNav].feature}</strong></span></a><div className="mega-actions">{navMenus[activeNav].actions.map(([label,url]) => <a key={label} href={url} onClick={closeMenu}>{label}<ArrowRight size={17}/></a>)}</div></div></section></>}
      {searchOpen && <form className="nav-search" onSubmit={e => { e.preventDefault(); window.location.href='/clubs'; }}><Search size={17}/><input autoFocus aria-label="Search Rightweigh" placeholder="Search clubs, classes and more"/><button type="button" aria-label="Close search" onClick={() => setSearchOpen(false)}><X size={17}/></button></form>}
      <button className="menu-toggle" aria-label="Toggle menu" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X/> : <Menu/>}</button>
    </header>

    {isHome ? <main className="landing-page">
      <section className="hero">
        {homeSlides.map((slide, index) => <div key={slide.image} className={`hero-image ${index === homeSlide ? 'active' : ''}`} style={{ backgroundImage: `url(${photo(slide.image, 2200)})` }} />)}
        <div className="hero-shade" />
        <div className="hero-content" key={homeSlide}>
          <p className="eyebrow"><span className="pulse"/> {homeSlides[homeSlide].eyebrow}</p>
          <h1>{homeSlides[homeSlide].heading}<br/><em>{homeSlides[homeSlide].accent}</em></h1>
          <p className="hero-copy">{homeSlides[homeSlide].copy}</p>
          <div className="hero-actions"><a className="button button-lime" href={homeSlides[homeSlide].href}>{homeSlides[homeSlide].cta} <ArrowRight size={17}/></a><button className="play-link" onClick={() => setPlay(true)}><span><Play size={13} fill="currentColor"/></span> Get to know us <small>1:24</small></button></div>
          <div className="hero-note"><div className="avatar-stack"><b>J</b><b>M</b><b>A</b></div><span>Good people.<br/><strong>Real progress.</strong></span></div>
        </div>
        <div className="hero-side">YOUR SPACE TO MOVE <span>0{homeSlide + 1} / 0{homeSlides.length}</span></div>
        <div className="hero-slides" aria-label="Hero slides">{homeSlides.map((_, index) => <button key={index} className={homeSlide === index ? 'active' : ''} onClick={() => setHomeSlide(index)} aria-label={`Show slide ${index + 1}`}/>)}</div>
        <a className="scroll-cue" href="#intro"><span>SCROLL TO EXPLORE</span><ArrowDown size={15}/></a>
        <div className="hero-stamp"><span>SHOW UP<br/>AS YOU ARE</span><span className="stamp-star">✳</span></div>
      </section>

      <section className="intro section-pad" id="intro">
        <div className="intro-top"><p className="eyebrow dark-eyebrow">MORE THAN A WORKOUT</p><span className="section-index">01 — 04</span></div>
        <div className="intro-grid"><h2>Strong looks<br/>different <em>on</em><br/><em>everyone.</em></h2><div className="intro-copy"><p>Some days you lift heavy. Some days you just make it through the door. Both count. Rightweigh is your space to move, reset and find a little more of what makes you feel like you.</p><a className="text-link" href="#training">This is your kind of gym <ArrowRight size={16}/></a></div></div>
        <div className="number-strip"><div><strong>01</strong><span>Come as you are</span></div><div><strong>02</strong><span>Move your way</span></div><div><strong>03</strong><span>Leave feeling better</span></div></div>
      </section>

      <section className="club-band" id="clubs">
        <div className="club-photo" />
        <div className="club-panel"><p className="eyebrow">A GOOD PLACE TO BEGIN</p><h2>Your next<br/>good thing<br/><em>is nearby.</em></h2><p>Thoughtful spaces, kit that works hard and people who make you feel welcome. Come and see for yourself.</p>
          <form className="club-search" onSubmit={e => { e.preventDefault(); setSubmitted(true); }}><MapPin size={18}/><input value={zip} onChange={e => { setZip(e.target.value); setSubmitted(false); }} placeholder="Enter town or postcode" aria-label="Town or postcode"/><button aria-label="Search clubs"><ArrowRight size={18}/></button></form>
          {submitted && <p className="search-feedback">{zip ? `We’ll help you find your nearest club in ${zip}.` : 'Add a town or postcode to get started.'}</p>}
          <a href="#clubs" className="text-link light-link">View all clubs <ArrowRight size={16}/></a>
        </div>
      </section>

      <section className="classes section-pad" id="classes">
        <div className="section-heading"><div><p className="eyebrow dark-eyebrow">YOUR KIND OF MOVEMENT</p><h2>Find your <em>thing.</em></h2></div><a className="text-link" href="#training">Explore all classes <ArrowRight size={16}/></a></div>
        <div className="class-grid">{classes.map((item, i) => <a href="#training" className={`class-card ${item.color}`} key={item.name}><img src={photo(item.image, 900)} alt="" loading="lazy"/><div className="class-overlay"/><span className="class-index">0{i + 1}</span><div className="class-info"><small>{item.type}</small><h3>{item.name}</h3></div><span className="class-arrow"><ArrowUpRight size={20}/></span></a>)}</div>
      </section>

      <section className="training" id="training"><div className="training-image"/><div className="training-copy"><p className="eyebrow">A LITTLE HELP GOES A LONG WAY</p><h2>Good coaching.<br/><em>Good energy.</em></h2><p>Get a plan that fits your life, coaching that meets you where you are, and the confidence to keep going.</p><a className="button button-lime" href="#membership">Meet your coaches <ArrowRight size={17}/></a><span className="training-scribble">YOU’VE GOT THIS <span>↗</span></span></div></section>

      <section className="membership section-pad" id="membership"><div className="membership-inner"><p className="eyebrow dark-eyebrow">A MEMBERSHIP THAT MOVES WITH YOU</p><h2>Make room for<br/>feeling <em>good.</em></h2><p>All the space, support and little wins you need — with a membership that works around real life.</p><a className="button button-dark" href="#clubs">See membership options <ArrowRight size={17}/></a><span className="membership-spark">✳</span></div><div className="membership-image"/></section>

      <section className="rw-app-promo"><div className="app-promo-copy"><p className="eyebrow">RIGHTWEIGH, WHEREVER YOU ARE</p><h2>Your next move.<br/><em>On your terms.</em></h2><p>Keep your routine close. Find a class, check your club timetable and save the little wins that keep you moving.</p><a className="app-download" href="/membership">Explore member access <ArrowUpRight size={17}/></a><span className="app-promo-note">MOVE • LIFT • TRANSFORM</span></div><div className="app-devices" aria-label="Rightweigh member app preview"><div className="app-device app-device-back"><div className="device-status"><span>9:41</span><i/></div><div className="device-photo" style={{backgroundImage:`url(${photo('photo-1571902943202-507ec2618e8f',800)})`}}><small>YOUR CLUB / TODAY</small><strong>Make space<br/>for your best.</strong><span>01 / 04</span></div><div className="device-content"><small>YOUR NEXT CLASS</small><strong>Strength &amp; conditioning</strong><span>6:30 PM&nbsp; · &nbsp;Studio 2</span><div className="device-red-button">View class</div></div><div className="device-tabs"><b>Home</b><b>Classes</b><b>Profile</b></div></div><div className="app-device app-device-front"><div className="device-status"><span>9:41</span><i/></div><div className="device-greeting"><small>MONDAY / MEMBER SPACE</small><strong>Good to see you.</strong></div><div className="device-progress"><span>YOUR WEEK</span><strong>02 <small>of 04 visits</small></strong><div><i/></div><p>Every move counts. Keep it going.</p></div><div className="device-workout" style={{backgroundImage:`linear-gradient(0deg,#1b1a20de,transparent),url(${photo('photo-1581009146145-b5ef050c2e1e',700)})`}}><small>TRAINING / 18 MIN</small><strong>Find your<br/>strength.</strong></div><div className="device-tabs"><b>Home</b><b>Classes</b><b>Profile</b></div></div><span className="app-device-orbit">RW / 01</span></div></section>

      <section className="member-benefits" aria-labelledby="benefits-title"><div className="benefits-heading"><div><p className="eyebrow dark-eyebrow">A LITTLE EXTRA FOR MEMBERS</p><h2 id="benefits-title">Member <em>benefits.</em></h2><p>Good things from brands and people that help you feel your best.</p></div><div className="benefits-controls"><button aria-label="Previous benefits" onClick={() => benefitsTrack.current?.scrollBy({left:-380,behavior:'smooth'})}><ChevronLeft/></button><button aria-label="Next benefits" onClick={() => benefitsTrack.current?.scrollBy({left:380,behavior:'smooth'})}><ChevronRight/></button></div></div><div className="benefit-cards" ref={benefitsTrack}>{memberBenefits.map((benefit, index) => <a className="benefit-card" href="/membership" key={benefit.name}><div className="benefit-photo" style={{backgroundImage:`linear-gradient(0deg,#111a 0%,transparent 56%),url(${photo(benefit.image,900)})`}}><span>{benefit.type}</span><b>0{index + 1}</b></div><h3>{benefit.name}</h3><p>{benefit.offer}</p><span className="benefit-discover">Explore benefit <ArrowUpRight size={15}/></span></a>)}</div></section>

      <section className="rw-video-stories" aria-labelledby="video-stories-title"><div className="video-stories-heading"><div><p className="eyebrow"><span className="pulse"/> RIGHTWEIGH / REAL MOVEMENT</p><h2 id="video-stories-title">The good stuff<br/><em>happens in motion.</em></h2><p>Different days. Different ways to move. All yours.</p></div><div className="benefits-controls"><button aria-label="Previous videos" onClick={() => videoTrack.current?.scrollBy({left:-370,behavior:'smooth'})}><ChevronLeft/></button><button aria-label="Next videos" onClick={() => videoTrack.current?.scrollBy({left:370,behavior:'smooth'})}><ChevronRight/></button></div></div><div className="video-story-track" ref={videoTrack}>{videoStories.map((story,index)=><article className="video-story-card" key={story.src}><video src={story.src} muted loop autoPlay={!window.matchMedia('(prefers-reduced-motion: reduce)').matches} playsInline preload="metadata" aria-label={story.title}/><div className="video-story-shade"/><span className="video-story-index">0{index+1} / RIGHTWEIGH</span><div className="video-story-caption"><small>{story.tag}</small><h3>{story.title}</h3><span>MOVE • LIFT • TRANSFORM</span></div></article>)}</div></section>

      <section className="rw-member-stories" aria-labelledby="member-stories-title"><div className="member-stories-copy"><p className="eyebrow dark-eyebrow">RIGHTWEIGH / MEMBER STORIES</p><h2 id="member-stories-title">Progress looks<br/><em>different on everyone.</em></h2><div className="member-story-counter"><span>MEMBER STORY</span><strong>0{activeStory+1}<i> / 0{memberStories.length}</i></strong></div><p className="member-story-goal">{memberStories[activeStory].goal}</p><blockquote key={activeStory}>“{memberStories[activeStory].quote}”</blockquote><div className="member-story-footer"><p className="member-story-byline"><strong>{memberStories[activeStory].name}</strong><span>{memberStories[activeStory].detail}</span></p><div className="member-story-controls" aria-label="Member story navigation"><button onClick={()=>setActiveStory((activeStory+memberStories.length-1)%memberStories.length)} aria-label="Previous member story"><ChevronLeft size={19}/></button><button onClick={()=>setActiveStory((activeStory+1)%memberStories.length)} aria-label="Next member story"><ChevronRight size={19}/></button></div></div><div className="member-story-progress" aria-hidden="true"><i style={{width:`${((activeStory+1)/memberStories.length)*100}%`}}/></div><a className="text-link" href="/membership">Find your next step <ArrowRight size={16}/></a></div><div className="member-story-photo" key={`photo-${activeStory}`} style={{backgroundImage:`linear-gradient(0deg,#111d 0%,#1113 48%,transparent 85%),url(${photo(memberStories[activeStory].image,1400)})`}}><span>0{activeStory+1} / 0{memberStories.length}</span><p><small>RIGHTWEIGH / MEMBER STORY</small><strong>“{memberStories[activeStory].quote}”</strong></p></div></section>

      <section className="rw-proof" aria-label="Rightweigh member proof"><div className="rw-proof-visual" style={{backgroundImage:`linear-gradient(0deg,#07111dcc 0%,transparent 65%),url(${photo('photo-1571902943202-507ec2618e8f',1200)})`}}><span>RIGHTWEIGH / EST. 2012</span><strong>A space<br/>to become<br/><em>more you.</em></strong><small>MOVE • LIFT • TRANSFORM</small></div><div className="rw-proof-content"><div className="rw-proof-intro"><p className="eyebrow dark-eyebrow">THE RIGHTWEIGH DIFFERENCE</p><h2>Made for real life.<br/><em>Backed by people.</em></h2><p>A considered space, expert support and a community that makes showing up feel easy.</p></div><div className="rw-proof-stats"><div><strong>4.9<span>/5</span></strong><small>Member rating</small></div><div><strong>35<span>+</span></strong><small>Weekly classes</small></div><div><strong>12<span>k</span></strong><small>Community members</small></div></div></div></section>

      <section className="rw-reviews" aria-labelledby="reviews-title"><div className="reviews-heading"><div><p className="eyebrow dark-eyebrow">WHAT MEMBERS SAY</p><h2 id="reviews-title">Good energy,<br/><em>real results.</em></h2></div><div className="reviews-rating"><strong>4.9</strong><span>★★★★★</span><small>Based on member feedback</small></div></div><div className="review-grid">{reviews.map(review => <article className="review-card" key={review.name}><div className="review-stars" aria-label={`${review.rating} out of 5 stars`}>★★★★★</div><blockquote>“{review.quote}”</blockquote><footer><span className="review-avatar" style={{backgroundImage:`url(${photo(review.image,160)})`}} aria-hidden="true"/><span><strong>{review.name}</strong><small>{review.detail}</small></span><b>{review.rating}</b></footer></article>)}</div></section>

      <section className="closing-cta"><div><p className="eyebrow">YOUR FIRST STEP CAN BE A SMALL ONE</p><h2>Ready when<br/>you <em>are.</em></h2></div><a className="button button-lime" href="#clubs">Come take a look <ArrowRight size={17}/></a><span className="closing-mark">RW<span>®</span></span></section>
    </main> : <SecondaryPage path={window.location.pathname}/>}

    <footer className="footer"><div className="footer-main"><div className="footer-brand"><Brand light/><p>Room to move.<br/>Space to be you.</p><div className="socials"><a aria-label="Instagram" href="/blog"><Instagram/></a><a aria-label="Facebook" href="/blog"><Facebook/></a><a aria-label="Youtube" href="/blog"><Youtube/></a></div></div><div className="footer-col"><small>EXPLORE</small><a href="/clubs">Our clubs</a><a href="/classes">Classes</a><a href="/personal-training">Personal training</a><a href="/membership">Membership</a></div><div className="footer-col"><small>THE DETAILS</small><a href="/able">About Rightweigh</a><a href="/blog">Journal</a><a href="/login">Member space</a><a href="/visit-us">Get in touch</a></div><div className="footer-news"><small>A NOTE FROM US</small><p>Good things, gym news and the occasional reminder to take a breath.</p><form onSubmit={e => e.preventDefault()}><input aria-label="Email address" type="email" placeholder="Your email address"/><button aria-label="Subscribe"><ArrowRight/></button></form></div></div><div className="footer-bottom"><span>© 2026 RIGHTWEIGH</span><span>MOVE YOUR WAY.</span><div><a href="/able">Privacy</a><a href="/able">Terms</a></div></div></footer>
    {play && <div className="modal" role="dialog" aria-modal="true" aria-label="Meet Rightweigh"><button className="modal-close" onClick={() => setPlay(false)} aria-label="Close video"><X/></button><div className="modal-card"><video src="https://videos.pexels.com/video-files/3195394/3195394-hd_1920_1080_25fps.mp4" poster={photo('photo-1534438327276-14e5300c3a48', 1400)} controls autoPlay playsInline/><div className="video-caption"><p>A little more you, every day.</p><small>RIGHTWEIGH / 01:24</small></div></div></div>}
  </>;
}

export default App;


