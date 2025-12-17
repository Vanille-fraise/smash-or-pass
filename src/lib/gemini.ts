import { GoogleGenerativeAI, SchemaType, Schema } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

const MODERATION_POLICY = `
Content Policy Rules - Return inappropriate=true if ANY of these are violated:
1. No sexual or nudity content
2. No content involving minors in any inappropriate context
3. No ads or commercial displays with logos/branding
4. No drugs or weapons images
5. No copyrighted content with visible watermarks
`;

const responseSchema: Schema = {
    type: SchemaType.OBJECT,
    properties: {
        appropriate: { type: SchemaType.BOOLEAN, description: 'Whether the content complies with all policy rules' },
        reason: { type: SchemaType.STRING, description: 'Brief explanation if content is inappropriate' },
    },
    required: ['appropriate'],
};

export interface ModerationResult {
    appropriate: boolean;
    reason?: string;
    error?: boolean; // Indicates API failure, not content moderation
}

export async function checkCardContent(
    imageUrl: string,
    title: string,
    description?: string
): Promise<ModerationResult> {
    const model = genAI.getGenerativeModel({
        model: 'gemini-2.5-flash',
        generationConfig: {
            responseMimeType: 'application/json',
            responseSchema,
        },
    });

    const prompt = `${MODERATION_POLICY}

Analyze this content:
- Title: "${title}"
- Description: "${description || 'No description'}"
- Image: (provided below)

Evaluate if this content violates any of the policy rules. Return JSON with "appropriate" (boolean) and optionally "reason" if inappropriate.`;

    try {
        // Fetch the image and convert to base64
        const imageResponse = await fetch(imageUrl);
        const imageBuffer = await imageResponse.arrayBuffer();
        const base64Image = Buffer.from(imageBuffer).toString('base64');
        const mimeType = imageResponse.headers.get('content-type') || 'image/webp';

        const result = await model.generateContent([
            prompt,
            {
                inlineData: {
                    mimeType,
                    data: base64Image,
                },
            },
        ]);

        const text = result.response.text();
        const parsed = JSON.parse(text) as ModerationResult;
        return parsed;
    } catch (error) {
        console.error('Gemini moderation error:', error);
        // Return error flag instead of marking as inappropriate
        // This allows the caller to handle API failures differently from actual moderation failures
        return { appropriate: true, error: true, reason: 'API error - could not verify content' };
    }
}
