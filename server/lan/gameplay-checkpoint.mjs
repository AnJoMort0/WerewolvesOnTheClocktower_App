const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
const identity = value => typeof value === "string" && value.length > 0 && value.length <= 200;
const ids = value => Array.isArray(value) && value.every(identity);
const positive = value => Number.isSafeInteger(value) && value > 0;
const power = value => record(value) && identity(value.id) && identity(value.playerId)
  && value.roleId === "v10" && value.provenance === "original" && identity(value.acquisitionId) && identity(value.lifeId);

// Independently enforced LAN boundary; mechanics continue to run in the GM.
export function isGameplayCheckpoint(checkpoint) {
  if (!record(checkpoint) || checkpoint.version !== 3 || !record(checkpoint.state)) return false;
  const value = checkpoint.state.gameplay;
  if (!record(value) || !record(value.cycle) || !identity(value.cycle.id) || !positive(value.cycle.nightNumber)
    || value.cycle.nightNumber !== checkpoint.state.nightNumber || !positive(value.nextOrder)
    || !record(value.powerInstances) || !Object.entries(value.powerInstances).every(([id, ref]) => power(ref) && id === ref.playerId)
    || !Array.isArray(value.actions)) return false;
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
