import { VillageChronicle } from "@/components/game/VillageChronicle";
import { VillageClock } from "@/components/game/VillageClock";
import { ClosedRoom } from "@/components/game/ClosedRoom";
import { usePublicRoomDisplay } from "@/hooks/usePublicRoomDisplay";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { readRoomDisplayLog, roomDisplayLogKey } from "@/lib/roomDisplay";
import { QRCodeSVG } from "qrcode.react";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, Maximize, Minimize, Moon, Scale, ScrollText, Sun, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PlayerCircle } from "@/components/game/PlayerCircle";
import { PhaseAtmosphere } from "@/components/game/PhaseAtmosphere";
import { GameLogModal } from "@/components/game/GameLogModal";
import { GameOverModal } from "@/components/game/GameOverModal";
import { RulebookModal } from "@/components/game/RulebookModal";
import { SkinPackSelectButton } from "@/components/game/SkinPackSelector";
import { LanguageContext, coerceLanguage, getTranslation, t } from "@/lib/i18n";
import { normalizeStatusEffectSet } from "@/lib/effects";
import type { StatusEffect } from "@/lib/effects";
import { isRoleId } from "@/lib/roles";
import { parseTimerState } from "@/lib/timerState";
import { useProjectedRoomTimer } from "@/hooks/useProjectedRoomTimer";
import { getLanConfig } from "@/lib/lanMode";
import { buildJoinUrl, getDefaultJoinBaseUrl } from "@/lib/joinUrl";

export default function RoomDisplay() {
  const { roomId = "" } = useParams<{ roomId: string }>();
  return <RoomDisplaySession key={roomId} roomId={roomId} />;
}

function RoomDisplaySession({ roomId }: { roomId: string }) {
  const navigate = useNavigate();
  const lifecycle = usePublicRoomDisplay(roomId);
  const snapshot = lifecycle.snapshot;
  const [searchParams] = useSearchParams();
  const gmDisplay = searchParams.get("gmDisplay") === "1";
  const [sharedLog, setSharedLog] = useState(() => gmDisplay ? readRoomDisplayLog(roomId) : null);
  useEffect(() => {
    const refresh = () => setSharedLog(gmDisplay ? readRoomDisplayLog(roomId) : null);
    refresh();
    const changed = (event: StorageEvent) => { if (event.key === roomDisplayLogKey(roomId)) refresh(); };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, [roomId, gmDisplay]);
  const [gameLogOpen, setGameLogOpen] = useState(false);
  const [rulebookOpen, setRulebookOpen] = useState(false);
  const [qrPopupOpen, setQrPopupOpen] = useState(false);
  const [dismissedGameOverId, setDismissedGameOverId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(() => !!document.fullscreenElement);

  useEffect(() => {
    const handleFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    } else {
      void document.documentElement.requestFullscreen?.();
    }
  };

  const language = lifecycle.language ?? coerceLanguage(snapshot?.language);
  const ui = getTranslation(language).ui;
  const copy = ui.roomDisplay;
  const actions = ui.actions;
  const permanentlyDead = useMemo(() => new Set(snapshot?.permanentlyDead ?? []), [snapshot?.permanentlyDead]);
  const liveLog = gmDisplay ? sharedLog : null;
  const playerEffects = useMemo(() => Object.fromEntries(
    Object.entries(liveLog?.playerEffects ?? {}).map(([playerId, effects]) => [playerId, normalizeStatusEffectSet(effects)]),
  ) as Record<string, Set<StatusEffect>>, [liveLog]);
  useEffect(() => { if (!liveLog) setGameLogOpen(false); }, [liveLog]);
  const totalSlots = Math.max(1, snapshot?.status === "lobby" ? snapshot.players.length : 0,
    ...(snapshot?.players.map(player => (player.seat_position ?? -1) + 1) ?? []));
  const visibleTimer = useProjectedRoomTimer(parseTimerState(snapshot?.timerState),
    lifecycle.status === "ready" && snapshot?.status === "playing" && !snapshot.gameOver
      ? { phase: snapshot.phase, number: snapshot.phaseNumber } : null);

  if (lifecycle.status === "closed") return <ClosedRoom language={language} />;

  if (!snapshot || lifecycle.status !== "ready") {
    return (
      <LanguageContext.Provider value={language}>
        <div className="flex min-h-screen items-center justify-center p-6 text-center">
          <div className="space-y-3">
            <ScrollText className="mx-auto h-8 w-8 text-muted-foreground" />
            <h1 className="font-display text-2xl text-foreground">{copy.title}</h1>
            <p role="status" className="text-muted-foreground">{lifecycle.status === "connection" ? t("roomLoadError", language) : copy.waiting}</p>
            {lifecycle.status === "connection" && <Button onClick={lifecycle.retry}>{t("retry", language)}</Button>}
            <Button variant="secondary" onClick={() => navigate("/")}>{t("backHome", language)}</Button>
          </div>
        </div>
      </LanguageContext.Provider>
    );
  }

  const phaseLabel = snapshot.phase === "night" ? copy.night : snapshot.phase === "day" ? copy.day : copy.tribunal;
  const joinUrl = snapshot.joinUrl ?? buildJoinUrl(snapshot.roomCode,
    getLanConfig()?.joinBaseUrl || getDefaultJoinBaseUrl(window.location.origin, import.meta.env.VITE_PUBLIC_APP_URL));

  return (
    <LanguageContext.Provider value={language}>
      <PhaseAtmosphere phase={snapshot.status === "playing" ? snapshot.phase : null}
        entries={snapshot.chronicle} cycle={snapshot.phaseNumber} emphasis="public" className="flex h-screen flex-col overflow-hidden">
        <div className="relative z-10 flex min-h-24 shrink-0 flex-wrap items-center justify-end gap-3 px-3 py-2 sm:px-5">
          <div className="flex flex-wrap items-center justify-end gap-3">
            <div className="flex items-center gap-1 rounded-md border border-border bg-card/40 p-1">
              {liveLog && <Button type="button" size="icon" variant="secondary" onClick={() => setGameLogOpen(true)} title={copy.log} aria-label={copy.log}>
                <ScrollText className="h-4 w-4" />
              </Button>}
              <SkinPackSelectButton language={language} />
              <Button type="button" size="icon" variant="secondary" onClick={() => setRulebookOpen(true)} title={copy.rulebook} aria-label={copy.rulebook}>
                <BookOpen className="h-4 w-4" />
              </Button>
              <Button type="button" size="icon" variant="secondary" onClick={toggleFullscreen} title={isFullscreen ? copy.exitFullscreen : copy.fullscreen} aria-label={isFullscreen ? copy.exitFullscreen : copy.fullscreen}>
                {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
              </Button>
              <Button type="button" size="icon" variant="secondary" onClick={() => window.close()} title={actions.close} aria-label={actions.close}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <div className="rounded-lg border border-border bg-secondary px-5 py-3">
                <span className="font-display text-2xl tracking-[0.22em] text-foreground sm:text-3xl">{snapshot.roomCode}</span>
              </div>
              <button
                type="button"
                onClick={() => setQrPopupOpen(true)}
                className="rounded-lg bg-parchment p-2 transition-opacity hover:opacity-80"
                aria-label="QR"
              >
                <QRCodeSVG value={joinUrl} size={76} bgColor="hsl(40, 30%, 85%)" fgColor="hsl(30, 10%, 8%)" />
              </button>
            </div>
          </div>
        </div>

        <main className="min-h-0 flex-1 overflow-auto px-3 py-4">
          <section className="mx-auto flex min-h-full w-full max-w-[112rem] flex-col items-center justify-center gap-4 xl:flex-row">
            <div className="flex max-w-full shrink-0 flex-col items-center gap-4">
              <div className="phase-indicator flex items-center gap-2 rounded-lg border px-4 py-2">
                {snapshot.phase === "night" ? <Moon className="h-5 w-5" /> : snapshot.phase === "day" ? <Sun className="h-5 w-5" /> : <Scale className="h-5 w-5" />}
                <p className="font-display text-xl tracking-widest">{phaseLabel} {snapshot.phaseNumber}</p>
              </div>
              {visibleTimer && <VillageClock timer={visibleTimer} />}
            </div>
            <PlayerCircle
              players={snapshot.players}
              totalSlots={totalSlots}
              onDropPlayer={() => undefined}
              permanentlyDead={permanentlyDead}
              publicRoleAssignments={{ ...Object.fromEntries(snapshot.players.flatMap((player) => (
                player.is_traveller && isRoleId(player.traveller_role)
                  ? [[player.id, player.traveller_role]]
                  : []
              ))), ...snapshot.publicRoleAssignments }}
              hideSensitiveInfo
            />
            {snapshot.status === "playing" && <VillageChronicle entries={snapshot.chronicle ?? []} cycle={snapshot.phaseNumber} language={language} />}
          </section>
        </main>

        {liveLog && <GameLogModal
          open={gameLogOpen}
          onOpenChange={setGameLogOpen}
          language={language}
          events={liveLog.events}
          players={liveLog.players}
          roleAssignments={liveLog.roleAssignments}
          playerStatuses={liveLog.playerStatuses}
          permanentlyDead={new Set(liveLog.permanentlyDead)}
          playerEffects={playerEffects}
          poisonedPlayerId={liveLog.poisonedPlayerId}
          poisonedPlayerIds={new Set(liveLog.poisonedPlayerIds)}
          illusionPlayerId={liveLog.illusionPlayerId}
          illusionPlayerIds={new Set(liveLog.illusionPlayerIds)}
        />}
        <RulebookModal open={rulebookOpen} onOpenChange={setRulebookOpen} language={language} beginnerMode={snapshot.beginnerMode ?? false} />
        <GameOverModal
          result={snapshot.gameOver?.id !== dismissedGameOverId ? snapshot.gameOver : null}
          onDismiss={() => setDismissedGameOverId(snapshot.gameOver?.id ?? null)}
        />
        <AnimatePresence>
          {qrPopupOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[70] flex items-center justify-center bg-background/90 p-4 backdrop-blur-sm"
              onClick={() => setQrPopupOpen(false)}
            >
              <motion.div
                initial={{ scale: 0.85 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0.85 }}
                className="flex max-h-[calc(100vh-2rem)] flex-col items-center gap-5"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="rounded-lg bg-parchment p-4 shadow-md">
                  <QRCodeSVG
                    value={joinUrl}
                    size={512}
                    bgColor="hsl(40, 30%, 85%)"
                    fgColor="hsl(30, 10%, 8%)"
                    style={{ width: "min(78vw, 60vh, 32rem)", height: "auto", maxWidth: "100%" }}
                  />
                </div>
                <div className="rounded-lg border border-border bg-secondary px-7 py-3 font-display text-4xl tracking-[0.3em] text-foreground">
                  {snapshot.roomCode}
                </div>
                <button type="button" onClick={() => setQrPopupOpen(false)} className="font-display text-sm uppercase tracking-widest text-muted-foreground hover:text-foreground">
                  {actions.close}
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </PhaseAtmosphere>
    </LanguageContext.Provider>
  );
}
