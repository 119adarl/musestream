"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Trash2, Loader2 } from "lucide-react";
import { useVisitorMemory } from "@/hooks/use-visitor-memory";

interface PreferencesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Bottom-sheet style dialog for viewing and editing visitor preferences.
 * All actions are in the bottom 40% of screen for thumb reach.
 */
export function PreferencesDialog({ open, onOpenChange }: PreferencesDialogProps) {
  const { preferences, loading, clearPreferences } = useVisitorMemory();
  const [isClearing, setIsClearing] = useState(false);

  const handleClear = async () => {
    if (!confirm("Are you sure you want to clear all preferences? This cannot be undone.")) {
      return;
    }

    setIsClearing(true);
    try {
      await clearPreferences();
      onOpenChange(false);
    } catch (err) {
      console.error("Error clearing preferences:", err);
      alert("Failed to clear preferences. Please try again.");
    } finally {
      setIsClearing(false);
    }
  };

  if (loading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          showCloseButton={false}
          className="!fixed !top-auto !left-0 !right-0 !bottom-0 !translate-x-0 !translate-y-0 !max-w-full rounded-t-2xl rounded-b-none"
        >
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-[var(--sage)]" />
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  const hasPreferences = preferences && (
    preferences.topics.length > 0 ||
    Object.keys(preferences.interests).length > 0
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="!fixed !top-auto !left-0 !right-0 !bottom-0 !translate-x-0 !translate-y-0 !max-w-full rounded-t-2xl rounded-b-none max-h-[85vh] overflow-y-auto safe-area-bottom"
      >
        {/* Drag handle hint */}
        <div className="flex justify-center pt-1 pb-2">
          <div className="w-10 h-1 rounded-full bg-muted-foreground/30" />
        </div>

        <DialogHeader className="text-left">
          <DialogTitle className="text-xl">Your Preferences</DialogTitle>
          <DialogDescription className="text-base">
            The guide learns your interests from your visits.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4 space-y-6">
          {!hasPreferences ? (
            <div className="text-center py-8 text-muted-foreground">
              <p className="text-base">No preferences learned yet.</p>
              <p className="text-sm mt-2">
                The guide will learn your interests as you explore museums.
              </p>
            </div>
          ) : (
            <>
              {/* Topics */}
              {preferences.topics.length > 0 && (
                <div>
                  <h3 className="font-semibold text-base mb-3">Topics You Enjoy</h3>
                  <div className="flex flex-wrap gap-2">
                    {preferences.topics.map((topic) => {
                      const interestScore = preferences.interests[topic] || 0;
                      return (
                        <Badge
                          key={topic}
                          variant="outline"
                          className="bg-[var(--sage)]/10 border-[var(--sage)]/30 text-foreground text-sm py-1.5 px-3"
                        >
                          {topic}
                          {interestScore > 0 && (
                            <span className="ml-1 text-xs opacity-70">
                              ({Math.round(interestScore * 100)}%)
                            </span>
                          )}
                        </Badge>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Skipped Topics */}
              {preferences.skippedTopics.length > 0 && (
                <div>
                  <h3 className="font-semibold text-base mb-3">Topics You Tend to Skip</h3>
                  <div className="flex flex-wrap gap-2">
                    {preferences.skippedTopics.map((topic) => (
                      <Badge
                        key={topic}
                        variant="outline"
                        className="bg-gray-100 dark:bg-gray-800 text-muted-foreground text-sm py-1.5 px-3"
                      >
                        {topic}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Preferences */}
              {(preferences.preferredDuration || preferences.preferredPacing) && (
                <div>
                  <h3 className="font-semibold text-base mb-3">Tour Preferences</h3>
                  <div className="space-y-2 text-base">
                    {preferences.preferredDuration && (
                      <p>
                        Preferred Duration: {preferences.preferredDuration} minutes
                      </p>
                    )}
                    {preferences.preferredPacing && (
                      <p>
                        Preferred Pacing: {preferences.preferredPacing}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Actions pinned at bottom — always in thumb zone */}
        <div className="flex flex-col gap-3 pt-4 border-t border-border">
          {hasPreferences && (
            <Button
              variant="destructive"
              onClick={handleClear}
              disabled={isClearing}
              className="w-full h-12 text-base rounded-xl"
            >
              {isClearing ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Clearing...
                </>
              ) : (
                <>
                  <Trash2 className="w-5 h-5 mr-2" />
                  Clear All Preferences
                </>
              )}
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="w-full h-12 text-base rounded-xl"
          >
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
