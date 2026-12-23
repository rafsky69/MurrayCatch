import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  Camera,
  CheckCircle2,
  Fish,
  ImagePlus,
  Info,
  Leaf,
  LoaderCircle,
  MapPin,
  Navigation,
  Ruler,
  Search,
  ShieldAlert,
  Utensils,
  WifiOff,
  X,
} from 'lucide-react'
import {
  getSeasonStatus,
  jurisdictions,
  murrayFishRules,
  speciesById,
  type FishSpecies,
  type Jurisdiction,
} from './data/murrayFishRules'

type Page = 'scan' | 'guide' | 'safety'
type Identification = { speciesId: string; confidence?: number; identificationNotes?: string; sample?: boolean }

const sampleFish = [
  { id: 'murray_cod', label: 'Murray Cod' },
  { id: 'golden_perch', label: 'Golden Perch' },
  { id: 'european_carp', label: 'Carp' },
  { id: 'redfin', label: 'Redfin' },
]
const eatingRatingLabels: Record<FishSpecies['eatingRating'], string> = {
  GREAT_EATING: 'Great eating, if legally kept',
  SAFE_WITH_PREP: 'Safe with preparation, if legally kept',
  DO_NOT_KEEP_PROTECTED: 'Do not keep where protected',
  NOT_RECOMMENDED: 'Not recommended for eating',
}

async function compressImage(file: File): Promise<{ image: string; mimeType: string; preview: string }> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('This browser could not prepare the photo. Try another image.')
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => result ? resolve(result) : reject(new Error('Could not compress this photo.')), 'image/jpeg', 0.8)
  })
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
  }
  return { image: btoa(binary), mimeType: 'image/jpeg', preview: URL.createObjectURL(blob) }
}

function ruleBanner(
  fish: FishSpecies,
  jurisdiction: Jurisdiction,
  waterType: 'river' | 'listed_lake',
  date: Date,
  confidence?: number,
) {
  const fishRule = fish.rules[jurisdiction]
  if (typeof confidence === 'number' && confidence < 0.6) {
    return { kind: 'neutral', label: 'UNCERTAIN ID — CHECK MANUALLY' }
  }
  if (fishRule.type === 'NOXIOUS_PEST') return { kind: 'pest', label: 'PEST SPECIES — DO NOT RETURN ALIVE' }
  if (fishRule.type === 'PROTECTED') return { kind: 'protected', label: 'PROTECTED — RELEASE IMMEDIATELY' }
  if (getSeasonStatus(fish, jurisdiction, date, waterType).closed) return { kind: 'protected', label: 'CLOSED SEASON — RELEASE' }
  return { kind: 'legal', label: 'LEGAL TO KEEP — CHECK SIZE' }
}

function App() {
  const [page, setPage] = useState<Page>('scan')
  const [jurisdiction, setJurisdiction] = useState<Jurisdiction>('NSW_VIC_MURRAY')
  const [waterType, setWaterType] = useState<'river' | 'listed_lake'>('river')
  const [today, setToday] = useState(() => new Date())
  const [identification, setIdentification] = useState<Identification | null>(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [search, setSearch] = useState('')
  const [showPicker, setShowPicker] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [online, setOnline] = useState(navigator.onLine)
  const fileInput = useRef<HTMLInputElement>(null)
  const cameraInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const updateOnline = () => setOnline(navigator.onLine)
    window.addEventListener('online', updateOnline)
    window.addEventListener('offline', updateOnline)
    return () => {
      window.removeEventListener('online', updateOnline)
      window.removeEventListener('offline', updateOnline)
    }
  }, [])
  useEffect(() => {
    const timer = window.setInterval(() => setToday(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const selectedFish = identification ? speciesById[identification.speciesId] : undefined
  const filteredFish = useMemo(() => {
    const term = search.trim().toLocaleLowerCase()
    if (!term) return murrayFishRules
    return murrayFishRules.filter((fish) =>
      [fish.name, ...fish.alternateNames, fish.category].some((value) => value.toLocaleLowerCase().includes(term)),
    )
  }, [search])

  const identifyImage = async (file?: File) => {
    if (!file) return
    setError('')
    setNotice('')
    setIdentification(null)
    setShowPicker(false)
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setLoading(true)
    try {
      const compressed = await compressImage(file)
      setPreviewUrl(compressed.preview)
      if (!navigator.onLine) {
        setNotice('You’re offline. Photo identification needs a connection, but the fish guide and quick sample tests are ready below.')
        return
      }
      const response = await fetch('/api/identify-fish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: compressed.image, mimeType: compressed.mimeType }),
      })
      if (!response.ok) {
        const body = await response.json().catch(() => ({})) as { error?: string }
        throw new Error(body.error || 'Identification is unavailable. Use a sample or choose a fish from the guide.')
      }
      const result = await response.json() as { speciesId?: string; confidence?: number; identificationNotes?: string }
      if (!result.speciesId || !speciesById[result.speciesId]) {
        throw new Error('Could not confirm a species. Use the field guide to choose it manually.')
      }
      setIdentification({
        speciesId: result.speciesId,
        confidence: result.confidence,
        identificationNotes: result.identificationNotes,
      })
    } catch (caught) {
      setNotice('Offline mode is ready: browse all 13 species or try a quick sample without a connection.')
      setError(caught instanceof Error ? caught.message : 'Could not identify this photo.')
    } finally {
      setLoading(false)
      if (cameraInput.current) cameraInput.current.value = ''
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const chooseSpecies = (speciesId: string, sample = false) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setIdentification({ speciesId, sample })
    setShowPicker(false)
    setError('')
    setNotice('')
    setPreviewUrl('')
    setPage('scan')
  }

  const detectJurisdiction = () => {
    setError('')
    if (!navigator.geolocation) {
      setError('Location is not available in this browser. Choose your region above.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const region: Jurisdiction = coords.longitude < 141
          ? 'SA_MURRAY'
          : coords.latitude > -35.2
            ? 'NSW_VIC_MURRAY'
            : 'VIC_TRIBS_LAKES'
        setJurisdiction(region)
        if (region !== 'VIC_TRIBS_LAKES') setWaterType('river')
        setNotice(`Approximate location set to ${jurisdictions[region].label}. Please confirm your local water.`)
      },
      () => setError('Location permission was unavailable. Choose your region manually.'),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    )
  }

  const sampleClick = (speciesId: string) => chooseSpecies(speciesId, true)
  const banner = selectedFish ? ruleBanner(selectedFish, jurisdiction, waterType, today, identification?.confidence) : undefined
  const selectedRule = selectedFish?.rules[jurisdiction]
  const season = selectedFish ? getSeasonStatus(selectedFish, jurisdiction, today, waterType) : undefined

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-row">
            <div className="brand-lockup">
              <span className="brand-mark"><Fish size={23} strokeWidth={2.2} /></span>
              <span>
                <span className="brand-name block">MurrayCatch AI</span>
                <span className="brand-subtitle block">Know your catch</span>
              </span>
            </div>
            <span className="offline-indicator">
              {online ? <CheckCircle2 size={13} /> : <WifiOff size={13} />}
              {online ? 'OFFLINE READY' : 'OFFLINE MODE'}
            </span>
          </div>
          <div className="region-control" aria-label="Fishing region">
            {(Object.entries(jurisdictions) as [Jurisdiction, typeof jurisdictions[Jurisdiction]][]).map(([key, region]) => (
              <button
                type="button"
                key={key}
                className={`region-button ${jurisdiction === key ? 'active' : ''}`}
                aria-pressed={jurisdiction === key}
                onClick={() => { setJurisdiction(key); if (key !== 'VIC_TRIBS_LAKES') setWaterType('river'); setNotice('') }}
              >
                {region.label}
              </button>
            ))}
          </div>
          <button type="button" className="geo-button" onClick={detectJurisdiction}>
            <Navigation size={14} /> Auto-detect approximate region
          </button>
          {jurisdiction === 'VIC_TRIBS_LAKES' && (
            <div className="mt-2 flex gap-2" aria-label="Fishing water type">
              <button type="button" className={`sample-pill ${waterType === 'river' ? '!border-emerald-800 !bg-emerald-50' : ''}`} aria-pressed={waterType === 'river'} onClick={() => setWaterType('river')}>River / stream</button>
              <button type="button" className={`sample-pill ${waterType === 'listed_lake' ? '!border-emerald-800 !bg-emerald-50' : ''}`} aria-pressed={waterType === 'listed_lake'} onClick={() => setWaterType('listed_lake')}>Listed stocked lake</button>
            </div>
          )}
        </div>
      </header>

      <main className="page-wrap">
        {page === 'scan' && (
          <>
            <section className="hero">
              <div className="hero-kicker">Your Murray River field guide</div>
              <h1>Know your catch.<br />Fish with confidence.</h1>
              <p>Identify a fish, check the local rules and get practical safety advice — even out of range.</p>
              <Fish className="hero-fish" size={76} strokeWidth={1.1} aria-hidden="true" />
            </section>

            <div className="desktop-layout">
              <section>
                <div className="section-heading">
                  <div>
                    <h2>Scan your catch</h2>
                    <p>Take a photo or choose one from your phone.</p>
                  </div>
                </div>
                <div className="scan-card">
                  {previewUrl ? (
                    <img className="photo-preview" src={previewUrl} alt="Selected fish for identification" />
                  ) : (
                    <div className="upload-zone">
                      <span className="upload-icon"><ImagePlus size={22} /></span>
                      <span className="upload-title">Add a clear fish photo</span>
                      <span className="upload-hint">Keep the fish wet and show its whole body if you can.</span>
                      <div className="upload-actions">
                        <button className="primary-button" type="button" onClick={() => cameraInput.current?.click()}>
                          <Camera size={17} /> Take photo
                        </button>
                        <button className="secondary-button" type="button" onClick={() => fileInput.current?.click()}>
                          <ImagePlus size={16} /> Upload
                        </button>
                      </div>
                    </div>
                  )}
                  <input ref={cameraInput} hidden type="file" accept="image/*" capture="environment" onChange={(event) => void identifyImage(event.target.files?.[0])} />
                  <input ref={fileInput} hidden type="file" accept="image/*" onChange={(event) => void identifyImage(event.target.files?.[0])} />
                  {previewUrl && (
                    <div className="upload-actions">
                      <button className="primary-button" type="button" disabled={loading} onClick={() => fileInput.current?.click()}>
                        <ImagePlus size={16} /> Try another photo
                      </button>
                      <button className="secondary-button" type="button" onClick={() => { setPreviewUrl(''); setIdentification(null) }}>
                        <X size={15} /> Clear
                      </button>
                    </div>
                  )}
                  {loading && <p className="upload-hint mt-3 flex items-center justify-center gap-2"><LoaderCircle size={15} className="animate-spin" /> Checking your fish…</p>}
                  {error && <p className="toast" role="status">{error}</p>}
                  {notice && <p className="advice-copy mt-2" role="status">{notice}</p>}
                  <div className="sample-row">
                    <span className="sample-label">Quick sample</span>
                    {sampleFish.map((sample) => (
                      <button className="sample-pill" type="button" key={sample.id} onClick={() => sampleClick(sample.id)}>
                        {sample.label}
                      </button>
                    ))}
                  </div>
                </div>
                {selectedFish && selectedRule && banner && season && (
                  <section className="result-card" aria-live="polite">
                    <div className={`result-banner ${banner.kind}`}>
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/15">
                        {banner.kind === 'pest' ? <AlertTriangle size={21} /> : banner.kind === 'protected' ? <ShieldAlert size={21} /> : <CheckCircle2 size={21} />}
                      </span>
                      <div>
                        <div className="result-status">{banner.label}</div>
                        <h2 className="result-species">{selectedFish.name}</h2>
                      </div>
                    </div>
                    <div className="result-body">
                      <div className="result-meta">
                        {selectedRule.seasonType && (
                          <span className={`info-chip ${season.closed ? 'closed' : ''}`}>
                            <CalendarDays size={13} /> {season.label}
                          </span>
                        )}
                        {identification?.sample && <span className="info-chip"><Info size={13} /> DEMO SAMPLE</span>}
                        {typeof identification?.confidence === 'number' && (
                          <span className="info-chip"><CheckCircle2 size={13} /> AI match {Math.round(identification.confidence * 100)}%</span>
                        )}
                      </div>
                      {identification?.identificationNotes && <p className="advice-copy mb-3">{identification.identificationNotes}</p>}
                      {typeof identification?.confidence === 'number' && identification.confidence < 0.6 && (
                        <div className="advice-block warning">
                          <div className="advice-title"><AlertTriangle size={15} /> Uncertain identification</div>
                          <p className="advice-copy">The photo match is uncertain. Check the field marks and use “Wrong fish? Tap to switch” before relying on this result.</p>
                        </div>
                      )}
                      <div className="rules-grid">
                        <div className="rule-tile"><div className="rule-label">Size / rule</div><div className="rule-value">{selectedRule.description}</div></div>
                        <div className="rule-tile"><div className="rule-label">Daily bag</div><div className="rule-value">{selectedRule.bagLimit}</div></div>
                        <div className="rule-tile"><div className="rule-label">Season</div><div className="rule-value">{season.label.includes('LISTED') ? 'Open year-round in this listed stocked lake' : selectedRule.season}</div></div>
                        <div className="rule-tile"><div className="rule-label">Current zone</div><div className="rule-value">{jurisdictions[jurisdiction].shortLabel}</div></div>
                      </div>
                      <div className={`advice-block ${selectedRule.type === 'PROTECTED' || season.closed ? 'warning' : ''}`}>
                        <div className="advice-title"><Ruler size={15} /> Quick identification</div>
                        <p className="advice-copy">{selectedFish.summary} {selectedFish.markers}</p>
                        {selectedFish.lookalikes && <p className="advice-copy mt-2"><strong>Lookalike alert:</strong> {selectedFish.lookalikes}</p>}
                        {selectedRule.seasonException && <p className="advice-copy mt-2">{selectedRule.seasonException}</p>}
                      </div>
                      <div className={`advice-block ${selectedFish.eatingRating === 'DO_NOT_KEEP_PROTECTED' ? 'warning' : ''}`}>
                        <div className="advice-title"><Utensils size={15} /> Eating &amp; handling</div>
                        <p className="advice-copy mb-2"><strong>Table quality:</strong> {eatingRatingLabels[selectedFish.eatingRating]}</p>
                        <p className="advice-copy">{selectedFish.eatingAdvice}</p>
                        <p className="advice-copy mt-2">Always check current local rules and health alerts before keeping or eating fish.</p>
                      </div>
                      <button className="switcher" type="button" onClick={() => setShowPicker((value) => !value)}>
                        Wrong fish? Tap to switch
                      </button>
                      {showPicker && (
                        <div className="species-grid mt-3">
                          {murrayFishRules.map((fish) => (
                            <button className="species-card" type="button" key={fish.id} onClick={() => chooseSpecies(fish.id)}>
                              <span className="species-symbol"><Fish size={18} /></span>
                              <span className="species-name">{fish.name}</span>
                              <span className="species-tag">{fish.category}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>
                )}
              </section>

              <aside>
                <div className="section-heading">
                  <div>
                    <h2>Know your water</h2>
                    <p>{jurisdictions[jurisdiction].description}</p>
                  </div>
                </div>
                <div className="safety-card">
                  <div className="safety-heading"><MapPin size={18} className="text-emerald-800" /> Choose your local rules</div>
                  <p className="safety-copy">Select the river stretch or lake you are fishing. Auto-detect is approximate; tap the region above to correct it.</p>
                  <button type="button" className="geo-button" onClick={detectJurisdiction}>
                    <Navigation size={14} /> Use my approximate location
                  </button>
                  {jurisdiction === 'VIC_TRIBS_LAKES' && <p className="advice-copy mt-2">Select “Listed stocked lake” only where that water’s official rules specify the lake exception.</p>}
                </div>
                <div className="safety-card">
                  <div className="safety-heading"><Leaf size={18} className="text-emerald-800" /> Check algae alerts</div>
                  <p className="safety-copy">Never eat fish, yabbies or mussels from water under a red Blue-Green Algae alert. Check the latest advice for your waterway.</p>
                  <div className="water-links">
                    <a href="https://www.waternsw.com.au/water-quality/algae" target="_blank" rel="noreferrer">WaterNSW</a>
                    <a href="https://www.g-mwater.com.au/water-quality/algae" target="_blank" rel="noreferrer">Goulburn-Murray Water</a>
                    <a href="https://www.sawater.com.au/" target="_blank" rel="noreferrer">SA Water</a>
                    <a href="https://www.sahealth.sa.gov.au/wps/wcm/connect/public+content/sa+health+internet/public+health/water+quality/water+quality+alerts" target="_blank" rel="noreferrer">SA Health alerts</a>
                  </div>
                </div>
              </aside>
            </div>
          </>
        )}

        {page === 'guide' && (
          <>
            <div className="section-heading">
              <div>
                <h1 className="m-0 text-[27px] font-extrabold tracking-[-.05em]">All Murray fish</h1>
                <p>{murrayFishRules.length} species • Rules for {jurisdictions[jurisdiction].shortLabel}</p>
              </div>
            </div>
            <label className="search-box">
              <Search size={17} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search fish, alias or type" />
            </label>
            <div className="species-grid">
              {filteredFish.map((fish) => {
                const fishRule = fish.rules[jurisdiction]
                return (
                  <button className="species-card" type="button" key={fish.id} onClick={() => chooseSpecies(fish.id)}>
                    <span className="flex w-full items-start justify-between">
                      <span className="species-symbol"><Fish size={18} /></span>
                      {fishRule.type === 'PROTECTED' && <ShieldAlert size={15} className="text-red-700" aria-label="Protected" />}
                      {fishRule.type === 'NOXIOUS_PEST' && <AlertTriangle size={15} className="text-amber-700" aria-label="Introduced pest" />}
                    </span>
                    <span>
                      <span className="species-name block">{fish.name}</span>
                      <span className="species-tag block">{fish.category}</span>
                    </span>
                    <span className="mt-2 text-[10px] font-bold text-emerald-900">{fishRule.description}</span>
                  </button>
                )
              })}
            </div>
            {filteredFish.length === 0 && <p className="safety-copy mt-5 text-center">No matching fish. Try a different name.</p>}
            <p className="footer-note">Tap any fish for its complete rules card and safety advice.</p>
          </>
        )}

        {page === 'safety' && (
          <>
            <div className="section-heading">
              <div>
                <h1 className="m-0 text-[27px] font-extrabold tracking-[-.05em]">Safety on the river</h1>
                <p>Quick reminders before you keep or eat a catch.</p>
              </div>
            </div>
            <section className="safety-card">
              <div className="safety-heading"><AlertTriangle size={19} className="text-amber-700" /> Blue-Green Algae</div>
              <p className="safety-copy">Avoid contact with water under an algae alert. Never eat fish, yabbies or mussels from water with a red alert; toxins may accumulate in aquatic animals. Follow local health authority instructions.</p>
              <ul className="safety-list">
                <li><CheckCircle2 size={15} /> Look for posted warning signs and current waterway notices.</li>
                <li><CheckCircle2 size={15} /> Clean fish with safe water and avoid swallowing river water.</li>
                <li><CheckCircle2 size={15} /> Keep children and pets away from scums and discoloured water.</li>
              </ul>
              <div className="water-links">
                <a href="https://www.waternsw.com.au/water-quality/algae" target="_blank" rel="noreferrer">WaterNSW alerts</a>
                <a href="https://www.g-mwater.com.au/water-quality/algae" target="_blank" rel="noreferrer">GMW alerts</a>
                <a href="https://www.sawater.com.au/" target="_blank" rel="noreferrer">SA Water</a>
                <a href="https://www.sahealth.sa.gov.au/wps/wcm/connect/public+content/sa+health+internet/public+health/water+quality/water+quality+alerts" target="_blank" rel="noreferrer">SA Health alerts</a>
              </div>
            </section>
            <section className="safety-card">
              <div className="safety-heading"><Utensils size={19} className="text-emerald-800" /> Mercury &amp; eating fish</div>
              <p className="safety-copy">Large, long-lived predatory fish can contain more mercury. Follow current state health guidance, especially if pregnant, planning a pregnancy or feeding young children. Vary fish species and serving sizes; this app is not a health advisory.</p>
              <div className="water-links">
                <a href="https://www.foodstandards.gov.au/consumer/chemicals/mercury" target="_blank" rel="noreferrer">FSANZ mercury advice</a>
              </div>
            </section>
            <section className="safety-card">
              <div className="safety-heading"><Ruler size={19} className="text-emerald-800" /> Measure with care</div>
              <p className="safety-copy">Use a damp, flat brag mat. Measure from the tip of the snout to the end of the tail with the fish lying naturally. Measure crayfish carapace length as required. Release protected, undersized, oversized or out-of-season catches quickly and carefully.</p>
            </section>
            <section className="safety-card">
              <div className="safety-heading"><Info size={19} className="text-emerald-800" /> Rules can change</div>
              <p className="safety-copy">This field guide is an offline reference, not a legal determination. Rules can vary by water, fishing method and date. Verify the current official rules and signage before fishing.</p>
              <div className="water-links">
                <a href="https://www.dpi.nsw.gov.au/fishing/recreational" target="_blank" rel="noreferrer">NSW DPI</a>
                <a href="https://vfa.vic.gov.au/recreational-fishing/recreational-fishing-guide" target="_blank" rel="noreferrer">Victorian Fisheries</a>
                <a href="https://pir.sa.gov.au/fishing" target="_blank" rel="noreferrer">PIRSA</a>
              </div>
            </section>
          </>
        )}

        <p className="footer-note">Rules shown are a quick reference only. Confirm current regulations with the relevant fisheries authority before fishing.</p>
      </main>

      <nav className="bottom-nav" aria-label="Main navigation">
        <button type="button" className={`nav-item ${page === 'scan' ? 'active' : ''}`} onClick={() => setPage('scan')}>
          <Camera size={20} /> Scan Fish
        </button>
        <button type="button" className={`nav-item ${page === 'guide' ? 'active' : ''}`} onClick={() => setPage('guide')}>
          <BookOpen size={20} /> All Murray Fish
        </button>
        <button type="button" className={`nav-item ${page === 'safety' ? 'active' : ''}`} onClick={() => setPage('safety')}>
          <ShieldAlert size={20} /> Safety &amp; Algae
        </button>
      </nav>
    </div>
  )
}

export default App
