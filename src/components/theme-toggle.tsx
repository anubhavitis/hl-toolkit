import { Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme, type Theme } from "@/components/theme-provider";

const next: Record<Theme, Theme> = { light: "dark", dark: "system", system: "light" };
const icons = { light: Sun, dark: Moon, system: Monitor };

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const Icon = icons[theme];
  const label = `Theme: ${theme}`;
  return (
    <Button variant="ghost" size="icon" className="rounded-full" aria-label={label} title={label} onClick={() => setTheme(next[theme])}>
      <Icon className="h-4 w-4" />
    </Button>
  );
}
