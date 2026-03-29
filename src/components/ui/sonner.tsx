import { Toaster as Sonner, toast } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      position="bottom-right"
      expand={true}
      richColors={true}
      closeButton={true}
      duration={4000}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-2 group-[.toaster]:border-border/50 group-[.toaster]:shadow-2xl group-[.toaster]:rounded-xl group-[.toaster]:backdrop-blur-sm group-[.toaster]:bg-background/95",
          success:
            "group-[.toaster]:bg-emerald-50/95 group-[.toaster]:border-emerald-200 group-[.toaster]:text-emerald-900 dark:group-[.toaster]:bg-emerald-950/95 dark:group-[.toaster]:border-emerald-800 dark:group-[.toaster]:text-emerald-100",
          error:
            "group-[.toaster]:bg-red-50/95 group-[.toaster]:border-red-200 group-[.toaster]:text-red-900 dark:group-[.toaster]:bg-red-950/95 dark:group-[.toaster]:border-red-800 dark:group-[.toaster]:text-red-100",
          info:
            "group-[.toaster]:bg-blue-50/95 group-[.toaster]:border-blue-200 group-[.toaster]:text-blue-900 dark:group-[.toaster]:bg-blue-950/95 dark:group-[.toaster]:border-blue-800 dark:group-[.toaster]:text-blue-100",
          warning:
            "group-[.toaster]:bg-amber-50/95 group-[.toaster]:border-amber-200 group-[.toaster]:text-amber-900 dark:group-[.toaster]:bg-amber-950/95 dark:group-[.toaster]:border-amber-800 dark:group-[.toaster]:text-amber-100",
          description: "group-[.toast]:text-muted-foreground group-[.toast]:text-sm",
          actionButton:
            "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground group-[.toast]:rounded-lg group-[.toast]:font-medium group-[.toast]:shadow-md hover:group-[.toast]:shadow-lg",
          cancelButton:
            "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground group-[.toast]:rounded-lg group-[.toast]:font-medium",
          closeButton:
            "group-[.toast]:bg-transparent group-[.toast]:text-foreground/50 hover:group-[.toast]:text-foreground hover:group-[.toast]:bg-muted/50",
        },
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
