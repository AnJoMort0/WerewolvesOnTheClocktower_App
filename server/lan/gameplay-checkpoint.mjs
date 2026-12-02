const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
const identity = value => typeof value === "string" && value.length > 0 && value.length <= 200;
const ids = value => Array.isArray(value) && value.every(identity);
const positive = value => Number.isSafeInteger(value) && value > 0;
const power = value => record(value) && identity(value.id) && identity(value.playerId)
  && value.roleId === "v10" && value.provenance === "original" && identity(value.acquisitionId) && identity(value.lifeId);

// Independently enforced LAN boundary; mechanics continue to run in the GM.
export function isGameplayCheckpoint(checkpoint) {
  if (!record(checkpoint) || checkpoint.version !== 4 || !record(checkpoint.state)) return false;
  const value = checkpoint.state.gameplay;
  if (!record(value) || !record(value.cycle) || !identity(value.cycle.id) || !positive(value.cycle.nightNumber)
    || value.cycle.nightNumber !== checkpoint.state.nightNumber || !positive(value.nextOrder)
    || !record(value.powerInstances) || !Object.entries(value.powerInstances).every(([id, ref]) => power(ref) && id === ref.playerId)
    || !Array.isArray(value.actions) || !attackLedger(value.attacks)
    || !ids(value.completedPhoneActionIds) || new Set(value.completedPhoneActionIds).size !== value.completedPhoneActionIds.length) return false;
  const actionIds = new Set(), requestIds = new Set(), resultIds = new Set();
  let previousOrder = 0;
  for (const action of value.actions) {
    if (!record(action) || !identity(action.id) || actionIds.has(action.id) || action.kind !== "paranoid-assassination"
      || action.cycleId !== value.cycle.id || !positive(action.order) || action.order <= previousOrder || action.order >= value.nextOrder
      || !power(action.power) || (action.requestId !== null && (!identity(action.requestId) || requestIds.has(action.requestId)))
      || !ids(action.selectedTargetIds) || action.selectedTargetIds.length !== 1
      || !ids(action.resolvedTargetIds) || action.resolvedTargetIds.length !== 1
      || !ids(action.randomChoices) || action.randomChoices.length > 1
      || (action.randomChoices.length === 1 && action.randomChoices[0] !== action.resolvedTargetIds[0])
      || !record(action.use) || action.use.field !== "paranoidCharges"
      || (action.use.before !== 0 && action.use.before !== 1) || action.use.after !== action.use.before + 1
      || !ids(action.dependencyIds) || action.dependencyIds.some(id => !actionIds.has(id))
      || !ids(action.logIds) || !record(action.result) || !identity(action.result.id) || resultIds.has(action.result.id)
      || action.result.revision !== 1 || !["successful", "prevented"].includes(action.result.outcome)) return false;
    actionIds.add(action.id);
    resultIds.add(action.result.id);
    if (action.requestId !== null) requestIds.add(action.requestId);
    previousOrder = action.order;
  }
  return true;
}

// LAN validates its wire contract independently of browser mechanics/Postgres.
const shields = ["immunity_full", "immunity_cupid", "immunity_werewolf", "immunity_execution", "immunity_onetime"];
const kinds = ["group-hunt", "individual", "fire", "tetanus", "suicide", "execution", "manual", "override", "permanent"];
const observation = v => record(v) && identity(v.playerId)
  && ["targeted", "clothes_damaged", "clothes_bloodied", "clothes_stained", "clothes_charred", "alert"].includes(v.effect)
  && (v.requiresSuccess === undefined || typeof v.requiresSuccess === "boolean");
const source = v => record(v) && ["pack", "player", "manual"].includes(v.kind)
  && (v.playerId === null || identity(v.playerId)) && identity(v.powerId) && identity(v.mechanicalRole) && identity(v.label);
function costPath(path) {
  if (!ids(path)) return false;
  const [root, owner, store, field] = path;
  const charge = key => key === "paranoidCharges" || key === "shamanCharges";
  if (path.length === 1) return charge(root);
  if (["actorPowerState", "mimePowerState", "boneCollectorPowerState", "drunkardPowerState"].includes(root)) return path.length === 2 && charge(owner);
  if (root === "dogWolfStates") return path.length === 4 && store === "powerState" && charge(field);
  return path.length === 2 && (root === "colossusUsedPlayerIds" || root === "usedTravellerPowerIds");
}
function attackLedger(value) {
  if (!record(value) || !Array.isArray(value.events) || !Array.isArray(value.observationBaseline)
    || !value.observationBaseline.every(observation) || !ids(value.finalizedIds)
    || new Set(value.finalizedIds).size !== value.finalizedIds.length) return false;
  const seen = new Set(), attacks = new Set();
  for (const event of value.events) {
    if (!record(event) || !identity(event.id) || seen.has(event.id) || typeof event.reverted !== "boolean" || !identity(event.targetId)) return false;
    seen.add(event.id);
    if (event.kind === "protection") {
      if (!ids(event.shields) || !ids(event.changed) || ![...event.shields, ...event.changed].every(shield => shields.includes(shield))) return false;
      continue;
    }
    if (!source(event.source) || !ids(event.logIds) || !Array.isArray(event.costs)
      || !event.costs.every(cost => record(cost) && costPath(cost.path)
        && [cost.before, cost.after].every(v => typeof v === "boolean" || Number.isSafeInteger(v) && v >= 0))) return false;
    if (event.kind === "save") {
      if (!ids(event.attackIds) || !event.attackIds.every(id => attacks.has(id))) return false;
    } else if (event.kind === "attack") {
      if (!kinds.includes(event.attackKind) || !identity(event.selectedTargetId)
        || [event.blocked, event.intrinsicProtection, event.bypassProtection].some(v => typeof v !== "boolean")
        || !Array.isArray(event.observations) || !event.observations.every(observation)
        || (event.dependencyIds !== undefined && (!ids(event.dependencyIds) || !event.dependencyIds.every(id => attacks.has(id))))) return false;
      attacks.add(event.id);
    } else return false;
  }
  return value.finalizedIds.every(id => attacks.has(id));
}
