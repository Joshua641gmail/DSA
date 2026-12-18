import { NavLink, Link } from 'react-router-dom'
import { Menu, X, ArrowUpRight, AudioLines } from 'lucide-react'
import { useState } from 'react'

const links = [
  ['About','/about'], ['Technology','/technology'], ['Use cases','/use-cases'],
  ['Research','/research'], ['Projects','/projects'], ['Resources','/resources'],
]
export function Layout({ children }) {
  const [open, setOpen] = useState(false)
  return <div className="site-shell">
    <div className="topline">AN AFRICAN LANGUAGE INTELLIGENCE PROJECT <span>Built in Uganda · Open to collaboration</span></div>
    <header className="header">
      <Link to="/" className="brand" onClick={() => setOpen(false)}>
        <span className="brand-mark"><AudioLines size={22}/></span>
        <span><b>LVI</b><small>LUGANDA VOICE INTELLIGENCE</small></span>
      </Link>
      <button className="mobile-toggle" onClick={() => setOpen(!open)} aria-label="Toggle navigation">{open ? <X/> : <Menu/>}</button>
      <nav className={open ? 'nav nav-open' : 'nav'}>
        {links.map(([label,path]) => <NavLink key={path} to={path} onClick={() => setOpen(false)}>{label}</NavLink>)}
        <NavLink to="/documentation" onClick={() => setOpen(false)}>Docs</NavLink>
        <Link to="/contact" className="nav-contact" onClick={() => setOpen(false)}>Contact <ArrowUpRight size={15}/></Link>
      </nav>
    </header>
    <main>{children}</main>
    <footer className="footer">
      <div className="footer-main">
        <div><Link to="/" className="brand footer-brand"><span className="brand-mark"><AudioLines size={22}/></span><span><b>LVI</b><small>LUGANDA VOICE INTELLIGENCE</small></span></Link><p>Exploring practical, responsible voice intelligence for African languages and the people who speak them.</p></div>
        <div><h4>Explore</h4><Link to="/technology">Technology</Link><Link to="/projects">Projects</Link><Link to="/research">Research</Link><Link to="/resources">Resources</Link></div>
        <div><h4>Get involved</h4><Link to="/contact">Collaborate with us</Link><Link to="/documentation">Documentation</Link><Link to="/demo">Try the demo</Link></div>
      </div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} Luganda Voice Intelligence</span><span>Independent student-led prototype · Uganda</span></div>
    </footer>
  </div>
}
