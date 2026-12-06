import { useState, useRef, useEffect } from 'react'
import { askGemini, getKey, setKey } from './gemini.js'
import { searchAll, dedupeByTitle } from './scholar.js'
import { extractText, downloadText } from './files.js'

const TABS = [
  { id: 'research', label: 'Araştırma' },
  { id: 'files', label: 'Dosyalarım' },
  { id: 'writer', label: 'AI Yazıcı' },
  { id: 'settings', label: 'Ayarlar' },
]

export default function App() {
  const [tab, setTab] = useState('research')
  const [papers, setPapers] = useState([])
  const [selected, setSelected] = useState({})
  const [docs, setDocs] = useState([])
  const [chat, setChat] = useState([
    { role: 'ai', text: 'Merhaba! Akademik makaleniz için araştırma yapabilir, dosyalarınızı okuyabilir ve bölümler yazabilirim. Önce "Araştırma" sekmesinden kaynak arayın veya "Dosyalarım"a PDF yükleyin.' },
  ])
  const [busy, setBusy] = useState(false)

  const selectedPapers = papers.filter((p) => selected[p.id])
  const context = [
    ...selectedPapers.map((p) => ({ name: p.title, text: p.abstract || `${p.title}. ${(p.authors || []).join(', ')} (${p.year}). ${p.citations ?? 0} atıf.` })),
    ...docs,
  ]

  async function send(prompt) {
    if (!prompt.trim()) return
    setChat((c) => [...c, { role: 'user', text: prompt }])
    setBusy(true)
    try {
      const reply = await askGemini(prompt, context)
      setChat((c) => [...c, { role: 'ai', text: reply }])
    } catch (e) {
      setChat((c) => [...c, { role: 'err', text: e.message }])
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <img src="./icon.svg" alt="" width="28" height="28" />
          <h1>Akademik AI Yazar</h1>
        </div>
        <nav className="tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              className={tab === t.id ? 'tab active' : 'tab'}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <main>
        {tab === 'research' && (
          <Research papers={papers} setPapers={setPapers} selected={selected} setSelected={setSelected} />
        )}
        {tab === 'files' && <Files docs={docs} setDocs={setDocs} />}
        {tab === 'writer' && (
          <Writer
            chat={chat}
            busy={busy}
            onSend={send}
            contextCount={context.length}
            onExport={() => downloadText('makale.md', chat.filter((m) => m.role === 'ai').map((m) => m.text).join('\n\n---\n\n'))}
          />
        )}
        {tab === 'settings' && <Settings />}
      </main>
    </div>
  )
}

function Research({ papers, setPapers, selected, setSelected }) {
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function runSearch(e) {
    e?.preventDefault()
    if (!q.trim()) return
    setLoading(true)
    setError('')
    try {
      const results = dedupeByTitle(await searchAll(q.trim()))
      results.sort((a, b) => (b.citations ?? 0) - (a.citations ?? 0))
      setPapers(results)
      if (!results.length) setError('Sonuç bulunamadı.')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <section className="panel">
      <h2>Kaynak Araştırması</h2>
      <p className="hint">OpenAlex, Semantic Scholar, arXiv ve Crossref üzerinden ücretsiz arama. Seçtiğiniz kaynaklar AI bağlamına eklenir.</p>
      <form className="searchbar" onSubmit={runSearch}>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Örn: transformer neural network attention mechanism"
          aria-label="Arama sorgusu"
        />
        <button type="submit" disabled={loading}>{loading ? 'Aranıyor…' : 'Ara'}</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="hint">{Object.values(selected).filter(Boolean).length} kaynak seçili</p>
      <div className="paperlist">
        {papers.map((p) => (
          <article key={p.id} className={selected[p.id] ? 'paper selected' : 'paper'}>
            <label>
              <input
                type="checkbox"
                checked={!!selected[p.id]}
                onChange={(e) => setSelected((s) => ({ ...s, [p.id]: e.target.checked }))}
              />
              <span className="ptitle">{p.title}</span>
            </label>
            <p className="meta">
              {(p.authors || []).slice(0, 4).join(', ')}{p.authors?.length > 4 ? ' et al.' : ''} · {p.year || '?'} ·
              {' '}{p.citations != null ? `${p.citations} atıf` : ''} · <span className="badge">{p.source}</span>
            </p>
            {p.abstract && <p className="abstract">{p.abstract.slice(0, 300)}{p.abstract.length > 300 ? '…' : ''}</p>}
            {p.url && (
              <a href={p.url} target="_blank" rel="noreferrer noopener" className="link">
                Kaynağı aç (DOI / PDF)
              </a>
            )}
          </article>
        ))}
      </div>
    </section>
  )
}

function Files({ docs, setDocs }) {
  const [err, setErr] = useState('')
  const inputRef = useRef(null)

  async function onUpload(e) {
    const files = [...(e.target.files || [])]
    setErr('')
    for (const f of files) {
      try {
        const text = await extractText(f)
        setDocs((d) => [...d, { name: f.name, text }])
      } catch (err2) {
        setErr(err2.message)
      }
    }
    e.target.value = ''
  }

  return (
    <section className="panel">
      <h2>Dosya Kütüphanem</h2>
      <p className="hint">PDF, TXT, MD, CSV, BIB, TEX dosyaları yükleyin. Metin tarayıcıda okunur ve AI bağlamına eklenir; hiçbir yere gönderilmez.</p>
      <button className="upload" onClick={() => inputRef.current?.click()}>
        Dosya Yükle
      </button>
      <input ref={inputRef} type="file" multiple accept=".pdf,.txt,.md,.csv,.json,.bib,.tex" onChange={onUpload} hidden />
      {err && <p className="error" role="alert">{err}</p>}
      <div className="doclist">
        {docs.map((d, i) => (
          <div key={i} className="doc">
            <div>
              <strong>{d.name}</strong>
              <span className="meta"> · {d.text.length.toLocaleString('tr')} karakter</span>
            </div>
            <div className="docactions">
              <button onClick={() => downloadText(d.name.replace(/\.pdf$/i, '.txt'), d.text, 'text/plain')}>İndir</button>
              <button className="danger" onClick={() => setDocs((ds) => ds.filter((_, j) => j !== i))}>Sil</button>
            </div>
          </div>
        ))}
        {!docs.length && <p className="hint">Henüz dosya yok.</p>}
      </div>
    </section>
  )
}

const QUICK = [
  'Literatür özetini bu kaynaklara dayanarak yaz',
  'Bu kaynaklardaki boşlukları (research gap) tespit et',
  'Giriş bölümü taslağı çıkar',
  'Kaynakça listesini APA 7 formatında hazırla',
]

function Writer({ chat, busy, onSend, contextCount, onExport }) {
  const [input, setInput] = useState('')
  const endRef = useRef(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chat, busy])

  function submit(e) {
    e?.preventDefault()
    onSend(input)
    setInput('')
  }

  return (
    <section className="panel chatwrap">
      <h2>AI Yazıcı</h2>
      <p className="hint">{contextCount} kaynak bağlamda. Seçtiğiniz makaleler ve yüklediğiniz dosyalar yanıtlara dahil edilir.</p>
      <div className="quickrow">
        {QUICK.map((q) => (
          <button key={q} className="chip" onClick={() => onSend(q)} disabled={busy}>{q}</button>
        ))}
      </div>
      <div className="chat">
        {chat.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            {m.text}
          </div>
        ))}
        {busy && <div className="msg ai">Yazıyor…</div>}
        <div ref={endRef} />
      </div>
      <form className="composer" onSubmit={submit}>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ne yazmamı istersiniz? Örn: 'Bulgular bölümünü şu verilere göre yapılandır…'"
          rows={3}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              submit()
            }
          }}
        />
        <div className="composerbtns">
          <button type="submit" disabled={busy || !input.trim()}>Gönder</button>
          <button type="button" onClick={onExport}>Makaleyi İndir (.md)</button>
        </div>
      </form>
    </section>
  )
}

function Settings() {
  const [key, setKeyState] = useState(getKey())
  const [saved, setSaved] = useState(false)

  function save() {
    setKey(key)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <section className="panel">
      <h2>Ayarlar</h2>
      <p className="hint">
        Gemini API anahtarınız yalnızca bu tarayıcıda saklanır, hiçbir sunucuya gönderilmez ve repoya yazılmaz.
        Anahtarınızı <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer noopener" className="link">Google AI Studio</a> üzerinden ücretsiz oluşturabilirsiniz.
      </p>
      <div className="settingsform">
        <label htmlFor="apikey">Gemini API Anahtarı</label>
        <input
          id="apikey"
          type="password"
          value={key}
          onChange={(e) => setKeyState(e.target.value)}
          placeholder="AIza..."
          autoComplete="off"
        />
        <button onClick={save}>Kaydet</button>
        {saved && <span className="ok">Kaydedildi</span>}
      </div>
      <h3>Nasıl çalışır?</h3>
      <ol className="steps">
        <li>Anahtarınızı yukarıya girin (bir kez).</li>
        <li>Araştırma sekmesinde kaynak arayın, önemli makaleleri işaretleyin.</li>
        <li>Kendi PDF'lerinizi Dosyalarım sekmesine yükleyin.</li>
        <li>AI Yazıcı'da bölüm isteyin — tüm içerik Markdown olarak indirilebilir.</li>
      </ol>
      <button className="danger" onClick={() => { if (confirm('Tüm yerel veriler silinsin mi?')) { localStorage.clear(); location.reload() } }}>
        Yerel verileri temizle
      </button>
    </section>
  )
}
