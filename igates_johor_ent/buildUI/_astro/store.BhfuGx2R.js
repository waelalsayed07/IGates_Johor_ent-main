const S = {
  plateNumber: "nfident:plateNumber",
  plateCode: "nfident:plateCode",
  decisionId: "nfident:decisionId",
  driverName: "nfident:driverName"
};
function safeSession() {
  if (typeof window === "undefined") return null;
  return window.sessionStorage;
}
function getPlate() {
  const ss = safeSession();
  return {
    number: ss?.getItem(S.plateNumber) || "—",
    code: ss?.getItem(S.plateCode) || "—",
    driverName: ss?.getItem(S.driverName) || ""
  };
}
function getDecisionId() {
  const ss = safeSession();
  return ss?.getItem(S.decisionId) || "";
}

export { getPlate as a, getDecisionId as g };
