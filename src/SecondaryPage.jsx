import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, MapPin, Clock3, Users, Dumbbell, CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';

const image = (id, w = 1200) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=85`;
const gyms = [
  ['Rightweigh Central', 'Central district', 'Open gym · Strength floor · Studio', 'photo-1571902943202-507ec2618e8f'],
  ['Rightweigh Riverside', 'Riverside quarter', 'Open gym · Cycle studio · Recovery', 'photo-1534438327276-14e5300c3a48'],
  ['Rightweigh North', 'North neighbourhood', 'Open gym · Classes · Personal training', 'photo-1581009146145-b5ef050c2e1e'],
];
const classTypes = [
  ['Strength Club', 'BUILD POWER', 'photo-1534438327276-14e5300c3a48'], ['Move & Flow', 'MIND AND BODY', 'photo-1544367567-0f2fcb009e0b'], ['Ride Together', 'CARDIO', 'photo-1552674605-db6ffd4facb5'], ['Run Club', 'OUTDOORS', 'photo-1538805060514-97d9cc17730c'], ['Circuit Break', 'CONDITIONING', 'photo-1517836357463-d25dfeac3438'], ['Lift Lab', 'STRENGTH', 'photo-1583454110551-21f2fa2afe61'],
];
const sessions = [['06:30', 'Strength Club', 'Studio 1', 'Maya'], ['07:30', 'Move & Flow', 'Studio 2', 'Ellie'], ['09:00', 'Circuit Break', 'Training floor', 'Sam'], ['12:15', 'Ride Together', 'Cycle studio', 'Ari'], ['17:30', 'Strength Club', 'Studio 1', 'Maya'], ['18:30', 'Move & Flow', 'Studio 2', 'Ellie']];

function LinkButton({ href, children, dark = false }) { return <a className={`button ${dark ? 'button-dark' : 'button-lime'}`} href={href}>{children}<ArrowRight size={17}/></a>; }
function PageIntro({ eyebrow, title, accent, copy, photo, photos, button = 'Explore Rightweigh', href = '/clubs' }) {
  const slides = photos || [photo, 'photo-1534438327276-14e5300c3a48', 'photo-1571902943202-507ec2618e8f'];
  const [active, setActive] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setActive(current => (current + 1) % slides.length), 6000);
    return () => window.clearInterval(timer);
  }, [slides.length]);
  const move = direction => setActive(current => (current + direction + slides.length) % slides.length);
  return <section className="page-hero">{slides.map((slide,index)=><div key={slide} className={`page-hero-image ${index===active?'active':''}`} style={{ backgroundImage: `url(${image(slide, 1800)})` }}/>)}<div className="page-hero-shade"/><div className="page-hero-copy"><p className="eyebrow"><i className="pulse"/>{eyebrow}</p><h1>{title}<br/><em>{accent}</em></h1><p className="page-lede">{copy}</p><LinkButton href={href}>{button}</LinkButton></div><span className="page-hero-tag">RIGHTWEIGH / FIND YOUR PACE</span><div className="page-slide-controls"><button aria-label="Previous slide" onClick={()=>move(-1)}><ChevronLeft size={17}/></button>{slides.map((_,index)=><button key={index} className={`page-slide-dot ${active===index?'active':''}`} aria-label={`Show slide ${index+1}`} onClick={()=>setActive(index)}/>)}<button aria-label="Next slide" onClick={()=>move(1)}><ChevronRight size={17}/></button><span>0{active+1} / 0{slides.length}</span></div></section>;
}

function ClubPage() {
  const [search, setSearch] = useState(''); const [searched, setSearched] = useState(false);
  return <><PageIntro eyebrow="YOUR SPACE TO MOVE" title="A good place" accent="is closer." copy="Find a welcoming club, good kit and a little more room to move. Your next good thing starts just around the corner." photo="photo-1571902943202-507ec2618e8f" button="See membership" href="/membership"/><section className="page-body"><div className="page-section-head"><div><p className="eyebrow dark-eyebrow">FIND YOUR RIGHTWEIGH</p><h2>Pick a place<br/>to <em>begin.</em></h2></div><p>Search by area, town or club name to see what’s near you.</p></div><form className="directory-search" onSubmit={e=>{e.preventDefault();setSearched(true)}}><MapPin/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Town, area or postcode"/><button>Search clubs <ArrowRight size={16}/></button></form>{searched&&<p className="page-feedback">{search ? `Showing clubs near ${search}.` : 'Enter a town or postcode to find a club.'}</p>}<div className="gym-grid">{gyms.map(([name,area,details,pic],i)=><a className="gym-card" href={`/clubs/${['central','riverside','north'][i]}`} key={name}><img src={image(pic,850)} alt=""/><div className="gym-card-content"><small><MapPin size={13}/>{area}</small><h3>{name}</h3><p>{details}</p><span>Explore club <ArrowUpRight size={16}/></span></div></a>)}</div></section></>;
}

function ClassesPage() {
  const [filter,setFilter]=useState('All classes'); const [query,setQuery]=useState('');
  const filtered=classTypes.filter(([name,type])=>(filter==='All classes'||type.toLowerCase().includes(filter.toLowerCase()))&&name.toLowerCase().includes(query.toLowerCase()));
  return <><PageIntro eyebrow="YOUR KIND OF MOVEMENT" title="There’s a" accent="class for that." copy="Find your rhythm, get a little stronger, or just move because it feels good. Come try something new with us." photo="photo-1518611012118-696072aa579a" photos={['photo-1518611012118-696072aa579a','photo-1544367567-0f2fcb009e0b','photo-1534438327276-14e5300c3a48']} button="See this week’s timetable" href="/timetable"/><section className="page-body"><div className="page-section-head"><div><p className="eyebrow dark-eyebrow">MOVE A LITTLE DIFFERENT</p><h2>Find your <em>thing.</em></h2></div><a className="text-link" href="/timetable">View class timetable <ArrowRight size={16}/></a></div><div className="filter-row">{['All classes','Strength','Cardio','Mind and body','Conditioning'].map(x=><button className={filter===x?'active':''} onClick={()=>setFilter(x)} key={x}>{x}</button>)}<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search classes"/></div><div className="class-directory">{filtered.map(([name,type,pic],i)=><a href={`/classes/${name.toLowerCase().replaceAll(' ','-')}`} className="directory-class" key={name}><img src={image(pic,700)} alt=""/><small>0{i+1} · {type}</small><h3>{name}</h3><p>45 minutes <span>All levels welcome</span></p><ArrowUpRight className="directory-arrow" size={19}/></a>)}</div></section></>;
}

function TimetablePage() {
  const [day,setDay]=useState('Monday'); const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  return <><PageIntro eyebrow="PLAN A LITTLE YOU-TIME" title="Make time" accent="to move." copy="A good class makes it easier to show up. Find a time that works, bring yourself as you are and we’ll take it from there." photo="photo-1571019613454-1cb2f99b2d8b" button="Browse classes" href="/classes"/><section className="page-body"><div className="page-section-head"><div><p className="eyebrow dark-eyebrow">THIS WEEK AT RIGHTWEIGH</p><h2>Your week,<br/><em>your way.</em></h2></div><p>Choose a day to see a sample of sessions at your local club.</p></div><div className="day-tabs">{days.map(d=><button className={d===day?'active':''} onClick={()=>setDay(d)} key={d}>{d}</button>)}</div><div className="schedule-list">{sessions.map(([time,name,room,coach],i)=><div className="schedule-row" key={time+name}><strong>{time}</strong><span><b>{name}</b><small><MapPin size={12}/>{room}</small></span><span className="coach">Coach {coach}</span><a href="/clubs">Find a club <ArrowUpRight size={15}/></a></div>)}</div><p className="schedule-note"><Clock3 size={15}/> Timetables vary by club. Check with your local team for today’s schedule.</p></section></>;
}

function PersonalTrainingPage() {
  return <><PageIntro eyebrow="A LITTLE HELP GOES A LONG WAY" title="Good coaching." accent="Good energy." copy="A coach who listens first, meets you where you are, and helps you build a plan that fits real life." photo="photo-1581009146145-b5ef050c2e1e" button="Find a coach" href="/clubs"/><section className="page-body"><div className="page-section-head"><div><p className="eyebrow dark-eyebrow">COACHING THAT FEELS LIKE YOU</p><h2>Small steps.<br/><em>Big shifts.</em></h2></div><p>Whether you're brand new or ready for your next challenge, the right support can help you get there.</p></div><div className="benefit-grid"><article><span><Users/></span><h3>One-to-one coaching</h3><p>Training shaped around your goals, your pace and the way you like to move.</p></article><article><span><Dumbbell/></span><h3>Build confidence</h3><p>Learn your way around the gym and feel good using the kit that’s right for you.</p></article><article><span><CalendarDays/></span><h3>A plan that fits</h3><p>Steady support and simple milestones to keep progress part of your week.</p></article></div></section><section className="image-quote"><img src={image('photo-1534438327276-14e5300c3a48')} alt="Bright training space"/><div><p className="eyebrow">START WHERE YOU ARE</p><h2>You don’t have to<br/><em>figure it out alone.</em></h2><a href="/clubs" className="text-link light-link">Meet a coach near you <ArrowRight size={16}/></a></div></section></>;
}

function MembershipPage() {
  return <><PageIntro eyebrow="MEMBERSHIP THAT MOVES WITH YOU" title="Make room" accent="for feeling good." copy="Pick the access that feels right for you. Every membership starts with a warm welcome and space to find your pace." photo="photo-1534438327276-14e5300c3a48" button="Find your club" href="/clubs"/><section className="page-body"><div className="page-section-head"><div><p className="eyebrow dark-eyebrow">YOUR NEXT CHAPTER</p><h2>Choose what<br/>works <em>for you.</em></h2></div><p>Come in for a look, meet the team and talk through the options at your local club.</p></div><div className="plan-grid">{[['Move','A good place to start','Gym access · One club · App'],['Move More','More ways to move','Gym access · Classes · Multiple clubs'],['All In','Your full Rightweigh routine','All clubs · Classes · Recovery spaces']].map(([name,copy,features],i)=><article className={i===1?'featured-plan':''} key={name}><small>0{i+1} / RIGHTWEIGH</small><h3>{name}</h3><p>{copy}</p><ul>{features.split(' · ').map(f=><li key={f}>{f}</li>)}</ul><a href="/visit-us">Ask about this plan <ArrowRight size={15}/></a></article>)}</div><p className="pricing-note">Membership options and availability vary by club. Talk with your local team to find the right fit.</p></section></>;
}

const stories=[['Your first day, your way','A no-pressure guide to walking into a new gym.','photo-1534438327276-14e5300c3a48','STARTING OUT'],['Progress isn’t always a number','A gentler way to notice how far you’ve come.','photo-1544367567-0f2fcb009e0b','WELLBEING'],['Make movement a habit','Small routines that fit inside a real week.','photo-1538805060514-97d9cc17730c','MOVEMENT']];
function JournalPage({path}) {
  const slug=path.split('/').filter(Boolean).at(-1);
  if(path.startsWith('/blog/')&&slug!=='blog'){
    const story=stories.find(s=>s[0].toLowerCase().replaceAll(' ','-')===slug)||stories[0];
    return <><PageIntro eyebrow={story[3]} title={story[0]} accent="at your pace." copy={story[1]} photo={story[2]} button="Back to journal" href="/blog"/><article className="article-body"><p className="eyebrow dark-eyebrow">A RIGHTWEIGH NOTE · 5 MIN READ</p><p>There’s no single right way to begin. Some people arrive with a plan; others start with one small decision to show up. Both are a good place to start.</p><p>Find the kind of movement that feels enjoyable, make space for rest, and let your routine grow at a pace you can keep. Progress belongs to you.</p><a href="/classes" className="text-link">Find a class to try <ArrowRight size={16}/></a></article></>;
  }
  return <><PageIntro eyebrow="NOTES FOR THE WAY YOU MOVE" title="A little good" accent="for your day." copy="Ideas, useful tips and real stories to help you feel more at home in your body and in your routine." photo="photo-1518611012118-696072aa579a" button="Browse classes" href="/classes"/><section className="page-body"><div className="page-section-head"><div><p className="eyebrow dark-eyebrow">THE RIGHTWEIGH JOURNAL</p><h2>Read, reset,<br/><em>repeat.</em></h2></div></div><div className="story-grid">{stories.map(([title,copy,pic,tag])=><a className="story-card" href={`/blog/${title.toLowerCase().replaceAll(' ','-')}`} key={title}><img src={image(pic,850)} alt=""/><small>{tag} · 5 MIN READ</small><h3>{title}</h3><p>{copy}</p><span>Read the story <ArrowRight size={15}/></span></a>)}</div></section></>;
}

function VisitPage() {
  const [sent,setSent]=useState(false);
  return <><PageIntro eyebrow="COME GET A FEEL FOR THE PLACE" title="Take a look." accent="Meet your people." copy="No pressure, no hard sell. Come see the club, ask what you like and picture your routine here." photo="photo-1571902943202-507ec2618e8f" button="Find a club first" href="/clubs"/><section className="visit-form-wrap"><div><p className="eyebrow dark-eyebrow">WE’LL MAKE IT EASY</p><h2>Let’s find<br/>a time <em>to visit.</em></h2><p>Leave a few details and your local team can help arrange a friendly walk-through.</p></div><form className="visit-form" onSubmit={e=>{e.preventDefault();setSent(true)}}><label>Your name<input required placeholder="Name"/></label><label>Email address<input required type="email" placeholder="you@example.com"/></label><label>Which club?<select defaultValue=""><option value="" disabled>Choose a club</option>{gyms.map(g=><option key={g[0]}>{g[0]}</option>)}</select></label><label>What day suits you?<select defaultValue="Any day"><option>Any day</option><option>Weekday</option><option>Weekend</option></select></label><button className="button button-dark">Request a visit <ArrowRight size={17}/></button>{sent&&<p className="page-feedback">Thanks — your visit request is ready for the local team.</p>}</form></section></>;
}

function SimpleInfo({title='A little more support', accent='at your pace.', copy='Rightweigh is a welcoming place to move, find support and feel more at home in your routine.', photo='photo-1544367567-0f2fcb009e0b'}) {
  return <><PageIntro eyebrow="WELLBEING, YOUR WAY" title={title} accent={accent} copy={copy} photo={photo} button="Find a club" href="/clubs"/><section className="page-body"><div className="page-section-head"><div><p className="eyebrow dark-eyebrow">ROOM FOR EVERY VERSION OF YOU</p><h2>Good days look<br/><em>different.</em></h2></div><p>Build your own balance with movement, coaching and room to reset. Start small and see what feels good.</p></div><div className="benefit-grid"><article><span><Dumbbell/></span><h3>Move your way</h3><p>Choose training that fits your energy and your day.</p></article><article><span><Users/></span><h3>Feel welcome</h3><p>Find a community that makes showing up feel easier.</p></article><article><span><Clock3/></span><h3>Take your time</h3><p>Go at your own pace. Every step counts.</p></article></div></section></>;
}

export default function SecondaryPage({ path }) {
  if(path==='/clubs'||path.startsWith('/clubs/')) return <ClubPage/>;
  if(path==='/classes'||path.startsWith('/classes/')) return <ClassesPage/>;
  if(path==='/timetable') return <TimetablePage/>;
  if(path==='/personal-training') return <PersonalTrainingPage/>;
  if(path==='/membership'||path==='/join') return <MembershipPage/>;
  if(path==='/blog'||path.startsWith('/blog/')) return <JournalPage path={path}/>;
  if(path==='/visit-us') return <VisitPage/>;
  if(path==='/able') return <SimpleInfo title="Care for your" accent="whole self." copy="A softer space to pause, reset and reconnect with what helps you feel good."/>;
  if(path==='/login') return <SimpleInfo title="Your space." accent="Your next step." copy="Member tools are on the way. In the meantime, your local team is here to help with visits, classes and membership questions." photo="photo-1534438327276-14e5300c3a48"/>;
  return <SimpleInfo title="Let’s find" accent="your pace." copy="Explore our clubs, classes and support to find the next step that feels right."/>;
}
