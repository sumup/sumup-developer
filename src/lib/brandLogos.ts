const logos = import.meta.glob<string>("../assets/{agents,sdks}/*.{svg,png}", {
  eager: true,
  import: "default",
  query: "?url",
});

export type LogoGroup = "agents" | "sdks";

export function brandLogo(key: string, group: LogoGroup = "agents") {
  const base = `../assets/${group}/${key}`;
  const logo = logos[`${base}.svg`] ?? logos[`${base}.png`];
  if (!logo) throw new Error(`Missing logo: ${group}/${key}`);
  return logo;
}
