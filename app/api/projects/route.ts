import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const projects = await prisma.projects.findMany();

    return NextResponse.json(projects);
  } catch (error) {
    console.error("Failed to fetch projects:", error);

    return NextResponse.json(
      { error: "Failed to fetch projects" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const { name } = (await request.json()) as { name: string };

    if (!name || !name.trim()) {
      return NextResponse.json(
        { error: "Project name is required" },
        { status: 400 },
      );
    }

    const trimmedName = name.trim();

    const existing = await prisma.projects.findFirst({
      where: { name: trimmedName },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Project already exists" },
        { status: 409 },
      );
    }

    const newProject = await prisma.projects.create({
      data: { name: trimmedName },
    });

    return NextResponse.json(newProject, { status: 201 });
  } catch (error) {
    console.error("Failed to create project:", error);

    return NextResponse.json(
      { error: "Failed to create project" },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  try {
    const { oldName, newName } = (await request.json()) as {
      oldName: string;
      newName: string;
    };

    const trimmedNew = (newName ?? "").trim();

    if (!oldName || !trimmedNew) {
      return NextResponse.json(
        { error: "Old and new project names are required" },
        { status: 400 },
      );
    }

    if (!/^\d{4}(\s|$)/.test(trimmedNew)) {
      return NextResponse.json(
        { error: "Project name must start with a 4-digit year" },
        { status: 400 },
      );
    }

    const existing = await prisma.projects.findFirst({
      where: { name: oldName },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Project not found" },
        { status: 404 },
      );
    }

    if (trimmedNew !== oldName) {
      const duplicate = await prisma.projects.findFirst({
        where: { name: trimmedNew },
      });

      if (duplicate) {
        return NextResponse.json(
          { error: "Project already exists" },
          { status: 409 },
        );
      }
    }

    const [updated] = await prisma.$transaction([
      prisma.projects.update({
        where: { id: existing.id },
        data: { name: trimmedNew },
      }),
      prisma.parts.updateMany({
        where: { project: oldName },
        data: { project: trimmedNew },
      }),
    ]);

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Failed to rename project:", error);

    return NextResponse.json(
      { error: "Failed to rename project" },
      { status: 500 },
    );
  }
}

class ProjectHasPartsError extends Error { }
class ProjectNotFoundError extends Error { }

export async function DELETE(request: Request) {
  try {
    const { name } = (await request.json()) as { name: string };

    if (!name) {
      return NextResponse.json(
        { error: "Project name is required" },
        { status: 400 },
      );
    }

    await prisma.$transaction(async (tx) => {
      const project = await tx.projects.findFirst({ where: { name } });

      if (!project) throw new ProjectNotFoundError();

      const partCount = await tx.parts.count({ where: { project: name } });

      if (partCount > 0) throw new ProjectHasPartsError();

      await tx.projects.delete({ where: { id: project.id } });
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof ProjectNotFoundError) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    if (error instanceof ProjectHasPartsError) {
      return NextResponse.json(
        { error: "Cannot delete a project that has parts" },
        { status: 409 },
      );
    }

    console.error("Failed to delete project:", error);

    return NextResponse.json(
      { error: "Failed to delete project" },
      { status: 500 },
    );
  }
}
