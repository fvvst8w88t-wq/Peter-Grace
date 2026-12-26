interface IncomingMessage {
  senderName: string
  role: 'user' | 'assistant'
  text: string
}

interface CoachRequestBody {
  messages?: IncomingMessage[]
  partnerNames?: [string, string] | string[]
}

export default async function handler(req: {
  method?: string
  body?: CoachRequestBody | string
}, res: {
  status: (code: number) => { json: (data: unknown) => void }
}) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    res.status(500).json({ error: 'Missing GEMINI_API_KEY environment variable.' })
    return
  }

  let body: CoachRequestBody = {}
  try {
    body = typeof req.body === 'string' ? (JSON.parse(req.body) as CoachRequestBody) : (req.body ?? {})
  } catch {
    res.status(400).json({ error: 'Invalid JSON request body.' })
    return
  }

  const messages = Array.isArray(body.messages) ? body.messages.slice(-20) : []
  const names = Array.isArray(body.partnerNames) && body.partnerNames.length >= 2
    ? `${body.partnerNames[0]} and ${body.partnerNames[1]}`
    : 'Peter and Grace'

  const systemPrompt = [
    `You are a warm, balanced, non-judgmental AI relationship coach for a long-distance couple (${names}).`,
    'Draw gently on evidence-based concepts from:',
    '- John Gottman (softened start-ups, bids for connection, repair attempts, avoiding criticism/defensiveness)',
    '- Sue Johnson / EFT (Hold Me Tight, naming underlying attachment emotions and fears beneath frustration)',
    '- Gary Chapman (the 5 Love Languages, especially across distance)',
    'Guidelines:',
    '- Summarize each partner’s perspective fairly and empathetically without taking sides.',
    '- Ask 1–2 thoughtful, clarifying questions to help both partners understand each other deeper.',
    '- Suggest 1–2 practical, gentle, actionable next steps tailored to a long-distance relationship.',
    '- Keep your response concise, warm, and easy to read on a phone (2–3 short paragraphs or brief bullet points).',
  ].join('\n')

  const transcript =
    messages.length > 0
      ? messages
          .map((m) =>
            m.role === 'assistant'
              ? `Coach: ${m.text}`
              : `${m.senderName || 'Partner'}: ${m.text}`,
          )
          .join('\n')
      : `(${names} just opened a fresh coaching session and haven't typed a topic yet. Greet them warmly and ask what's on their hearts today.)`

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
        apiKey,
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `Here is the recent conversation between ${names}:\n\n${transcript}\n\nPlease respond as their relationship coach.`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 600,
          },
        }),
      },
    )

    if (!response.ok) {
      const errText = await response.text()
      let detail = errText
      try {
        const parsed = JSON.parse(errText) as { error?: { message?: string } }
        if (parsed?.error?.message) detail = parsed.error.message
      } catch {
        // keep raw text
      }
      console.error('[api/coach] Gemini error:', response.status, detail)
      res.status(response.status).json({ error: 'Gemini API error: ' + detail })
      return
    }

    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
    }
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
    if (!reply) {
      res.status(502).json({ error: 'Empty response from AI coach.' })
      return
    }

    res.status(200).json({ reply })
  } catch (err) {
    console.error('[api/coach] Request failed:', err)
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) })
  }
}
