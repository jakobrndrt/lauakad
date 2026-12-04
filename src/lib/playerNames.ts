// Display names are stored in players.display_name; players.name is the key.
let _displayNameMap: Record<string, string> = {};

export const setGlobalPlayerDisplayNameMap = (map: Record<string, string>) => {
  _displayNameMap = { ...map };
};

export const getDefaultDisplayName = (name: string | null | undefined): string => name ?? "";

export const getDisplayName = (name: string | null | undefined): string => {
  if (!name) return "";
  return _displayNameMap[name.toLowerCase()] ?? name;
};
