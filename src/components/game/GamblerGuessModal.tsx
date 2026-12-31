import { seatAngle } from "@/lib/circleLayout";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check, Dices, Route, Search, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { GameModal, GamePanel } from "./GameModal";
import { ActionSelectionPrompt } from "./ActionSelectionPrompt";
import { format, getRoleLabel, getTranslation, type Language } from "@/lib/i18n";
import { PHONE_ACTION_PRESENTATION } from "@/lib/phoneActionPresentation";
import { PHONE_MODE } from "@/lib/phoneActionModes";
import type { PhoneView } from "@/lib/phoneActions";
import { type RoleId } from "@/lib/roles";
import { getRoleGroup, getRoleTeam, ROLE_DISPLAY_ORDER, ROLE_TEAM_LABELS, type RoleTeam } from "@/lib/rolePresentation";
import { resolveRoleImage } from "@/lib/skinPacks";
import { useSkinPack } from "@/lib/skinPackContext";
import { getGamblerPathPlayerIds } from "@/lib/gambler";

const MAP_RADIUS_PERCENT = 39;

const GUESSABLE_ROLES = ROLE_DISPLAY_ORDER;

function normalizeSearchText(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

const ROLE_SECTIONS: Array<{ team: "villagers" | "evilBeing" | "flexible" | "solo" | "traveller"; teams: RoleTeam[] }> = [
  { team: "villagers", teams: ["villagers"] },
  { team: "evilBeing", teams: ["evilBeing"] },
  { team: "flexible", teams: ["flexible", "villagersFlex"] },
  { team: "solo", teams: ["solo"] },
  { team: "traveller", teams: ["traveller"] },
];

export function GamblerGuessModal({ session, language, pending = false, connected = true, embedded = false,
  onConfirmPlayers, onConfirmRole, onIgnore, onClose }: {
  session: PhoneView;
  language: Language;
  pending?: boolean;
  connected?: boolean;
  embedded?: boolean;
  onConfirmPlayers: (playerIds: string[]) => void;
  onConfirmRole: (roleId: RoleId) => void;
  onIgnore?: () => void;
  onClose?: () => void;
}) {
  const ui = getTranslation(language).ui;
  const text = ui.phoneActions;
  const actions = ui.actions;
  const { skinPackId, seasonalEnabled = true, flexibleEnabled = true } = useSkinPack();
  const [endpoints, setEndpoints] = useState<string[]>([]);
  const [longerPath, setLongerPath] = useState(false);
  const [lastRemoved, setLastRemoved] = useState<{ id: string; anchor: string; previousPathKey: string } | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState<RoleId | null>(null);
  const [roleQuery, setRoleQuery] = useState("");
  useEffect(() => {
    setEndpoints([]);
    setLongerPath(false);
    setLastRemoved(null);
    setSelectedRoleId(null);
    setRoleQuery("");
  }, [session.id]);

  const players = useMemo(() => [...session.players]
    .sort((left, right) => (left.seat_position ?? 999) - (right.seat_position ?? 999)), [session.players]);
  const selectableIds = players.filter((player) => player.selectable).map((player) => player.id);
  const localPlayerIds = endpoints.length === 0 ? []
    : getGamblerPathPlayerIds(selectableIds, endpoints[0], endpoints[1], longerPath);
  const selectedPlayerIds = session.gamblerReveal?.playerIds ?? session.pendingTargetPlayerIds ?? localPlayerIds;
  const selectedPlayerSet = new Set(selectedPlayerIds);
  const endpointSet = new Set(endpoints);
  const choosingRole = !!session.pendingTargetPlayerIds?.length && !session.gamblerReveal;
  useEffect(() => {
    if (!choosingRole) setRoleQuery("");
  }, [choosingRole]);
  const reveal = session.gamblerReveal;
  const bodyRef = useRef<HTMLDivElement>(null);
  const previousResult = useRef({ id: session.id, revealed: !!reveal });
  const revealed = !!reveal;
  useLayoutEffect(() => {
    const previous = previousResult.current;
    if (previous.id === session.id && !previous.revealed && revealed && bodyRef.current) bodyRef.current.scrollTop = 0;
    previousResult.current = { id: session.id, revealed };
  }, [session.id, revealed]);
  const ignored = session.ignored === true;
  const visibleRoles = GUESSABLE_ROLES.filter((roleId) => {
    const group = getRoleGroup(roleId);
    if (group === "complex") return session.hasAdvancedRolesInGame === true;
    if (group === "lame") return session.hasLameRolesInGame === true;
    return true;
  });
  const normalizedRoleQuery = normalizeSearchText(roleQuery.trim());
  const displayedRoles = choosingRole && normalizedRoleQuery
    ? visibleRoles.filter((roleId) => (
      normalizeSearchText(roleId).includes(normalizedRoleQuery)
      || normalizeSearchText(getRoleLabel(roleId, language)).includes(normalizedRoleQuery)
    ))
    : visibleRoles;

  const toggleEndpoint = (playerId: string) => {
    if (!session.players.some((player) => player.id === playerId && player.selectable)) return;
    if (endpoints.includes(playerId)) {
      if (endpoints.length === 2) {
        const anchor = endpoints.find((id) => id !== playerId)!;
        setEndpoints([anchor]);
        setLastRemoved({ id: playerId, anchor, previousPathKey: [...localPlayerIds].sort().join(",") });
      } else {
        setEndpoints([]);
        setLastRemoved(null);
      }
      setLongerPath(false);
      return;
    }
    if (endpoints.length === 0) {
      setEndpoints([playerId]);
      setLastRemoved(null);
      setLongerPath(false);
      return;
    }
    if (endpoints.length === 1) {
      const shorterPathKey = getGamblerPathPlayerIds(selectableIds, endpoints[0], playerId).sort().join(",");
      const useLongerPath = lastRemoved?.id === playerId && lastRemoved.anchor === endpoints[0]
        && lastRemoved.previousPathKey === shorterPathKey;
      setEndpoints([endpoints[0], playerId]);
      setLongerPath(useLongerPath);
      setLastRemoved(null);
      return;
    }
    setEndpoints([endpoints[1], playerId]);
    setLastRemoved(null);
    setLongerPath(false);
  };

  if (session.visible === false) return null;

  const playerCircle = <div className="space-y-2">
    <div data-testid="gambler-player-circle" className="relative mx-auto aspect-square w-full max-w-[300px]">
      <Dices className="absolute left-1/2 top-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2 text-violet-300/50" />
      {players.map((player, index) => {
        const angle = seatAngle(index, players.length);
        const isSelected = selectedPlayerSet.has(player.id);
        const isEndpoint = endpointSet.has(player.id);
        return <button key={player.id} type="button" aria-label={player.name} aria-pressed={isSelected}
          disabled={choosingRole || !!reveal || pending || !connected || !player.selectable}
          onClick={() => toggleEndpoint(player.id)}
          className="absolute flex w-14 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1"
          style={{ left: `${50 + MAP_RADIUS_PERCENT * Math.cos(angle)}%`, top: `${50 + MAP_RADIUS_PERCENT * Math.sin(angle)}%` }}>
          <span className={`relative flex h-11 w-11 items-center justify-center rounded-full border-2 font-bold transition-colors ${
            isEndpoint ? "border-violet-200 bg-violet-500/40 ring-2 ring-violet-300/40"
            : isSelected ? "border-violet-400 bg-violet-500/20"
            : player.selectable ? "border-border bg-background/70"
            : "border-border bg-background/50 grayscale opacity-30"
          }`}>
            {player.name.charAt(0).toUpperCase()}
            {player.dead && <X className="absolute h-9 w-9 text-muted-foreground" strokeWidth={3} />}
          </span>
          <span className="max-w-full truncate text-xs text-foreground">{player.name}</span>
        </button>;
      })}
    </div>
    {longerPath && endpoints.length === 2 && <p role="status" className="flex items-center justify-center gap-1 text-center text-xs text-violet-200">
      <Route className="h-3.5 w-3.5" />{text.gamblerLongPath}
    </p>}
  </div>;

  const roleGrid = <div data-testid="gambler-role-grid" className="space-y-5">
    {choosingRole && displayedRoles.length === 0 ? (
      <p role="status" className="rounded-md border border-border/60 bg-card/60 px-3 py-6 text-center text-sm text-muted-foreground">
        {ui.noMatchingRoles}
      </p>
    ) : ROLE_SECTIONS.map((section) => {
      const roles = displayedRoles.filter((roleId) => section.teams.includes(getRoleTeam(roleId)));
      if (roles.length === 0) return null;
      return <section key={section.team} className="space-y-2" aria-labelledby={`gambler-${section.team}`}>
        <h3 id={`gambler-${section.team}`} className="sticky top-0 z-10 border-b border-violet-400/30 bg-card/95 py-1 font-display text-sm uppercase tracking-wider text-violet-200">
          {ROLE_TEAM_LABELS[section.team][language]}
        </h3>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {roles.map((roleId) => {
            const selected = selectedRoleId === roleId || reveal?.roleId === roleId;
            return <button key={roleId} type="button" disabled={!!reveal || pending || !connected}
              aria-label={getRoleLabel(roleId, language)} aria-pressed={selected}
              onClick={() => setSelectedRoleId(roleId)}
              className={`min-w-0 rounded-md border p-2 text-center transition-colors ${selected
                ? "border-violet-300 bg-violet-500/20 ring-1 ring-violet-300/40"
                : "border-border bg-card/60 hover:border-violet-400/60"}`}>
              <img src={resolveRoleImage(roleId, { skinPackId, seasonalEnabled, flexibleEnabled }).src} alt="" draggable={false}
                className="mx-auto aspect-square w-full max-w-20 rounded object-cover" />
              <span className="mt-1 block truncate text-[10px] text-muted-foreground">{roleId}</span>
              <strong className="block text-xs leading-tight text-foreground">{getRoleLabel(roleId, language)}</strong>
            </button>;
          })}
        </div>
      </section>;
    })}
  </div>;

  const content = ignored ? <div role="status" className="rounded-lg border border-muted-foreground/30 bg-muted/20 p-6 text-center text-muted-foreground">
    {format(text.ignoredComplete, {
      actor: session.players.find((player) => session.participantIds.includes(player.id))?.name ?? getRoleLabel("t02", language),
    })}
  </div> : reveal ? <div className="space-y-4">
    <div role="status" className={`rounded-lg border p-6 text-center ${reveal.correct
      ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-200"
      : "border-destructive/50 bg-destructive/10 text-red-200"}`}>
      {reveal.correct ? <ThumbsUp className="mx-auto mb-3 h-12 w-12" /> : <ThumbsDown className="mx-auto mb-3 h-12 w-12" />}
      <strong className="font-display text-2xl">{reveal.correct ? actions.yes : actions.no}</strong>
      <p className="mt-2 text-sm">{reveal.correct ? null : text.gamblerWrong}</p>
    </div>
    {roleGrid}
  </div> : choosingRole ? <div className="space-y-4">
    <ActionSelectionPrompt instruction={text.chooseCharacter}
      selection={selectedRoleId ? getRoleLabel(selectedRoleId, language) : null}
      selectionLabel={text.selectedTarget} emptyLabel={text.noCharacterSelected} />
    <div className="relative">
      <Search aria-hidden="true" className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        value={roleQuery}
        onChange={(event) => setRoleQuery(event.target.value)}
        placeholder={ui.searchRoles}
        aria-label={ui.searchRoles}
        autoComplete="off"
        spellCheck={false}
        disabled={pending || !connected}
        className="h-9 bg-background/80 pl-8 text-sm"
      />
    </div>
    {roleGrid}
  </div> : <div className="space-y-4">
    <ActionSelectionPrompt instruction={text.chooseOneOrTwoPlayers}
      selection={selectedPlayerIds.map((id) => players.find((player) => player.id === id)?.name).filter(Boolean).join(", ")}
      selectionLabel={text.selectedTarget} emptyLabel={text.noTargetSelected}
    />
    {playerCircle}
  </div>;

  const footer = <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
    {!session.completed && !choosingRole && !reveal && <Button disabled={selectedPlayerIds.length === 0 || pending || !connected}
      onClick={() => onConfirmPlayers(selectedPlayerIds)}>
      <Check className="mr-2 h-4 w-4" />{actions.confirm}
    </Button>}
    {!session.completed && choosingRole && <Button disabled={!selectedRoleId || pending || !connected}
      onClick={() => selectedRoleId && onConfirmRole(selectedRoleId)}>
      <Dices className="mr-2 h-4 w-4" />{actions.confirm}
    </Button>}
    {onIgnore && !session.completed && !choosingRole && !reveal && <Button variant="secondary" onClick={onIgnore}
      disabled={pending || !connected}>
      <X className="mr-2 h-4 w-4" />{actions.ignore}
    </Button>}
    {onClose && <Button variant="secondary" onClick={onClose} disabled={pending || !connected}>
      <X className="mr-2 h-4 w-4" />{actions.close}
    </Button>}
  </div>;
  const subtitle = reveal ? getRoleLabel(reveal.roleId, language) : undefined;
  const title = getRoleLabel("t02", language);
  const panelClass = `max-h-[calc(100dvh-12rem)] border-violet-400/40 ring-violet-400/10 ${PHONE_ACTION_PRESENTATION[PHONE_MODE.GAMBLER_GUESS].iconClass}`;
  return embedded
    ? <GamePanel title={title} subtitle={subtitle} footer={footer} className={panelClass} bodyRef={bodyRef}>{content}</GamePanel>
    : <GameModal open onClose={onClose ?? (() => undefined)} title={title} subtitle={subtitle} closeLabel={actions.close}
      showCloseButton={false} dismissible={!!onClose && !pending && connected} footer={footer} bodyRef={bodyRef} wide>{content}</GameModal>;
}
