import { plugins } from "@lib/plugins";
import { ListItemGroup } from "@sumup-oss/circuit-ui";

const items = plugins.map((plugin) => ({
  ...plugin,
  variant: "navigation" as const,
}));

export default function PluginsList() {
  return (
    <ListItemGroup
      data-prose="off"
      style={{ marginTop: "var(--cui-spacings-mega)" }}
      label="Plugins"
      items={items}
      hideLabel
    />
  );
}
