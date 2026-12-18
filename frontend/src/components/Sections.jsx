import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
export function Eyebrow({ children }) { return <div className="eyebrow"><i/>{children}</div> }
export function PageHero({ eyebrow, title, intro }) { return <section className="page-hero"><Eyebrow>{eyebrow}</Eyebrow><h1>{title}</h1><p>{intro}</p></section> }
export function CTA({ title="Have a problem worth exploring?", text="We welcome conversations with researchers, community organisations, developers and students.", button="Start a conversation", to="/contact" }) {
 return <section className="cta"><div><Eyebrow>WORK WITH US</Eyebrow><h2>{title}</h2><p>{text}</p></div><Link className="button button-light" to={to}>{button}<ArrowUpRight size={17}/></Link></section>
}
export function FeatureCard({number,title,text,to}) { return <Link to={to || "/technology"} className="feature-card"><span className="feature-number">{number}</span><h3>{title}</h3><p>{text}</p><span className="card-arrow"><ArrowRight size={18}/></span></Link> }
export function InfoPage({eyebrow,title,intro,sections}) {
 return <><PageHero eyebrow={eyebrow} title={title} intro={intro}/><section className="content-wrap">{sections.map((s,i)=><article className="content-row" key={i}><div className="content-index">0{i+1}</div><div><h2>{s.title}</h2><p>{s.text}</p>{s.note && <div className="note">{s.note}</div>}</div></article>)}</section><CTA/></>
}
