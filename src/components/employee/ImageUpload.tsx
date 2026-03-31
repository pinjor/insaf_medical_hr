import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { Camera, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface ImageUploadProps {
  currentImage?: string | null;
  onImageChange: (imageData: string | null) => void;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  name?: string; // For generating initials fallback
}

export const ImageUpload = ({ 
  currentImage, 
  onImageChange, 
  size = "md",
  disabled = false,
  name
}: ImageUploadProps) => {
  const { t } = useTranslation();
  const [preview, setPreview] = useState<string | null>(currentImage || null);
  const [uploading, setUploading] = useState(false);
  const [imageError, setImageError] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync preview with currentImage when it changes externally
  useEffect(() => {
    setPreview(currentImage || null);
    setImageError(false); // Reset error when image changes
  }, [currentImage]);

  const sizeClasses = {
    sm: "w-16 h-16",
    md: "w-24 h-24 md:w-32 md:h-32",
    lg: "w-40 h-40",
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith("image/")) {
      toast.error(t("profileComponents.imageUpload.invalidFileType"));
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error(t("profileComponents.imageUpload.fileTooLarge"));
      return;
    }

    setUploading(true);

    try {
      // Convert to base64
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        setPreview(base64String);
        onImageChange(base64String);
        setUploading(false);
        toast.success(t("profileComponents.imageUpload.uploadSuccess"));
      };
      reader.onerror = () => {
        toast.error(t("profileComponents.imageUpload.readFailed"));
        setUploading(false);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      toast.error(t("profileComponents.imageUpload.readFailed"));
      setUploading(false);
    }
  };

  const handleRemove = () => {
    setPreview(null);
    onImageChange(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    toast.success(t("profileComponents.imageUpload.removeSuccess"));
  };

  const getInitials = (name?: string) => {
    if (!name) return "U";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const displayImage = preview || currentImage;
  const showInitials = !displayImage || imageError;

  return (
    <div className="relative inline-block">
      <motion.div
        className={`${sizeClasses[size]} rounded-2xl overflow-hidden bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center text-primary-foreground font-bold shadow-glow relative group`}
        whileHover={!disabled ? { scale: 1.05 } : {}}
        transition={{ duration: 0.2 }}
      >
        {showInitials ? (
          <span className="text-3xl md:text-4xl">
            {getInitials(name)}
          </span>
        ) : (
          <img
            src={displayImage}
            alt={t("profileComponents.imageUpload.alt")}
            className="w-full h-full object-cover"
            onError={() => {
              // Fallback to initials if image fails to load
              setImageError(true);
            }}
          />
        )}

        {uploading && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-white" />
          </div>
        )}

        {!disabled && (
          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-white hover:bg-white/20"
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
            >
              <Camera className="w-4 h-4" />
            </Button>
            {displayImage && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-white hover:bg-white/20"
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemove();
                }}
              >
                <X className="w-4 h-4" />
              </Button>
            )}
          </div>
        )}
      </motion.div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        className="hidden"
        disabled={disabled || uploading}
      />
    </div>
  );
};
