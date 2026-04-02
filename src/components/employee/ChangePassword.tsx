import { useState } from "react";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { Lock, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useChangePassword } from "@/hooks/useAuth";

export const ChangePassword = () => {
  const { t } = useTranslation();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const changePassword = useChangePassword();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMessage("");
    setErrorMessage("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setErrorMessage(t("profileComponents.allFieldsRequired"));
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMessage(t("profileComponents.passwordsNoMatch"));
      return;
    }

    if (newPassword.length < 8) {
      setErrorMessage(t("profileComponents.passwordMin8"));
      return;
    }

    if (currentPassword === newPassword) {
      setErrorMessage(t("profileComponents.passwordMustDiffer"));
      return;
    }

    const complexityErrors: string[] = [];
    if (!/[a-z]/.test(newPassword)) complexityErrors.push(t("profileComponents.passwordNeedsLowercase"));
    if (!/[A-Z]/.test(newPassword)) complexityErrors.push(t("profileComponents.passwordNeedsUppercase"));
    if (!/\d/.test(newPassword)) complexityErrors.push(t("profileComponents.passwordNeedsNumber"));
    if (!/[@$!%*?&]/.test(newPassword)) complexityErrors.push(t("profileComponents.passwordNeedsSpecial"));
    if (complexityErrors.length > 0) {
      setErrorMessage(complexityErrors.join(" "));
      return;
    }

    try {
      await changePassword.mutateAsync({
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMessage(t("profileComponents.passwordSuccess"));
    } catch (error: any) {
      setSuccessMessage("");
      const details = Array.isArray(error?.details) ? error.details.join(" ") : "";
      setErrorMessage(details || error?.message || t("settingsPage.passwordChangeFailed"));
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-xl p-4 sm:p-6 shadow-card border border-border/50"
    >
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 rounded-lg bg-primary/10">
          <Lock className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-foreground">{t("profileComponents.changePasswordTitle")}</h3>
          <p className="text-sm text-muted-foreground">{t("profileComponents.changePasswordSubtitle")}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {successMessage ? (
          <div className="rounded-md border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
            {successMessage}
          </div>
        ) : null}
        {errorMessage ? (
          <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {errorMessage}
          </div>
        ) : null}
        <div className="space-y-2">
          <Label htmlFor="currentPassword">{t("profileComponents.currentPassword")}</Label>
          <div className="relative">
            <Input
              id="currentPassword"
              type={showCurrentPassword ? "text" : "password"}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder={t("profileComponents.currentPasswordPh")}
              className="pr-10"
              disabled={changePassword.isPending}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
              onClick={() => setShowCurrentPassword(!showCurrentPassword)}
            >
              {showCurrentPassword ? (
                <EyeOff className="w-4 h-4 text-muted-foreground" />
              ) : (
                <Eye className="w-4 h-4 text-muted-foreground" />
              )}
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="newPassword">{t("profileComponents.newPassword")}</Label>
          <div className="relative">
            <Input
              id="newPassword"
              type={showNewPassword ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={t("profileComponents.newPasswordPh")}
              className="pr-10"
              disabled={changePassword.isPending}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
              onClick={() => setShowNewPassword(!showNewPassword)}
            >
              {showNewPassword ? (
                <EyeOff className="w-4 h-4 text-muted-foreground" />
              ) : (
                <Eye className="w-4 h-4 text-muted-foreground" />
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">{t("profileComponents.passwordHint")}</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirmPassword">{t("profileComponents.confirmPassword")}</Label>
          <div className="relative">
            <Input
              id="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={t("profileComponents.confirmPasswordPh")}
              className="pr-10"
              disabled={changePassword.isPending}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
            >
              {showConfirmPassword ? (
                <EyeOff className="w-4 h-4 text-muted-foreground" />
              ) : (
                <Eye className="w-4 h-4 text-muted-foreground" />
              )}
            </Button>
          </div>
        </div>

        <Button
          type="submit"
          className="w-full gradient-primary text-primary-foreground shadow-glow"
          disabled={changePassword.isPending}
        >
          {changePassword.isPending ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              {t("profileComponents.updating")}
            </>
          ) : (
            <>
              <Lock className="w-4 h-4 mr-2" />
              {t("profileComponents.changePasswordTitle")}
            </>
          )}
        </Button>
      </form>
    </motion.div>
  );
};
