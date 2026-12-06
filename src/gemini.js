// Gemini API istemcisi. Anahtar asla repoda tutulmaz;
// kullanıcı Ayarlar ekranından girer, localStorage'da saklanır.

const KEY_STORAGE = 'gemini_api_key'
const MODEL = 'gemini-2.5-flash'

export function getKey() {
  return localStorage.getItem(KEY_STORAGE) || ''
}

export function setKey(key) {
  localStorage.setItem(KEY_STORAGE, key.trim())
}

export async function askGemini(prompt, contextChunks = []) {
  const key = getKey()
  if (!key) throw new Error('Önce Ayarlar sekmesinden Gemini API anahtarını girin.')

  const parts = contextChunks.length
    ? `Aşağıdaki kaynak metinlere dayanarak yanıtla:\n\n${contextChunks
        .map((c, i) => `--- Kaynak ${i + 1}: ${c.name} ---\n${c.text.slice(0, 6000)}`)
        .join('\n\n')}\n\nSoru / görev:\n${prompt}`
    : prompt

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: parts }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 8192 },
      }),
    }
  )
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`Gemini hatası (${res.status}): ${err.slice(0, 300)}`)
  }
  const data = await res.json()
  return data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '(boş yanıt)'
}
