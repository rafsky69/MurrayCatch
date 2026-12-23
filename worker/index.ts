interface Env {
  GEMINI_API_KEY?: string
  ASSETS: { fetch: (request: Request) => Promise<Response> }
}

const speciesIds = [
  'murray_cod',
  'golden_perch',
  'silver_perch',
  'freshwater_catfish',
  'murray_crayfish',
  'trout_cod',
  'macquarie_perch',
  'river_blackfish',
  'brown_trout',
  'rainbow_trout',
  'european_carp',
  'redfin',
  'goldfish',
]

function jsonResponse(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  })
}

async function identifyFish(request: Request, env: Env) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Use POST to identify an image.' }, 405)
  }
  if (!env.GEMINI_API_KEY) {
    return jsonResponse({ error: 'Identification service is not configured. Use the offline guide or a sample.' }, 503)
  }

  let image: unknown
  let mimeType: unknown
  try {
    const body = await request.json() as { image?: unknown; mimeType?: unknown }
    image = body.image
    mimeType = body.mimeType
  } catch {
    return jsonResponse({ error: 'The request body must be valid JSON.' }, 400)
  }

  if (
    typeof image !== 'string'
    || image.length > 8_000_000
    || !/^[A-Za-z0-9+/]+={0,2}$/.test(image)
    || typeof mimeType !== 'string'
    || !['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)
  ) {
    return jsonResponse({ error: 'Provide a compressed JPEG, PNG or WebP image.' }, 400)
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              {
                text: `Identify the most likely fish species in this photo from the Murray-Darling Basin.
Return only valid JSON matching the provided schema. Use the exact species ID from the enum.
If the photo is unclear, choose the most likely species and set confidence low. Do not infer legal rules.`,
              },
              { inline_data: { mime_type: mimeType, data: image } },
            ],
          }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: 'OBJECT',
              properties: {
                speciesId: { type: 'STRING', enum: speciesIds },
                confidence: { type: 'NUMBER' },
                identificationNotes: { type: 'STRING' },
              },
              required: ['speciesId', 'confidence', 'identificationNotes'],
            },
          },
        }),
      },
    )

    if (!response.ok) {
      return jsonResponse({ error: 'Fish identification is temporarily unavailable.' }, 502)
    }
    const payload = await response.json() as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
    }
    const text = payload.candidates?.[0]?.content?.parts?.find((part) => part.text)?.text
    if (!text) return jsonResponse({ error: 'No fish identification was returned.' }, 502)
    const result = JSON.parse(text) as { speciesId?: string; confidence?: number; identificationNotes?: string }
    if (
      typeof result.speciesId !== 'string'
      || !speciesIds.includes(result.speciesId)
      || typeof result.confidence !== 'number'
      || !Number.isFinite(result.confidence)
      || result.confidence < 0
      || result.confidence > 1
      || typeof result.identificationNotes !== 'string'
    ) {
      return jsonResponse({ error: 'The identification response was invalid.' }, 502)
    }
    return jsonResponse(result)
  } catch {
    return jsonResponse({ error: 'Fish identification is temporarily unavailable.' }, 502)
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname === '/api/identify-fish') return identifyFish(request, env)
    return env.ASSETS.fetch(request)
  },
}
