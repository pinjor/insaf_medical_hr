import { useState } from "react";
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
import { AlertTriangle, LogOut, XCircle, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import i18n from "@/i18n/config";

type DialogType = "logout" | "reject" | "delete" | "deactivate" | "default";

interface ConfirmDialogOptions {
  title?: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  type?: DialogType;
  variant?: "default" | "destructive";
}

export const useConfirmDialog = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [options, setOptions] = useState<ConfirmDialogOptions>({});
  const [onConfirm, setOnConfirm] = useState<() => void>(() => {});

  const confirm = (
    message: string,
    onConfirmCallback: () => void,
    dialogOptions?: ConfirmDialogOptions
  ) => {
    setOptions({
      title: dialogOptions?.title || i18n.t("confirm.title"),
      description: message,
      confirmText: dialogOptions?.confirmText || i18n.t("confirm.confirm"),
      cancelText: dialogOptions?.cancelText || i18n.t("confirm.cancel"),
      type: dialogOptions?.type || "default",
      variant: dialogOptions?.variant || "default",
    });
    setOnConfirm(() => onConfirmCallback);
    setIsOpen(true);
  };

  const getIcon = () => {
    switch (options.type) {
      case "logout":
        return <LogOut className="w-6 h-6 text-warning" />;
      case "reject":
        return <XCircle className="w-6 h-6 text-destructive" />;
      case "delete":
      case "deactivate":
        return <Trash2 className="w-6 h-6 text-destructive" />;
      default:
        return <AlertTriangle className="w-6 h-6 text-warning" />;
    }
  };

  const getGradientClass = () => {
    switch (options.type) {
      case "logout":
        return "from-warning/20 via-warning/10 to-warning/5 border-warning/30";
      case "reject":
      case "delete":
      case "deactivate":
        return "from-destructive/20 via-destructive/10 to-destructive/5 border-destructive/30";
      default:
        return "from-primary/20 via-primary/10 to-primary/5 border-primary/30";
    }
  };

  const handleConfirm = () => {
    onConfirm();
    setIsOpen(false);
  };

  const Dialog = () => (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogContent className={`w-[95vw] sm:max-w-lg max-h-[85vh] overflow-y-auto p-4 sm:p-6 bg-gradient-to-br ${getGradientClass()} border-2 shadow-2xl backdrop-blur-xl ring-2 ring-primary/20`}>
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ duration: 0.3, type: "spring", stiffness: 300 }}
        >
          <AlertDialogHeader className="space-y-4 pb-2">
            <div className="flex items-start gap-3 sm:gap-4">
              <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ delay: 0.1, type: "spring", stiffness: 200, damping: 15 }}
                className="p-3 rounded-full bg-background/80 backdrop-blur-sm shadow-lg ring-2 ring-primary/10 flex-shrink-0"
              >
                {getIcon()}
              </motion.div>
              <div className="flex-1">
                <AlertDialogTitle className="text-lg sm:text-2xl font-bold text-foreground mb-2 break-words pr-2">
                  {options.title}
                </AlertDialogTitle>
                <AlertDialogDescription className="text-sm sm:text-base text-muted-foreground leading-relaxed break-words">
                  {options.description}
                </AlertDialogDescription>
              </div>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-3 sm:gap-2 mt-6 pt-4 border-t border-border/50">
            <AlertDialogCancel className="w-full sm:w-auto order-2 sm:order-1 hover:bg-muted/80 transition-colors">
              {options.cancelText}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirm}
              className={`w-full sm:w-auto order-1 sm:order-2 font-semibold transition-all ${
                options.variant === "destructive" || 
                options.type === "reject" || 
                options.type === "delete" || 
                options.type === "deactivate"
                  ? "bg-destructive hover:bg-destructive/90 text-destructive-foreground shadow-lg shadow-destructive/50 hover:shadow-xl hover:shadow-destructive/60 hover:scale-105"
                  : options.type === "logout"
                  ? "bg-warning hover:bg-warning/90 text-warning-foreground shadow-lg shadow-warning/50 hover:shadow-xl hover:shadow-warning/60 hover:scale-105"
                  : "gradient-primary text-primary-foreground shadow-glow hover:scale-105"
              }`}
            >
              {options.confirmText}
            </AlertDialogAction>
          </AlertDialogFooter>
        </motion.div>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { confirm, Dialog };
};
