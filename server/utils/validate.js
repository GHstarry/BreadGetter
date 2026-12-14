export const isUuid = (s) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s ?? "");
export const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s ?? ""); // 2027-11-19
export const isTime = (s) => /^\d{2}:\d{2}(:\d{2})?$/.test(s ?? ""); // 13:00 or 13:00:00