import { Link } from "@sumup-oss/icons";
import type { ComponentPropsWithoutRef } from "react";

type Props = ComponentPropsWithoutRef<"h2">;

function HeadingPermalink({
  as: Heading,
  id,
  ...props
}: Props & { as: "h2" | "h3" | "h4" }) {
  if (!id) return <Heading {...props} />;

  return (
    <div className="heading-with-permalink">
      <Heading id={id} {...props} />
      <a
        className="heading-anchor"
        href={`#${id}`}
        aria-label="Copy link to section"
        aria-describedby={id}
      >
        <Link width={16} height={16} aria-hidden="true" />
      </a>
    </div>
  );
}

export const headingComponents = {
  h2: (props: Props) => <HeadingPermalink as="h2" {...props} />,
  h3: (props: Props) => <HeadingPermalink as="h3" {...props} />,
  h4: (props: Props) => <HeadingPermalink as="h4" {...props} />,
};
