import { useTranslation } from "react-i18next";
import { Languages, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const locales = [
  { code: "en", labelKey: "header.english" as const },
  { code: "bn", labelKey: "header.bangla" as const },
];

export const LanguageSwitcher = () => {
  const { i18n, t } = useTranslation();
  const current = i18n.language?.startsWith("bn") ? "bn" : "en";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" title={t("header.language")}>
          <Languages className="w-5 h-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[140px]">
        {locales.map(({ code, labelKey }) => (
          <DropdownMenuItem
            key={code}
            className="flex items-center justify-between gap-2 cursor-pointer"
            onClick={() => void i18n.changeLanguage(code)}
          >
            <span>{t(labelKey)}</span>
            {current === code ? <Check className="w-4 h-4 shrink-0 text-primary" /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
