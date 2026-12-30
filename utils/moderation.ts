type AutoFlagResult = {
    shouldFlag: boolean;
    reason: "TOXICITY" | "SPAM" | "INAPPROPRIATE" | "OTHER" | null;
    explanation: string | null;
};

const toxicKeywords = [
    "idiot",
    "stupid",
    "shut up",
    "moron",
    "loser"
];

const spamKeywords = [
    "buy now",
    "free money",
    "click here",
    "http://",
    "https://"
];

export function autoFlagPost(text: string): AutoFlagResult {
    const lower = text.toLowerCase();

    for (const word of toxicKeywords) {
        if (lower.includes(word)) {
            return {
                shouldFlag: true,
                reason: "TOXICITY",
                explanation: `Automatically flagged for possible toxic language: "${word}"`
            };
        }
    }

    for (const word of spamKeywords) {
        if (lower.includes(word)) {
            return {
                shouldFlag: true,
                reason: "SPAM",
                explanation: `Automatically flagged for possible spam: "${word}"`
            };
        }
    }

    if (text.length > 1000) {
        return {
            shouldFlag: true,
            reason: "OTHER",
            explanation: "Automatically flagged for unusually long content"
        };
    }

    return {
        shouldFlag: false,
        reason: null,
        explanation: null
    };
}