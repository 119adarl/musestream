"use client";

/**
 * Accessibility Settings Panel
 * 
 * Comprehensive accessibility controls for visual, auditory, cognitive,
 * and motor accessibility needs.
 */

import type { Language } from "@/lib/i18n/languages";
import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Accessibility,
  Eye,
  EyeOff,
  Ear,
  Brain,
  Hand,
  Monitor,
  Sun,
  Moon,
  Contrast,
  ZoomIn,
  ZoomOut,
  Captions,
  AudioLines,
  Languages,
  Type,
  Focus,
  Timer,
  Palette,
  RotateCcw,
  Check,
  ChevronRight,
  X,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { 
  useAccessibility, 
  type AccessibilitySettings 
} from "@/lib/accessibility/context";

interface SettingToggleProps {
  label: string;
  description: string;
  icon: React.ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

function SettingToggle({ 
  label, 
  description, 
  icon, 
  checked, 
  onChange,
  disabled = false,
}: SettingToggleProps) {
  return (
    <button
      onClick={() => !disabled && onChange(!checked)}
      disabled={disabled}
      className={cn(
        "w-full flex items-start gap-3 p-4 rounded-xl border-2 transition-all text-left",
        checked 
          ? "border-[var(--terracotta)] bg-[var(--terracotta)]/5"
          : "border-border hover:border-muted-foreground",
        disabled && "opacity-50 cursor-not-allowed"
      )}
      role="switch"
      aria-checked={checked}
      aria-label={label}
    >
      <div className={cn(
        "flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center",
        checked ? "bg-[var(--terracotta)]/10 text-[var(--terracotta)]" : "bg-muted"
      )}>
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between">
          <span className={cn(
            "font-medium",
            checked && "text-[var(--terracotta)]"
          )}>
            {label}
          </span>
          <div className={cn(
            "w-10 h-6 rounded-full transition-colors relative",
            checked ? "bg-[var(--terracotta)]" : "bg-muted"
          )}>
            <div className={cn(
              "absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-transform",
              checked ? "translate-x-5" : "translate-x-1"
            )} />
          </div>
        </div>
        <p className="text-sm text-muted-foreground mt-0.5">{description}</p>
      </div>
    </button>
  );
}

interface SettingSelectProps {
  label: string;
  description: string;
  icon: React.ReactNode;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}

function SettingSelect({
  label,
  description,
  icon,
  value,
  options,
  onChange,
}: SettingSelectProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
          {icon}
        </div>
        <div>
          <p className="font-medium">{label}</p>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            onClick={() => onChange(option.value)}
            className={cn(
              "p-3 rounded-lg border-2 text-center transition-all",
              value === option.value
                ? "border-[var(--terracotta)] bg-[var(--terracotta)]/5 text-[var(--terracotta)]"
                : "border-border hover:border-muted-foreground"
            )}
            aria-pressed={value === option.value}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

interface AccessibilitySettingsProps {
  trigger?: React.ReactNode;
  className?: string;
}

export function AccessibilitySettingsPanel({
  trigger,
  className,
}: AccessibilitySettingsProps) {
  const { t, language } = useI18n();
  const { settings, updateSettings, resetSettings, announce } = useAccessibility();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"visual" | "auditory" | "cognitive" | "motor">("visual");

  const handleSettingChange = <K extends keyof AccessibilitySettings>(
    key: K,
    value: AccessibilitySettings[K]
  ) => {
    updateSettings({ [key]: value });
    announce(`${key} changed to ${value}`);
  };

  const tabs = [
    { id: "visual" as const, label: language === "he" ? "חזותי" : "Visual", icon: <Eye className="w-4 h-4" /> },
    { id: "auditory" as const, label: language === "he" ? "שמיעתי" : "Auditory", icon: <Ear className="w-4 h-4" /> },
    { id: "cognitive" as const, label: language === "he" ? "קוגניטיבי" : "Cognitive", icon: <Brain className="w-4 h-4" /> },
    { id: "motor" as const, label: language === "he" ? "מוטורי" : "Motor", icon: <Hand className="w-4 h-4" /> },
  ];

  const defaultTrigger = (
    <Button
      variant="ghost"
      size="sm"
      className="h-10 w-10 p-0"
      aria-label={language === "he" ? "הגדרות נגישות" : "Accessibility settings"}
    >
      <Accessibility className="w-5 h-5" />
    </Button>
  );

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {trigger || defaultTrigger}
      </DialogTrigger>
      
      <DialogContent className="max-w-lg max-h-[85vh] overflow-hidden flex flex-col p-0">
        <DialogHeader className="p-6 pb-4 border-b">
          <DialogTitle className="flex items-center gap-2">
            <Accessibility className="w-5 h-5 text-[var(--terracotta)]" />
            {language === "he" ? "הגדרות נגישות" : language === "es" ? "Configuración de accesibilidad" : "Accessibility Settings"}
          </DialogTitle>
        </DialogHeader>
        
        {/* Tab navigation */}
        <div className="flex gap-1 px-4 pt-2 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-lg whitespace-nowrap transition-colors",
                activeTab === tab.id
                  ? "bg-[var(--terracotta)] text-white"
                  : "bg-muted hover:bg-muted/80"
              )}
              aria-selected={activeTab === tab.id}
              role="tab"
            >
              {tab.icon}
              <span className="text-sm font-medium">{tab.label}</span>
            </button>
          ))}
        </div>
        
        {/* Settings content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <AnimatePresence mode="wait">
            {/* Visual accessibility */}
            {activeTab === "visual" && (
              <motion.div
                key="visual"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="space-y-4"
              >
                <SettingSelect
                  label={language === "he" ? "גודל גופן" : "Font Size"}
                  description={language === "he" ? "הגדל טקסט לקריאה נוחה יותר" : "Enlarge text for easier reading"}
                  icon={<Type className="w-5 h-5" />}
                  value={settings.fontSize}
                  options={[
                    { value: "normal", label: language === "he" ? "רגיל" : "Normal" },
                    { value: "large", label: language === "he" ? "גדול" : "Large" },
                    { value: "extra-large", label: language === "he" ? "גדול מאוד" : "Extra Large" },
                  ]}
                  onChange={(v) => handleSettingChange("fontSize", v as AccessibilitySettings["fontSize"])}
                />
                
                <SettingToggle
                  label={language === "he" ? "ניגודיות גבוהה" : "High Contrast"}
                  description={language === "he" ? "הגדל ניגודיות צבעים לראות טובה יותר" : "Increase color contrast for better visibility"}
                  icon={<Contrast className="w-5 h-5" />}
                  checked={settings.highContrast}
                  onChange={(v) => handleSettingChange("highContrast", v)}
                />
                
                <SettingToggle
                  label={language === "he" ? "הפחתת תנועה" : "Reduce Motion"}
                  description={language === "he" ? "צמצם אנימציות ותנועה" : "Minimize animations and movement"}
                  icon={<RotateCcw className="w-5 h-5" />}
                  checked={settings.reducedMotion}
                  onChange={(v) => handleSettingChange("reducedMotion", v)}
                />
                
                <SettingSelect
                  label={language === "he" ? "מצב עיוורון צבעים" : "Color Blind Mode"}
                  description={language === "he" ? "התאם צבעים לסוגי עיוורון צבעים" : "Adjust colors for color vision deficiency"}
                  icon={<Palette className="w-5 h-5" />}
                  value={settings.colorBlindMode}
                  options={[
                    { value: "none", label: language === "he" ? "כבוי" : "Off" },
                    { value: "protanopia", label: "Protanopia" },
                    { value: "deuteranopia", label: "Deuteranopia" },
                    { value: "tritanopia", label: "Tritanopia" },
                  ]}
                  onChange={(v) => handleSettingChange("colorBlindMode", v as AccessibilitySettings["colorBlindMode"])}
                />
              </motion.div>
            )}
            
            {/* Auditory accessibility */}
            {activeTab === "auditory" && (
              <motion.div
                key="auditory"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="space-y-4"
              >
                <SettingToggle
                  label={language === "he" ? "כתוביות בזמן אמת" : "Live Captions"}
                  description={language === "he" ? "הצג כתוביות לכל האודיו המדובר" : "Display captions for all spoken audio"}
                  icon={<Captions className="w-5 h-5" />}
                  checked={settings.showCaptions}
                  onChange={(v) => handleSettingChange("showCaptions", v)}
                />
                
                <SettingToggle
                  label={language === "he" ? "תמליל מלא" : "Full Transcript"}
                  description={language === "he" ? "שמור והצג תמליל של כל הסיור" : "Save and display transcript of entire tour"}
                  icon={<AudioLines className="w-5 h-5" />}
                  checked={settings.showTranscript}
                  onChange={(v) => handleSettingChange("showTranscript", v)}
                />
                
                <SettingSelect
                  label={language === "he" ? "גודל גופן כתוביות" : "Caption Font Size"}
                  description={language === "he" ? "הגדל כתוביות לקריאה נוחה יותר" : "Enlarge captions for easier reading"}
                  icon={<ZoomIn className="w-5 h-5" />}
                  value={settings.captionFontSize}
                  options={[
                    { value: "normal", label: language === "he" ? "רגיל" : "Normal" },
                    { value: "large", label: language === "he" ? "גדול" : "Large" },
                    { value: "extra-large", label: language === "he" ? "גדול מאוד" : "X-Large" },
                  ]}
                  onChange={(v) => handleSettingChange("captionFontSize", v as AccessibilitySettings["captionFontSize"])}
                />
                
                <SettingToggle
                  label={language === "he" ? "תיאורי אודיו" : "Audio Descriptions"}
                  description={language === "he" ? "תיאורים מפורטים של אלמנטים חזותיים" : "Detailed descriptions of visual elements"}
                  icon={<Eye className="w-5 h-5" />}
                  checked={settings.audioDescriptions}
                  onChange={(v) => handleSettingChange("audioDescriptions", v)}
                />
                
                {/* Sign language note */}
                <Card className="bg-muted/50 border-0">
                  <CardContent className="p-4 flex items-start gap-3">
                    <Info className="w-5 h-5 text-muted-foreground flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-muted-foreground">
                      <p className="font-medium mb-1">
                        {language === "he" ? "שפת סימנים" : "Sign Language"}
                      </p>
                      <p>
                        {language === "he" 
                          ? "סרטוני שפת סימנים יהיו זמינים בקרוב לתוכן נבחר."
                          : "Sign language videos will be available soon for selected content."}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}
            
            {/* Cognitive accessibility */}
            {activeTab === "cognitive" && (
              <motion.div
                key="cognitive"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="space-y-4"
              >
                <SettingToggle
                  label={language === "he" ? "שפה פשוטה" : "Simplified Language"}
                  description={language === "he" ? "השתמש בשפה ברורה ופשוטה יותר" : "Use clearer, simpler language"}
                  icon={<Languages className="w-5 h-5" />}
                  checked={settings.simplifiedLanguage}
                  onChange={(v) => handleSettingChange("simplifiedLanguage", v)}
                />
                
                <SettingToggle
                  label={language === "he" ? "מדריך קריאה" : "Reading Guide"}
                  description={language === "he" ? "הדגש שורה נוכחית בזמן קריאה" : "Highlight current line while reading"}
                  icon={<Focus className="w-5 h-5" />}
                  checked={settings.readingGuide}
                  onChange={(v) => handleSettingChange("readingGuide", v)}
                />
                
                <SettingToggle
                  label={language === "he" ? "הדגשת פוקוס" : "Focus Highlight"}
                  description={language === "he" ? "הדגש את האלמנט הנוכחי בבירור" : "Clearly highlight the current focused element"}
                  icon={<Monitor className="w-5 h-5" />}
                  checked={settings.focusHighlight}
                  onChange={(v) => handleSettingChange("focusHighlight", v)}
                />
              </motion.div>
            )}
            
            {/* Motor accessibility */}
            {activeTab === "motor" && (
              <motion.div
                key="motor"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="space-y-4"
              >
                <SettingToggle
                  label={language === "he" ? "כפתורים גדולים יותר" : "Larger Touch Targets"}
                  description={language === "he" ? "הגדל אזורי מגע לשימוש קל יותר" : "Enlarge tap areas for easier use"}
                  icon={<Hand className="w-5 h-5" />}
                  checked={settings.largerTapTargets}
                  onChange={(v) => handleSettingChange("largerTapTargets", v)}
                />
                
                <SettingToggle
                  label={language === "he" ? "זמנים מוארכים" : "Extended Timeouts"}
                  description={language === "he" ? "תן יותר זמן לפעולות ותגובות" : "Give more time for actions and responses"}
                  icon={<Timer className="w-5 h-5" />}
                  checked={settings.extendedTimeouts}
                  onChange={(v) => handleSettingChange("extendedTimeouts", v)}
                />
                
                <SettingToggle
                  label={language === "he" ? "אופטימיזציה לקורא מסך" : "Screen Reader Optimized"}
                  description={language === "he" ? "שפר את התאימות לקוראי מסך" : "Improve compatibility with screen readers"}
                  icon={<Monitor className="w-5 h-5" />}
                  checked={settings.screenReaderOptimized}
                  onChange={(v) => handleSettingChange("screenReaderOptimized", v)}
                />
                
                {/* Keyboard shortcuts info */}
                <Card className="bg-muted/50 border-0">
                  <CardContent className="p-4">
                    <h3 className="font-medium mb-2">
                      {language === "he" ? "קיצורי מקלדת" : "Keyboard Shortcuts"}
                    </h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Space</span>
                        <span>{language === "he" ? "נגן/עצור" : "Play/Pause"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">→</span>
                        <span>{language === "he" ? "תחנה הבאה" : "Next stop"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">←</span>
                        <span>{language === "he" ? "תחנה קודמת" : "Previous stop"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Esc</span>
                        <span>{language === "he" ? "יציאה" : "Exit tour"}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">?</span>
                        <span>{language === "he" ? "עזרה" : "Show help"}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        
        {/* Footer with reset */}
        <div className="p-4 border-t flex justify-between items-center">
          <Button
            variant="ghost"
            onClick={resetSettings}
            className="text-muted-foreground"
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            {language === "he" ? "אפס הגדרות" : "Reset Settings"}
          </Button>
          
          <Button
            onClick={() => setIsOpen(false)}
            className="bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
          >
            {language === "he" ? "סיום" : "Done"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Quick accessibility button for mobile header
 */
export function AccessibilityQuickToggle() {
  const { settings, updateSettings } = useAccessibility();
  const { language } = useI18n();
  
  return (
    <div className="flex items-center gap-1">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => updateSettings({ highContrast: !settings.highContrast })}
        className={cn(
          "h-9 w-9 p-0",
          settings.highContrast && "bg-[var(--terracotta)]/10"
        )}
        aria-label={language === "he" ? "ניגודיות גבוהה" : "High contrast"}
        aria-pressed={settings.highContrast}
      >
        <Contrast className={cn(
          "w-4 h-4",
          settings.highContrast && "text-[var(--terracotta)]"
        )} />
      </Button>
      
      <Button
        variant="ghost"
        size="sm"
        onClick={() => updateSettings({ showCaptions: !settings.showCaptions })}
        className={cn(
          "h-9 w-9 p-0",
          settings.showCaptions && "bg-[var(--terracotta)]/10"
        )}
        aria-label={language === "he" ? "כתוביות" : "Captions"}
        aria-pressed={settings.showCaptions}
      >
        <Captions className={cn(
          "w-4 h-4",
          settings.showCaptions && "text-[var(--terracotta)]"
        )} />
      </Button>
      
      <AccessibilitySettingsPanel />
    </div>
  );
}
