import { Fragment } from "react";

/** Text from the admin panel, keeping the line breaks its author typed. */
export function Lines({ text }: { text: string }) {
  return <>{text.split("\n").map((line, i) => <Fragment key={i}>{i > 0 && <br />}{line}</Fragment>)}</>;
}
