import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({base:'/static/',plugins:[react()],define:{__URL__:JSON.stringify(process.env.SUPABASE_URL||''),__KEY__:JSON.stringify(process.env.SUPABASE_ANON_KEY||'')}})
