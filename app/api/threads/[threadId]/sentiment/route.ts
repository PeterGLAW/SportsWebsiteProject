import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { InferenceClient } from "@huggingface/inference";


const AI_TOKEN = process.env.HUGGING_FACE_TOKEN;

type SentimentResult = {
  label: string;
  score: number;
};
//sentimentResult Example: [{"label":"neutral","score":0.9390127062797546},{"label":"positive","score":0.03213754668831825},{"label":"negative","score":0.028849657624959946}]
//api/threads/[id]/sentiment
//Returns Thread with sentiment analysis
export async function GET(request:NextRequest,{params}: {params: Promise<{ threadId: string }>}) {
    try{
        const {threadId} = await params;
        const threadId_2 = Number(threadId);
        if (isNaN(threadId_2)) {
            return NextResponse.json(
            { error: "Invalid thread ID" },
            { status: 400 }
            );
        }

        const foundThread = await prisma.thread.findUnique({
            where: { id: threadId_2 },
            include: {
                posts: {
                where: { isHidden: false },
                include: {
                    author: true,
                    replies: {
                    where: { isHidden: false },
                    include: {
                        author: true,
                        poll: {
                        include: {
                            author: true,
                            options: true,
                            replies: { include: { author: true } },
                        },
                        },
                    },
                    },
                    poll: {
                    include: {
                        author: true,
                        options: true,
                        replies: { include: { author: true } },
                    },
                    },
                },
                },
                author: true,
                polls:{
                    include:{
                        author:true,
                        options:true,
                        replies: {
                            include: {
                                author: {
                                    select: { id: true, username: true, avatarUrl: true }
                                },
                                replies: {
                                    include: {
                                        author: {
                                            select: { id: true, username: true, avatarUrl: true }
                                        }
                                    }
                                }
                            }
                        },
                    }
                }
            },
        });
        if (!foundThread || foundThread.isHidden){
            return NextResponse.json({ error: "Thread not found" }, { status: 404 });
        }
        //When a new post is added, change the sentiment to null, so it will
        // recall AI model to check if sentiment changed (Avoids spam calls).
        if (!foundThread.sentiment){
            let text = "Title:" + foundThread?.title+"\n";
            
            text += buildTextMessage(foundThread!.posts);
            
        
            if (!text) {
                return NextResponse.json({ error: "Missing text" },{status:400});
            }
            const client = new InferenceClient(AI_TOKEN);
            //uses Ai model to do a sentiment check
            const output = await client.textClassification({
                model: "cardiffnlp/twitter-roberta-base-sentiment-latest",
                inputs: text,
                provider: "hf-inference",
            });
            
            const label = sentiment_check(output);
            

            //Updates sentiment
            if (label === "neutral"){
                foundThread.sentiment="NEUTRAL";
                await prisma.thread.update({
                    where: {id: foundThread.id},
                    data: {sentiment: "NEUTRAL"},
            });
            }
            if (label === "negative"){
                foundThread.sentiment="NEGATIVE";
                await prisma.thread.update({
                    where: {id: foundThread.id},
                    data: {sentiment: "NEGATIVE"},
            });
            }
            if (label === "positive"){
                foundThread.sentiment="POSITIVE";
                await prisma.thread.update({
                    where: {id: foundThread.id},
                    data: {sentiment: "POSITIVE"},
            });
            }
        }
        return NextResponse.json(foundThread);

    }catch(error){
        console.log(error);
        return NextResponse.json(
            { error: "Couldn't find Threads" },
            { status: 500 }
        );
    }
}

function sentiment_check(output:SentimentResult[]):string{
    let maxValue = output[0].score;
    let maxLabel = output[0].label;
    for (let i =0;i<output.length;i++){
        if (output[i].score>maxValue){
            maxValue=output[i].score;
            maxLabel=output[i].label;
        }
    }
    return maxLabel;
}
//Recursive function that reads all messages in posts and its replies
function buildTextMessage(posts: any[], parentId: number | null = null, depth = 0): string {
    let result = "";

    const children = posts.filter(p => p.parentId === parentId);

    for (const post of children) {
        const indent = "  ".repeat(depth);
        result += `Author: ${post.author.username}\n`;
        result += `${indent}Text: ${post.text}\n\n`;

        if (post.poll) {
            result += `Poll Question: ${post.poll.question}\n`;
            result += `${indent}Poll Author: ${post.poll.author.username}\n`;

            for (const option of post.poll.options) {
                result += `${indent}- ${option.option} (${option.votes} votes)\n`;
            }

            result += `\n`;

            if (post.poll.replies && post.poll.replies.length > 0) {
                result += buildTextMessage(post.poll.replies, post.id, depth + 1);
            }
        }

        result += "\n";
        if (post.replies && post.replies.length > 0) {
            result += buildTextMessage(post.replies, post.id, depth + 1);
        }
    }

    return result;
}