"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  GraduationCap,
  Smile,
  Globe,
  BookOpen,
  Accessibility,
  ChevronRight,
  Check,
  Baby,
  User,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { Language } from "@/lib/i18n/languages";
import { langRecord } from "@/lib/i18n/languages";
import type { AudienceType, AudienceConfig, ChildAgeRange, FamilyOptions } from "@/lib/audience/types";
import { AUDIENCE_PROFILES, getAudienceDisplayName } from "@/lib/audience/types";

/**
 * Icon mapping for audience types
 */
const AUDIENCE_ICONS: Record<AudienceType, React.ElementType> = {
  family: Users,
  expert: GraduationCap,
  casual: Smile,
  group: Globe,
  student: BookOpen,
  accessible: Accessibility,
};

/**
 * Color mapping for audience types
 */
const AUDIENCE_COLORS: Record<AudienceType, string> = {
  family: "bg-amber-100 text-amber-700 border-amber-200",
  expert: "bg-indigo-100 text-indigo-700 border-indigo-200",
  casual: "bg-emerald-100 text-emerald-700 border-emerald-200",
  group: "bg-blue-100 text-blue-700 border-blue-200",
  student: "bg-purple-100 text-purple-700 border-purple-200",
  accessible: "bg-teal-100 text-teal-700 border-teal-200",
};

const AUDIENCE_SELECTED_COLORS: Record<AudienceType, string> = {
  family: "bg-amber-500 text-white border-amber-500",
  expert: "bg-indigo-500 text-white border-indigo-500",
  casual: "bg-emerald-500 text-white border-emerald-500",
  group: "bg-blue-500 text-white border-blue-500",
  student: "bg-purple-500 text-white border-purple-500",
  accessible: "bg-teal-500 text-white border-teal-500",
};

interface AudienceSelectorProps {
  value: AudienceConfig | null;
  onChange: (config: AudienceConfig) => void;
  language: Language;
  showDetails?: boolean;
}

/**
 * Audience Type Selector Component
 * Allows visitors to select their audience type for personalized content
 */
export function AudienceSelector({
  value,
  onChange,
  language,
  showDetails = true,
}: AudienceSelectorProps) {
  const [showFamilyOptions, setShowFamilyOptions] = useState(false);
  
  // Labels
  const labels = langRecord({
    en: {
      title: "Who's visiting today?",
      subtitle: "We'll tailor your tour experience",
      familyDetails: "Tell us about your family",
      childAges: "Children's ages",
      hasStroller: "Bringing a stroller?",
      educational: "Educational focus?",
      continue: "Continue",
      ages: {
        toddler: "Under 5",
        young: "5-8 years",
        tween: "9-12 years",
        teen: "13+ years",
      },
    },
    es: {
      title: "¿Quién visita hoy?",
      subtitle: "Personalizaremos tu experiencia",
      familyDetails: "Cuéntanos sobre tu familia",
      childAges: "Edades de los niños",
      hasStroller: "¿Traen cochecito?",
      educational: "¿Enfoque educativo?",
      continue: "Continuar",
      ages: {
        toddler: "Menores de 5",
        young: "5-8 años",
        tween: "9-12 años",
        teen: "13+ años",
      },
    },
    he: {
      title: "מי מבקר היום?",
      subtitle: "נתאים את חוויית הסיור שלכם",
      familyDetails: "ספרו לנו על המשפחה",
      childAges: "גילאי הילדים",
      hasStroller: "מביאים עגלה?",
      educational: "דגש חינוכי?",
      continue: "המשך",
      ages: {
        toddler: "מתחת ל-5",
        young: "5-8 שנים",
        tween: "9-12 שנים",
        teen: "13+ שנים",
      },
    },
  })[language];
  
  // Handle audience type selection
  const handleSelect = (type: AudienceType) => {
    if (type === "family") {
      setShowFamilyOptions(true);
      onChange({
        type,
        familyOptions: {
          childAgeRanges: [],
          hasStroller: false,
          seekingEducational: false,
        },
      });
    } else {
      setShowFamilyOptions(false);
      onChange({ type });
    }
  };
  
  // Handle family options update
  const updateFamilyOptions = (options: Partial<FamilyOptions>) => {
    if (value?.type === "family") {
      onChange({
        ...value,
        familyOptions: {
          ...value.familyOptions!,
          ...options,
        },
      });
    }
  };
  
  // Toggle child age range
  const toggleChildAge = (age: ChildAgeRange) => {
    if (!value?.familyOptions) return;
    
    const current = value.familyOptions.childAgeRanges;
    const updated = current.includes(age)
      ? current.filter((a) => a !== age)
      : [...current, age];
    
    updateFamilyOptions({ childAgeRanges: updated });
  };
  
  // Primary audience types to show
  const primaryTypes: AudienceType[] = ["casual", "family", "expert", "student"];
  const secondaryTypes: AudienceType[] = ["group", "accessible"];
  
  return (
    <div className="space-y-4">
      <div className="text-center mb-6">
        <h3 className="font-serif text-xl font-medium text-foreground mb-1">
          {labels.title}
        </h3>
        <p className="text-sm text-muted-foreground">
          {labels.subtitle}
        </p>
      </div>
      
      {/* Primary audience types */}
      <div className="grid grid-cols-2 gap-3">
        {primaryTypes.map((type) => {
          const Icon = AUDIENCE_ICONS[type];
          const isSelected = value?.type === type;
          const profile = AUDIENCE_PROFILES[type];
          
          return (
            <motion.button
              key={type}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => handleSelect(type)}
              className={`
                relative p-4 rounded-xl border-2 transition-all text-left
                ${isSelected
                  ? AUDIENCE_SELECTED_COLORS[type]
                  : `${AUDIENCE_COLORS[type]} hover:shadow-md`
                }
              `}
            >
              <div className="flex items-start gap-3">
                <div className={`
                  p-2 rounded-lg
                  ${isSelected ? "bg-white/20" : "bg-white/50"}
                `}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">
                    {getAudienceDisplayName(type, language)}
                  </p>
                  {showDetails && (
                    <p className={`text-xs mt-0.5 line-clamp-2 ${isSelected ? "opacity-90" : "opacity-70"}`}>
                      {profile.description[language]}
                    </p>
                  )}
                </div>
              </div>
              
              {/* Selected check */}
              {isSelected && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute top-2 right-2"
                >
                  <Check className="w-4 h-4" />
                </motion.div>
              )}
            </motion.button>
          );
        })}
      </div>
      
      {/* Secondary/specialty types */}
      <div className="flex gap-2 justify-center">
        {secondaryTypes.map((type) => {
          const Icon = AUDIENCE_ICONS[type];
          const isSelected = value?.type === type;
          
          return (
            <motion.button
              key={type}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => handleSelect(type)}
              className={`
                flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium
                border transition-all
                ${isSelected
                  ? AUDIENCE_SELECTED_COLORS[type]
                  : "bg-muted/50 text-muted-foreground border-border hover:bg-muted"
                }
              `}
            >
              <Icon className="w-4 h-4" />
              <span>{getAudienceDisplayName(type, language)}</span>
            </motion.button>
          );
        })}
      </div>
      
      {/* Family options panel */}
      <AnimatePresence>
        {showFamilyOptions && value?.type === "family" && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
          >
            <Card className="mt-4 border-amber-200 bg-amber-50/50">
              <CardContent className="p-4 space-y-4">
                <h4 className="font-medium text-sm text-amber-800">
                  {labels.familyDetails}
                </h4>
                
                {/* Child ages */}
                <div>
                  <p className="text-xs text-amber-700 mb-2">{labels.childAges}</p>
                  <div className="flex flex-wrap gap-2">
                    {(["toddler", "young", "tween", "teen"] as ChildAgeRange[]).map((age) => {
                      const isActive = value.familyOptions?.childAgeRanges.includes(age);
                      return (
                        <button
                          key={age}
                          onClick={() => toggleChildAge(age)}
                          className={`
                            flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium
                            transition-all
                            ${isActive
                              ? "bg-amber-500 text-white"
                              : "bg-white text-amber-700 border border-amber-200 hover:bg-amber-100"
                            }
                          `}
                        >
                          {age === "toddler" && <Baby className="w-3 h-3" />}
                          {age === "young" && <Sparkles className="w-3 h-3" />}
                          {(age === "tween" || age === "teen") && <User className="w-3 h-3" />}
                          {labels.ages[age]}
                        </button>
                      );
                    })}
                  </div>
                </div>
                
                {/* Stroller toggle */}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-amber-700">{labels.hasStroller}</span>
                  <button
                    onClick={() => updateFamilyOptions({
                      hasStroller: !value.familyOptions?.hasStroller
                    })}
                    className={`
                      w-12 h-6 rounded-full transition-colors relative
                      ${value.familyOptions?.hasStroller ? "bg-amber-500" : "bg-amber-200"}
                    `}
                  >
                    <div
                      className={`
                        absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform
                        ${value.familyOptions?.hasStroller ? "translate-x-6" : "translate-x-0.5"}
                      `}
                    />
                  </button>
                </div>
                
                {/* Educational focus toggle */}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-amber-700">{labels.educational}</span>
                  <button
                    onClick={() => updateFamilyOptions({
                      seekingEducational: !value.familyOptions?.seekingEducational
                    })}
                    className={`
                      w-12 h-6 rounded-full transition-colors relative
                      ${value.familyOptions?.seekingEducational ? "bg-amber-500" : "bg-amber-200"}
                    `}
                  >
                    <div
                      className={`
                        absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform
                        ${value.familyOptions?.seekingEducational ? "translate-x-6" : "translate-x-0.5"}
                      `}
                    />
                  </button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Compact audience badge for display
 */
export function AudienceBadge({
  type,
  language,
  size = "sm",
}: {
  type: AudienceType;
  language: Language;
  size?: "sm" | "md";
}) {
  const Icon = AUDIENCE_ICONS[type];
  
  return (
    <div
      className={`
        inline-flex items-center gap-1.5 rounded-full border
        ${AUDIENCE_COLORS[type]}
        ${size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm"}
      `}
    >
      <Icon className={size === "sm" ? "w-3 h-3" : "w-4 h-4"} />
      <span className="font-medium">
        {getAudienceDisplayName(type, language)}
      </span>
    </div>
  );
}
