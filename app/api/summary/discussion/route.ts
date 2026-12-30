import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { InferenceClient } from "@huggingface/inference";


const AI_TOKEN = process.env.HUGGING_FACE_TOKEN;
const API_URL = "https://api.football-data.org/v4/competitions/PL/standings";

const API_TOKEN = process.env.API_TOKEN;

//api/summary/discussions
//Returns an AI summary 
export async function GET(request:NextRequest) {
    try{
        const currentDate = new Date();
        const lastSummary = await prisma.post.findFirst({
            where: { isSummary: true },
            orderBy: { createdAt: "desc" }
        });
        //Checks if a summary post was already made.
        const sevenDaysAgo = new Date();
        if (lastSummary) {
            const lastCreated = new Date(lastSummary.createdAt);
            sevenDaysAgo.setDate(currentDate.getDate() - 7);

            // If last summary is less than 7 days old, return it instead of creating a new one
            if (lastCreated > sevenDaysAgo) {
                return NextResponse.json(lastSummary);
            }
        }
        const response = await fetch(API_URL, {
        headers: { "X-Auth-Token": API_TOKEN as string}
        });

        if (!response.ok) {
            throw new Error(`HTTP Error: ${response.status}`);
        }

        const data = await response.json();
        const standingsData = data.standings[0].table;
        
        const daysAgo = new Date();
        daysAgo.setDate(currentDate.getDate() - 2);

        const daysAhead = new Date();
        daysAhead.setDate(currentDate.getDate() + 2);

        // Find recent matches (within 2 days (before and ahead))
        const matches = await prisma.match.findMany({
            where: {
                utcDate: {
                    gte: daysAgo,
                    lte: daysAhead
                }
            },
            include: {
                homeTeam:true,
                awayTeam:true,
                threads: {
                    include: {
                        posts: {
                            include: {
                                author: true,
                                poll: {
                                    include: {
                                        author: true,
                                        options: true,
                                        replies: true
                                    }
                                },
                                replies: {
                                    include: {
                                        author: true
                                    }
                                }
                            }
                        }
                    }
                }
            }
        });

        let summaryText = "Recent and Upcoming Matches\n";
 
        for (const match of matches) {
            const matchDate = new Date(match.utcDate).toDateString();

            summaryText += `Matchday ${match.matchday}\n`;
            summaryText += `${match.homeTeam.name} vs ${match.awayTeam.name}\n`;
            summaryText += `Score: ${match.score ?? "Not played yet"}\n`;
            summaryText += `Date: ${matchDate}\n`;
            summaryText += `Stage: ${match.stage}\n\n`;

            if (!match.threads) continue;
            for (const thread of match.threads){
                if (!thread.posts) continue;
                summaryText += `Match Discussion\n`;
                summaryText += buildTextMessage(thread.posts);
            }
        } 
        summaryText += "Current Premier League Standings (Top 10)\n\n";

        //Adds top 5 teams in Standing to the summary text
        for (let i = 0; i < 5 && i < standingsData.length; i++) {
            const team = standingsData[i];

            summaryText += `${team.position}. ${team.team.name} (${team.team.tla})\n`;
            summaryText += `Points: ${team.points}, Played: ${team.playedGames}\n`;
            summaryText += `Record: ${team.won}W-${team.draw}D-${team.lost}L\n`;
            summaryText += `Goals: ${team.goalsFor} scored, ${team.goalsAgainst} conceded\n`;
            summaryText += `Goal Difference: ${team.goalDifference}\n\n`;
        }
        if (summaryText.length > 3000) summaryText = summaryText.slice(0, 3000);
        
        const client = new InferenceClient(AI_TOKEN);
        //uses Ai model to do a sentiment check
        const output = await client.summarization({
            model: "facebook/bart-large-cnn",
            inputs: summaryText,
            provider: "hf-inference",
            parameters: {
                max_length: 500,
                min_length:100,
            }
        });
        //Create/Updates the Summary Post
        if (lastSummary && new Date(lastSummary.createdAt) <= sevenDaysAgo) {
            // Update existing summary post
            const summaryPost = await prisma.post.update({
                where: { id: lastSummary.id },
                data: { text: output.summary_text, updatedAt: new Date() }
            });
            return NextResponse.json(summaryPost);
        } else if (!lastSummary) {
            // Create a new summary post if none exists
            const summaryPost = await prisma.post.create({
                data: { text: output.summary_text, authorId: 1, isSummary: true }
            });
            return NextResponse.json(summaryPost);
        }
        return NextResponse.json(lastSummary); 
        
    }catch(error){
        console.log(error);
        return NextResponse.json(
            { error: "Couldn't find Threads" },
            { status: 500 }
        );
    }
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