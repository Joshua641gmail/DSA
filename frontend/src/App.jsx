import { Routes, Route, Navigate } from 'react-router-dom'
import { Layout } from './components/Layout'
import Home from './pages/Home'
import Demo from './pages/Demo'
import { About, Technology, UseCases, Research, Projects, Resources, Documentation, Contact } from './pages/Pages'

export default function App(){
 return <Layout><Routes>
  <Route path="/" element={<Home/>}/>
  <Route path="/about" element={<About/>}/>
  <Route path="/technology" element={<Technology/>}/>
  <Route path="/use-cases" element={<UseCases/>}/>
  <Route path="/research" element={<Research/>}/>
  <Route path="/projects" element={<Projects/>}/>
  <Route path="/resources" element={<Resources/>}/>
  <Route path="/demo" element={<Demo/>}/>
  <Route path="/documentation" element={<Documentation/>}/>
  <Route path="/contact" element={<Contact/>}/>
  <Route path="*" element={<Navigate to="/" replace/>}/>
 </Routes></Layout>
}
