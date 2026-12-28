// Cloudflare Worker. Add: AI binding "AI", variable MODEL (a text model), secret KEY.
export default { async fetch(req, env) {
  if (req.method !== 'POST' || !env.KEY || req.headers.get('Authorization') !== `Bearer ${env.KEY}`) return new Response('No', {status: 401})
  const b = await req.json()
  const ask = b.task === 'challenge'
    ? `Write one short, safe, creative weekly study challenge (under 60 words) for university group "${b.group}" about "${b.topic}". Members' colleges: ${b.colleges.join(', ')}. Connect their fields. Reply with the challenge only.`
    : `Make up to 10 study flashcards from these notes. Where a reference book is named, follow its standard treatment of the topics. Reply only with JSON {"cards":[{"prompt":"","answer":""}]}.\n${b.notes}`
  const out = (await env.AI.run(env.MODEL, {messages: [{role: 'user', content: ask}], max_tokens: 900})).response
  if (b.task === 'challenge') return Response.json({text: out})
  return new Response(String(out).match(/\{[\s\S]*\}/)?.[0] || '{}', {headers: {'Content-Type': 'application/json'}})
}}
