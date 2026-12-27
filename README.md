# Soma
## Deploy
1. Supabase: create a project. Copy the Project URL, anon/publishable key, and the **Session pooler** connection string.
2. GitHub: upload everything in this folder (keep the sub folders).
3. Render: New > Blueprint > pick the repo, then fill in the variables. AI ones can stay empty.
4. Supabase > Authentication > URL Configuration: set Site URL to your Render address.

## Run locally
Set SUPABASE_URL, SUPABASE_ANON_KEY and DEBUG=1, then `bash build.sh && python manage.py runserver`.
