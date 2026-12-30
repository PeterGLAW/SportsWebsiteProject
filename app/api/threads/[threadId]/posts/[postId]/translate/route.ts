import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { InferenceClient } from "@huggingface/inference";


const AI_TOKEN = process.env.HUGGING_FACE_TOKEN;

// Reusable Prisma include for posts — controls how many levels of nested replies are fetched.
const postInclude = {
    author: true,
    versions: true,
    thread: { select: { isHidden: true } },
    replies: {
        include: {
            author: true,
            replies: {
                include: {
                    author: true,
                    replies: {
                        include: {
                            author: true,
                            replies: true // max depth: 4 levels
                        }
                    }
                }
            }
        }
    }
} as const;

//sentimentResult Example: [{"label":"neutral","score":0.9390127062797546},{"label":"positive","score":0.03213754668831825},{"label":"negative","score":0.028849657624959946}]
//api/threads/[threadId]/posts/[postId]/translate
//translate posts id under a certain Thread
export async function GET(request:NextRequest,{params}: {params: Promise<{ threadId: string,postId: string }>}) {
    try{
        const {threadId, postId} = await params;
        const id = Number(postId);
        const thread_id = Number(threadId);
        if (isNaN(id) || isNaN(thread_id)) {
            return NextResponse.json(
            { error: "Invalid post ID" },
            { status: 400 }
            );
        }

        const foundPost = await prisma.post.findUnique({
            where: { id: id, threadId: thread_id },
            include: postInclude
        });
        if (!foundPost || foundPost.isHidden || foundPost.thread?.isHidden){
            return NextResponse.json({ error: "Post not found" }, { status: 404 });
        }
        let translatedText = "";
        //When a post message is edited, change translateText to Null
        // == updated date(Avoids spam calls).
        if (!foundPost.translatedText){ // FIX THIS HERE
            let text = foundPost.text;
            const client = new InferenceClient(AI_TOKEN);

            //Uses a AI model to detect what the language is
            const languageDetectoutput = await client.textClassification({
                model: "papluca/xlm-roberta-base-language-detection",
                inputs: text,
                provider: "hf-inference",
            });

            const detectedLang = languageDetectoutput[0].label;

            const langMap : Record<string, string>= {
            en: "en_XX",
            fr: "fr_XX",
            es: "es_XX",
            de: "de_DE",
            it: "it_IT",
            ru: "ru_RU",
            zh: "zh_CN",
            ar: "ar_AR",
            pt: "pt_XX",
            ur: "ur_PK",
            ja: "ja_XX",
            tr: "tr_TR",
            nl: "nl_XX",
            pl: "pl_PL",
            sw: "sw_KE",
            th: "th_TH",
            };

            const srcLang = langMap[detectedLang] ?? "en_XX";
            if (srcLang === "en_XX"){
                const translatedPost = await prisma.post.update({
                    where: { id: foundPost.id },
                    data: { translatedText: foundPost.text },
                    include: postInclude
                });
                return NextResponse.json(translatedPost);
            }

            // Uses AI model to translate the text
            const output = await client.translation({
                model: "facebook/mbart-large-50-many-to-many-mmt",
                inputs: text,
                provider: "hf-inference",
                parameters:{
                    src_lang:srcLang,
                    tgt_lang:"en_XX",
                }
            });
        
            const translations = Array.isArray(output) ? output : [output];
    
            translatedText = (translations[0] as { translation_text: string }).translation_text;
            const translatedPost = await prisma.post.update({
                where: { id: foundPost.id },
                data: { translatedText: translatedText },
                include: postInclude
            });
            return NextResponse.json(translatedPost);
        }
        return NextResponse.json(foundPost);

    }catch(error){
        console.log(error);
        return NextResponse.json(
            { error: "Couldn't find Post to translate" },
            { status: 500 }
        );
    }
}
