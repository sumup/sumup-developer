import { Body, ListItemGroup } from "@sumup-oss/circuit-ui";
import { brandLogo } from "@lib/brandLogos";
import { serverSdks } from "@lib/sdks/serverSdks";

const items = serverSdks.map(
  ({ key, label, href, packageName, description }) => ({
    key,
    label,
    href,
    variant: "navigation" as const,
    leadingComponent: (
      <img
        src={brandLogo(key, "sdks")}
        alt=""
        width="40"
        height="40"
        style={{
          objectFit: "contain",
          padding: "var(--cui-spacings-byte)",
          background: "white",
          border: "1px solid var(--cui-border-divider)",
          borderRadius: "var(--cui-border-radius-byte)",
        }}
      />
    ),
    details: (
      <Body size="s" color="subtle">
        <code>{packageName}</code> — {description}
      </Body>
    ),
  }),
);

export default function SdkList() {
  return (
    <ListItemGroup
      data-prose="off"
      style={{ marginBlock: "var(--cui-spacings-mega)" }}
      label="SDKs"
      items={items}
      hideLabel
    />
  );
}
