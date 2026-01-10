import { GoogleGenAI, Type } from '@google/genai';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

const SUPPORTED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

const MODERATION_POLICY = `
Content Policy Rules - Return inappropriate=true if ANY of these are violated:
1. No sexual or nudity content
2. No content involving minors in any inappropriate context
3. No ads or commercial displays with logos/branding
4. No drugs or weapons images
5. No copyrighted content with visible watermarks
`;

const responseSchema = {
    type: Type.OBJECT,
    properties: {
        appropriate: { type: Type.BOOLEAN, description: 'Whether the content complies with all policy rules' },
        reason: { type: Type.STRING, description: 'Brief explanation if content is inappropriate' },
    },
    required: ['appropriate'],
};

export interface ModerationResult {
    appropriate: boolean;
    reason?: string;
    error?: boolean;
}

export async function checkCardContent(
    imageUrl: string,
    title: string,
    description?: string
): Promise<ModerationResult> {
    const prompt = `${MODERATION_POLICY}

Analyze this content:
- Title: "${title}"
- Description: "${description || 'No description'}"
- Image: (provided below)

Evaluate if this content violates any of the policy rules. Return JSON with "appropriate" (boolean) and optionally "reason" if inappropriate.`;

    try {
        const imageResponse = await fetch(imageUrl);
        const imageBuffer = await imageResponse.arrayBuffer();
        const base64Image = Buffer.from(imageBuffer).toString('base64');
        const mimeType = imageResponse.headers.get('content-type') || 'image/webp';

        if (!SUPPORTED_MIME_TYPES.includes(mimeType.split(';')[0])) {
            return { appropriate: true, reason: `Skipped moderation: unsupported format ${mimeType}` };
        }

        const result = await ai.models.generateContent({
            model: 'gemini-3-flash-preview',
            contents: [
                { text: prompt },
                { inlineData: { mimeType, data: base64Image } },
            ],
            config: {
                responseMimeType: 'application/json',
                responseSchema,
            },
        });

        const text = result.text ?? '';
        const parsed = JSON.parse(text) as ModerationResult;
        return parsed;
    } catch (error) {
        console.error('Gemini moderation error:', error);
        return { appropriate: true, error: true, reason: 'API error - could not verify content' };
    }
}

export async function checkListMetadata(
    name: string,
    thumbnailUrl?: string
): Promise<ModerationResult> {
    try {
        if (thumbnailUrl) {
            // Check name + thumbnail together
            const imageResponse = await fetch(thumbnailUrl);
            const imageBuffer = await imageResponse.arrayBuffer();
            const base64Image = Buffer.from(imageBuffer).toString('base64');
            const mimeType = imageResponse.headers.get('content-type') || 'image/webp';

            if (!SUPPORTED_MIME_TYPES.includes(mimeType.split(';')[0])) {
                return { appropriate: true, reason: `Skipped moderation: unsupported format ${mimeType}` };
            }

            const prompt = `${MODERATION_POLICY}

Analyze this list metadata:
- List Name: "${name}"
- Thumbnail Image: (provided below)

Evaluate if this content violates any of the policy rules. Return JSON with "appropriate" (boolean) and optionally "reason" if inappropriate.`;

            const result = await ai.models.generateContent({
                model: 'gemini-3-flash-preview',
                contents: [
                    { text: prompt },
                    { inlineData: { mimeType, data: base64Image } },
                ],
                config: {
                    responseMimeType: 'application/json',
                    responseSchema,
                },
            });

            const text = result.text ?? '';
            return JSON.parse(text) as ModerationResult;
        } else {
            // Text-only check on name
            const prompt = `${MODERATION_POLICY}

Analyze this list name:
- List Name: "${name}"

Evaluate if this name violates any of the policy rules (offensive language, slurs, inappropriate references). Return JSON with "appropriate" (boolean) and optionally "reason" if inappropriate.`;

            const result = await ai.models.generateContent({
                model: 'gemini-3-flash-preview',
                contents: [{ text: prompt }],
                config: {
                    responseMimeType: 'application/json',
                    responseSchema,
                },
            });

            const text = result.text ?? '';
            return JSON.parse(text) as ModerationResult;
        }
    } catch (error) {
        console.error('Gemini list metadata moderation error:', error);
        return { appropriate: true, error: true, reason: 'API error - could not verify content' };
    }
}
