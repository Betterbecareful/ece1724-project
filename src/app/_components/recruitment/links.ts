export function campaignPath(id: string) {
  return "/campaigns/" + encodeURIComponent(id);
}

export function managedCampaignPath(id: string) {
  return "/builder" + campaignPath(id);
}

export function collaborationPath(id: string) {
  return "/collaborations/" + encodeURIComponent(id);
}

export function signInPath(returnTo: string) {
  return "/sign-in?" + new URLSearchParams({ returnTo });
}

/** Accept return links only from the recruitment routes that issue them. */
export function recruitmentReturnTo(value: string | string[] | undefined) {
  if (typeof value !== "string") return undefined;
  if (
    [
      "/builder",
      "/builder/products",
      "/builder/campaigns/new",
      "/contributor",
    ].includes(value)
  )
    return value;

  const match = /^\/(?:builder\/)?campaigns\/([^/?#\\]+)$/.exec(value);
  if (!match) return undefined;
  try {
    const id = decodeURIComponent(match[1]);
    if (
      !id ||
      id === "." ||
      id === ".." ||
      /[/\\\s\u0000-\u001f\u007f]/.test(id)
    )
      return undefined;
    return value.startsWith("/builder/")
      ? managedCampaignPath(id)
      : campaignPath(id);
  } catch {
    return undefined;
  }
}
