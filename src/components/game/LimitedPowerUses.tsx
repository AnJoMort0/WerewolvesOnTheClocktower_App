import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

/** Presentation only: callers retain charge ownership and authoritative correction. */
export function LimitedPowerUses({ consumedUses, maxUses, accessibleName, onToggle, checkboxClassName, className, "data-game-command": gameCommand }: {
  consumedUses: number; maxUses: number; accessibleName: string;
  onToggle: (index: number) => void;
  checkboxClassName?: string; className?: string;
  "data-game-command"?: true;
}) {
  return <div className={cn("flex shrink-0 gap-1", className)} onClick={event => event.stopPropagation()}>
    {Array.from({ length: maxUses }, (_, index) => {
      const label = `${accessibleName} · ${index + 1}`;
      return <label key={index} title={label} className="power-usage-target min-h-6 min-w-6">
        <Checkbox data-game-command={gameCommand} checked={consumedUses > index} aria-label={label}
          onCheckedChange={() => onToggle(index)}
          className={cn("h-4 w-4 border-primary data-[state=checked]:bg-primary", checkboxClassName)} />
      </label>;
    })}
  </div>;
}
