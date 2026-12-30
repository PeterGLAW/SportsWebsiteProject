import { prisma } from "@/prisma/db";
import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/utils/middleware";

//GET /api/threads?type=TEAM
//GET /api/threads?team={team.id}
//GET /api/threads?team={team.id}
//GET /api/threads?match={match.id}
//GET /api/threads?user={user.id}
//GET /api/threads?title=title
//GET /api/threads?tags=tag1,tag2,...
export async function GET(request:NextRequest) {

    try{
        const {searchParams} = new URL(request.url);

        const currentDate = new Date();
        const where: any = {
            createdAt: {lte: currentDate},
            closeAt: {gte: currentDate},
            type:"MATCH", //Defaults to only showing Match Threads
            isHidden: false, // Never surface admin-hidden threads to regular users
        }
        //Search parameters
        if (searchParams.has("type")) {
            if (["GENERAL", "MATCH", "TEAM"].includes(searchParams.get("type") as string)){
                where.type = searchParams.get("type");
            }
        }
        if (searchParams.has("team")){ 
            if (!isNaN(Number(searchParams.get("team")))){
                where.teamId = Number(searchParams.get("team"));
            }
        }
        if (searchParams.has("match")) {
            if (!isNaN(Number(searchParams.get("match")))){
                where.matchId = Number(searchParams.get("match"));
            }
        }
        if (searchParams.has("user")) {
            if (!isNaN(Number(searchParams.get("user")))){
                where.authorId = Number(searchParams.get("user"));
            }
        }if (searchParams.has("title")) {
            where.title = { contains: searchParams.get("title")!};
        }
        if (searchParams.has("tags")) {
            const tagParam =decodeURIComponent(searchParams.get("tags")!);
            const tags = tagParam.split(",").map(t => t.trim()); 
            where.AND = tags.map(t => ({
                tags: { some: { name: t } }
            }));
        }
        if (searchParams.has("author")) {
            where.author = {
                username: { contains: searchParams.get("author")! }
            };
        }
        const threads = await prisma.thread.findMany({
            where,
            orderBy: { createdAt: "asc" },     
            include: {
                tags: true,
                posts: {
                    include: {
                    author: true
                    },
                },
                author:true,
            }     
        });

        
        return NextResponse.json(threads);

        
    }catch(error){
        return NextResponse.json(
            { error: "Couldn't find Threads" },
            { status: 500 }
            );
        }
}


export const POST = withAuth(async (request, user) => {
    type CreateThreadBody = {
        title: string
        text: string
        tags?: string[]
        type?: "GENERAL" | "TEAM"
        teamId?: number
    }

    try {
        const body: CreateThreadBody = await request.json();

        const title = body.title;
        const text = body.text;
        const type = body.type || "GENERAL";
        const teamId = body.teamId;

        if (!title || !text) {
            return NextResponse.json(
                { error: "Title and text are required" },
                { status: 400 }
            );
        }

        // Clean tags (lowercase)
        const tags: string[] = Array.isArray(body.tags)
            ? [...new Set(body.tags.map((t: string) => t.toLowerCase().trim()))]
            : [];

        const close = new Date();
        close.setFullYear(close.getFullYear() + 1); 

        // Create thread
        const thread = await prisma.thread.create({
            data: {
                title: title,
                authorId: user.userId,
                type: type,
                teamId: type === "TEAM" ? teamId : null,
                closeAt: close,

                tags: {
                connectOrCreate: tags.map((tag: string) => ({
                    where: { name: tag },
                    create: { name: tag }
                }))
                }
            }
        });

    // Create main post
    const post = await prisma.post.create({
        data: {
            text: text,
            authorId: user.userId,
            threadId: thread.id
        }
    });

    // Save mainPostId in thread
    const updatedThread = await prisma.thread.update({
        where: { id: thread.id },
        data: {
            mainPostId: post.id
        },
        include: {
            tags: true,
            mainPost: true
        }
    });

    return NextResponse.json(updatedThread, { status: 201 });

    } catch (error) {
        console.log(error)
        return NextResponse.json(
            { error: "Couldn't create thread" },
            { status: 500 }
        );
    }

});
