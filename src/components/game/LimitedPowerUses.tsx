import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

/** A compact visible charge with a taller, individually labelled interaction area. */
export function PowerUseCheckbox(props: Omit<ComponentProps<typeof Checkbox>, "className">) {
  return <label className="power-usage-target" title={props.title ?? props["aria-label"]} onClick={event => event.stopPropagation()}>
    <Checkbox {...props} data-power-use className="h-3 w-3 border-blue-400 data-[state=checked]:border-blue-500 data-[state=checked]:bg-blue-500 data-[state=checked]:text-white [&_svg]:h-2.5 [&_svg]:w-2.5" />
  </label>;
}

/** Presentation only: callers retain charge ownership and authoritative correction. */
export function LimitedPowerUses({ consumedUses, maxUses, accessibleName, onToggle, className, "data-game-command": gameCommand }: {
  consumedUses: number; maxUses: number; accessibleName: string;
  onToggle: (index: number) => void;
  className?: string;
  "data-game-command"?: true;
}) {
  return <div className={cn("flex shrink-0", className)} onClick={event => event.stopPropagation()}>
    {Array.from({ length: maxUses }, (_, index) => {
      const label = `${accessibleName} · ${index + 1}`;
      return <PowerUseCheckbox key={index} data-game-command={gameCommand} checked={consumedUses > index}
        aria-label={label} onCheckedChange={() => onToggle(index)} />;
    })}
  </div>;
}
