import { Link } from "@sumup-oss/icons";
import type { ComponentPropsWithoutRef } from "react";

type Props = ComponentPropsWithoutRef<"h2">;

function HeadingPermalink({
  as: Heading,
  id,
  describeHeading,
  ...props
}: Props & { as: "h2" | "h3" | "h4"; describeHeading: boolean }) {
  if (!id) return <Heading {...props} />;

  return (
    <div className="heading-with-permalink">
      <Heading id={id} {...props} />
      <a
        className="heading-anchor"
        href={`#${id}`}
        aria-label="Copy link to section"
        aria-describedby={describeHeading ? id : undefined}
      >
        <Link width={16} height={16} aria-hidden="true" />
      </a>
    </div>
  );
}

function createHeadingComponents(describeHeading: boolean) {
  return {
    h2: (props: Props) => (
      <HeadingPermalink as="h2" describeHeading={describeHeading} {...props} />
    ),
    h3: (props: Props) => (
      <HeadingPermalink as="h3" describeHeading={describeHeading} {...props} />
    ),
    h4: (props: Props) => (
      <HeadingPermalink as="h4" describeHeading={describeHeading} {...props} />
    ),
  };
}

export const headingComponents = createHeadingComponents(true);
// NestedContent removes heading IDs when embedding releases in an archive.
export const nestedHeadingComponents = createHeadingComponents(false);
