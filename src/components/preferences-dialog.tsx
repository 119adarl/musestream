"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { X, Trash2, Loader2 } from "lucide-react";
import { useVisitorMemory } from "@/hooks/use-visitor-memory";
import { useI18n } from "@/lib/i18n/context";
import type { VisitorPreferences } from "@/lib/visitor-memory";

interface PreferencesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Dialog for viewing and editing visitor preferences
 * Shows learned topics, interests, and allows clearing memory
 */
export function PreferencesDialog({ open, onOpenChange }: PreferencesDialogProps) {
  const { t } = useI18n();
  const { preferences, loading, updatePreferences, clearPreferences } = useVisitorMemory();
  const [isClearing, setIsClearing] = useState(false);

  const handleClear = async () => {
    if (!confirm(t("Are you sure you want to clear all preferences? This cannot be undone."))) {
      return;
    }

    setIsClearing(true);
    try {
      await clearPreferences();
      onOpenChange(false);
    } catch (err) {
      console.error("Error clearing preferences:", err);
      alert(t("Failed to clear preferences. Please try again."));
    } finally {
      setIsClearing(false);
    }
  };

  if (loading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[500px] rounded-xl">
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
      <DialogContent className="sm:max-w-[500px] rounded-xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("Your Preferences")}</DialogTitle>
          <DialogDescription>
            {t("The guide learns your interests from your visits. You can view and edit them here.")}
          </DialogDescription>
        </DialogHeader>

        <div className="py-4 space-y-6">
          {!hasPreferences ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>{t("No preferences learned yet.")}</p>
              <p className="text-sm mt-2">
                {t("The guide will learn your interests as you explore museums.")}
              </p>
            </div>
          ) : (
            <>
              {/* Topics */}
              {preferences.topics.length > 0 && (
                <div>
                  <h3 className="font-semibold text-sm mb-2">{t("Topics You Enjoy")}</h3>
                  <div className="flex flex-wrap gap-2">
                    {preferences.topics.map((topic) => {
                      const interestScore = preferences.interests[topic] || 0;
                      return (
                        <Badge
                          key={topic}
                          variant="outline"
                          className="bg-[var(--sage)]/10 border-[var(--sage)]/30 text-foreground"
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
                  <h3 className="font-semibold text-sm mb-2">{t("Topics You Tend to Skip")}</h3>
                  <div className="flex flex-wrap gap-2">
                    {preferences.skippedTopics.map((topic) => (
                      <Badge
                        key={topic}
                        variant="outline"
                        className="bg-gray-100 dark:bg-gray-800 text-muted-foreground"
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
                  <h3 className="font-semibold text-sm mb-2">{t("Tour Preferences")}</h3>
                  <div className="space-y-1 text-sm">
                    {preferences.preferredDuration && (
                      <p>
                        {t("Preferred Duration")}: {preferences.preferredDuration} {t("minutes")}
                      </p>
                    )}
                    {preferences.preferredPacing && (
                      <p>
                        {t("Preferred Pacing")}: {t(preferences.preferredPacing)}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          {hasPreferences && (
            <Button
              variant="destructive"
              onClick={handleClear}
              disabled={isClearing}
              className="w-full sm:w-auto"
            >
              {isClearing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {t("Clearing...")}
                </>
              ) : (
                <>
                  <Trash2 className="w-4 h-4 mr-2" />
                  {t("Clear All Preferences")}
                </>
              )}
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto"
          >
            {t("Close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
