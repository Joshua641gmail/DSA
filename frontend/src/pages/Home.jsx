import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, AudioLines, Globe2, Languages, MessageSquareText, RadioTower, ScanSearch } from 'lucide-react'
import { Eyebrow, FeatureCard, CTA } from '../components/Sections'

export default function Home() {
 return <>
  <section className="hero">
   <div className="hero-copy"><Eyebrow>VOICE · LANGUAGE · COMMUNITY</Eyebrow>
    <h1>Every voice carries <em>intelligence.</em></h1>
    <p className="hero-lead">Building practical tools to help African-language voice data become more accessible, understandable and useful.</p>
    <div className="hero-actions"><Link to="/demo" className="button">Explore the live demo <ArrowUpRight size={17}/></Link><Link to="/about" className="text-link">Discover the project <ArrowRight size={17}/></Link></div>
    <div className="hero-meta"><span><i className="pulse"/> PROJECT STATUS: PROTOTYPE</span><span>MADE IN UGANDA</span></div>
   </div>
   <div className="hero-art" aria-label="Abstract voice signal illustration">
    <div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-core"><AudioLines size={58}/><span>VOICE<br/>SIGNAL</span></div>
    <div className="signal signal-a">OLULIMI <b>01</b></div><div className="signal signal-b">COMMUNITY <b>02</b></div><div className="signal signal-c">INSIGHT <b>03</b></div>
    <div className="art-caption">FROM SPOKEN WORDS<br/>TO STRUCTURED INSIGHT</div>
   </div>
  </section>
  <section className="stat-strip"><div><strong>01</strong><span>Language-first</span></div><div><strong>02</strong><span>Human-centred</span></div><div><strong>03</strong><span>Research-led</span></div><div><strong>04</strong><span>Built for real contexts</span></div></section>
  <section className="section-pad"><div className="section-heading"><div><Eyebrow>WHY THIS WORK MATTERS</Eyebrow><h2>Technology should understand<br/><em>the people it serves.</em></h2></div><p>People share knowledge, needs and experiences in the languages they use every day. LVI explores how responsible language technology can help make those voices easier to work with.</p></div>
   <div className="feature-grid"><FeatureCard number="01 / LANGUAGE" title="African language technology" text="Explore speech and text workflows that take local language realities seriously." to="/technology"/><FeatureCard number="02 / INSIGHT" title="Voice to evidence" text="Turn unstructured feedback into themes that people can review and act on." to="/use-cases"/><FeatureCard number="03 / RESPONSIBILITY" title="Human-centred AI" text="Build with transparency, privacy, evaluation and human review at the centre." to="/research"/></div>
  </section>
  <section className="dark-band"><div className="dark-band-icon"><Languages size={32}/></div><div><Eyebrow>THE PROJECT IN ONE SENTENCE</Eyebrow><h2>Listen beyond the language barrier.</h2><p>LVI is an early-stage project exploring tools for Luganda speech and community feedback analysis.</p></div><Link to="/technology" className="round-link"><ArrowUpRight/></Link></section>
  <section className="section-pad"><div className="section-heading"><div><Eyebrow>AREAS OF EXPLORATION</Eyebrow><h2>From a local challenge<br/>to a useful system.</h2></div><Link to="/use-cases" className="text-link">View all use cases <ArrowRight size={17}/></Link></div>
   <div className="usecase-grid"><div className="usecase"><MessageSquareText/><h3>Community feedback</h3><p>Help organisations understand recurring needs and concerns in spoken feedback.</p></div><div className="usecase"><RadioTower/><h3>Radio & media</h3><p>Explore searchable transcripts and topic discovery for public conversations.</p></div><div className="usecase"><Globe2/><h3>Digital inclusion</h3><p>Make language technology more useful in settings where English-first tools fall short.</p></div><div className="usecase"><ScanSearch/><h3>Research workflows</h3><p>Support researchers exploring local language data, evaluation and responsible AI.</p></div></div>
  </section>
  <section className="demo-teaser"><div><Eyebrow>INTERACTIVE PROTOTYPE</Eyebrow><h2>Try the analysis<br/><em>for yourself.</em></h2><p>Enter a short sample of text and explore the current baseline analysis. The demo is intentionally transparent about its limitations.</p><Link to="/demo" className="button">Open the demo <ArrowUpRight size={17}/></Link></div><div className="demo-window"><div className="window-top"><span/><span/><span/><small>LVI / TEXT ANALYSIS</small></div><div className="sample-label">SAMPLE COMMUNITY FEEDBACK</div><p className="sample-quote">“Abantu mu kitundu kyaffe balina obuzibu okufuna amazzi amayonjo.”</p><div className="sample-result"><span>TOPIC DETECTED</span><b>Water access</b><span>ANALYSIS MODE</span><b>Baseline demonstration</b></div></div></section>
  <CTA/>
 </>
}
