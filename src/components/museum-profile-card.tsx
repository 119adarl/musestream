"use client";

/**
 * Museum Profile Card Component
 * 
 * Displays rich museum information with images, stats, and highlights.
 */

import type { Language } from "@/lib/i18n/languages";
import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import {
  MapPin,
  Users,
  Clock,
  Calendar,
  Star,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Sparkles,
  Building2,
  Globe,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import {
  type MuseumProfile,
  getMuseumProfile,
  formatVisitorCount,
  getSizeLabel,
  getCategoryLabel,
} from "@/lib/museum-profiles";

interface MuseumProfileCardProps {
  museumId: string;
  /** Fallback name if profile not found */
  fallbackName?: string;
  /** Fallback city */
  fallbackCity?: string;
  /** Show expanded details */
  expanded?: boolean;
  /** On select callback */
  onSelect?: () => void;
  /** Show select button */
  showSelectButton?: boolean;
  /** Is this museum selected */
  isSelected?: boolean;
  /** Compact mode for search results */
  compact?: boolean;
  className?: string;
}

export function MuseumProfileCard({
  museumId,
  fallbackName,
  fallbackCity,
  expanded: initialExpanded = false,
  onSelect,
  showSelectButton = false,
  isSelected = false,
  compact = false,
  className,
}: MuseumProfileCardProps) {
  const { language } = useI18n();
  const [expanded, setExpanded] = useState(initialExpanded);
  const [imageError, setImageError] = useState(false);
  
  const profile = getMuseumProfile(museumId);
  
  // Fallback for museums without profiles
  if (!profile) {
    return (
      <Card 
        className={cn(
          "overflow-hidden transition-all",
          isSelected && "ring-2 ring-[var(--terracotta)]",
          className
        )}
      >
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[var(--sage)]/20 to-[var(--terracotta)]/20 flex items-center justify-center flex-shrink-0">
              <Building2 className="w-6 h-6 text-[var(--sage)]" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold truncate">{fallbackName || "Unknown Museum"}</h3>
              {fallbackCity && (
                <p className="text-sm text-muted-foreground flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {fallbackCity}
                </p>
              )}
            </div>
            {showSelectButton && (
              <Button
                onClick={onSelect}
                variant={isSelected ? "default" : "outline"}
                size="sm"
                className={cn(
                  isSelected && "bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90"
                )}
              >
                {isSelected 
                  ? (language === "he" ? "נבחר" : language === "es" ? "Seleccionado" : "Selected")
                  : (language === "he" ? "בחר" : language === "es" ? "Seleccionar" : "Select")
                }
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }
  
  const themeColor = profile.themeColor || "var(--terracotta)";

  if (compact) {
    return (
      <motion.button
        onClick={onSelect}
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.99 }}
        className={cn(
          "w-full text-left rounded-xl border overflow-hidden transition-all",
          isSelected 
            ? "ring-2 ring-[var(--terracotta)] border-[var(--terracotta)]" 
            : "hover:border-[var(--sage)]/50",
          className
        )}
      >
        <div className="flex items-center gap-3 p-3">
          {/* Thumbnail */}
          <div className="relative w-14 h-14 rounded-lg overflow-hidden flex-shrink-0">
            {!imageError ? (
              <Image
                src={profile.thumbnailUrl}
                alt={profile.name}
                fill
                className="object-cover"
                onError={() => setImageError(true)}
              />
            ) : (
              <div 
                className="w-full h-full flex items-center justify-center"
                style={{ backgroundColor: `${themeColor}20` }}
              >
                <Building2 className="w-6 h-6" style={{ color: themeColor }} />
              </div>
            )}
          </div>
          
          {/* Info */}
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm truncate">{profile.shortName || profile.name}</h3>
            <p className="text-xs text-muted-foreground flex items-center gap-1 truncate">
              <MapPin className="w-3 h-3 flex-shrink-0" />
              {profile.location.city}, {profile.location.country}
            </p>
            <div className="flex items-center gap-2 mt-1">
              <span 
                className="px-1.5 py-0.5 rounded text-[10px] font-medium"
                style={{ backgroundColor: `${themeColor}15`, color: themeColor }}
              >
                {getCategoryLabel(profile.category, language as any)}
              </span>
              <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                <Users className="w-3 h-3" />
                {(profile.annualVisitors / 1000000).toFixed(1)}M
              </span>
            </div>
          </div>
          
          {/* Selection indicator */}
          {isSelected && (
            <div className="w-6 h-6 rounded-full bg-[var(--terracotta)] flex items-center justify-center">
              <Sparkles className="w-3 h-3 text-white" />
            </div>
          )}
        </div>
      </motion.button>
    );
  }

  return (
    <Card 
      className={cn(
        "overflow-hidden transition-all",
        isSelected && "ring-2 ring-[var(--terracotta)]",
        className
      )}
    >
      {/* Hero Image */}
      <div className="relative h-48 overflow-hidden">
        {!imageError ? (
          <Image
            src={profile.imageUrl}
            alt={profile.name}
            fill
            className="object-cover"
            onError={() => setImageError(true)}
            priority
          />
        ) : (
          <div 
            className="w-full h-full flex items-center justify-center"
            style={{ background: `linear-gradient(135deg, ${themeColor}40, ${themeColor}10)` }}
          >
            <Building2 className="w-16 h-16 opacity-50" style={{ color: themeColor }} />
          </div>
        )}
        
        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        
        {/* Category badge */}
        <div className="absolute top-3 left-3">
          <span 
            className="px-2.5 py-1 rounded-full text-xs font-medium backdrop-blur-sm"
            style={{ backgroundColor: `${themeColor}CC`, color: "white" }}
          >
            {getCategoryLabel(profile.category, language as any)}
          </span>
        </div>
        
        {/* Museum name overlay */}
        <div className="absolute bottom-0 left-0 right-0 p-4">
          <h2 className="text-xl font-bold text-white mb-1">{profile.name}</h2>
          <p className="text-white/80 text-sm flex items-center gap-1">
            <MapPin className="w-4 h-4" />
            {profile.location.city}, {profile.location.country}
          </p>
        </div>
      </div>
      
      <CardContent className="p-4">
        {/* Quick Stats */}
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="text-center p-2 rounded-lg bg-muted/50">
            <Users className="w-4 h-4 mx-auto mb-1 text-[var(--sage)]" />
            <p className="text-xs font-semibold">{(profile.annualVisitors / 1000000).toFixed(1)}M</p>
            <p className="text-[10px] text-muted-foreground">
              {language === "he" ? "מבקרים/שנה" : language === "es" ? "visitantes" : "visitors/yr"}
            </p>
          </div>
          <div className="text-center p-2 rounded-lg bg-muted/50">
            <Clock className="w-4 h-4 mx-auto mb-1 text-[var(--sage)]" />
            <p className="text-xs font-semibold">{profile.avgVisitHours}h</p>
            <p className="text-[10px] text-muted-foreground">
              {language === "he" ? "זמן ביקור" : language === "es" ? "duración" : "avg visit"}
            </p>
          </div>
          <div className="text-center p-2 rounded-lg bg-muted/50">
            <Calendar className="w-4 h-4 mx-auto mb-1 text-[var(--sage)]" />
            <p className="text-xs font-semibold">{profile.founded}</p>
            <p className="text-[10px] text-muted-foreground">
              {language === "he" ? "נוסד" : language === "es" ? "fundado" : "founded"}
            </p>
          </div>
        </div>
        
        {/* Description */}
        <p className="text-sm text-muted-foreground mb-4">
          {(profile.description as any)[language] || profile.description.en}
        </p>
        
        {/* Famous For */}
        <div className="mb-4">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
            {language === "he" ? "מפורסם ב" : language === "es" ? "Famoso por" : "Famous For"}
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {profile.famousFor.slice(0, 4).map((item, idx) => (
              <span 
                key={idx}
                className="px-2 py-1 rounded-full text-xs font-medium"
                style={{ backgroundColor: `${themeColor}15`, color: themeColor }}
              >
                {item}
              </span>
            ))}
          </div>
        </div>
        
        {/* Expandable Section */}
        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              {/* Why Visit */}
              <div className="mb-4 p-3 rounded-lg bg-gradient-to-r from-[var(--sage)]/10 to-transparent border-l-2 border-[var(--sage)]">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--sage)] mb-2 flex items-center gap-1">
                  <Star className="w-3 h-3" />
                  {language === "he" ? "למה לבקר" : language === "es" ? "Por qué visitar" : "Why Visit"}
                </h4>
                <p className="text-sm">
                  {(profile.importance as any)[language] || profile.importance.en}
                </p>
              </div>
              
              {/* Top Highlights */}
              <div className="mb-4">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  {language === "he" ? "יצירות מופת" : language === "es" ? "Obras destacadas" : "Must-See Highlights"}
                </h4>
                <div className="space-y-1.5">
                  {profile.highlights.map((highlight, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-sm">
                      <span className="w-5 h-5 rounded-full bg-[var(--terracotta)]/10 text-[var(--terracotta)] text-xs flex items-center justify-center font-semibold">
                        {idx + 1}
                      </span>
                      {highlight}
                    </div>
                  ))}
                </div>
              </div>
              
              {/* Website Link */}
              {profile.website && (
                <a
                  href={profile.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-[var(--sage)] hover:underline"
                >
                  <Globe className="w-4 h-4" />
                  {language === "he" ? "אתר רשמי" : language === "es" ? "Sitio oficial" : "Official Website"}
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        
        {/* Expand/Collapse Toggle */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full mt-3 pt-3 border-t flex items-center justify-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          {expanded 
            ? (language === "he" ? "הצג פחות" : language === "es" ? "Ver menos" : "Show Less")
            : (language === "he" ? "קרא עוד" : language === "es" ? "Leer más" : "Learn More")
          }
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        
        {/* Select Button */}
        {showSelectButton && (
          <Button
            onClick={onSelect}
            className={cn(
              "w-full mt-4 h-12 text-base font-semibold rounded-xl transition-all",
              isSelected 
                ? "bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
                : "bg-gradient-to-r from-[var(--terracotta)] to-[var(--terracotta)]/80 text-white hover:opacity-90"
            )}
          >
            {isSelected ? (
              <>
                <Sparkles className="w-5 h-5 mr-2" />
                {language === "he" ? "נבחר!" : language === "es" ? "¡Seleccionado!" : "Selected!"}
              </>
            ) : (
              language === "he" ? "בחר מוזיאון זה" : language === "es" ? "Seleccionar este museo" : "Select This Museum"
            )}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Compact museum avatar for inline use
 */
interface MuseumAvatarProps {
  museumId: string;
  fallbackName?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function MuseumAvatar({
  museumId,
  fallbackName,
  size = "md",
  className,
}: MuseumAvatarProps) {
  const [imageError, setImageError] = useState(false);
  const profile = getMuseumProfile(museumId);
  
  const sizeClasses = {
    sm: "w-8 h-8",
    md: "w-12 h-12",
    lg: "w-16 h-16",
  };
  
  const themeColor = profile?.themeColor || "var(--sage)";
  
  return (
    <div 
      className={cn(
        "relative rounded-xl overflow-hidden flex-shrink-0",
        sizeClasses[size],
        className
      )}
    >
      {profile && !imageError ? (
        <Image
          src={profile.thumbnailUrl}
          alt={profile.name}
          fill
          className="object-cover"
          onError={() => setImageError(true)}
        />
      ) : (
        <div 
          className="w-full h-full flex items-center justify-center"
          style={{ background: `linear-gradient(135deg, ${themeColor}30, ${themeColor}10)` }}
        >
          <Building2 
            className={cn(
              size === "sm" ? "w-4 h-4" : size === "md" ? "w-6 h-6" : "w-8 h-8"
            )} 
            style={{ color: themeColor }} 
          />
        </div>
      )}
    </div>
  );
}
