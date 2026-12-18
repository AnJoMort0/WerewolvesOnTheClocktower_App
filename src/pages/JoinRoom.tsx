import { isRoomClosed } from "@/lib/roomClosure";
import { ClosedRoom } from "@/components/game/ClosedRoom";
import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { motion } from "framer-motion";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import villagerIcon from "@/assets/display/icons/villager.webp";
import { t, getToast, getTranslation, type Language } from "@/lib/i18n";
import { getPlayerSession, savePlayerSession } from "@/lib/playerSession";

function JoinRoom() {
  const { code: pathCode } = useParams<{ code: string }>();
  const [searchParams] = useSearchParams();
  const code = pathCode ?? searchParams.get("room") ?? "";
  return <JoinRoomSession key={code.toUpperCase()} code={code} />;
}

function JoinRoomSession({ code }: { code: string }) {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [closed, setClosed] = useState(false);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [roomStatus, setRoomStatus] = useState<string>("lobby");
  const [error, setError] = useState<"missing" | "connection" | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [lang, setLang] = useState<Language>("pt");
  const travellerCopy = getTranslation(lang).ui.travellers;

  useEffect(() => {
    if (!code) return;
    let active = true;
    const fetchRoom = async () => {
      const { data, error } = await supabase
        .from("rooms")
        .select("id, status, language, game_over_state")
        .eq("code", code.toUpperCase())
        .maybeSingle();

      if (!active) return;
      if (error) {
        setError("connection");
        return;
      }
      if (!data) {
        setError("missing");
        return;
      }
      const roomLang = (data as { language?: string }).language;
      if (roomLang === "en" || roomLang === "fr" || roomLang === "pt") setLang(roomLang);
      if (isRoomClosed(data.game_over_state)) { setClosed(true); return; }
      // Try the bounded current-player session first, regardless of room status.
      const codeKey = code.toUpperCase();
      const storedSession = getPlayerSession({ roomId: data.id, roomCode: codeKey });
      if (storedSession?.playerId) {
        const { data: pCheck } = await supabase
          .from("players").select("id").eq("id", storedSession.playerId).eq("room_id", data.id).maybeSingle();
        if (!active) return;
        if (pCheck) { navigate(`/play/${storedSession.playerId}`); return; }
      }
      setRoomId(data.id);
      setRoomStatus(data.status);
    };
    void fetchRoom().catch(() => { if (active) setError("connection"); });
    return () => { active = false; };
  }, [code, loadAttempt, navigate]);

  const joining = useRef(false);
  const joinGame = async () => {
    const playerName = name.trim();
    if (!roomId || !playerName || joining.current) return;
    joining.current = true;
    setLoading(true);

    try {
      const current = await supabase.from("rooms").select("game_over_state").eq("id", roomId).single();
      if (current.error) { toast.error(t("roomLoadError", lang)); return; }
      if (isRoomClosed(current.data?.game_over_state)) { setClosed(true); return; }
      const { data: existing, error: lookupError } = await supabase
        .from("players")
        .select("id, name, player_token")
        .eq("room_id", roomId);

      if (lookupError) {
        toast.error(t("roomLoadError", lang));
        return;
      }

      const existingPlayer = existing?.find((player) => player.name.toLowerCase() === playerName.toLowerCase());
      if (existingPlayer) {
        savePlayerSession({
          playerId: existingPlayer.id, playerToken: existingPlayer.player_token, roomId, roomCode: code,
        });
        navigate(`/play/${existingPlayer.id}`);
        return;
      }

      if (roomStatus !== "lobby" && roomStatus !== "playing") {
        toast.error(t("gameAlreadyStarted", lang));
        return;
      }

      const { data, error } = await supabase
        .from("players")
        .insert(roomStatus === "playing"
          ? { room_id: roomId, name: playerName, is_traveller: true, traveller_state: "requested" }
          : { room_id: roomId, name: playerName })
        .select()
        .single();

      if (!data || error) {
        toast.error(getToast("genericError", lang));
        return;
      }
      savePlayerSession({ playerId: data.id, playerToken: data.player_token, roomId, roomCode: code });
      navigate(`/play/${data.id}`);
    } catch {
      toast.error(getToast("genericError", lang));
    } finally {
      joining.current = false;
      setLoading(false);
    }
  };

  if (closed) return <ClosedRoom language={lang} />;

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center space-y-4"
        >
          <img src={villagerIcon} alt="" className="mx-auto h-10 w-10 opacity-40" />
          <p role="status" className="font-display text-xl text-primary">{t(error === "missing" ? "roomNotFound" : "roomLoadError", lang)}</p>
          {error === "connection" && <Button type="button" onClick={() => {
            setError(null);
            setLoadAttempt((attempt) => attempt + 1);
          }}>{t("retry", lang)}</Button>}
          <Button variant="secondary" onClick={() => navigate("/")}>
            {t("backHome", lang)}
          </Button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="w-full max-w-sm space-y-8 text-center"
      >
        <div className="space-y-2">
          <img src={villagerIcon} alt="" className="mx-auto h-10 w-10 opacity-60" />
          <h1 className="font-display text-2xl font-bold text-gradient-blood">
            {t("appTitle", lang)}
          </h1>
          <p className="text-muted-foreground/40 text-xs font-body">
            {t("byline", lang)}
          </p>
          <p className="text-muted-foreground">
            {t("roomLabel", lang)} <span className="font-display tracking-widest">{code?.toUpperCase()}</span>
          </p>
          {roomStatus === "playing" && (
            <div className="mt-4 rounded-lg border border-gold/40 bg-gold/10 p-4">
              <h2 className="font-display text-lg text-gold">{travellerCopy.joinTitle}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{travellerCopy.joinDescription}</p>
            </div>
          )}
        </div>

        {(roomStatus === "lobby" || roomStatus === "playing") && <form className="space-y-4" onSubmit={(event) => {
          event.preventDefault();
          if (!loading) void joinGame();
        }}>
          <Input
            aria-label={t("yourName", lang)}
            placeholder={t("yourName", lang)}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={20}
            className="h-14 text-center text-xl bg-secondary border-border placeholder:text-muted-foreground/50"
          />
          <Button
            type="submit"
            disabled={!roomId || !name.trim() || loading}
            className="w-full h-14 text-lg font-display tracking-wider bg-primary hover:bg-blood-glow glow-blood"
          >
            {roomStatus === "playing"
              ? travellerCopy.requestJoin
              : getTranslation(lang).ui.actions.enter}
          </Button>
        </form>}
        {roomStatus !== "lobby" && roomStatus !== "playing" && (
          <p className="text-destructive">{t("gameAlreadyStarted", lang)}</p>
        )}
      </motion.div>
    </div>
  );
};

export default JoinRoom;
