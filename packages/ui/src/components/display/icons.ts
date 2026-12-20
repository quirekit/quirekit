/** Default registry names by alert meaning. */
export const alertIcons = {
  neutral: "circleInfo", primary: "circleInfo", info: "circleInfo",
  success: "circleCheck", warning: "triangleAlert", danger: "circleX"
} as const;

/** Default registry names by operation result. */
export const resultIcons = {
  info: "circleInfo", success: "circleCheck", warning: "triangleAlert",
  error: "circleX", forbidden: "lock", "not-found": "fileX"
} as const;

/** Neutral events use a hollow dot instead of a named icon. */
export const timelineIcons = {
  neutral: undefined, info: "circleInfo", success: "check", warning: "triangleAlert", danger: "close"
} as const;
