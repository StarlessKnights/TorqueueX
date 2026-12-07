"use client";

import { useMemo, useState } from "react";
import { Check, Pencil, Settings, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { useMainStore } from "../stores/mainStore";
import { useActionStore } from "../stores/actionStore";

export default function ManageProjectsDialog() {
  const projects = useMainStore((state) => state.projects);
  const parts = useMainStore((state) => state.parts);

  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const partCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const part of parts) {
      if (part.project) counts[part.project] = (counts[part.project] ?? 0) + 1;
    }
    return counts;
  }, [parts]);

  const sorted = useMemo(
    () => [...projects].sort((a, b) => b.localeCompare(a)),
    [projects],
  );

  async function saveRename(oldName: string) {
    const newName = draft.trim();

    if (newName === oldName) {
      setEditing(null);
      return;
    }

    if (!/^\d{4}(\s|$)/.test(newName)) {
      toast.error("Project name must start with a 4-digit year");
      return;
    }

    setBusy(true);
    try {
      await useActionStore.getState().renameProject(oldName, newName);
      toast.success(`Renamed to "${newName}"`);
      setEditing(null);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to rename project",
      );
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete(name: string) {
    setBusy(true);
    try {
      await useActionStore.getState().deleteProject(name);
      toast.success(`Deleted "${name}"`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to delete project",
      );
    } finally {
      setBusy(false);
      setPendingDelete(null);
    }
  }

  return (
    <>
      <Dialog
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      >
        <DialogTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            title="Manage Projects"
            aria-label="Manage Projects"
          >
            <Settings className="h-4 w-4" />
          </Button>
        </DialogTrigger>
        <DialogContent className="max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Manage Projects</DialogTitle>
            <DialogDescription>
              Rename any project. Only projects with no parts can be deleted.
            </DialogDescription>
          </DialogHeader>
          <ul className="flex flex-col gap-2">
            {sorted.length === 0 && (
              <li className="text-sm text-muted-foreground">No projects yet.</li>
            )}
            {sorted.map((project) => {
              const count = partCounts[project] ?? 0;
              const isEditing = editing === project;

              return (
                <li key={project} className="flex items-center gap-2">
                  {isEditing ? (
                    <>
                      <Input
                        autoFocus
                        value={draft}
                        disabled={busy}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveRename(project);
                          if (e.key === "Escape") setEditing(null);
                        }}
                      />
                      <Button
                        size="icon-sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => saveRename(project)}
                        aria-label="Save name"
                      >
                        <Check />
                      </Button>
                      <Button
                        size="icon-sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => setEditing(null)}
                        aria-label="Cancel rename"
                      >
                        <X />
                      </Button>
                    </>
                  ) : (
                    <>
                      <span className="flex-1 truncate">{project}</span>
                      <span className="text-xs text-muted-foreground">
                        {count} {count === 1 ? "part" : "parts"}
                      </span>
                      <Button
                        size="icon-sm"
                        variant="outline"
                        onClick={() => {
                          setEditing(project);
                          setDraft(project);
                        }}
                        aria-label={`Rename ${project}`}
                      >
                        <Pencil />
                      </Button>
                      <span
                        title={
                          count > 0
                            ? "Can't delete a project that has parts"
                            : "Delete project"
                        }
                      >
                        <Button
                          size="icon-sm"
                          variant="outline"
                          disabled={count > 0 || busy}
                          onClick={() => setPendingDelete(project)}
                          aria-label={`Delete ${project}`}
                        >
                          <Trash2 />
                        </Button>
                      </span>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete project?</AlertDialogTitle>
            <AlertDialogDescription>
              Delete &quot;{pendingDelete}&quot;? This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(e) => {
                e.preventDefault();
                if (pendingDelete) confirmDelete(pendingDelete);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
