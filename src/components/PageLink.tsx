import type { ComponentProps } from "react";
import { openPage } from "../lib/ipc";

type PageLinkProps = Omit<ComponentProps<"a">, "href" | "onClick"> & { url: string };

export function PageLink({ url, className = "text-link", ...props }: PageLinkProps) {
  return (
    <a
      {...props}
      className={className}
      href={url}
      onClick={(event) => {
        event.preventDefault();
        openPage(url);
      }}
    />
  );
}
