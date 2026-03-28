export async function POST(request) {
  const CONCENTRATE_BASE_URL = process.env.CONCENTRATE_BASE_URL || 'https://api.concentrate.ai/v1';
  const CONCENTRATE_API_KEY = process.env.CONCENTRATE_API_KEY;

  try {
    const { messages, systemPrompt } = await request.json();
    const res = await fetch(`${CONCENTRATE_BASE_URL}/responses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${CONCENTRATE_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        instructions: systemPrompt,
        input: messages,
      }),
      signal: AbortSignal.timeout(25000),
    });

    if (!res.ok) {
      const errBody = await res.text();
      console.error('Concentrate API error:', res.status, errBody);
      return Response.json(
        { text: 'AI service temporarily unavailable.' },
        { status: 500 }
      );
    }

    const data = await res.json();
    const text = data.output?.[0]?.content?.[0]?.text || 'Unable to get response.';

    return Response.json({ text });
  } catch (error) {
    console.error('Chat API error:', error);
    return Response.json(
      { text: 'AI service temporarily unavailable. Please check your API key configuration.' },
      { status: 500 }
    );
  }
}
